import { invoke } from "@tauri-apps/api/core";
import { AppData } from "../types";

export async function loadAppData() {
  return invoke<AppData | null>("load_app_data");
}

export async function saveAppData(data: AppData) {
  return invoke("save_app_data", { payload: data });
}

export async function updateTrayState(pendingCount: number) {
  return invoke("update_tray_state", { pendingCount });
}

export async function showMainWindow(view: string) {
  return invoke("show_main_window_command", { view });
}

export async function setCloseToTrayEnabled(enabled: boolean) {
  return invoke("set_close_to_tray_enabled", { enabled });
}
