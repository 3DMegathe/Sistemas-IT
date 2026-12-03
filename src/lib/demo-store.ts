import { buildSeed } from "./demo-seed";
import type { DataShape } from "./types";

const DATA_KEY = "medigestion.data.v1";
const FILES_KEY = "medigestion.files.v1";

export function loadDemoData(): DataShape {
  if (typeof window === "undefined") return buildSeed();
  try {
    const raw = window.localStorage.getItem(DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DataShape;
      if (parsed && Array.isArray(parsed.employees)) return parsed;
    }
  } catch {
    // Corrupt storage falls back to a fresh seed.
  }
  const seed = buildSeed();
  saveDemoData(seed);
  return seed;
}

export function saveDemoData(data: DataShape) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
  } catch {
    // Storage can be full or blocked; the in-memory state still works.
  }
}

export function resetDemoData(): DataShape {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(DATA_KEY);
    window.localStorage.removeItem(FILES_KEY);
  }
  const seed = buildSeed();
  saveDemoData(seed);
  return seed;
}

export function saveDemoFile(id: string, dataUrl: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(FILES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[id] = dataUrl;
    window.localStorage.setItem(FILES_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function getDemoFile(id: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(FILES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[id] ?? null;
  } catch {
    return null;
  }
}
