use std::{
    fs,
    path::PathBuf,
    sync::Mutex,
};

use serde_json::Value;
use tauri::{
    image::Image,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

struct TrayState {
    pending_item: Mutex<Option<MenuItem<tauri::Wry>>>,
}

impl Default for TrayState {
    fn default() -> Self {
        Self {
            pending_item: Mutex::new(None),
        }
    }
}

struct WindowBehaviorState {
    close_to_tray: Mutex<bool>,
}

impl Default for WindowBehaviorState {
    fn default() -> Self {
        Self {
            close_to_tray: Mutex::new(true),
        }
    }
}

fn data_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let app_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("failed to resolve app data directory: {error}"))?;
    fs::create_dir_all(&app_dir).map_err(|error| format!("failed to create app data directory: {error}"))?;
    Ok(app_dir.join("mytodoist-data.json"))
}

fn load_close_to_tray_setting(app: &AppHandle) -> bool {
    let path = match data_file_path(app) {
        Ok(path) => path,
        Err(_) => return true,
    };

    let content = match fs::read_to_string(path) {
        Ok(content) => content,
        Err(_) => return true,
    };

    let payload = match serde_json::from_str::<Value>(&content) {
        Ok(payload) => payload,
        Err(_) => return true,
    };

    payload
        .get("settings")
        .and_then(|settings| settings.get("closeToTray"))
        .and_then(Value::as_bool)
        .unwrap_or(true)
}

#[tauri::command]
fn load_app_data(app: AppHandle) -> Result<Option<Value>, String> {
    let path = data_file_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }

    let content = fs::read_to_string(path).map_err(|error| format!("failed to read app data: {error}"))?;
    let payload = serde_json::from_str::<Value>(&content).map_err(|error| format!("failed to parse app data: {error}"))?;
    Ok(Some(payload))
}

#[tauri::command]
fn save_app_data(app: AppHandle, payload: Value) -> Result<(), String> {
    let path = data_file_path(&app)?;
    let content = serde_json::to_string_pretty(&payload).map_err(|error| format!("failed to serialize app data: {error}"))?;
    fs::write(path, content).map_err(|error| format!("failed to save app data: {error}"))?;
    Ok(())
}

#[tauri::command]
fn update_tray_state(
    app: AppHandle,
    state: State<'_, TrayState>,
    pending_count: usize,
) -> Result<(), String> {
    if let Some(pending_item) = state
        .pending_item
        .lock()
        .map_err(|_| "failed to lock pending item state".to_string())?
        .as_ref()
    {
        pending_item
            .set_text(format!("未处理提醒：{pending_count}"))
            .map_err(|error| format!("failed to update tray menu text: {error}"))?;
    }

    if let Some(tray) = app.tray_by_id("main-tray") {
        let tooltip = if pending_count == 0 {
            "MyTodoist".to_string()
        } else {
            format!("MyTodoist - {pending_count} 条未处理提醒")
        };
        tray.set_tooltip(Some(&tooltip))
            .map_err(|error| format!("failed to update tray tooltip: {error}"))?;
    }

    let _ = app.emit("tray-pending-count", pending_count);
    Ok(())
}

fn show_main_window(app: &AppHandle, view: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
        let _ = app.emit("tray-open-view", serde_json::json!({ "view": view }));
    }
}

fn tray_icon_image() -> tauri::Result<Image<'static>> {
    Ok(Image::new(include_bytes!("../icons/tray-32.rgba"), 32, 32).to_owned())
}

#[tauri::command]
fn show_main_window_command(app: AppHandle, view: String) -> Result<(), String> {
    show_main_window(&app, &view);
    Ok(())
}

#[tauri::command]
fn set_close_to_tray_enabled(
    state: State<'_, WindowBehaviorState>,
    enabled: bool,
) -> Result<(), String> {
    let mut close_to_tray = state
        .close_to_tray
        .lock()
        .map_err(|_| "failed to lock window behavior state".to_string())?;
    *close_to_tray = enabled;
    Ok(())
}

fn build_tray(app: &AppHandle) -> tauri::Result<(TrayIcon<tauri::Wry>, MenuItem<tauri::Wry>)> {
    let pending_item = MenuItem::with_id(app, "pending_count", "未处理提醒：0", false, None::<&str>)?;
    let open_today = MenuItem::with_id(app, "open_today", "打开今天视图", true, None::<&str>)?;
    let open_week = MenuItem::with_id(app, "open_week", "打开周视图", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "退出应用", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;

    let menu = Menu::with_items(app, &[&pending_item, &separator, &open_today, &open_week, &separator, &quit])?;

    let tray = TrayIconBuilder::<tauri::Wry>::with_id("main-tray")
        .icon(tray_icon_image()?)
        .tooltip("MyTodoist")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open_today" => show_main_window(app, "today"),
            "open_week" => show_main_window(app, "week"),
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray: &TrayIcon<tauri::Wry>, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle(), "today");
            }
        })
        .build(app)?;

    Ok((tray, pending_item))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(TrayState::default())
        .manage(WindowBehaviorState::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .setup(|app| {
            let (tray, pending_item) = build_tray(app.handle())?;
            let tray_state = app.state::<TrayState>();
            *tray_state.pending_item.lock().unwrap() = Some(pending_item);
            let window_behavior_state = app.state::<WindowBehaviorState>();
            *window_behavior_state.close_to_tray.lock().unwrap() = load_close_to_tray_setting(app.handle());
            let _ = tray;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    let close_to_tray = window
                        .state::<WindowBehaviorState>()
                        .close_to_tray
                        .lock()
                        .map(|value| *value)
                        .unwrap_or(true);

                    if close_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    } else {
                        window.app_handle().exit(0);
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            load_app_data,
            save_app_data,
            update_tray_state,
            show_main_window_command,
            set_close_to_tray_enabled
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
