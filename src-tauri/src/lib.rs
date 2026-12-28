pub mod commands;
pub mod database;
pub mod events;
pub mod state;

use database::Database;
use state::AppState;
use std::sync::Arc;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve OS app data directory");
            let db_path = app_data_dir.join("git-wrapped.db");
            let db = Database::open(&db_path).expect("failed to initialize SQLite database");
            app.manage(AppState::new(Arc::new(db)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_app_info,
            commands::get_preferences,
            commands::save_preferences,
            commands::list_repositories,
            commands::add_repositories,
            commands::scan_folder_for_repositories,
            commands::validate_repository_path,
            commands::update_repository_flags,
            commands::refresh_repository,
            commands::remove_repository,
            commands::start_analysis,
            commands::cancel_analysis,
            commands::list_report_history,
            commands::get_report,
            commands::get_latest_report,
            commands::delete_report,
            commands::export_wrapped_report,
            commands::export_batch_zip_command,
            commands::import_online_repository,
            commands::analyze_remote_github,
            commands::discover_github_profile,
            commands::analyze_remote_github_batch,
            commands::delete_imported_directory,
            commands::clear_application_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Git Wrapped");
}
