import { format, formatDistanceToNow, parseISO, differenceInCalendarDays, isValid } from "date-fns";
import { es } from "date-fns/locale";

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const date = typeof value === "string" ? parseISO(value) : value;
  return isValid(date) ? date : null;
}

export function formatDate(value: string | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? format(date, "dd/MM/yyyy", { locale: es }) : fallback;
}

export function formatDateLong(value: string | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? format(date, "d 'de' MMMM 'de' yyyy", { locale: es }) : fallback;
}

export function formatDateTime(value: string | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? format(date, "dd/MM/yyyy HH:mm", { locale: es }) : fallback;
}

export function formatRelative(value: string | Date | null | undefined, fallback = "—") {
  const date = toDate(value);
  return date ? formatDistanceToNow(date, { addSuffix: true, locale: es }) : fallback;
}

export function daysBetween(from: string | Date, to: string | Date) {
  const a = toDate(from);
  const b = toDate(to);
  if (!a || !b) return 0;
  return Math.max(0, differenceInCalendarDays(b, a) + 1);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function fullName(person: { first_name: string; last_name: string }) {
  return `${person.last_name}, ${person.first_name}`;
}

export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function monthKey(value: string | Date) {
  const date = toDate(value);
  return date ? format(date, "yyyy-MM") : "";
}

export function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return format(new Date(year, month - 1, 1), "MMM yy", { locale: es });
}

export function formatBytes(bytes: number) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

export function age(birthDate: string | null | undefined) {
  const date = toDate(birthDate);
  if (!date) return null;
  const diff = Date.now() - date.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
}
