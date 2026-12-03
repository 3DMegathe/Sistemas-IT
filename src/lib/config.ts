export const APP_NAME = "MediGestión";
export const APP_TAGLINE = "Medicina laboral y salud ocupacional";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isDemoMode =
  process.env.NEXT_PUBLIC_DEMO_MODE !== "false" || !SUPABASE_URL || !SUPABASE_ANON_KEY;

export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS = [
  {
    email: "admin@demo.com",
    name: "Valentina Gómez",
    role: "admin" as const,
    label: "Administración",
  },
  {
    email: "medico@demo.com",
    name: "Dra. Laura Méndez",
    role: "medico" as const,
    label: "Médica",
  },
  {
    email: "rrhh@demo.com",
    name: "Diego Fernández",
    role: "rrhh" as const,
    label: "RRHH",
  },
  {
    email: "empresa@demo.com",
    name: "Mariana López",
    role: "empresa" as const,
    label: "Empresa",
  },
];

export const DEMO_COOKIE = "medigestion_demo_session";
