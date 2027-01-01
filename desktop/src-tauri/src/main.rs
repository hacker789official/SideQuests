#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod downloads;

use std::sync::Arc;

use downloads::DownloadState;
use tauri::{Manager, Url, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_deep_link::DeepLinkExt;

const DEFAULT_URL: &str = "https://sidequestsofficial.vercel.app";

fn startup_log_path() -> std::path::PathBuf {
    std::env::temp_dir().join("nightfall-startup.log")
}

fn log_startup(step: &str) {
    use std::io::Write;
    let line = format!("{} {}\n", chrono_stamp(), step);
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(startup_log_path())
    {
        let _ = f.write_all(line.as_bytes());
    }
}

fn chrono_stamp() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    format!("epoch {}", secs)
}

fn report_startup_failure(step: &str, err: &dyn std::fmt::Display) {
    let msg = format!("Nightfall failed to start at step '{}': {}", step, err);
    log_startup(&msg);
    #[cfg(windows)]
    {
        use std::ffi::OsStr;
        use std::os::windows::ffi::OsStrExt;
        extern "system" {
            fn MessageBoxW(hwnd: *mut std::ffi::c_void, text: *const u16, caption: *const u16, utype: u32) -> i32;
        }
        let to_wide = |s: &str| -> Vec<u16> {
            OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
        };
        let text = to_wide(&format!(
            "{}\n\nDetails were written to:\n{}",
            msg,
            startup_log_path().display()
        ));
        let caption = to_wide("Nightfall startup error");
        unsafe {
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                caption.as_ptr(),
                0x00000010, // MB_ICONERROR
            );
        }
    }
}

fn main() {
    // Never die silently again: log every startup step, and surface failures.
    std::panic::set_hook(Box::new(|info| {
        let msg = format!("panic: {}", info);
        let _ = std::fs::write(
            startup_log_path(),
            format!("{} {}\n", chrono_stamp(), msg),
        );
        #[cfg(windows)]
        {
            use std::ffi::OsStr;
            use std::os::windows::ffi::OsStrExt;
            extern "system" {
                fn MessageBoxW(hwnd: *mut std::ffi::c_void, text: *const u16, caption: *const u16, utype: u32) -> i32;
            }
            let to_wide = |s: &str| -> Vec<u16> {
                OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
            };
            let text = to_wide(&format!(
                "Nightfall crashed during startup.\n\n{}\n\nDetails were written to:\n{}",
                msg,
                startup_log_path().display()
            ));
            let caption = to_wide("Nightfall startup error");
            unsafe {
                MessageBoxW(std::ptr::null_mut(), text.as_ptr(), caption.as_ptr(), 0x00000010);
            }
        }
    }));

    log_startup("process started");
    // CI passes NIGHTFALL_APP_URL even when the repo variable is unset, which
    // bakes an EMPTY string in via option_env! — that used to panic here
    // (RelativeUrlWithoutBase). Treat empty/invalid as "not set".
    let configured = option_env!("NIGHTFALL_APP_URL")
        .map(str::trim)
        .filter(|s| !s.is_empty());
    let base: Url = match configured {
        Some(raw) => match raw.parse() {
            Ok(url) => url,
            Err(e) => {
                log_startup(&format!(
                    "ignoring invalid NIGHTFALL_APP_URL {:?}: {}, using default",
                    raw, e
                ));
                DEFAULT_URL.parse().expect("DEFAULT_URL must be valid")
            }
        },
        None => DEFAULT_URL.parse().expect("DEFAULT_URL must be valid"),
    };
    log_startup("parsed app url");

    let download_state = Arc::new(DownloadState::default());

    let builder = tauri::Builder::default()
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
            log_startup("setup: init downloads");
            downloads::init(app.handle(), download_state.clone());
            log_startup("setup: building window");
            let builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::External(base.clone()))
                .title("Nightfall")
                .inner_size(1280.0, 800.0)
                .min_inner_size(390.0, 600.0);
            #[cfg(target_os = "macos")]
            let builder = builder
                .title_bar_style(tauri::TitleBarStyle::Transparent)
                .hidden_title(true);
            let window = builder.build()?;
            log_startup("setup: window built");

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
        });

    let app = match builder.build(tauri::generate_context!()) {
        Ok(app) => app,
        Err(e) => {
            report_startup_failure("build app", &e);
            return;
        }
    };
    log_startup("app built, entering run loop");
    app.run(|app, event| {
        if matches!(event, tauri::RunEvent::Exit) {
            if let Some(state) = app.try_state::<Arc<DownloadState>>() {
                downloads::kill_all(&state);
            }
        }
    });
}
