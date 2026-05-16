import { useEffect, useMemo, useRef, useState } from "react";
import { emit, listen } from "@tauri-apps/api/event";
import { WebviewWindow, getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock3,
  FileText,
  MapPin,
  Plus,
  Repeat2,
  Settings,
  SquarePen,
  Trash2,
} from "lucide-react";
import { AppData, AppView, ReminderLog, Schedule, Task, TaskPriority, TaskRepeatRule } from "./types";
import {
  addDays,
  addMonths,
  formatFullDate,
  formatMonthLabel,
  formatWeekRange,
  monthGrid,
  sameMonth,
  todayKey,
  weekDays,
  weekdayLabel,
} from "./lib/date";
import {
  carryOverBadge,
  completedTasks,
  createSchedule,
  createTask,
  dueReminderLogs,
  monthSchedules,
  normalizeAppData,
  scheduleBlockHeight,
  scheduleBlockTop,
  todayTasks,
  weekSchedules,
} from "./lib/domain";
import { createEmptyAppData, createMockData } from "./lib/mock-data";
import { loadAppData, saveAppData, setCloseToTrayEnabled, showMainWindow, updateTrayState } from "./lib/storage";

type TaskFilter = "all" | "high" | "daily";

type ScheduleDraft = Partial<Schedule> & {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
};

function taskPriorityColor(priority: TaskPriority) {
  if (priority === "P1") return "var(--danger)";
  if (priority === "P2") return "var(--primary)";
  return "var(--muted)";
}

function scheduleColorClass(color: Schedule["color"]) {
  return `schedule-card--${color}`;
}

const REMINDER_OPTIONS = [
  { value: 0, label: "准时" },
  { value: 10, label: "提前 10 分钟" },
  { value: 30, label: "提前 30 分钟" },
  { value: 60, label: "提前 1 小时" },
  { value: 1440, label: "提前 1 天" },
];

function formatReminderLabel(minutes: number): string {
  if (minutes < 60) return `提前 ${minutes} 分钟`;
  if (minutes === 60) return "提前 1 小时";
  return `提前 ${Math.round(minutes / 1440)} 天`;
}

function formatScheduleReminderLabel(hours: number): string {
  if (hours >= 24) return `提前 ${hours / 24} 天`;
  return `提前 ${hours} 小时`;
}

const IMPORTANT_KEYWORDS = [
  "会议", "面试", "考试", "答辩", "汇报", "预约", "截止", "DDL",
  "deadline", "上课", "报名", "提交", "开会", "interview", "exam", "meeting",
];

function shouldSuggestReminder(title: string): boolean {
  const lower = title.toLowerCase();
  return IMPORTANT_KEYWORDS.some((kw) => lower.includes(kw.toLowerCase()));
}

function parseTimeInput(raw: string): string | null {
  const s = raw.trim().toLowerCase();

  // Strip "明早" / "明天" prefix (future: handle next-day)
  const inner = s.replace(/^(明早|明天)/, "").trim();

  // Pure HH or HH:MM
  const plain = inner.match(/^(\d{1,2}):(\d{2})$/);
  if (plain) {
    const h = parseInt(plain[1], 10);
    const m = parseInt(plain[2], 10);
    if (h > 23 || m > 59) return null;
    let hour = h;
    if (s.includes("下午") || s.includes("晚上") || s.includes("午后")) {
      if (hour < 12) hour += 12;
    }
    if (s.includes("中午") && hour < 12) {
      hour = 12;
    }
    return `${String(hour).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  // Just a number (hour only)
  const hourOnly = inner.match(/^(\d{1,2})$/);
  if (hourOnly) {
    let h = parseInt(hourOnly[1], 10);
    if (h > 23) return null;
    if (s.includes("下午") || s.includes("晚上") || s.includes("午后")) {
      if (h < 12) h += 12;
    }
    if (s.includes("中午") && h < 12) h = 12;
    return `${String(h).padStart(2, "0")}:00`;
  }

  // "下午3点" / "晚上8点" patterns
  const oopMatch = inner.match(/^下午(\d+)点(?::(\d+))?$/);
  if (oopMatch) {
    let h = parseInt(oopMatch[1], 10);
    const m = oopMatch[2] ? parseInt(oopMatch[2], 10) : 0;
    if (h < 12) h += 12;
    if (h > 23 || m > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  const nightMatch = inner.match(/^晚上(\d+)点(?::(\d+))?$/);
  if (nightMatch) {
    let h = parseInt(nightMatch[1], 10);
    const m = nightMatch[2] ? parseInt(nightMatch[2], 10) : 0;
    if (h < 12) h += 12;
    if (h > 23 || m > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  const noonMatch = inner.match(/^中午(\d+)点(?::(\d+))?$/);
  if (noonMatch) {
    const h = noonMatch[1] ? parseInt(noonMatch[1], 10) : 12;
    const m = noonMatch[2] ? parseInt(noonMatch[2], 10) : 0;
    if (h > 23 || m > 59) return null;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  return null;
}

const TIME_PICKER_OPTIONS = [
  { label: "上午 9:00", value: "09:00" },
  { label: "中午 12:00", value: "12:00" },
  { label: "下午 18:00", value: "18:00" },
  { label: "今晚 20:00", value: "20:00" },
  { label: "明早 9:00", value: "nextday:09:00" },
];

async function openReminderPopup(schedule: Schedule, log: ReminderLog) {
  const label = `reminder-${log.id}`;
  const existing = await WebviewWindow.getByLabel(label);
  if (existing) {
    await existing.show().catch(() => undefined);
    await existing.setFocus();
    return;
  }

  const params = new URLSearchParams({
    popup: "1",
    logId: log.id,
    scheduleId: schedule.id,
    title: schedule.title,
    reminderLabel: log.label,
    date: schedule.date,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    location: schedule.location ?? "",
    note: schedule.note ?? "",
  });

  let x = 1280;
  let y = 680;
  try {
    const mainWindow = await WebviewWindow.getByLabel("main");
    if (mainWindow) {
      const pos = await mainWindow.outerPosition();
      x = pos.x + 80;
      y = pos.y + 60;
    }
  } catch {
    // fallback to default position
  }

  new WebviewWindow(label, {
    url: `index.html?${params.toString()}`,
    title: "MyTodoist Reminder",
    width: 452,
    height: 318,
    resizable: false,
    minimizable: false,
    maximizable: false,
    closable: true,
    decorations: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    x,
    y,
  });
}

// Debug mode - enables console logs and debug panel
const DEBUG_MODAL = import.meta.env.DEV;

function App() {
  const popupMode = new URLSearchParams(window.location.search).get("popup") === "1";
  useEffect(() => {
    document.body.dataset.popup = popupMode ? "1" : "0";
    return () => {
      delete document.body.dataset.popup;
    };
  }, [popupMode]);

  if (popupMode) {
    return <ReminderPopupWindow />;
  }

  const [appData, setAppData] = useState<AppData | null>(null);
  const [activeView, setActiveView] = useState<AppView>("today");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<TaskFilter>("all");
  const [quickTaskTitle, setQuickTaskTitle] = useState("");
  const [weekAnchor, setWeekAnchor] = useState(todayKey());
  const [monthAnchor, setMonthAnchor] = useState(todayKey());
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleDraft | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [reminderPopoverOpen, setReminderPopoverOpen] = useState(false);
  const [timePopoverOpen, setTimePopoverOpen] = useState(false);
  const [reminderDismissed, setReminderDismissed] = useState<Set<string>>(new Set());
  const appDataRef = useRef<AppData | null>(null);
  const lastReminderCheckRef = useRef<Date | null>(null);
  appDataRef.current = appData;

  // Debug panel state
  const [debugPanelMinimized, setDebugPanelMinimized] = useState(true);
  const [debugPanelPosition, setDebugPanelPosition] = useState({ x: 20, y: 20 });
  const debugPanelRef = useRef<HTMLDivElement>(null);

  const today = todayKey();

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    const boot = async () => {
      const loaded = await loadAppData();
      const initialData = loaded ?? (import.meta.env.DEV ? createMockData() : createEmptyAppData());
      const normalized = normalizeAppData(initialData);
      const autostartState = await isEnabled().catch(() => false);
      normalized.settings.autostartEnabled = autostartState;
      lastReminderCheckRef.current = new Date();
      setAppData(normalized);
      setWeekAnchor(todayKey());
      setMonthAnchor(todayKey());
      setHydrated(true);
      await updateTrayState(normalized.reminderLogs.filter((log) => log.status === "pending").length);
    };

    boot().catch((err) => {
      console.error("Failed to boot app:", err);
    });

    let unlistenTray: (() => void) | undefined;
    let unlistenReminder: (() => void) | undefined;

    listen<{ view: AppView }>("tray-open-view", (event) => {
      setActiveView(event.payload.view);
    }).then((fn) => {
      unlistenTray = fn;
    });

    listen<{ logId: string; action: ReminderLog["status"]; scheduleId: string; date: string }>(
      "reminder-action",
      async (event) => {
        setAppData((current) => {
          if (!current) return current;
          return {
            ...current,
            reminderLogs: current.reminderLogs.map((log) =>
              log.id === event.payload.logId ? { ...log, status: event.payload.action } : log,
            ),
          };
        });

        if (event.payload.action === "opened") {
          setWeekAnchor(event.payload.date);
          setSelectedScheduleId(event.payload.scheduleId);
          setActiveView("week");
          await showMainWindow("week").catch(() => undefined);
        }
      },
    ).then((fn) => {
      unlistenReminder = fn;
    });

    unlisten = () => {
      unlistenTray?.();
      unlistenReminder?.();
    };

    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !appData) return;
    const timer = window.setTimeout(() => {
      void saveAppData(appDataRef.current!);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [appData, hydrated]);

  const pendingReminders = useMemo(
    () => appData?.reminderLogs.filter((log) => log.status === "pending") ?? [],
    [appData],
  );

  useEffect(() => {
    if (!appData) return;
    void updateTrayState(pendingReminders.length);
  }, [appData, pendingReminders.length]);

  useEffect(() => {
    if (!appData) return;

    const runReminderTick = async () => {
      const data = appDataRef.current;
      if (!data) return;
      const now = new Date();
      const previousCheck = lastReminderCheckRef.current ?? now;
      lastReminderCheckRef.current = now;
      const dueLogs = dueReminderLogs(data, previousCheck, now);
      if (!dueLogs.length) return;

      let permission = await isPermissionGranted().catch(() => false);
      if (!permission) {
        permission = (await requestPermission().catch(() => "denied")) === "granted";
      }

      setAppData((current) => {
        if (!current) return current;
        const appended = [...current.reminderLogs, ...dueLogs];
        return {
          ...current,
          reminderLogs: appended,
        };
      });

      if (permission) {
        for (const log of dueLogs) {
          const schedule = data.schedules.find((item) => item.id === log.scheduleId);
          if (!schedule) continue;
          void sendNotification({
            title: "MyTodoist",
            body: `${schedule.title} · ${log.label}`,
          });
          void openReminderPopup(schedule, log);
        }
      }
    };

    void runReminderTick();
    const timer = window.setInterval(() => {
      void runReminderTick();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [appData]);

  const tasks = appData?.tasks ?? [];
  const schedules = appData?.schedules ?? [];
  const days = weekDays(weekAnchor);
  const currentTodayTasks = useMemo(() => todayTasks(tasks, today, taskFilter), [tasks, today, taskFilter]);
  const doneTasks = useMemo(() => completedTasks(tasks), [tasks]);
  const currentWeekSchedules = useMemo(() => weekSchedules(schedules, days), [schedules, days]);
  const currentMonthGrid = useMemo(() => monthGrid(monthAnchor), [monthAnchor]);
  const currentMonthSchedules = useMemo(
    () => monthSchedules(schedules, currentMonthGrid),
    [schedules, currentMonthGrid],
  );

  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? currentTodayTasks[0] ?? null;
  const selectedSchedule = schedules.find((schedule) => schedule.id === selectedScheduleId) ?? null;

  useEffect(() => {
    if (!selectedTaskId) {
      if (currentTodayTasks[0]) setSelectedTaskId(currentTodayTasks[0].id);
      return;
    }
    const stillExists = currentTodayTasks.some((t) => t.id === selectedTaskId);
    if (!stillExists) setSelectedTaskId(currentTodayTasks[0]?.id ?? null);
  }, [currentTodayTasks, selectedTaskId]);

  useEffect(() => {
    setReminderPopoverOpen(false);
    setTimePopoverOpen(false);
  }, [selectedTaskId]);

  // Close time popover when clicking outside
  const timePopoverRef = useRef<HTMLDivElement>(null);
  const [timePopoverRect, setTimePopoverRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!timePopoverOpen) {
      setTimePopoverRect(null);
      return;
    }
    const timer = setTimeout(() => {
      const handler = (e: MouseEvent) => {
        const target = e.target as Node;
        if (
          timePopoverRef.current && !timePopoverRef.current.contains(target) &&
          target !== document.querySelector(".time-btn-trigger")
        ) {
          setTimePopoverOpen(false);
        }
      };
      document.addEventListener("mousedown", handler);
      return () => document.removeEventListener("mousedown", handler);
    }, 0);
    return () => clearTimeout(timer);
  }, [timePopoverOpen]);

  // Close reminder popover when clicking outside
  const reminderPopoverRef = useRef<HTMLDivElement>(null);
  const [reminderPopoverRect, setReminderPopoverRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!reminderPopoverOpen) {
      setReminderPopoverRect(null);
      return;
    }
    const timer = setTimeout(() => {
      const handler = (e: MouseEvent) => {
        const target = e.target as Node;
        if (
          reminderPopoverRef.current && !reminderPopoverRef.current.contains(target) &&
          target !== document.querySelector(".reminder-btn-trigger")
        ) {
          setReminderPopoverOpen(false);
        }
      };
      document.addEventListener("mousedown", handler);
      return () => document.removeEventListener("mousedown", handler);
    }, 0);
    return () => clearTimeout(timer);
  }, [reminderPopoverOpen]);

  function openTimePicker(e: React.MouseEvent<HTMLElement>) {
    e.stopPropagation();
    setTimePopoverRect(e.currentTarget.getBoundingClientRect());
    setTimePopoverOpen(true);
  }

  function openReminderPicker(e: React.MouseEvent<HTMLElement>) {
    e.stopPropagation();
    setReminderPopoverRect(e.currentTarget.getBoundingClientRect());
    setReminderPopoverOpen(true);
  }

  function applyQuickTimeOption(task: Task, value: string) {
    if (value.startsWith("nextday:")) {
      updateTask(task.id, {
        displayDate: addDays(task.displayDate, 1),
        time: value.replace("nextday:", ""),
      });
      return;
    }

    updateTask(task.id, { time: value });
  }

  useEffect(() => {
    const isVisibleInCurrentWeek = currentWeekSchedules.some((schedule) => schedule.id === selectedScheduleId);
    if (!isVisibleInCurrentWeek) {
      setSelectedScheduleId(null);
    }
  }, [currentWeekSchedules, selectedScheduleId]);

  function patchAppData(mutator: (current: AppData) => AppData) {
    setAppData((current) => (current ? mutator(current) : current));
  }

  function addQuickTask() {
    const title = quickTaskTitle.trim();
    if (!title) return;
    const task = createTask({
      title,
      date: today,
    });
    patchAppData((current) => ({
      ...current,
      tasks: [task, ...current.tasks],
    }));
    setQuickTaskTitle("");
    setSelectedTaskId(task.id);
  }

  function toggleTask(taskId: string) {
    patchAppData((current) => ({
      ...current,
      tasks: current.tasks.map((task) => {
        if (task.id !== taskId) return task;
        const done = task.status !== "done";
        return {
          ...task,
          status: done ? "done" : "todo",
          completedAt: done ? new Date().toISOString() : undefined,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  }

  function updateTask(taskId: string, updates: Partial<Task>) {
    patchAppData((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : task,
      ),
    }));
  }

  function deleteTask(taskId: string) {
    patchAppData((current) => ({
      ...current,
      tasks: current.tasks.filter((task) => task.id !== taskId),
    }));
    setSelectedTaskId(null);
  }

  function pushTaskToTomorrow(taskId: string) {
    patchAppData((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              displayDate: addDays(today, 1),
              updatedAt: new Date().toISOString(),
            }
          : task,
      ),
    }));
  }

  function updateSchedule(scheduleId: string, updates: Partial<Schedule>) {
    patchAppData((current) => ({
      ...current,
      schedules: current.schedules.map((schedule) =>
        schedule.id === scheduleId
          ? {
              ...schedule,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : schedule,
      ),
    }));
  }

  function deleteSchedule(scheduleId: string) {
    patchAppData((current) => ({
      ...current,
      schedules: current.schedules.filter((schedule) => schedule.id !== scheduleId),
      reminderLogs: current.reminderLogs.filter((log) => log.scheduleId !== scheduleId),
    }));
    setSelectedScheduleId(null);
  }

  function saveScheduleDraft() {
    if (!scheduleDraft?.title.trim() || !scheduleDraft.date || !scheduleDraft.startTime || !scheduleDraft.endTime) return;

    if (DEBUG_MODAL) {
      console.group("[EventCreate] saveScheduleDraft called");
      console.log("scheduleDraft:", scheduleDraft);
      console.trace("saveScheduleDraft stack");
      console.groupEnd();
    }

    if (scheduleDraft.id) {
      // Updating existing schedule
      if (DEBUG_MODAL) console.log("[EventCreate] Updating existing schedule:", scheduleDraft.id);
      updateSchedule(scheduleDraft.id, scheduleDraft);
      setSelectedScheduleId(scheduleDraft.id);
    } else {
      // Creating new schedule
      if (DEBUG_MODAL) console.log("[EventCreate] Creating new schedule");
      const schedule = createSchedule({
        ...scheduleDraft,
        reminderRules: scheduleDraft.reminderRules ?? appData?.settings.defaultReminderRules ?? [24, 6, 1],
      });
      if (DEBUG_MODAL) {
        console.log("[EventCreate] New schedule created:", schedule);
        console.log("[EventCreate] Calling patchAppData to add schedule");
      }
      patchAppData((current) => ({
        ...current,
        schedules: [...current.schedules, schedule],
      }));
      if (DEBUG_MODAL) console.log("[EventCreate] Setting selectedScheduleId to:", schedule.id);
      setSelectedScheduleId(schedule.id);
      if (DEBUG_MODAL) console.log("[EventCreate] Calling setScheduleDraft(null) to close drawer");
    }
    setScheduleDraft(null);
    if (DEBUG_MODAL) {
      console.log("[EventCreate] saveScheduleDraft completed");
      console.groupEnd();
    }
  }

  function closeWeekDetail() {
    setScheduleDraft(null);
    setSelectedScheduleId(null);
  }

  async function handleAutostartToggle(enabled: boolean) {
    if (enabled) {
      await enable();
    } else {
      await disable();
    }
    patchAppData((current) => ({
      ...current,
      settings: {
        ...current.settings,
        autostartEnabled: enabled,
      },
    }));
  }

  async function handleCloseToTrayToggle(enabled: boolean) {
    try {
      await setCloseToTrayEnabled(enabled);
      patchAppData((current) => ({
        ...current,
        settings: {
          ...current.settings,
          closeToTray: enabled,
        },
      }));
    } catch (error) {
      console.error("Failed to update close-to-tray setting:", error);
    }
  }

  function dismissReminder(logId: string, status: ReminderLog["status"]) {
    patchAppData((current) => ({
      ...current,
      reminderLogs: current.reminderLogs.map((log) => (log.id === logId ? { ...log, status } : log)),
    }));
  }

  function selectReminder(log: ReminderLog) {
    const schedule = schedules.find((item) => item.id === log.scheduleId);
    if (!schedule) return;
    setActiveView("week");
    setWeekAnchor(schedule.date);
    setSelectedScheduleId(schedule.id);
    dismissReminder(log.id, "opened");
  }

  if (!appData) {
    return <div className="loading-screen">正在加载 MyTodoist...</div>;
  }

  const completionCount = tasks.filter((task) => task.displayDate === today && task.status === "done").length;
  const todayTaskCount = tasks.filter((task) => task.displayDate === today).length;
  const completionRate = todayTaskCount ? Math.round((completionCount / todayTaskCount) * 100) : 0;

  return (
    <div className="app-shell">
      <aside className="nav-sidebar">
        <div className="brand-block">
          <div className="brand-mark">◎</div>
          <div className="brand-name">MyTodoist</div>
        </div>

        <nav className="primary-nav">
          {[
            { key: "today", label: "今天", icon: Calendar },
            { key: "week", label: "周视图", icon: Calendar },
            { key: "month", label: "月视图", icon: Calendar },
            { key: "completed", label: "已完成", icon: CheckCircle2 },
            { key: "settings", label: "设置", icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                className={`nav-item ${activeView === item.key ? "nav-item--active" : ""}`}
                onClick={() => setActiveView(item.key as AppView)}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="focus-card">
          <div className="focus-card__meta">专注时间</div>
          <div className="focus-card__time">25 分钟</div>
        </div>
      </aside>

      <main className="main-shell">
        {activeView === "today" && (
          <>
            <section className="today-view">
              <header className="today-header">
                <div className="today-header__left">
                  <h1>今天</h1>
                  <div className="today-header__date">{formatFullDate(today)}</div>
                  <div className="progress-meta">
                    <span>已完成 {completionCount} / {todayTaskCount}</span>
                    <span>今日完成率 {completionRate}%</span>
                  </div>
                  <div className="progress-bar">
                    <span style={{ width: `${completionRate}%` }} />
                  </div>
                </div>
              </header>

              <div className="quick-add">
                <Plus size={18} className="quick-add__icon" />
                <input
                  value={quickTaskTitle}
                  onChange={(event) => setQuickTaskTitle(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addQuickTask();
                  }}
                  placeholder="添加任务，按 Enter 快速创建"
                />
                <Calendar size={18} />
              </div>

              <div className="section-header">
                <div className="section-title">
                  <span>今天的任务</span>
                  <span className="count-chip">{currentTodayTasks.length}</span>
                </div>
                <div className="task-filters">
                  {[
                    { key: "all", label: "全部" },
                    { key: "high", label: "高优先级" },
                    { key: "daily", label: "每日任务" },
                  ].map((filter) => (
                    <button
                      key={filter.key}
                      className={`task-filter ${taskFilter === filter.key ? "task-filter--active" : ""}`}
                      onClick={() => setTaskFilter(filter.key as TaskFilter)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="task-list">
                {currentTodayTasks.map((task) => {
                  const carryLabel = carryOverBadge(task, today);
                  return (
                    <button
                      key={task.id}
                      className={`task-row ${selectedTask?.id === task.id ? "task-row--selected" : ""} ${
                        task.status === "done" ? "task-row--done" : ""
                      }`}
                      onClick={() => setSelectedTaskId(task.id)}
                    >
                      <span
                        className={`task-toggle ${task.status === "done" ? "task-toggle--done" : ""}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleTask(task.id);
                        }}
                      >
                        {task.status === "done" ? <Check size={15} /> : null}
                      </span>
                      <span className="task-main">
                        <span className="task-title">{task.title}</span>
                        <span className="task-tags">
                          {task.time && (
                            <span className="task-tag task-tag--time">
                              <Clock3 size={10} />
                              {task.time}
                            </span>
                          )}
                          {task.repeatRule !== "none" && (
                            <span className="task-tag task-tag--repeat">
                              <Repeat2 size={10} />
                              {task.repeatRule === "daily" ? "每日" : task.repeatRule === "weekday" ? "工作日" : "重复"}
                            </span>
                          )}
                          {carryLabel && <span className="task-tag task-tag--carry">{carryLabel}</span>}
                          {task.reminder != null && (
                            <span className="task-tag task-tag--reminder">
                              <Bell size={10} />
                              {formatReminderLabel(task.reminder)}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="task-meta">
                        <span className="priority-dot" style={{ backgroundColor: taskPriorityColor(task.priority) }} />
                        <span>{task.priority}</span>
                      </span>
                    </button>
                  );
                })}
                <div className="list-footer">已显示全部任务</div>
              </div>
            </section>

            <aside className="detail-panel">
              {selectedTask ? (
                <>
                  <div className="detail-panel__title-row">
                    <label className="detail-checkbox">
                      <input
                        type="checkbox"
                        checked={selectedTask.status === "done"}
                        onChange={() => toggleTask(selectedTask.id)}
                      />
                      <span />
                    </label>
                    <input
                      className="detail-title-input"
                      value={selectedTask.title}
                      onChange={(event) => updateTask(selectedTask.id, { title: event.currentTarget.value })}
                    />
                  </div>

                  <div className={`priority-badge priority-badge--${selectedTask.priority.toLowerCase()}`}>{selectedTask.priority} 重要</div>

                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="detail-label"><CheckCircle2 size={16} />状态</span>
                      <span className="status-pill">{selectedTask.status === "done" ? "已完成" : "进行中"}</span>
                    </div>
                    <div className="detail-item detail-item--time">
                      <span className="detail-label"><Clock3 size={16} />时间</span>
                      {selectedTask.time == null ? (
                        <button type="button" className="time-none-btn" onClick={(e) => openTimePicker(e)}>
                          无
                        </button>
                      ) : (
                        <span className="time-value">
                          <button type="button" className="time-value__text" onClick={(e) => openTimePicker(e)}>
                            {selectedTask.time}
                          </button>
                          <button className="time-clear-btn" onClick={(e) => {
                            e.stopPropagation();
                            updateTask(selectedTask.id, { time: undefined, reminder: null });
                          }} aria-label="清除时间">
                            ×
                          </button>
                        </span>
                      )}
                    </div>
                    <div className="detail-item">
                      <span className="detail-label"><Repeat2 size={16} />重复</span>
                      <select
                        value={selectedTask.repeatRule}
                        onChange={(event) =>
                          updateTask(selectedTask.id, {
                            repeatRule: event.currentTarget.value as TaskRepeatRule,
                            isDailyRefresh: event.currentTarget.value !== "none",
                          })
                        }
                      >
                        <option value="none">不重复</option>
                        <option value="daily">每天</option>
                        <option value="weekday">工作日</option>
                        <option value="weekly">每周</option>
                        <option value="monthly">每月</option>
                      </select>
                    </div>
                    <div className="detail-item detail-item--reminder">
                      <span className="detail-label"><Bell size={16} />提醒</span>
                      {selectedTask.reminder == null ? (
                        <button type="button" className="reminder-none-btn" onClick={(e) => {
                          e.stopPropagation();
                          if (selectedTask.time == null) {
                            openTimePicker(e);
                          } else {
                            openReminderPicker(e);
                          }
                        }}>
                          无
                        </button>
                      ) : (
                        <span className="reminder-value">
                          <button type="button" className="reminder-value__text" onClick={(e) => openReminderPicker(e)}>
                            {formatReminderLabel(selectedTask.reminder)}
                          </button>
                          <button className="reminder-clear-btn" onClick={(e) => { e.stopPropagation(); updateTask(selectedTask.id, { reminder: null }); }} aria-label="清除提醒">
                            ×
                          </button>
                        </span>
                      )}
                    </div>
                    {selectedTask.reminder == null && !reminderDismissed.has(selectedTask.id) && shouldSuggestReminder(selectedTask.title) && selectedTask.time != null && (
                      <div className="reminder-suggestion">
                        <span className="reminder-suggestion__text">这看起来像重要事项，要添加提醒吗？</span>
                        <div className="reminder-suggestion__btns">
                          <button className="reminder-suggestion__btn" onClick={() => updateTask(selectedTask.id, { reminder: 10 })}>提前 10 分钟</button>
                          <button className="reminder-suggestion__btn" onClick={() => updateTask(selectedTask.id, { reminder: 60 })}>提前 1 小时</button>
                          <button className="reminder-suggestion__btn reminder-suggestion__btn--muted" onClick={() => { setReminderDismissed((prev) => new Set([...prev, selectedTask.id])); }}>不提醒</button>
                        </div>
                      </div>
                    )}
                    {selectedTask.reminder == null && !reminderDismissed.has(selectedTask.id) && (selectedTask.priority === "P1" || selectedTask.priority === "P2") && !shouldSuggestReminder(selectedTask.title) && selectedTask.time != null && (
                      <div className="reminder-suggestion reminder-suggestion--muted">
                        <span className="reminder-suggestion__text">重要任务可添加提醒</span>
                        <div className="reminder-suggestion__btns">
                          <button className="reminder-suggestion__btn" onClick={() => updateTask(selectedTask.id, { reminder: 10 })}>提前 10 分钟</button>
                          <button className="reminder-suggestion__btn reminder-suggestion__btn--muted" onClick={() => { setReminderDismissed((prev) => new Set([...prev, selectedTask.id])); }}>不用</button>
                        </div>
                      </div>
                    )}
                    {selectedTask.reminder == null && !reminderDismissed.has(selectedTask.id) && (shouldSuggestReminder(selectedTask.title) || selectedTask.priority === "P1" || selectedTask.priority === "P2") && selectedTask.time == null && (
                      <div className="reminder-suggestion reminder-suggestion--muted">
                        <span className="reminder-suggestion__text">要添加提醒，请先设置时间</span>
                        <div className="reminder-suggestion__btns">
                          <button type="button" className="reminder-suggestion__btn" onClick={(e) => { e.stopPropagation(); openTimePicker(e); }}>设置时间</button>
                          <button className="reminder-suggestion__btn reminder-suggestion__btn--muted" onClick={() => { setReminderDismissed((prev) => new Set([...prev, selectedTask.id])); }}>不用</button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="detail-note">
                    <div className="detail-note__title"><FileText size={16} />备注</div>
                    <textarea
                      value={selectedTask.note ?? ""}
                      onChange={(event) => updateTask(selectedTask.id, { note: event.currentTarget.value })}
                      placeholder="为任务补充说明..."
                    />
                  </div>

                  <div className="detail-actions">
                    <button className="primary-action" onClick={() => toggleTask(selectedTask.id)}>
                      <Check size={16} /> 完成
                    </button>
                    <button className="ghost-action" onClick={() => pushTaskToTomorrow(selectedTask.id)}>
                      <Calendar size={16} /> 推迟到明天
                    </button>
                    <button className="ghost-action">
                      <SquarePen size={16} /> 编辑
                    </button>
                    <button className="danger-action" onClick={() => deleteTask(selectedTask.id)}>
                      <Trash2 size={16} /> 删除任务
                    </button>
                  </div>

                  <div className="detail-footer">创建于 {selectedTask.createdAt.slice(0, 16).replace("T", " ")}</div>
                </>
              ) : (
                <div className="empty-side">选择一个任务查看详情</div>
              )}
            </aside>
          </>
        )}

        {activeView === "week" && (
          <section className="week-view">
            <aside className="planner-sidebar">
              <div className="mini-calendar">
                <div className="mini-calendar__header">
                  <span>{formatMonthLabel(weekAnchor)}</span>
                  <div className="mini-calendar__actions">
                    <button className="icon-button" onClick={() => setMonthAnchor(addDays(monthAnchor, -30))}>
                      <ChevronLeft size={16} />
                    </button>
                    <button className="icon-button" onClick={() => setMonthAnchor(addDays(monthAnchor, 30))}>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
                <div className="mini-calendar__weekdays">
                  {["日", "一", "二", "三", "四", "五", "六"].map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </div>
                <div className="mini-calendar__grid">
                  {monthGrid(weekAnchor).map((dateKey) => (
                    <button
                      key={dateKey}
                      className={`mini-calendar__cell ${sameMonth(dateKey, weekAnchor) ? "" : "is-muted"} ${
                        dateKey === today ? "is-today" : ""
                      }`}
                      onClick={() => {
                        setWeekAnchor(dateKey);
                        setMonthAnchor(dateKey);
                      }}
                    >
                      {new Date(dateKey).getDate()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="quick-card">
                <div className="quick-card__title">
                  <span>快速创建</span>
                  <Plus size={16} />
                </div>
                <input
                  placeholder="添加任务或日程..."
                  value={scheduleDraft?.title ?? ""}
                  onChange={(event) =>
                    setScheduleDraft((current) => ({
                      title: event.currentTarget.value,
                      date: current?.date ?? today,
                      startTime: current?.startTime ?? "12:00",
                      endTime: current?.endTime ?? "13:00",
                      color: current?.color ?? "blue",
                    }))
                  }
                />
                <div className="quick-card__actions">
                  <button
                    className="ghost-action"
                    onClick={() =>
                      patchAppData((current) => ({
                        ...current,
                        tasks: [
                          createTask({
                            title: scheduleDraft?.title || "新任务",
                            date: today,
                          }),
                          ...current.tasks,
                        ],
                      }))
                    }
                  >
                    任务
                  </button>
                  <button
                    className="ghost-action"
                    onClick={() =>
                      setScheduleDraft((current) => ({
                        title: current?.title || "新日程",
                        date: current?.date ?? today,
                        startTime: current?.startTime ?? "12:00",
                        endTime: current?.endTime ?? "13:00",
                        color: current?.color ?? "blue",
                      }))
                    }
                  >
                    日程
                  </button>
                </div>
              </div>

              <div className="sidebar-group">
                <div className="sidebar-group__title">待确认</div>
                {tasks
                  .filter((task) => task.status === "todo")
                  .slice(0, 2)
                  .map((task) => (
                    <div key={task.id} className="sidebar-task">
                      <Circle size={16} />
                      <span>{task.title}</span>
                    </div>
                  ))}
              </div>

              <div className="sidebar-group">
                <div className="sidebar-group__title">本周重点</div>
                {tasks.slice(0, 4).map((task) => (
                  <div key={task.id} className="sidebar-task">
                    {task.status === "done" ? <Check size={16} /> : <Circle size={16} />}
                    <span>{task.title}</span>
                  </div>
                ))}
              </div>
            </aside>

            <div className="planner-main">
              <header className="planner-header">
                <div className="planner-header__nav">
                  <button className="icon-button" onClick={() => setWeekAnchor(addDays(weekAnchor, -7))}>
                    <ChevronLeft size={16} />
                  </button>
                  <button className="today-jump" onClick={() => setWeekAnchor(today)}>
                    今天
                  </button>
                  <button className="icon-button" onClick={() => setWeekAnchor(addDays(weekAnchor, 7))}>
                    <ChevronRight size={16} />
                  </button>
                </div>
                <h2>{formatWeekRange(weekAnchor)}</h2>
                <div className="view-switch">
                  {(["today", "week", "month"] as AppView[]).map((view) => (
                    <button
                      key={view}
                      className={activeView === view ? "is-active" : ""}
                      onClick={() => setActiveView(view)}
                    >
                      {view === "today" ? "日" : view === "week" ? "周" : "月"}
                    </button>
                  ))}
                </div>
              </header>

              <div className="week-grid-shell">
                <div className="week-grid__header">
                  <div className="week-grid__timezone">GMT+8</div>
                  {days.map((day) => {
                    const dayAllDaySchedules = currentWeekSchedules.filter(
                      (schedule) => schedule.date === day && schedule.allDay,
                    );
                    const firstAllDay = dayAllDaySchedules[0] ?? null;
                    return (
                      <div key={day} className={`week-grid__day ${day === today ? "is-today" : ""}`}>
                        <span>{weekdayLabel(day)}</span>
                        <strong>{day.slice(5).replace("-", "/")}</strong>
                        {firstAllDay ? (
                          <button
                            className={`week-grid__all-day-pill week-grid__all-day-pill--${firstAllDay.color}`}
                            onClick={() => {
                              setSelectedScheduleId(firstAllDay.id);
                              setScheduleDraft(null);
                            }}
                          >
                            <span>{firstAllDay.title}</span>
                            {dayAllDaySchedules.length > 1 ? <span>+{dayAllDaySchedules.length - 1}</span> : null}
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="week-grid">
                  <div className="week-grid__hours">
                    {Array.from({ length: 17 }, (_, index) => (
                      <span key={index}>{String(index + 6).padStart(2, "0")}:00</span>
                    ))}
                  </div>

                  <div className="week-grid__columns">
                    {days.map((day) => {
                      const daySchedules = currentWeekSchedules.filter(
                        (schedule) => schedule.date === day && !schedule.allDay,
                      );
                      return (
                        <div
                          key={day}
                          className="week-grid__column"
                          role="button"
                          tabIndex={0}
                          aria-label={`${weekdayLabel(day)} ${day} 日程列，点击创建日程`}
                          onClick={() =>
                            setScheduleDraft({
                              title: "新日程",
                              date: day,
                              startTime: "12:00",
                              endTime: "13:00",
                              color: "blue",
                              reminderRules: appData.settings.defaultReminderRules,
                            })
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setScheduleDraft({
                                title: "新日程",
                                date: day,
                                startTime: "12:00",
                                endTime: "13:00",
                                color: "blue",
                                reminderRules: appData.settings.defaultReminderRules,
                              });
                            }
                          }}
                        >
                          {Array.from({ length: 16 }, (_, hourIndex) => (
                            <span key={hourIndex} className="week-grid__slot" />
                          ))}

                          {daySchedules.map((schedule) => (
                            <div
                              key={schedule.id}
                              className={`schedule-card ${scheduleColorClass(schedule.color)}`}
                              role="button"
                              tabIndex={0}
                              aria-label={`${schedule.title}，${schedule.startTime} 到 ${schedule.endTime}`}
                              style={{
                                top: `${scheduleBlockTop(schedule.startTime)}%`,
                                height: `${scheduleBlockHeight(schedule.startTime, schedule.endTime)}%`,
                              }}
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedScheduleId((current) => (current === schedule.id ? null : schedule.id));
                                setScheduleDraft(null);
                              }}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  setSelectedScheduleId((current) => (current === schedule.id ? null : schedule.id));
                                  setScheduleDraft(null);
                                }
                              }}
                            >
                              <div className="schedule-card__time">{schedule.startTime} - {schedule.endTime}</div>
                              <strong className="schedule-card__title">{schedule.title}</strong>
                            </div>
                          ))}

                          {daySchedules.length === 0 && (
                            <div className="week-grid__add-btn">
                              <Plus size={12} />
                              <span>创建</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className={`week-drawer-overlay ${scheduleDraft || selectedSchedule ? "is-open" : ""}`}>
              <div className="week-drawer-backdrop" onClick={closeWeekDetail} />
              <div className={`week-drawer ${scheduleDraft || selectedSchedule ? "" : "is-closing"}`}>
                {scheduleDraft ? (
                  <>
                    <div className="week-drawer__header">
                      <h3>{scheduleDraft.id ? "编辑日程" : "创建日程"}</h3>
                      <button className="icon-button" onClick={closeWeekDetail} aria-label="关闭">
                        <Plus size={16} style={{ transform: "rotate(45deg)" }} />
                      </button>
                    </div>
                    <div className="week-drawer__grid">
                      <div className="detail-item detail-item--column">
                        <label className="detail-label">标题</label>
                        <input
                          value={scheduleDraft.title}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, title: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">日期</span>
                        <input
                          value={scheduleDraft.date}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, date: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">开始</span>
                        <input
                          value={scheduleDraft.startTime}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, startTime: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                      <div className="detail-item">
                        <span className="detail-label">结束</span>
                        <input
                          value={scheduleDraft.endTime}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, endTime: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                      <div className="detail-item detail-item--column">
                        <span className="detail-label">地点</span>
                        <input
                          value={scheduleDraft.location ?? ""}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, location: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                      <div className="detail-item detail-item--column">
                        <span className="detail-label">备注</span>
                        <textarea
                          value={scheduleDraft.note ?? ""}
                          onChange={(event) =>
                            setScheduleDraft((current) => current ? { ...current, note: event.currentTarget.value } : current)
                          }
                        />
                      </div>
                    </div>
                    <div className="week-drawer__actions">
                      <button className="primary-action" onClick={saveScheduleDraft}>
                        <Check size={15} /> 保存
                      </button>
                      <button className="ghost-action" onClick={closeWeekDetail}>取消</button>
                    </div>
                  </>
                ) : selectedSchedule ? (
                  <>
                    <div className="week-drawer__header">
                      <h3>{selectedSchedule.title}</h3>
                      <button className="icon-button" onClick={closeWeekDetail} aria-label="关闭">
                        <Plus size={16} style={{ transform: "rotate(45deg)" }} />
                      </button>
                    </div>
                    <div className={`priority-badge priority-badge--${selectedSchedule.color}`}>
                      {selectedSchedule.color === "red" ? "重要日程" : "普通日程"}
                    </div>
                    <div className="detail-grid">
                      <div className="detail-item">
                        <span className="detail-label"><Calendar size={14} />日期</span>
                        <span style={{ fontSize: 13, color: "var(--text-primary)" }}>{selectedSchedule.date}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label"><Clock3 size={14} />时间</span>
                        <span style={{ fontSize: 13, color: "var(--text-primary)" }}>{selectedSchedule.startTime} – {selectedSchedule.endTime}</span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label"><Bell size={14} />提醒</span>
                        <span style={{ fontSize: 13, color: "var(--text-primary)" }}>
                          {selectedSchedule.reminderRules.map((rule) => formatScheduleReminderLabel(rule)).join(" / ")}
                        </span>
                      </div>
                      <div className="detail-item">
                        <span className="detail-label"><MapPin size={14} />地点</span>
                        <span style={{ fontSize: 13, color: "var(--text-primary)" }}>{selectedSchedule.location || "未设置"}</span>
                      </div>
                    </div>
                    <div className="detail-note">
                      <div className="detail-note__title"><FileText size={14} />备注</div>
                      <textarea
                        value={selectedSchedule.note ?? ""}
                        onChange={(event) => updateSchedule(selectedSchedule.id, { note: event.currentTarget.value })}
                      />
                    </div>
                    <div className="week-drawer__actions">
                      <button className="primary-action" onClick={() => setScheduleDraft(selectedSchedule)}>
                        <SquarePen size={15} /> 编辑
                      </button>
                      <button className="danger-action" onClick={() => deleteSchedule(selectedSchedule.id)}>
                        <Trash2 size={15} /> 删除
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </section>
        )}

        {activeView === "month" && (
          <section className="month-view">
            <header className="planner-header">
              <div className="planner-header__nav">
                <button className="icon-button" onClick={() => setMonthAnchor(addMonths(monthAnchor, -1))}>
                  <ChevronLeft size={16} />
                </button>
                <h2>{formatMonthLabel(monthAnchor)}</h2>
                <button className="icon-button" onClick={() => setMonthAnchor(addMonths(monthAnchor, 1))}>
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="view-switch">
                {(["today", "week", "month"] as AppView[]).map((view) => (
                  <button
                    key={view}
                    className={activeView === view ? "is-active" : ""}
                    onClick={() => setActiveView(view)}
                  >
                    {view === "today" ? "日" : view === "week" ? "周" : "月"}
                  </button>
                ))}
              </div>
            </header>

            <div className="month-grid">
              {["日", "一", "二", "三", "四", "五", "六"].map((label) => (
                <div key={label} className="month-grid__weekday">{label}</div>
              ))}

              {currentMonthGrid.map((dateKey) => {
                const items = currentMonthSchedules.filter((schedule) => schedule.date === dateKey);
                return (
                  <button
                    key={dateKey}
                    className={`month-grid__cell ${sameMonth(dateKey, monthAnchor) ? "" : "is-muted"} ${
                      dateKey === today ? "is-today" : ""
                    }`}
                    onClick={() => {
                      setWeekAnchor(dateKey);
                      setActiveView("week");
                    }}
                  >
                    <div className="month-grid__date">{new Date(dateKey).getDate()}</div>
                    <div className="month-grid__items">
                      {items.slice(0, 3).map((schedule) => (
                        <div key={schedule.id} className={`month-grid__item ${scheduleColorClass(schedule.color)}`}>
                          {schedule.title}
                        </div>
                      ))}
                      {items.length > 3 ? <div className="month-grid__more">+{items.length - 3}</div> : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {activeView === "completed" && (
          <section className="list-view">
            <div className="list-view__header">
              <h1>已完成</h1>
              <span>{doneTasks.length} 项</span>
            </div>
            <div className="task-list">
              {doneTasks.map((task) => (
                <div key={task.id} className="task-row task-row--done">
                  <span className="task-toggle task-toggle--done"><Check size={15} /></span>
                  <span className="task-main">
                    <span className="task-title">{task.title}</span>
                    <span className="task-tags">
                      <span className="task-tag">{task.displayDate}</span>
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeView === "settings" && (
          <section className="settings-view">
            <div className="settings-view__header">
              <h1>设置</h1>
              <span className="settings-badge">本地桌面应用</span>
            </div>

            <div className="settings-list">
              <div className="settings-row">
                <div className="settings-row__text">
                  <h3>开机自启</h3>
                  <p>登录 Windows 后自动启动 MyTodoist。</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={appData.settings.autostartEnabled}
                    onChange={(event) => {
                      void handleAutostartToggle(event.currentTarget.checked);
                    }}
                  />
                  <span />
                </label>
              </div>

              <div className="settings-row">
                <div className="settings-row__text">
                  <h3>关闭窗口最小化到托盘</h3>
                  <p>关闭主窗口时保留后台提醒和托盘入口。</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={appData.settings.closeToTray}
                    onChange={(event) => {
                      void handleCloseToTrayToggle(event.currentTarget.checked);
                    }}
                  />
                  <span />
                </label>
              </div>

              <div className="settings-row settings-row--column">
                <div className="settings-row__text">
                  <h3>提醒策略</h3>
                  <p>普通任务默认不提醒，仅在重要事项中推荐添加提醒。日程保留默认提醒规则。</p>
                </div>
                <div className="preset-row">
                  {[24, 6, 1].map((value) => (
                    <label key={value} className="checkbox-chip">
                      <input
                        type="checkbox"
                        checked={appData.settings.defaultReminderRules.includes(value)}
                        onChange={(event) => {
                          patchAppData((current) => {
                            const nextRules = event.currentTarget.checked
                              ? [...current.settings.defaultReminderRules, value]
                              : current.settings.defaultReminderRules.filter((item) => item !== value);
                            return {
                              ...current,
                              settings: {
                                ...current.settings,
                                defaultReminderRules: nextRules.sort((a, b) => b - a),
                              },
                            };
                          });
                        }}
                      />
                      <span>{value === 24 ? "24 小时前" : `${value} 小时前`}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <div className="reminder-stack">
        {pendingReminders.slice(0, 3).map((log) => {
          const schedule = schedules.find((item) => item.id === log.scheduleId);
          if (!schedule) return null;
          return (
            <div key={log.id} className="reminder-card">
              <div className="reminder-card__header">
                <div className="reminder-brand">
                  <div className="reminder-brand__dot">✓</div>
                  <span>MyTodoist</span>
                </div>
                <button className="icon-button" onClick={() => dismissReminder(log.id, "dismissed")}>
                  <Plus size={16} style={{ transform: "rotate(45deg)" }} />
                </button>
              </div>
              <div className="reminder-card__body">
                <div className="reminder-accent" />
                <div>
                  <h4>{schedule.title}</h4>
                  <div className="reminder-meta"><Calendar size={16} /> {schedule.date} {weekdayLabel(schedule.date)}</div>
                  <div className="reminder-meta"><Clock3 size={16} /> {schedule.startTime} - {schedule.endTime}</div>
                  <div className="reminder-label">{log.label}</div>
                  {schedule.location ? <div className="reminder-meta"><MapPin size={16} /> {schedule.location}</div> : null}
                  {schedule.note ? <div className="reminder-meta"><FileText size={16} /> {schedule.note}</div> : null}
                </div>
              </div>
              <div className="reminder-actions">
                <button className="dark-action" onClick={() => selectReminder(log)}>查看详情</button>
                <button className="ghost-action" onClick={() => dismissReminder(log.id, "dismissed")}>关闭</button>
              </div>
            </div>
          );
        })}
      </div>

      {timePopoverOpen && timePopoverRect && (
        <div
          className="time-popover"
          ref={timePopoverRef}
          style={{
            position: "fixed",
            left: timePopoverRect.left,
            top: timePopoverRect.bottom + 4,
          }}
        >
          <div className="time-popover__title">设置时间</div>
          <div className="time-popover__quick">
            {TIME_PICKER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                className="time-popover__option"
                onClick={() => {
                  applyQuickTimeOption(selectedTask, opt.value);
                  setTimePopoverOpen(false);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="time-popover__custom">
            <input
              className="time-popover__input"
              autoFocus
              placeholder="输入时间，如 09:00 / 下午3点"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const raw = (e.currentTarget as HTMLInputElement).value;
                  const parsed = parseTimeInput(raw);
                  if (parsed) {
                    updateTask(selectedTask.id, { time: parsed });
                    setTimePopoverOpen(false);
                  }
                }
              }}
            />
          </div>
        </div>
      )}

      {reminderPopoverOpen && reminderPopoverRect && (
        <div
          className="reminder-popover"
          ref={reminderPopoverRef}
          style={{
            position: "fixed",
            left: reminderPopoverRect.left,
            top: reminderPopoverRect.bottom + 4,
          }}
        >
          <div className="reminder-popover__title">添加提醒</div>
          {REMINDER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              className={`reminder-popover__option ${selectedTask.reminder === opt.value ? "is-active" : ""}`}
              onClick={() => {
                updateTask(selectedTask.id, { reminder: opt.value });
                setReminderPopoverOpen(false);
              }}
            >
              {opt.label}
            </button>
          ))}
          {selectedTask.reminder != null && (
            <button
              className="reminder-popover__clear"
              onClick={() => {
                updateTask(selectedTask.id, { reminder: null });
                setReminderPopoverOpen(false);
              }}
            >
              清除提醒
            </button>
          )}
        </div>
      )}

      {/* Debug Panel - only visible in development mode */}
      {DEBUG_MODAL && (
        <div
          ref={debugPanelRef}
          className="debug-panel"
          style={{
            left: `${debugPanelPosition.x}px`,
            top: `${debugPanelPosition.y}px`,
          }}
        >
          <div
            className="debug-panel__header"
            onMouseDown={(e) => {
              const startX = e.clientX - debugPanelPosition.x;
              const startY = e.clientY - debugPanelPosition.y;
              const handleMouseMove = (moveEvent: MouseEvent) => {
                setDebugPanelPosition({
                  x: moveEvent.clientX - startX,
                  y: moveEvent.clientY - startY,
                });
              };
              const handleMouseUp = () => {
                document.removeEventListener("mousemove", handleMouseMove);
                document.removeEventListener("mouseup", handleMouseUp);
              };
              document.addEventListener("mousemove", handleMouseMove);
              document.addEventListener("mouseup", handleMouseUp);
            }}
          >
            <strong>🐛 Debug</strong>
            <div className="debug-panel__buttons">
              <button type="button" onClick={() => setDebugPanelMinimized(!debugPanelMinimized)}>
                {debugPanelMinimized ? "+" : "−"}
              </button>
              <button type="button" onClick={() => console.clear()}>Clear</button>
            </div>
          </div>
          {!debugPanelMinimized && (
            <div className="debug-panel__content">
              <div><strong>Active View:</strong> {activeView}</div>
              <div><strong>Selected Task ID:</strong> {selectedTaskId ?? "null"}</div>
              <div><strong>Selected Schedule ID:</strong> {selectedScheduleId ?? "null"}</div>
              <div><strong>Schedule Draft:</strong> {scheduleDraft ? "yes" : "null"}</div>
              <div><strong>Total Schedules:</strong> {schedules.length}</div>
              <div><strong>Pending Reminders:</strong> {pendingReminders.length}</div>
              <div className="debug-panel__actions">
                <button type="button" onClick={() => {
                  console.log("=== Current App State ===");
                  console.log("appData:", appData);
                  console.log("selectedSchedule:", selectedSchedule);
                  console.log("scheduleDraft:", scheduleDraft);
                  console.log("schedules:", schedules);
                  console.log("pendingReminders:", pendingReminders);
                }}>Log State</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReminderPopupWindow() {
  const params = new URLSearchParams(window.location.search);
  const logId = params.get("logId") ?? "";
  const scheduleId = params.get("scheduleId") ?? "";
  const date = params.get("date") ?? "";
  const title = params.get("title") ?? "";
  const reminderLabel = params.get("reminderLabel") ?? "";
  const startTime = params.get("startTime") ?? "";
  const endTime = params.get("endTime") ?? "";
  const location = params.get("location") ?? "";
  const note = params.get("note") ?? "";
  const currentWindow = getCurrentWebviewWindow();

  // Log popup window mount
  useEffect(() => {
    console.group("[ReminderPopupWindow] Component mounted");
    console.log("logId:", logId);
    console.log("scheduleId:", scheduleId);
    console.log("date:", date);
    console.log("title:", title);
    console.log("reminderLabel:", reminderLabel);
    console.log("startTime:", startTime);
    console.log("endTime:", endTime);
    console.log("location:", location);
    console.log("note:", note);
    console.trace("ReminderPopupWindow mount stack");
    console.groupEnd();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      console.log("[ReminderPopupWindow] Auto-dismiss timeout reached");
      void emit("reminder-action", {
        logId,
        action: "dismissed",
        scheduleId,
        date,
      });
      void currentWindow.destroy();
    }, 5 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [currentWindow, date, logId, scheduleId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        console.log("[ReminderPopupWindow] Esc pressed, closing popup");
        void handleClose("dismissed");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  async function handleClose(action: ReminderLog["status"]) {
    console.group("[ReminderPopupWindow] handleClose called");
    console.log("action:", action);
    console.log("logId:", logId);
    console.log("scheduleId:", scheduleId);
    console.trace("handleClose stack");
    console.groupEnd();

    try {
      if (action === "opened") {
        console.log("[ReminderPopupWindow] Showing main window with week view");
        await showMainWindow("week").catch(() => undefined);
      }
      console.log("[ReminderPopupWindow] Emitting reminder-action event");
      await emit("reminder-action", {
        logId,
        action,
        scheduleId,
        date,
      });
      console.log("[ReminderPopupWindow] Destroying popup window");
      await currentWindow.destroy();
      console.log("[ReminderPopupWindow] Popup closed successfully");
    } catch (error) {
      console.error("[ReminderPopupWindow] Error closing popup:", error);
    }
  }

  return (
    <div className="popup-shell">
      <div className="reminder-card reminder-card--window">
        <div className="reminder-card__header">
          <div className="reminder-brand">
            <div className="reminder-brand__dot">✓</div>
            <span>MyTodoist</span>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={(e) => {
              console.log("[ReminderPopupWindow] X button clicked", e);
              e.stopPropagation();
              void handleClose("dismissed");
            }}
            aria-label="关闭"
          >
            <Plus size={16} style={{ transform: "rotate(45deg)" }} />
          </button>
        </div>
        <div className="reminder-card__body">
          <div className="reminder-accent" />
          <div>
            <h4>{title}</h4>
            <div className="reminder-meta"><Calendar size={16} /> {date} {weekdayLabel(date)}</div>
            <div className="reminder-meta"><Clock3 size={16} /> {startTime} - {endTime}</div>
            <div className="reminder-label">{reminderLabel}</div>
            {location ? <div className="reminder-meta"><MapPin size={16} /> {location}</div> : null}
            {note ? <div className="reminder-meta"><FileText size={16} /> {note}</div> : null}
          </div>
        </div>
        <div className="reminder-actions">
          <button
            type="button"
            className="dark-action"
            onClick={(e) => {
              console.log("[ReminderPopupWindow] View detail button clicked", e);
              e.stopPropagation();
              void handleClose("opened");
            }}
          >
            查看详情
          </button>
          <button
            type="button"
            className="ghost-action"
            onClick={(e) => {
              console.log("[ReminderPopupWindow] Close button clicked", e);
              e.stopPropagation();
              void handleClose("dismissed");
            }}
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
