// The configuration of the desktop app, in <app data dir>/config.json. It is read when the local agent is first
// started, so a change applies once the app is restarted. The file and each of its fields are optional, ex:
//
//   { "upstream": "http://localhost:8001" }
use std::fs;
use std::io;
use std::path::Path;

use serde::Deserialize;
use tauri::{AppHandle, Manager, Url};

const CONFIG_FILE: &str = "config.json";
const DEFAULT_UPSTREAM: &str = "https://api.ravenfeed.tech";

#[derive(Deserialize)]
#[serde(default)]
pub struct Config {
    // The base url of the server the local agent forwards to.
    pub upstream: String,
}

impl Default for Config {
    fn default() -> Self {
        Self { upstream: DEFAULT_UPSTREAM.to_string() }
    }
}

// An invalid file is an error rather than the defaults: the app would silently use another server than the one
// that was meant.
pub fn load(app: &AppHandle) -> Result<Config, String> {
    let path = app.path().app_data_dir().map_err(|e| e.to_string())?.join(CONFIG_FILE);
    read(&path).map_err(|e| format!("invalid config {}: {e}", path.display()))
}

fn read(path: &Path) -> Result<Config, String> {
    let config: Config = match fs::read_to_string(path) {
        Ok(content) => serde_json::from_str(&content).map_err(|e| e.to_string())?,
        Err(e) if e.kind() == io::ErrorKind::NotFound => Config::default(),
        Err(e) => return Err(e.to_string()),
    };

    let valid = Url::parse(&config.upstream).is_ok_and(|url| matches!(url.scheme(), "http" | "https"));
    if !valid {
        return Err(format!("upstream {:?} is not an http(s) url", config.upstream));
    }

    Ok(config)
}
