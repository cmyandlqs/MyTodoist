export function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toDateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayKey(now = new Date()) {
  return toDateKey(now);
}

export function addDays(dateKey: string, days: number) {
  const date = fromDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

export function addMonths(dateKey: string, months: number) {
  const date = fromDateKey(dateKey);
  return toDateKey(new Date(date.getFullYear(), date.getMonth() + months, 1));
}

export function diffInDays(fromKey: string, toKey: string) {
  const from = fromDateKey(fromKey);
  const to = fromDateKey(toKey);
  const diff = to.getTime() - from.getTime();
  return Math.round(diff / (24 * 60 * 60 * 1000));
}

export function isWeekday(dateKey: string) {
  const day = fromDateKey(dateKey).getDay();
  return day >= 1 && day <= 5;
}

export function endOfMonthDay(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function formatFullDate(dateKey: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(fromDateKey(dateKey));
}

export function formatMonthLabel(dateKey: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
  }).format(fromDateKey(dateKey));
}

export function startOfWeek(dateKey: string) {
  const date = fromDateKey(dateKey);
  const day = date.getDay();
  date.setDate(date.getDate() - day);
  return toDateKey(date);
}

export function weekDays(anchorDateKey: string) {
  const start = startOfWeek(anchorDateKey);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function formatWeekRange(anchorDateKey: string) {
  const days = weekDays(anchorDateKey);
  const start = fromDateKey(days[0]);
  const end = fromDateKey(days[6]);
  const startLabel = `${start.getFullYear()}年${start.getMonth() + 1}月${start.getDate()}日`;
  const endLabel = `${end.getMonth() + 1}月${end.getDate()}日`;
  return `${startLabel} - ${endLabel}`;
}

export function minutesFromTime(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function compareTimes(left?: string, right?: string) {
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  return minutesFromTime(left) - minutesFromTime(right);
}

export function combineDateTime(dateKey: string, time: string) {
  return new Date(`${dateKey}T${time}:00`);
}

export function relativeReminderLabel(hoursBefore: number) {
  if (hoursBefore >= 24) {
    return `提前 ${hoursBefore / 24} 天`;
  }
  return `提前 ${hoursBefore} 小时`;
}

export function monthGrid(anchorDateKey: string) {
  const current = fromDateKey(anchorDateKey);
  const first = new Date(current.getFullYear(), current.getMonth(), 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const cell = new Date(start);
    cell.setDate(start.getDate() + index);
    return toDateKey(cell);
  });
}

export function sameMonth(leftKey: string, rightKey: string) {
  const left = fromDateKey(leftKey);
  const right = fromDateKey(rightKey);
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth();
}

export function weekdayLabel(dateKey: string) {
  return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][fromDateKey(dateKey).getDay()];
}
