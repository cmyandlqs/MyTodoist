# Code Review — MyTodoist

## 高 — 必须修复

### 问题 1: `App.tsx:159-179` — `reminder-action` 监听器泄漏

**位置**: `app/src/App.tsx`

**问题**: `listen(...).then(() => undefined)` 丢弃了 unlisten 函数，导致事件处理器持续注册多个实例。boot() 是 async 但 listen 是异步的，reminderUnlisten 在 listen resolve 前可能还未赋值。

**修复方案**: 保存 listen 返回的 dispose 函数到 `reminderUnlisten`，并在 useEffect cleanup 中调用。

```tsx
const reminderUnlisten = await listen<...>(...);
unlisten = reminderUnlisten;
```

---

### 问题 2: `App.tsx:186-192` — debounce save 闭包捕获陈旧 appData

**位置**: `app/src/App.tsx`

**问题**: `setTimeout(() => saveAppData(appData), 180)` 闭包捕获的是回调创建时的 appData 值，不是最新值。快速操作时会保存陈旧状态。

**修复方案**: 使用 ref 持有最新 appData。

```tsx
const appDataRef = useRef(appData);
appDataRef.current = appData;
const timer = setTimeout(() => saveAppData(appDataRef.current), 180);
```

---

### 问题 3: `App.tsx:106-108` — popup 窗口位置硬编码

**位置**: `app/src/App.tsx`

**问题**: 弹出窗口固定在 x:1280, y:680，如果主窗口不在该位置，弹窗跑到屏幕外。

**修复方案**: 读取主窗口位置并偏移。

---

## 中 — 建议修复

### 问题 4: `App.tsx:204-242` — reminder tick 闭包捕获陈旧 appData

**位置**: `app/src/App.tsx`

**问题**: interval 回调中 `appData` 捕获的是创建时的值。

**修复方案**: 使用 ref 持有最新 appData 和 schedules。

---

### 问题 5: `App.tsx:260-264` — selectedTask 跨 filter 行为不一致

**位置**: `app/src/App.tsx`

**问题**: 切换 filter 后 selectedTaskId 可能不在当前 filtered 列表中，但 detail panel 仍显示它。

**修复方案**: 在 filter 或 tasks 变化时检查 selectedTaskId 是否仍在当前列表中，不在则清空选中。

---

### 问题 6: `App.tsx:138` — boot() 异常未捕获

**位置**: `app/src/App.tsx`

**问题**: `boot()` 没有 `.catch()`，如果 loadAppData 抛异常，界面卡在 loading-screen。

**修复方案**: 添加 `.catch(console.error)` 或 try/catch 包装。

---

### 问题 7: `lib.rs:74` — `update_tray_state` 静默失败

**位置**: `app/src-tauri/src/lib.rs`

**问题**: `tray_by_id` 找不到 tray 时静默失败，无日志。

**修复方案**: 用 `tracing` 记录警告日志。

---

### 问题 8: `App.tsx` — invoke 调用缺少错误处理

**位置**: `app/src/App.tsx` 和 `app/src/lib/storage.ts`

**问题**: `loadAppData`, `saveAppData`, `updateTrayState`, `showMainWindow` 均无 try/catch。

**修复方案**: 在 `boot()` 和各调用点添加 `.catch()` 处理。

---

## 低 — 可选优化

### 问题 9: `App.tsx` — boot 异常时 loading screen 永远显示

**位置**: `app/src/App.tsx`

**修复方案**: 已在问题 6 中覆盖。

---

### 问题 10: `appDataRef` 重复创建

**位置**: `app/src/App.tsx`

**修复方案**: 统一使用一个 ref 持有 appData，多个 useEffect 共用。