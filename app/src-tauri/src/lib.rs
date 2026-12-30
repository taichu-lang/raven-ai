mod agent;
mod config;
mod token;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        // Runs the local agent sidecar, from rust only: the webview must not get the execute / spawn permissions.
        // It does get `shell:allow-open`, because the plugin injects a click handler that sends every
        // `target="_blank"` link to `shell.open`, ahead of the opener plugin. By default that command only
        // accepts http(s), mailto and tel urls.
        .plugin(tauri_plugin_shell::init())
        .manage(agent::AgentState::default())
        .invoke_handler(tauri::generate_handler![
            greet,
            token::token_set,
            token::token_get,
            token::token_clear,
            agent::agent_endpoint
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                agent::stop(app);
            }
        });
}
