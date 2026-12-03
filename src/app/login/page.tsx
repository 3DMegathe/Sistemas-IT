"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Eye, EyeOff, HeartPulse, Lock, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { APP_NAME, APP_TAGLINE, DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoMode } from "@/lib/config";
import { loginDemo } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isDemoMode) {
        loginDemo(email, password);
      } else {
        const supabase = createClient();
        if (!supabase) throw new Error("Supabase no está configurado.");
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw new Error(authError.message);
      }
      toast.success("Bienvenido/a");
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.href = next && next.startsWith("/") ? next : "/panel";
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "No se pudo iniciar sesión.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  function useDemoAccount(accountEmail: string) {
    setEmail(accountEmail);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(13,148,136,0.45),transparent_45%),radial-gradient(circle_at_80%_0%,rgba(56,189,248,0.25),transparent_40%)]" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/20 text-teal-300 ring-1 ring-teal-400/30">
              <HeartPulse className="h-6 w-6" />
            </span>
            <div>
              <p className="text-lg font-semibold tracking-tight">{APP_NAME}</p>
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{APP_TAGLINE}</p>
            </div>
          </div>
        </div>

        <div className="relative max-w-lg space-y-6">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            La salud de tu equipo, <span className="text-teal-300">en un solo lugar.</span>
          </h1>
          <p className="text-base leading-relaxed text-slate-300">
            Legajos, historia clínica laboral, licencias, ART, citas y reportes con trazabilidad
            completa. Información clara para decidir mejor.
          </p>
          <ul className="space-y-3 text-sm text-slate-300">
            {[
              "Historia clínica versionada y auditada",
              "Alertas de vencimientos y citas",
              "Reportes de ausentismo por sector y empresa",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-300" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative grid grid-cols-3 gap-4 text-sm">
          {[
            { value: "24", label: "Legajos demo" },
            { value: "34", label: "Atenciones" },
            { value: "12", label: "Módulos" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur">
              <p className="text-2xl font-semibold">{stat.value}</p>
              <p className="text-xs text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HeartPulse className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold">{APP_NAME}</p>
              <p className="text-xs text-muted-foreground">{APP_TAGLINE}</p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Ingresá a tu cuenta</CardTitle>
              <CardDescription>Accedé con tus credenciales corporativas.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <Field label="Correo electrónico" htmlFor="email" required>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nombre@empresa.com"
                      className="pl-9"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>
                </Field>

                <Field label="Contraseña" htmlFor="password" required>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="pl-9 pr-10"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground hover:bg-accent"
                      aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>

                {error ? (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Ingresando..." : "Ingresar"}
                  {!loading ? <ArrowRight className="h-4 w-4" /> : null}
                </Button>
              </form>

              {isDemoMode ? (
                <div className="mt-6 space-y-2 rounded-lg border border-dashed border-border bg-muted/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Cuentas demo · contraseña {DEMO_PASSWORD}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {DEMO_ACCOUNTS.map((account) => (
                      <button
                        key={account.email}
                        type="button"
                        onClick={() => useDemoAccount(account.email)}
                        className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        {account.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
            <Activity className="h-3.5 w-3.5" />
            Datos protegidos · acceso auditado
          </p>
        </div>
      </section>
    </main>
  );
}
