"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, CheckCheck, RefreshCw, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { AlertTypeBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { formatDate, todayISO } from "@/lib/format";
import { ALERT_TYPE_LABELS } from "@/lib/types";
import type { Alert, AlertStatus, AlertType } from "@/lib/types";

type Suggestion = {
  type: AlertType;
  title: string;
  description: string;
  employee_id: string | null;
  due_date: string | null;
};

function addDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function AlertsPage() {
  const { data, create, update, remove, logAudit } = useData();
  const { user } = useSession();
  const canEdit = !user || user.role !== "empresa";
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [generating, setGenerating] = useState(false);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const today = todayISO();

  const alerts = useMemo(
    () =>
      data.alerts
        .filter((alert) => !alert.deleted_at)
        .filter((alert) => (!statusFilter || alert.status === statusFilter) && (!typeFilter || alert.type === typeFilter))
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === "pendiente" ? -1 : 1;
          return (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
        }),
    [data.alerts, statusFilter, typeFilter]
  );

  const pending = data.alerts.filter((alert) => !alert.deleted_at && alert.status === "pendiente");
  const resolved = data.alerts.filter((alert) => !alert.deleted_at && alert.status === "resuelta");
  const overdue = pending.filter((alert) => alert.due_date && alert.due_date < today);

  const suggestions = useMemo<Suggestion[]>(() => {
    const list: Suggestion[] = [];
    for (const appointment of data.appointments) {
      if (appointment.deleted_at || appointment.status !== "programada") continue;
      const employee = employeeById.get(appointment.employee_id);
      if (!employee) continue;
      if (appointment.appointment_date < today) {
        list.push({
          type: "cita_vencida",
          title: "Cita vencida sin registrar",
          description: `${employee.last_name}, ${employee.first_name} tenía una cita el ${formatDate(appointment.appointment_date)} a las ${appointment.appointment_time} y sigue programada.`,
          employee_id: employee.id,
          due_date: appointment.appointment_date,
        });
      } else if (appointment.appointment_date <= addDays(3)) {
        list.push({
          type: "cita_proxima",
          title: "Cita próxima",
          description: `${employee.last_name}, ${employee.first_name} tiene una cita el ${formatDate(appointment.appointment_date)} a las ${appointment.appointment_time}.`,
          employee_id: employee.id,
          due_date: appointment.appointment_date,
        });
      }
    }

    for (const leave of data.medical_leaves) {
      if (leave.deleted_at || leave.status !== "activa") continue;
      const employee = employeeById.get(leave.employee_id);
      if (!employee) continue;
      if (leave.date_to <= addDays(7)) {
        list.push({
          type: "licencia_por_vencer",
          title: "Licencia próxima a finalizar",
          description: `La licencia de ${employee.last_name}, ${employee.first_name} finaliza el ${formatDate(leave.date_to)}. Verificar alta o extensión.`,
          employee_id: employee.id,
          due_date: leave.date_to,
        });
      }
    }

    const lastRecord = new Map<string, string>();
    for (const record of data.medical_records) {
      if (record.deleted_at) continue;
      const current = lastRecord.get(record.employee_id);
      if (!current || record.record_date > current) lastRecord.set(record.employee_id, record.record_date);
    }
    for (const employee of employees) {
      if (employee.status === "inactivo") continue;
      const last = lastRecord.get(employee.id);
      if (!last || last < addDays(-365)) {
        list.push({
          type: "sin_control",
          title: "Sin control en los últimos 12 meses",
          description: `${employee.last_name}, ${employee.first_name} no registra atenciones${last ? ` desde ${formatDate(last)}` : ""}. Programar control periódico.`,
          employee_id: employee.id,
          due_date: null,
        });
      }
    }

    for (const art of data.art_cases) {
      if (art.deleted_at || art.status !== "en_tratamiento" || !art.next_attention) continue;
      if (art.next_attention <= today) {
        const employee = employeeById.get(art.employee_id);
        if (!employee) continue;
        list.push({
          type: "sin_control",
          title: "Control ART pendiente",
          description: `El caso ${art.case_number ?? ""} de ${employee.last_name}, ${employee.first_name} tenía atención prevista el ${formatDate(art.next_attention)}.`,
          employee_id: employee.id,
          due_date: art.next_attention,
        });
      }
    }

    return list;
  }, [data.appointments, data.medical_leaves, data.medical_records, data.art_cases, employees, employeeById, today]);

  const missingSuggestions = suggestions.filter((suggestion) => {
    return !data.alerts.some(
      (alert) =>
        !alert.deleted_at &&
        alert.type === suggestion.type &&
        alert.employee_id === suggestion.employee_id &&
        alert.status === "pendiente"
    );
  });

  async function generateAlerts() {
    if (missingSuggestions.length === 0) {
      toast.info("No hay alertas nuevas para generar.");
      return;
    }
    setGenerating(true);
    try {
      for (const suggestion of missingSuggestions) {
        await create("alerts", {
          type: suggestion.type,
          title: suggestion.title,
          description: suggestion.description,
          employee_id: suggestion.employee_id,
          due_date: suggestion.due_date,
          status: "pendiente",
        });
      }
      await logAudit("create", "Alertas", "alert", null, `${missingSuggestions.length} alertas generadas automáticamente`);
      toast.success(`${missingSuggestions.length} alertas generadas`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudieron generar las alertas.");
    } finally {
      setGenerating(false);
    }
  }

  async function resolve(alert: Alert, next: AlertStatus) {
    await update("alerts", alert.id, { status: next });
    await logAudit("resolve", "Alertas", "alert", alert.id, next === "resuelta" ? "Alerta resuelta" : "Alerta reabierta");
    toast.success(next === "resuelta" ? "Alerta resuelta" : "Alerta reabierta");
  }

  async function removeAlert(alert: Alert) {
    if (!window.confirm("¿Eliminar esta alerta?")) return;
    await remove("alerts", alert.id);
    await logAudit("delete", "Alertas", "alert", alert.id, "Baja de alerta");
    toast.success("Alerta eliminada");
  }

  return (
    <>
      <PageHeader
        title="Alertas"
        description="Centro de avisos de vencimientos, citas y controles pendientes."
        actions={
          canEdit ? (
            <Button size="sm" onClick={() => void generateAlerts()} disabled={generating}>
              <Sparkles className="h-4 w-4" />
              {generating ? "Generando..." : `Generar ${missingSuggestions.length || ""} alertas`}
            </Button>
          ) : undefined
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pendientes" value={pending.length} icon={<BellRing className="h-5 w-5" />} tone="amber" />
        <StatCard label="Vencidas" value={overdue.length} tone="rose" hint="Con fecha anterior a hoy" />
        <StatCard label="Resueltas" value={resolved.length} tone="emerald" icon={<CheckCheck className="h-5 w-5" />} />
        <StatCard label="Sugerencias nuevas" value={canEdit ? missingSuggestions.length : "—"} tone="violet" hint="Detectadas por el sistema" icon={<RefreshCw className="h-5 w-5" />} />
      </div>

      {canEdit && missingSuggestions.length > 0 ? (
        <Card className="mb-5 border-violet-200 bg-violet-50/50 dark:border-violet-500/20 dark:bg-violet-500/5">
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <Sparkles className="h-5 w-5 text-violet-500" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">
                {missingSuggestions.length} situaciones requieren atención
              </p>
              <p className="text-xs text-muted-foreground">
                {Object.entries(
                  missingSuggestions.reduce<Record<string, number>>((acc, item) => {
                    acc[ALERT_TYPE_LABELS[item.type]] = (acc[ALERT_TYPE_LABELS[item.type]] ?? 0) + 1;
                    return acc;
                  }, {})
                )
                  .map(([label, count]) => `${count} ${label.toLowerCase()}`)
                  .join(" · ")}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => void generateAlerts()} disabled={generating}>
              Generar alertas
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
          <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Estado">
            <option value="">Todas las alertas</option>
            <option value="pendiente">Pendientes</option>
            <option value="resuelta">Resueltas</option>
          </Select>
          <Select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="Tipo">
            <option value="">Todos los tipos</option>
            {Object.entries(ALERT_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {alerts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BellRing className="h-6 w-6" />}
            title="No hay alertas"
            description={canEdit ? "Generá las alertas automáticas para detectar citas vencidas, licencias por vencer y controles pendientes." : "No hay alertas para los filtros aplicados."}
            action={canEdit ? <Button size="sm" onClick={() => void generateAlerts()}>Generar alertas</Button> : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {alerts.map((alert) => {
            const employee = alert.employee_id ? employeeById.get(alert.employee_id) : null;
            const isOverdue = alert.status === "pendiente" && alert.due_date && alert.due_date < today;
            return (
              <Card key={alert.id} className={alert.status === "resuelta" ? "opacity-70" : undefined}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <AlertTypeBadge type={alert.type} />
                    {isOverdue ? (
                      <span className="text-[11px] font-medium text-destructive">Vencida</span>
                    ) : null}
                    <span className="ml-auto text-xs text-muted-foreground">
                      {alert.due_date ? formatDate(alert.due_date) : "Sin fecha"}
                    </span>
                  </div>
                  <p className="font-medium">{alert.title}</p>
                  {alert.description ? <p className="text-sm text-muted-foreground">{alert.description}</p> : null}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {employee ? (
                      <Link href={`/empleados/${employee.id}`} className="text-xs font-medium text-primary hover:underline">
                        Ver legajo de {employee.last_name}, {employee.first_name}
                      </Link>
                    ) : null}
                    <div className="ml-auto flex gap-1">
                      {canEdit ? (
                        <>
                          {alert.status === "pendiente" ? (
                            <Button variant="outline" size="sm" onClick={() => void resolve(alert, "resuelta")}>
                              <CheckCheck className="h-3.5 w-3.5" /> Resolver
                            </Button>
                          ) : (
                            <Button variant="ghost" size="sm" onClick={() => void resolve(alert, "pendiente")}>
                              Reabrir
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeAlert(alert)} aria-label="Eliminar alerta">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
