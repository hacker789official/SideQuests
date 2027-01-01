#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod downloads;

use std::sync::Arc;

use downloads::DownloadState;
use tauri::{Manager, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_deep_link::DeepLinkExt;

const DEFAULT_URL: &str = "https://sidequests-arnavarana789-9179s-projects.vercel.app";

fn main() {
    let base: Url = option_env!("NIGHTFALL_APP_URL")
        .unwrap_or(DEFAULT_URL)
        .parse()
        .expect("NIGHTFALL_APP_URL is not a valid address");

    let download_state = Arc::new(DownloadState::default());

    tauri::Builder::default()
        .manage(download_state.clone())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            downloads::check_downloader,
            downloads::run_download,
            downloads::get_downloads,
            downloads::delete_download,
            downloads::delete_all_downloads,
            downloads::cancel_download,
            downloads::get_downloads_size,
            downloads::show_in_folder,
            downloads::open_path,
            downloads::file_exists,
            downloads::pick_folder,
            downloads::open_external,
        ])
        .setup(move |app| {
            downloads::init(app.handle(), download_state.clone());
            let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(base.clone()))
                .title("Nightfall")
                .inner_size(1280.0, 800.0)
                .min_inner_size(390.0, 600.0);
            #[cfg(target_os = "macos")]
            let builder = builder
                .title_bar_style(tauri::TitleBarStyle::Transparent)
                .hidden_title(true);
            let window = builder.build()?;

            // nightfall://movie/123 opens /movie/123
            app.deep_link().on_open_url(move |event| {
                if let Some(link) = event.urls().first() {
                    let path = format!("/{}{}", link.host_str().unwrap_or(""), link.path());
                    let mut target = base.clone();
                    target.set_path(&path);
                    let _ = window.navigate(target);
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("failed to build Nightfall")
        .run(|app, event| {
            if matches!(event, tauri::RunEvent::Exit) {
                if let Some(state) = app.try_state::<Arc<DownloadState>>() {
                    downloads::kill_all(&state);
                }
            }
        });
}
