use tauri::menu::{MenuBuilder, MenuItemBuilder, SubmenuBuilder, PredefinedMenuItem};
use tauri::{Emitter, Manager};

/// Returns the absolute path to the app's data directory.
/// Called from the frontend to show "where are my presets?" in the Help menu.
#[tauri::command]
fn get_app_data_dir(app: tauri::AppHandle) -> Result<String, String> {
    app.path()
        .app_data_dir()
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|e| e.to_string())
}

/// Open the app data directory in the OS file explorer.
#[tauri::command]
fn open_app_data_dir(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?;
    // Make sure the directory exists before opening it
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Ensure app data directory exists on first launch
            if let Ok(dir) = app.path().app_data_dir() {
                let _ = std::fs::create_dir_all(&dir);
            }

            // Build the native menu bar.
            // Menu items emit events to the frontend; existing JS handlers do the work.
            let handle = app.handle();

            let new_item = MenuItemBuilder::with_id("menu:new", "새로 만들기")
                .accelerator("CmdOrCtrl+N")
                .build(handle)?;
            let open_item = MenuItemBuilder::with_id("menu:open", "프로젝트 열기...")
                .accelerator("CmdOrCtrl+O")
                .build(handle)?;
            let save_item = MenuItemBuilder::with_id("menu:save", "프로젝트 저장")
                .accelerator("CmdOrCtrl+S")
                .build(handle)?;
            let export_item = MenuItemBuilder::with_id("menu:export", "Arduino 코드 내보내기...")
                .accelerator("CmdOrCtrl+E")
                .build(handle)?;
            let quit_item = PredefinedMenuItem::quit(handle, Some("종료"))?;

            let file_menu = SubmenuBuilder::new(handle, "파일")
                .item(&new_item)
                .item(&open_item)
                .item(&save_item)
                .separator()
                .item(&export_item)
                .separator()
                .item(&quit_item)
                .build()?;

            let undo_item = MenuItemBuilder::with_id("menu:undo", "실행 취소")
                .accelerator("CmdOrCtrl+Z")
                .build(handle)?;
            let redo_item = MenuItemBuilder::with_id("menu:redo", "다시 실행")
                .accelerator("CmdOrCtrl+Shift+Z")
                .build(handle)?;
            let edit_menu = SubmenuBuilder::new(handle, "편집")
                .item(&undo_item)
                .item(&redo_item)
                .build()?;

            let open_data_dir = MenuItemBuilder::with_id("menu:open_data_dir", "프리셋 저장 위치 열기")
                .build(handle)?;
            let about_item = MenuItemBuilder::with_id("menu:about", "OLED Face Lab 정보")
                .build(handle)?;
            let help_menu = SubmenuBuilder::new(handle, "도움말")
                .item(&open_data_dir)
                .separator()
                .item(&about_item)
                .build()?;

            let menu = MenuBuilder::new(handle)
                .items(&[&file_menu, &edit_menu, &help_menu])
                .build()?;

            app.set_menu(menu)?;

            // Wire up menu events: forward to the frontend as a single "menu" event.
            let app_handle = handle.clone();
            app.on_menu_event(move |_app, event| {
                let id = event.id().0.clone();
                if id == "menu:open_data_dir" {
                    let h = app_handle.clone();
                    tauri::async_runtime::spawn(async move {
                        let _ = open_app_data_dir(h);
                    });
                } else {
                    // Forward to frontend
                    let _ = app_handle.emit("menu", id);
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![get_app_data_dir, open_app_data_dir])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
