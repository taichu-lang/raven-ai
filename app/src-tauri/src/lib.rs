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
        // Used from rust only, to run the local agent sidecar: no shell permission is granted to the webview.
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
