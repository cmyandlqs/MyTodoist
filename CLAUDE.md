# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

MyTodoist is a Windows desktop task and schedule management app built with Tauri (Rust backend) + React + TypeScript + Vite. It supports system tray residence, Windows notifications, auto-start, and local JSON data persistence.

## Commands

```bash
cd app
npm install          # Install dependencies
npm run tauri dev   # Run development server (Vite on :1421, Rust on :1420)
npm run tauri build # Build for production
```

See `CHANGELOG.md` for full version history.

## Architecture

### Frontend (app/src/)
- **App.tsx** — Single-file React app with all views (today/week/month/completed/settings) and reminder popup logic. State managed via React useState/useMemo/useEffect, no external state library.
- **types.ts** — TypeScript interfaces for Task, Schedule, ReminderLog, AppSettings, AppData
- **lib/domain.ts** — Core business logic: normalizeAppData (carry-over, daily refresh), todayTasks/weekSchedules/monthSchedules selectors, createTask/createSchedule factories, dueReminderLogs calculation
- **lib/date.ts** — Date utilities: toDateKey/fromDateKey, weekDays, monthGrid, scheduleBlockTop/scheduleBlockHeight (for week grid positioning)
- **lib/storage.ts** — Tauri invoke wrappers: loadAppData, saveAppData, updateTrayState, showMainWindow
- **lib/mock-data.ts** — Sample data for first launch

### Backend (app/src-tauri/)
- **lib.rs** — Rust entry point. Sets up tray icon with menu, window close-to-tray behavior, and Tauri commands:
  - `load_app_data` / `save_app_data` — JSON read/write to app data directory
  - `update_tray_state` — Updates tray tooltip and menu item
  - `show_main_window_command` — Reveals and focuses main window from tray
- **main.rs** — Thin wrapper that calls `mytodoist_lib::run()`

### Data Flow
1. App boots → `loadAppData()` reads JSON from `%APPDATA%/com.mytodoist/mytodoist-data.json`
2. If no data exists, `createMockData()` populates sample tasks/schedules
3. `normalizeAppData()` runs daily carry-over and repeat task refresh
4. Changes debounced (180ms) and saved back via `saveAppData()`
5. Reminder checks run every 60s via `dueReminderLogs()` — creates pending ReminderLog entries and triggers system notifications + popup windows

### UI Structure
- Three-column layout: nav sidebar (232px) + main content + detail panel (320px)
- Week view has its own three-column layout: planner sidebar + week grid + optional detail panel
- Reminder popups spawn as separate WebviewWindow instances (452×318, always-on-top, frameless)

## Key Patterns

- **Date keys** — ISO strings `YYYY-MM-DD` used throughout for date comparisons and storage
- **Schedule positioning** — `scheduleBlockTop` and `scheduleBlockHeight` use percentage-based positioning relative to a 16-hour visible grid (6:00–22:00)
- **Tray behavior** — Main window hides on close (not quit) via `WindowEvent::CloseRequested` interception
- **Reminder tick** — Runs on 60-second interval, checks if any schedule's remindAt time has passed, creates ReminderLog entries only once per schedule-hour combination
- **Popover positioning** — Popovers (time picker, reminder picker) are rendered at App Shell level with `position: fixed`. Trigger click captures `getBoundingClientRect()` into `DOMRect | null` state; popover uses `left: rect.left, top: rect.bottom + 4`. Never render inside a scrollable container — that causes overflow clipping.