// Runs the local agent (agentd), bundled as the `raven-agent` sidecar: the webview sends its api requests to it;
// it runs the conversations itself and forwards the other requests to the server. It is started by the first
// `agent_endpoint` call, restarted with a backoff when it exits, and killed when the app exits. It also exits by
// itself once its stdin, held by this process, is closed: a crash of the app does not leave it running.
//
// Logs, in <app data dir>/agent/logs: the agent writes ravend.log itself (its arguments, the requests, the errors);
// app.log, written here, has what the agent cannot tell: that it did not start, or how it exited.
use std::fs::{self, DirBuilder, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;
use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;
use tokio::sync::watch;

const SIDECAR: &str = "raven-agent";
const READY_PREFIX: &str = "READY ";
const READY_TIMEOUT: Duration = Duration::from_secs(15);
const FIRST_BACKOFF: Duration = Duration::from_millis(500);
const MAX_BACKOFF: Duration = Duration::from_secs(30);
// A run lasting this long was not a crash loop: the next restart starts over from the first backoff.
const STABLE_RUN: Duration = Duration::from_secs(60);
const LOG_FILE: &str = "app.log";
// The size at which the log starts a new file; one previous file is kept.
const MAX_LOG_BYTES: u64 = 1 << 20;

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
    .map_err(|_| {
        log(&app, "the local agent did not start in time");
        "the local agent did not start in time".to_string()
    })??;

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
            log(&app, &err);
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
    let data_dir = data_dir(app)?;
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

    log(app, &format!("starting {SIDECAR} with {args:?}"));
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
                        Err(_) => log(app, &format!("invalid ready line {line:?}")),
                    }
                }
            }
            // Already in ravend.log.
            CommandEvent::Stderr(line) => {
                eprintln!("local agent: {}", String::from_utf8_lossy(&line).trim_end());
            }
            CommandEvent::Error(err) => log(app, &err),
            CommandEvent::Terminated(payload) => {
                break Err(format!(
                    "the local agent exited, code {:?}, signal {:?}",
                    payload.code, payload.signal
                ));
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

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("agent"))
}

fn log(app: &AppHandle, message: &str) {
    eprintln!("local agent: {message}");
    if let Ok(dir) = data_dir(app) {
        if let Err(err) = append_log(&dir.join("logs"), message) {
            eprintln!("local agent: failed to write the log: {err}");
        }
    }
}

fn append_log(dir: &Path, message: &str) -> io::Result<()> {
    let mut builder = DirBuilder::new();
    builder.recursive(true);
    // As the agent creates it: the directory also holds the conversations.
    #[cfg(unix)]
    std::os::unix::fs::DirBuilderExt::mode(&mut builder, 0o700);
    builder.create(dir)?;

    let path = dir.join(LOG_FILE);
    if fs::metadata(&path).is_ok_and(|metadata| metadata.len() > MAX_LOG_BYTES) {
        fs::rename(&path, dir.join(format!("{LOG_FILE}.1")))?;
    }

    let time = OffsetDateTime::now_utc().format(&Rfc3339).unwrap_or_default();
    let mut file = OpenOptions::new().create(true).append(true).open(&path)?;
    writeln!(file, "{time} {message}")
}
