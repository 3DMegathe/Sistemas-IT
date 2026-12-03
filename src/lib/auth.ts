import { DEMO_ACCOUNTS, DEMO_COOKIE, DEMO_PASSWORD, isDemoMode } from "./config";
import { loadDemoData } from "./demo-store";
import type { Role, SessionUser } from "./types";
import { createClient } from "./supabase/client";

const PASSWORD_KEY = "medigestion.demo.password";

function readDemoPassword(email: string) {
  if (typeof window === "undefined") return DEMO_PASSWORD;
  try {
    return window.localStorage.getItem(`${PASSWORD_KEY}.${email}`) ?? DEMO_PASSWORD;
  } catch {
    return DEMO_PASSWORD;
  }
}

function findProfile(email: string) {
  try {
    const data = loadDemoData();
    return data.profiles.find((profile) => !profile.deleted_at && profile.email === email) ?? null;
  } catch {
    return null;
  }
}

function demoUserFromEmail(email: string): SessionUser | null {
  const account = DEMO_ACCOUNTS.find((item) => item.email.toLowerCase() === email.toLowerCase());
  if (!account) return null;
  const profile = findProfile(account.email);
  if (profile && !profile.active) return null;
  return {
    id: profile?.id ?? `demo-${account.role}`,
    email: account.email,
    name: profile?.full_name ?? account.name,
    role: (profile?.role as Role) ?? account.role,
  };
}

export function readDemoSession(): SessionUser | null {
  if (typeof document === "undefined") return null;
  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${DEMO_COOKIE}=`));
  if (!cookie) return null;
  const email = decodeURIComponent(cookie.split("=").slice(1).join("="));
  return demoUserFromEmail(email);
}

export function loginDemo(email: string, password: string): SessionUser {
  const account = DEMO_ACCOUNTS.find(
    (item) => item.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!account) {
    throw new Error("Credenciales incorrectas. Usá una de las cuentas demo.");
  }
  if (password !== readDemoPassword(account.email)) {
    throw new Error("Credenciales incorrectas. Usá una de las cuentas demo.");
  }
  const user = demoUserFromEmail(account.email);
  if (!user) {
    throw new Error("El usuario está desactivado. Contactá a administración.");
  }
  document.cookie = `${DEMO_COOKIE}=${encodeURIComponent(user.email)}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax`;
  return user;
}

export function changeDemoPassword(current: string, next: string) {
  const user = readDemoSession();
  if (!user) throw new Error("Sesión no válida.");
  if (current !== readDemoPassword(user.email)) {
    throw new Error("La contraseña actual no es correcta.");
  }
  if (next.length < 8) {
    throw new Error("La nueva contraseña debe tener al menos 8 caracteres.");
  }
  window.localStorage.setItem(`${PASSWORD_KEY}.${user.email}`, next);
}

export function clearDemoSession() {
  if (typeof document === "undefined") return;
  document.cookie = `${DEMO_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (isDemoMode) return readDemoSession();
  const supabase = createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const email = data.user.email ?? "";
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, active, deleted_at")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile || profile.active === false || profile.deleted_at) {
    await supabase.auth.signOut();
    return null;
  }
  return {
    id: data.user.id,
    email,
    name: profile.full_name ?? email.split("@")[0] ?? "Usuario",
    role: (profile.role as Role) ?? "medico",
  };
}

export async function signOut() {
  if (isDemoMode) {
    clearDemoSession();
    return;
  }
  const supabase = createClient();
  await supabase?.auth.signOut();
}
