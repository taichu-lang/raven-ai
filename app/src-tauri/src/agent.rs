// Runs the local agent (agentd), bundled as the `raven-agent` sidecar: the webview sends its api requests to it;
// it runs the conversations itself and forwards the other requests to the server. It is started by the first
// `agent_endpoint` call, restarted with a backoff when it exits, and killed when the app exits. It also exits by
// itself once its stdin, held by this process, is closed: a crash of the app does not leave it running.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;
use tokio::sync::watch;

const SIDECAR: &str = "raven-agent";
const READY_PREFIX: &str = "READY ";
const READY_TIMEOUT: Duration = Duration::from_secs(15);
const FIRST_BACKOFF: Duration = Duration::from_millis(500);
const MAX_BACKOFF: Duration = Duration::from_secs(30);
// A run lasting this long was not a crash loop: the next restart starts over from the first backoff.
const STABLE_RUN: Duration = Duration::from_secs(60);

#[derive(Default)]
pub struct AgentState {
    inner: Mutex<Inner>,
    stopping: AtomicBool,
}

#[derive(Default)]
struct Inner {
    // The server the agent forwards to, and the url of the agent once it is ready; set by the first call.
    started: Option<(String, watch::Receiver<Option<String>>)>,
    child: Option<CommandChild>,
}

#[derive(Serialize)]
pub struct Endpoint {
    url: String,
}

// Returns the url of the local agent, starting it on the first call. `upstream` is the server url the webview
// was built with; the agent keeps forwarding to the first one it was given.
#[tauri::command]
pub async fn agent_endpoint(app: AppHandle, upstream: String) -> Result<Endpoint, String> {
    let mut ready = start(&app, upstream)?;
    let url = tokio::time::timeout(READY_TIMEOUT, async {
        loop {
            if let Some(url) = ready.borrow_and_update().clone() {
                return Ok::<_, String>(url);
            }
            ready.changed().await.map_err(|_| "the local agent stopped".to_string())?;
        }
    })
    .await
    .map_err(|_| "the local agent did not start in time".to_string())??;

    Ok(Endpoint { url })
}

// Kills the local agent; called when the app exits.
pub fn stop(app: &AppHandle) {
    let state = app.state::<AgentState>();
    state.stopping.store(true, Ordering::SeqCst);
    let child = state.inner.lock().ok().and_then(|mut inner| inner.child.take());
    if let Some(child) = child {
        let _ = child.kill();
    }
}

fn start(app: &AppHandle, upstream: String) -> Result<watch::Receiver<Option<String>>, String> {
    let state = app.state::<AgentState>();
    let mut inner = state.inner.lock().map_err(|e| e.to_string())?;
    if let Some((started, ready)) = &inner.started {
        if *started != upstream {
            return Err("the local agent already forwards to another server".to_string());
        }
        return Ok(ready.clone());
    }

    let (sender, ready) = watch::channel(None);
    inner.started = Some((upstream.clone(), ready.clone()));
    tauri::async_runtime::spawn(supervise(app.clone(), upstream, sender));

    Ok(ready)
}

async fn supervise(app: AppHandle, upstream: String, ready: watch::Sender<Option<String>>) {
    let mut backoff = FIRST_BACKOFF;
    // The port of the first run is kept: the webview holds the url it was given.
    let mut port: u16 = 0;

    while !stopping(&app) {
        let started_at = Instant::now();
        if let Err(err) = run_once(&app, &upstream, &mut port, &ready).await {
            eprintln!("local agent: {err}");
        }
        ready.send_replace(None);

        if stopping(&app) {
            break;
        }
        if started_at.elapsed() >= STABLE_RUN {
            backoff = FIRST_BACKOFF;
        }
        tokio::time::sleep(backoff).await;
        backoff = (backoff * 2).min(MAX_BACKOFF);
    }
}

// Runs the agent once, until it exits.
async fn run_once(
    app: &AppHandle,
    upstream: &str,
    port: &mut u16,
    ready: &watch::Sender<Option<String>>,
) -> Result<(), String> {
    // The conversations of the desktop and the data of the agent are kept with the app's own data.
    let data_dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("agent");
    let mut args = vec![
        format!("--port={port}"),
        format!("--upstream={upstream}"),
        format!("--app-version={}", app.package_info().version),
        format!("--data-dir={}", data_dir.display()),
        "--watch-stdin".to_string(),
    ];
    // `tauri dev` serves the webview from the dev server, an origin the agent does not allow by default.
    if cfg!(debug_assertions) {
        if let Some(dev_url) = &app.config().build.dev_url {
            args.push(format!("--allowed-origin={}", dev_url.origin().ascii_serialization()));
        }
    }

    let (mut events, child) = app
        .shell()
        .sidecar(SIDECAR)
        .map_err(|e| e.to_string())?
        .args(args)
        .spawn()
        .map_err(|e| e.to_string())?;

    {
        let state = app.state::<AgentState>();
        let mut inner = state.inner.lock().map_err(|e| e.to_string())?;
        // The app may have started exiting while the agent was spawned.
        if state.stopping.load(Ordering::SeqCst) {
            let _ = child.kill();
            return Ok(());
        }
        inner.child = Some(child);
    }

    let result = loop {
        let Some(event) = events.recv().await else {
            break Err("the local agent closed its output".to_string());
        };
        match event {
            CommandEvent::Stdout(line) => {
                let line = String::from_utf8_lossy(&line);
                if let Some(value) = line.trim().strip_prefix(READY_PREFIX) {
                    match value.trim().parse::<u16>() {
                        Ok(bound) => {
                            *port = bound;
                            ready.send_replace(Some(format!("http://127.0.0.1:{bound}")));
                        }
                        Err(_) => eprintln!("local agent: invalid ready line {line:?}"),
                    }
                }
            }
            CommandEvent::Stderr(line) => {
                eprintln!("local agent: {}", String::from_utf8_lossy(&line).trim_end());
            }
            CommandEvent::Error(err) => eprintln!("local agent: {err}"),
            CommandEvent::Terminated(payload) => {
                break Err(format!("the local agent exited, code {:?}", payload.code));
            }
            _ => {}
        }
    };

    let state = app.state::<AgentState>();
    if let Ok(mut inner) = state.inner.lock() {
        inner.child = None;
    }

    result
}

fn stopping(app: &AppHandle) -> bool {
    app.state::<AgentState>().stopping.load(Ordering::SeqCst)
}
