import { nanoid } from "nanoid";
import { AppData, ReminderLog, Schedule, Task, TaskPriority, TaskRepeatRule } from "../types";
import {
  combineDateTime,
  compareTimes,
  diffInDays,
  endOfMonthDay,
  fromDateKey,
  isWeekday,
  minutesFromTime,
  relativeReminderLabel,
  todayKey,
} from "./date";

function priorityRank(priority: TaskPriority) {
  if (priority === "P1") return 0;
  if (priority === "P2") return 1;
  return 2;
}

export function shouldRepeatOnDate(task: Task, dateKey: string) {
  const anchor = fromDateKey(task.repeatAnchorDate);
  const target = fromDateKey(dateKey);
  switch (task.repeatRule) {
    case "daily":
      return true;
    case "weekday":
      return isWeekday(dateKey);
    case "weekly":
      return anchor.getDay() === target.getDay();
    case "monthly": {
      const targetLastDay = endOfMonthDay(target.getFullYear(), target.getMonth());
      const anchorDay = Math.min(anchor.getDate(), targetLastDay);
      return target.getDate() === anchorDay;
    }
    default:
      return false;
  }
}

export function normalizeAppData(data: AppData, now = new Date()) {
  const today = todayKey(now);
  if (data.lastRoutineRun === today) {
    return data;
  }

  const tasks = data.tasks.map((task) => {
    const nextTask = { ...task };

    if (task.repeatRule !== "none" && shouldRepeatOnDate(task, today)) {
      nextTask.displayDate = today;
      nextTask.status = "todo";
      nextTask.completedAt = undefined;
      nextTask.updatedAt = now.toISOString();
      nextTask.carryOverCount = 0;
      return nextTask;
    }

    if (task.status === "todo" && task.displayDate < today) {
      nextTask.displayDate = today;
      nextTask.carryOverCount = nextTask.carryOverCount + Math.max(1, diffInDays(task.displayDate, today));
      nextTask.updatedAt = now.toISOString();
    }

    return nextTask;
  });

  return {
    ...data,
    tasks,
    lastRoutineRun: today,
  };
}

export function sortTasks(tasks: Task[]) {
  return [...tasks].sort((left, right) => {
    const statusDiff = left.status === right.status ? 0 : left.status === "todo" ? -1 : 1;
    if (statusDiff !== 0) return statusDiff;
    const timeDiff = compareTimes(left.time, right.time);
    if (timeDiff !== 0) return timeDiff;
    const priorityDiff = priorityRank(left.priority) - priorityRank(right.priority);
    if (priorityDiff !== 0) return priorityDiff;
    return left.createdAt.localeCompare(right.createdAt);
  });
}

export function todayTasks(tasks: Task[], today: string, filter: "all" | "high" | "daily") {
  const filtered = tasks.filter((task) => {
    if (task.displayDate !== today) return false;
    if (filter === "high") return task.priority === "P1";
    if (filter === "daily") return task.isDailyRefresh || task.repeatRule !== "none";
    return true;
  });
  return sortTasks(filtered);
}

export function completedTasks(tasks: Task[]) {
  return sortTasks(tasks.filter((task) => task.status === "done"));
}

export function weekSchedules(schedules: Schedule[], days: string[]) {
  return schedules.filter((schedule) => days.includes(schedule.date));
}

export function monthSchedules(schedules: Schedule[], monthDateKeys: string[]) {
  return schedules.filter((schedule) => monthDateKeys.includes(schedule.date));
}

export function createTask(input: {
  title: string;
  date: string;
  time?: string;
  priority?: TaskPriority;
  note?: string;
  repeatRule?: TaskRepeatRule;
  isDailyRefresh?: boolean;
  reminder?: number | null;
}) {
  const now = new Date().toISOString();
  return {
    id: nanoid(),
    title: input.title,
    status: "todo" as const,
    priority: input.priority ?? "P2",
    note: input.note,
    displayDate: input.date,
    time: input.time,
    repeatRule: input.repeatRule ?? "none",
    repeatAnchorDate: input.date,
    isDailyRefresh: input.isDailyRefresh ?? false,
    carryOverCount: 0,
    reminder: input.reminder ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export function createSchedule(input: Partial<Schedule> & Pick<Schedule, "title" | "date" | "startTime" | "endTime">) {
  const now = new Date().toISOString();
  return {
    id: nanoid(),
    title: input.title,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    allDay: input.allDay ?? false,
    note: input.note,
    location: input.location,
    reminderRules: input.reminderRules ?? [24, 6, 1],
    color: input.color ?? "blue",
    createdAt: now,
    updatedAt: now,
  };
}

export function dueReminderLogs(data: AppData, from: Date, to = new Date()) {
  const due: ReminderLog[] = [];
  for (const schedule of data.schedules) {
    for (const reminderHours of schedule.reminderRules) {
      const remindAt = new Date(combineDateTime(schedule.date, schedule.startTime).getTime() - reminderHours * 60 * 60 * 1000);
      if (remindAt.getTime() <= from.getTime() || remindAt.getTime() > to.getTime()) continue;

      const reminderId = `${schedule.id}-${schedule.date}-${reminderHours}`;
      const existing = data.reminderLogs.find((log) => log.id === reminderId);
      if (existing) continue;

      due.push({
        id: reminderId,
        scheduleId: schedule.id,
        remindAt: remindAt.toISOString(),
        label: relativeReminderLabel(reminderHours),
        status: "pending",
      });
    }
  }
  return due;
}

export function scheduleBlockTop(startTime: string) {
  const start = minutesFromTime(startTime);
  return ((start - 6 * 60) / (16 * 60)) * 100;
}

export function scheduleBlockHeight(startTime: string, endTime: string) {
  const start = minutesFromTime(startTime);
  const end = minutesFromTime(endTime);
  const duration = Math.max(30, end - start);
  return (duration / (16 * 60)) * 100;
}

export function carryOverBadge(task: Task, today: string) {
  if (task.status === "done") return "";
  if (task.displayDate === today && task.carryOverCount > 0) {
    if (task.carryOverCount === 1) return "昨日旧日程延续";
    return `已延期 ${task.carryOverCount} 天`;
  }
  return "";
}
