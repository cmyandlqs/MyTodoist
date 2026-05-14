export type AppView = "today" | "week" | "month" | "completed" | "settings";

export type TaskPriority = "P1" | "P2" | "P3";
export type TaskStatus = "todo" | "done";
export type TaskRepeatRule =
  | "none"
  | "daily"
  | "weekday"
  | "weekly"
  | "monthly"
  | "custom";

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  note?: string;
  displayDate: string;
  time?: string;
  repeatRule: TaskRepeatRule;
  repeatAnchorDate: string;
  isDailyRefresh: boolean;
  carryOverCount: number;
  reminder: number | null;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Schedule {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  note?: string;
  location?: string;
  reminderRules: number[];
  color: "blue" | "red" | "green";
  createdAt: string;
  updatedAt: string;
}

export interface ReminderLog {
  id: string;
  scheduleId: string;
  remindAt: string;
  label: string;
  status: "pending" | "dismissed" | "opened";
}

export interface AppSettings {
  closeToTray: boolean;
  defaultReminderRules: number[];
  autostartEnabled: boolean;
}

export interface AppData {
  tasks: Task[];
  schedules: Schedule[];
  reminderLogs: ReminderLog[];
  settings: AppSettings;
  lastRoutineRun: string;
}
