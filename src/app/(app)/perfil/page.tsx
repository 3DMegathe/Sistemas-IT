"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { RoleBadge } from "@/components/status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { changeDemoPassword } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";
import { ROLE_LABELS, type Role } from "@/lib/types";

const ROLE_PERMISSIONS: Record<Role, string[]> = {
  admin: [
    "Acceso completo a todos los módulos",
    "Administración de usuarios y roles",
    "Configuración de catálogos y notificaciones",
    "Auditoría del sistema",
  ],
  medico: [
    "Historias clínicas y atenciones",
    "Licencias y certificados",
    "Citas y agenda médica",
    "Casos ART",
    "Documentos clínicos",
  ],
  rrhh: [
    "Legajos y datos de empleados",
    "Notas de RRHH",
    "Citas y licencias",
    "Lectura de historia clínica y documentos",
    "Reportes y auditoría",
    "Configuración de catálogos",
  ],
  empresa: [
    "Consulta de dotación y reportes",
    "Lectura de licencias, citas y ART",
    "Sin acceso a historia clínica detallada",
  ],
  profesional: [
    "Atenciones de los legajos asignados",
    "Citas médicas",
    "Documentos clínicos",
  ],
};

export default function ProfilePage() {
  const { user, signOut, refresh } = useSession();
  const { data, update, logAudit, mode } = useData();
  const profile = useMemo(
    () => data.profiles.find((item) => !item.deleted_at && user && item.email === user.email) ?? null,
    [data.profiles, user]
  );

  const [name, setName] = useState(profile?.full_name ?? user?.name ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    setName(profile?.full_name ?? user?.name ?? "");
  }, [profile, user]);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  function applyTheme(next: "light" | "dark") {
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem("medigestion-theme", next);
    } catch {
      // Ignore restricted storage.
    }
  }

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    if (!profile) {
      toast.error("No se encontró el perfil del usuario.");
      return;
    }
    if (!name.trim()) return;
    setSavingName(true);
    try {
      await update("profiles", profile.id, { full_name: name.trim() });
      await logAudit("update", "Perfil", "profile", profile.id, "Actualización de nombre");
      await refresh();
      toast.success("Perfil actualizado");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar.");
    } finally {
      setSavingName(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("La nueva contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Las contraseñas no coinciden.");
      return;
    }
    setSavingPassword(true);
    try {
      if (isDemoMode) {
        changeDemoPassword(currentPassword, newPassword);
      } else {
        const supabase = createClient();
        if (!supabase) throw new Error("Supabase no está configurado.");
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw new Error(error.message);
      }
      await logAudit("update", "Perfil", "profile", profile?.id ?? null, "Cambio de contraseña");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Contraseña actualizada");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo cambiar la contraseña.");
    } finally {
      setSavingPassword(false);
    }
  }

  if (!user) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Cargando perfil...</p>;
  }

  return (
    <>
      <PageHeader title="Mi perfil" description="Datos de la cuenta, seguridad y preferencias." />

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <Avatar name={user.name} size="xl" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold">{profile?.full_name ?? user.name}</h2>
                <RoleBadge role={user.role} />
                {profile && !profile.active ? <Badge variant="neutral">Inactivo</Badge> : null}
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" /> {user.email}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {ROLE_LABELS[user.role]} · {mode === "demo" ? "Sesión demo" : "Sesión Supabase"}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-3.5 w-3.5" /> Cerrar sesión
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Preferencias</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Tema</span>
              <div className="flex gap-1 rounded-lg bg-muted p-1">
                <button
                  type="button"
                  onClick={() => applyTheme("light")}
                  className={`rounded-md p-1.5 ${theme === "light" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                  aria-label="Modo claro"
                >
                  <Sun className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyTheme("dark")}
                  className={`rounded-md p-1.5 ${theme === "dark" ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                  aria-label="Modo oscuro"
                >
                  <Moon className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Modo de datos</span>
              <Badge variant={mode === "demo" ? "warning" : "success"}>
                {mode === "demo" ? "Demo local" : "Supabase"}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Interfaz</span>
              <span className="inline-flex items-center gap-1.5 text-xs">
                <Monitor className="h-3.5 w-3.5" /> Escritorio
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserRound className="h-4 w-4 text-muted-foreground" /> Datos de la cuenta
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveName} className="space-y-3">
              <Field label="Nombre completo" htmlFor="full_name">
                <Input id="full_name" value={name} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Field label="Correo electrónico" hint="El correo se administra desde el proveedor de identidad.">
                <Input value={user.email} readOnly className="bg-muted/50" />
              </Field>
              <Button type="submit" size="sm" disabled={savingName || !name.trim() || name === profile?.full_name}>
                <Check className="h-4 w-4" /> {savingName ? "Guardando..." : "Guardar cambios"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-muted-foreground" /> Seguridad
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePassword} className="space-y-3">
              <Field label="Contraseña actual" htmlFor="current_password">
                <Input
                  id="current_password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </Field>
              <Field label="Nueva contraseña" htmlFor="new_password" hint="Mínimo 8 caracteres.">
                <Input
                  id="new_password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Repetir nueva contraseña" htmlFor="confirm_password">
                <Input
                  id="confirm_password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                />
              </Field>
              <Button type="submit" size="sm" disabled={savingPassword || !currentPassword || !newPassword}>
                <ShieldCheck className="h-4 w-4" /> {savingPassword ? "Actualizando..." : "Cambiar contraseña"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" /> Permisos del rol
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-3 text-sm text-muted-foreground">
              Tu rol <span className="font-medium text-foreground">{ROLE_LABELS[user.role]}</span> habilita:
            </p>
            <ul className="space-y-2 text-sm">
              {ROLE_PERMISSIONS[user.role].map((permission) => (
                <li key={permission} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  {permission}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
