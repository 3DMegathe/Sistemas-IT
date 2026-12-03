"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BellRing,
  CalendarDays,
  CalendarOff,
  ChevronDown,
  Database,
  FolderOpen,
  HardHat,
  HeartPulse,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Stethoscope,
  Sun,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";
import { ROLE_LABELS, type Role } from "@/lib/types";
import { useSession } from "@/components/session-provider";
import { useData } from "@/components/data-provider";
import { Avatar } from "@/components/ui/avatar";

const navGroups: Array<{
  label: string;
  items: Array<{ href: string; label: string; icon: React.ComponentType<{ className?: string }>; roles?: Role[] }>;
}> = [
  {
    label: "Principal",
    items: [{ href: "/panel", label: "Panel", icon: LayoutDashboard }],
  },
  {
    label: "Gestión",
    items: [
      { href: "/empleados", label: "Empleados", icon: Users },
      { href: "/historias", label: "Historias clínicas", icon: Stethoscope, roles: ["admin", "medico", "rrhh", "profesional"] },
      { href: "/licencias", label: "Licencias", icon: CalendarOff },
      { href: "/citas", label: "Citas", icon: CalendarDays },
      { href: "/art", label: "ART", icon: HardHat },
      { href: "/documentos", label: "Documentos", icon: FolderOpen, roles: ["admin", "medico", "rrhh", "profesional"] },
    ],
  },
  {
    label: "Análisis",
    items: [
      { href: "/reportes", label: "Reportes", icon: BarChart3 },
      { href: "/alertas", label: "Alertas", icon: BellRing },
      { href: "/auditoria", label: "Auditoría", icon: History, roles: ["admin", "rrhh"] },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/configuracion", label: "Configuración", icon: Settings, roles: ["admin", "rrhh"] },
      { href: "/perfil", label: "Perfil", icon: UserRound },
    ],
  },
];

function useTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem("medigestion-theme", next ? "dark" : "light");
    } catch {
      // Ignore storage restrictions.
    }
  }

  return { dark, toggle };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut } = useSession();
  const { data, ready, error, mode } = useData();
  const { dark, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const pendingAlerts = useMemo(
    () => data.alerts.filter((alert) => !alert.deleted_at && alert.status === "pendiente").length,
    [data.alerts]
  );

  const currentLabel = useMemo(() => {
    const all = navGroups.flatMap((group) => group.items);
    return all.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.label ?? "Panel";
  }, [pathname]);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <Link href="/panel" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold">{APP_NAME}</span>
              <span className="block text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Salud laboral
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => {
            const items = group.items.filter(
              (item) => !item.roles || (user && item.roles.includes(user.role))
            );
            if (items.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-sidebar-accent text-primary"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                        <span className="flex-1">{item.label}</span>
                        {item.href === "/alertas" && pendingAlerts > 0 ? (
                          <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            {pendingAlerts}
                          </span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border p-3">
          {mode === "demo" ? (
            <div className="mb-3 flex items-start gap-2 rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
              <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Modo demo: los datos se guardan en este navegador.</span>
            </div>
          ) : null}
          <div className="flex items-center gap-2.5 rounded-lg px-1 py-1">
            <Avatar name={user?.name ?? "Usuario"} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.name ?? "Usuario"}</p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user ? ROLE_LABELS[user.role] : APP_TAGLINE}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur md:px-6">
          <button
            type="button"
            className="rounded-md p-2 text-muted-foreground hover:bg-accent lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="hidden items-center gap-2 text-sm text-muted-foreground md:flex">
            <span className="text-foreground/40">/</span>
            <span className="font-medium text-foreground">{currentLabel}</span>
          </div>

          <form action="/empleados" className="ml-auto hidden w-full max-w-xs items-center md:flex">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                name="q"
                type="search"
                placeholder="Buscar empleado, DNI o legajo..."
                className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-3 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <button
              type="button"
              onClick={toggle}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={dark ? "Modo claro" : "Modo oscuro"}
              title={dark ? "Modo claro" : "Modo oscuro"}
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              href="/alertas"
              className="relative rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Alertas"
              title="Alertas"
            >
              <BellRing className="h-4 w-4" />
              {pendingAlerts > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-white">
                  {pendingAlerts > 9 ? "9+" : pendingAlerts}
                </span>
              ) : null}
            </Link>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-2 rounded-lg p-1.5 text-sm transition-colors hover:bg-accent"
              >
                <Avatar name={user?.name ?? "Usuario"} size="sm" />
                <span className="hidden max-w-32 truncate font-medium sm:block">{user?.name ?? "Usuario"}</span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground sm:block" />
              </button>

              {menuOpen ? (
                <div className="absolute right-0 top-12 w-56 animate-fade-in rounded-xl border border-border bg-card p-1.5 shadow-lg">
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-medium">{user?.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                    <p className="mt-1 text-[11px] font-medium text-primary">
                      {user ? ROLE_LABELS[user.role] : ""}
                    </p>
                  </div>
                  <Link
                    href="/perfil"
                    className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"
                  >
                    <UserRound className="h-4 w-4 text-muted-foreground" />
                    Mi perfil
                  </Link>
                  {user?.role === "admin" || user?.role === "rrhh" ? (
                    <Link
                      href="/configuracion"
                      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"
                    >
                      <Settings className="h-4 w-4 text-muted-foreground" />
                      Configuración
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {error ? (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300 md:px-6">
            No se pudieron cargar algunos datos: {error}
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 lg:px-8">
          {!ready ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="flex flex-col items-center gap-3 text-sm text-muted-foreground">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                Cargando datos...
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
