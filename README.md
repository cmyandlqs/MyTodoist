# MyTodoist

A local-first Windows desktop todo and schedule app built with Tauri, React, and TypeScript.

## Overview

MyTodoist is a personal productivity tool for Windows. It focuses on two core objects:

- `Tasks`: lightweight personal todos for today and recurring routines
- `Schedules`: time-based events with reminders and calendar views

The app is designed for low-friction daily use: open fast, stay in the tray, store data locally, and keep reminders visible without turning into a heavyweight collaboration product.

## Platform Support

- **Currently supported:** Windows
- **Current installer formats:** `.exe` and `.msi`
- **Not supported yet:** macOS, Linux, mobile, web

## Features

- Today view for daily task execution
- Week view with time-grid schedule planning
- Month view for calendar overview
- Task create, edit, complete, delete
- Schedule create, edit, delete
- Recurring task support
- Multi-point schedule reminders
- Windows system notifications
- In-app reminder popup window
- Tray resident mode
- Auto-start setting
- Local-first data storage

## Tech Stack

- **Desktop shell:** Tauri 2
- **Frontend:** React 19 + TypeScript
- **Build tool:** Vite
- **Icons:** Lucide React
- **Storage:** local JSON file managed through Tauri commands

## Project Structure

```text
MyTodoist/
├─ app/                  # Tauri app workspace
│  ├─ src/               # React frontend
│  ├─ src-tauri/         # Rust / Tauri backend
│  └─ package.json
├─ 产品需求文档.md
├─ CHANGELOG.md
└─ README.md
```

## Getting Started

### Prerequisites

- Windows
- Node.js 18+
- Rust toolchain
- Tauri build prerequisites

### Install dependencies

```bash
cd app
npm install
```

### Run in development

```bash
npm run tauri dev
```

## Build

```bash
cd app
npm run tauri build
```

Build artifacts are generated under:

```text
app/src-tauri/target/release/bundle/
```

Typical Windows installers:

- `nsis/MyTodoist_0.1.0_x64-setup.exe`
- `msi/MyTodoist_0.1.0_x64_en-US.msi`

## Data Storage

User data is stored locally in:

```text
C:\Users\<YourUser>\AppData\Roaming\com.sikm.mytodoist\mytodoist-data.json
```

Notes:

- Production builds start with **empty data** on first launch
- Development mode may use mock data for easier UI iteration
- Reinstalling the app does not automatically remove existing user data

## Product Scope

MyTodoist is intentionally **not** trying to be:

- a team collaboration tool
- a cloud sync platform
- a project management suite
- a mobile / web multi-end system

The current goal is a clean, personal, Windows-first desktop planner.

## Current Status

This repository is an actively iterated prototype / early product build. Current work is focused on:

- UI and interaction refinement
- reminder stability
- tray / background behavior
- local-first desktop usability

## Documentation

- [产品需求文档](./产品需求文档.md)
- [开发计划文档](./开发计划文档.md)
- [CHANGELOG](./CHANGELOG.md)

## License

No license file has been added yet.
