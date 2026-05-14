# Changelog

## v0.2.0 — Popover 渲染修复 & 托盘图标更新

### Popover 渲染修复

**问题**：`timePicker` 和 `reminderPopover` 渲染在详情面板（`.detail-panel`）内部，`.detail-panel` 设置了 `overflow-y: auto`，导致弹出层被滚动截断或需要滚动才能看到。

**解决方案**：将两个 Popover 从面板内移出，作为 App Shell 层级的固定定位元素渲染，通过 `getBoundingClientRect()` 在触发按钮点击时记录坐标，再以 `position: fixed` 渲染。

**变更内容**：

- `app/src/App.tsx`
  - `timePopoverAnchor` (HTMLElement) → `timePopoverRect` (DOMRect | null)，存储触发按钮的 `getBoundingClientRect()`
  - `reminderPopoverAnchor` → `reminderPopoverRect`，同上
  - `openTimePicker` / `openReminderPicker` 不再存储 DOM 元素引用，改为捕获 `getBoundingClientRect()` 并存入 state
  - 外部点击检测从 `e.target !== timePopoverAnchor` 改为 `target !== document.querySelector(".time-btn-trigger")` / `.reminder-btn-trigger` 查询触发器
  - `timePopover` JSX 块从详情面板内（约 829-868 行）移至 App Shell 根层级 `reminder-stack` 下方
  - `reminderPopover` JSX 块从详情面板内（约 911-938 行）移至 App Shell 根层级 `reminder-stack` 下方
  - 两个 Popover 均使用 `position: fixed` + `left/top from timePopoverRect/reminderPopoverRect` 进行定位

- `app/src/App.css`
  - `.time-popover`：移除 `position: absolute; top: calc(100% + 4px); left: 80px;`，改为 `position: fixed;`（定位由 JSX inline style 接管）
  - `.reminder-popover`：同上

### 端口修复

**问题**：Tauri dev server 端口 1420 与 Windows PromptPop 冲突，导致 Vite 无法启动。

**变更内容**：

- `app/vite.config.ts`：端口从 1420 改为 1421，`strictPort: true`
- `app/src-tauri/tauri.conf.json`：`devUrl` 从 `http://localhost:1420` 改为 `http://localhost:1421`

### 托盘图标

新增 PNG/ICO 格式的托盘图标文件（16/20/24/32/48/256px + .ico），替换原 Rust 生成的默认图标。