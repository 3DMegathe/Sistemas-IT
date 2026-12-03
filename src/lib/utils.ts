import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isDeleted(row: { deleted_at?: string | null }) {
  return Boolean(row.deleted_at);
}

export function activeOnly<T extends { deleted_at?: string | null }>(rows: T[]) {
  return rows.filter((row) => !row.deleted_at);
}
