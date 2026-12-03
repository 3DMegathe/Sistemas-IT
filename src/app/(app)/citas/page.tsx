"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarClock, CalendarDays, Check, Download, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { downloadCSV } from "@/lib/csv";
import { formatDate, formatDateLong, todayISO } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS, type Appointment, type AppointmentStatus } from "@/lib/types";

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

const REASONS = ["Atención médica", "Control periódico", "Examen preocupacional", "Examen de egreso", "Control ART", "Consulta espontánea"];

export default function AppointmentsPage() {
  const { data, create, update, remove, logAudit } = useData();
  const { user } = useSession();
  const canEdit = !user || user.role !== "empresa";
  const [query, setQuery] = useState("");
  const [professionalId, setProfessionalId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState(isoDaysAgo(-7));
  const [to, setTo] = useState(isoDaysAgo(45));
  const [open, setOpen] = useState(false);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const professionals = useMemo(() => data.professionals.filter((item) => !item.deleted_at), [data.professionals]);
  const institutions = useMemo(() => data.institutions.filter((item) => !item.deleted_at), [data.institutions]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const professionalById = useMemo(() => new Map(professionals.map((item) => [item.id, item.full_name])), [professionals]);
  const institutionById = useMemo(() => new Map(institutions.map((item) => [item.id, item.name])), [institutions]);

  const appointments = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.appointments
      .filter((item) => !item.deleted_at)
      .filter((appointment) => {
        if (professionalId && appointment.professional_id !== professionalId) return false;
        if (status && appointment.status !== status) return false;
        if (appointment.appointment_date < from || appointment.appointment_date > to) return false;
        if (!term) return true;
        const employee = employeeById.get(appointment.employee_id);
        return [appointment.reason, employee?.first_name ?? "", employee?.last_name ?? "", employee?.dni ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) =>
        `${a.appointment_date}T${a.appointment_time}`.localeCompare(`${b.appointment_date}T${b.appointment_time}`)
      );
  }, [data.appointments, query, professionalId, status, from, to, employeeById]);

  const today = todayISO();
  const todayList = data.appointments
    .filter((item) => !item.deleted_at && item.appointment_date === today)
    .sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));
  const upcoming = data.appointments.filter(
    (item) => !item.deleted_at && item.status === "programada" && item.appointment_date > today
  ).length;
  const missing = data.appointments.filter(
    (item) => !item.deleted_at && item.status === "programada" && item.appointment_date < today
  ).length;
  const attended = data.appointments.filter((item) => !item.deleted_at && item.status === "atendida").length;

  async function setAppointmentStatus(appointment: Appointment, next: AppointmentStatus) {
    await update("appointments", appointment.id, { status: next });
    await logAudit("update", "Citas", "appointment", appointment.id, `Cita ${appointment.appointment_date} → ${APPOINTMENT_STATUS_LABELS[next]}`);
    toast.success(`Cita marcada como ${APPOINTMENT_STATUS_LABELS[next].toLowerCase()}`);
  }

  async function removeAppointment(appointment: Appointment) {
    if (!window.confirm("¿Eliminar esta cita?")) return;
    await remove("appointments", appointment.id);
    await logAudit("delete", "Citas", "appointment", appointment.id, "Baja de cita");
    toast.success("Cita eliminada");
  }

  function handleExport() {
    downloadCSV(`citas-${todayISO()}.csv`, appointments, [
      { key: "appointment_date", label: "Fecha" },
      { key: "appointment_time", label: "Hora" },
      {
        key: "employee_id",
        label: "Empleado",
        value: (row) => {
          const employee = employeeById.get(row.employee_id);
          return employee ? `${employee.last_name}, ${employee.first_name}` : "";
        },
      },
      { key: "reason", label: "Motivo" },
      {
        key: "professional_id",
        label: "Profesional",
        value: (row) => (row.professional_id ? professionalById.get(row.professional_id) ?? "" : ""),
      },
      { key: "status", label: "Estado", value: (row) => APPOINTMENT_STATUS_LABELS[row.status] },
    ]);
    toast.success("Agenda exportada");
  }

  return (
    <>
      <PageHeader
        title="Citas médicas"
        description="Agenda de turnos, controles y exámenes."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Exportar
            </Button>
            {canEdit ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Nueva cita
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Citas de hoy" value={todayList.length} icon={<CalendarDays className="h-5 w-5" />} />
        <StatCard label="Próximas" value={upcoming} tone="sky" hint="Programadas a futuro" />
        <StatCard label="Sin registrar" value={missing} tone="amber" hint="Programadas que ya pasaron" />
        <StatCard label="Atendidas" value={attended} tone="emerald" hint="Histórico" />
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="p-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar empleado o motivo..." className="pl-9" />
              </div>
              <Select value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} aria-label="Profesional">
                <option value="">Profesionales</option>
                {professionals.map((professional) => (
                  <option key={professional.id} value={professional.id}>{professional.full_name}</option>
                ))}
              </Select>
              <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Estado">
                <option value="">Estados</option>
                {Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </Select>
              <Button
                variant="outline"
                size="sm"
                className="h-10"
                onClick={() => {
                  setFrom(today);
                  setTo(today);
                }}
              >
                Ver hoy
              </Button>
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-medium">
              <CalendarClock className="h-4 w-4 text-primary" /> Agenda de hoy · {formatDateLong(today)}
            </p>
            {todayList.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">No hay citas para hoy.</p>
            ) : (
              <div className="space-y-2">
                {todayList.slice(0, 4).map((appointment) => {
                  const employee = employeeById.get(appointment.employee_id);
                  return (
                    <div key={appointment.id} className="flex items-center gap-2 text-sm">
                      <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">
                        {appointment.appointment_time}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {employee ? `${employee.last_name}, ${employee.first_name}` : "Empleado"}
                      </span>
                      <AppointmentStatusBadge status={appointment.status} />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        {appointments.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-6 w-6" />}
            title="No hay citas en el rango"
            description={canEdit ? "Ajustá las fechas o agendá una nueva cita." : "Ajustá las fechas para ver otros turnos."}
            action={canEdit ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Nueva cita</Button> : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha y hora</TableHead>
                <TableHead>Empleado</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Profesional</TableHead>
                <TableHead>Institución</TableHead>
                <TableHead>Estado</TableHead>
                {canEdit ? <TableHead className="text-right">Acciones</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.slice(0, 200).map((appointment) => {
                const employee = employeeById.get(appointment.employee_id);
                const isPast = appointment.appointment_date < today;
                return (
                  <TableRow key={appointment.id}>
                    <TableCell className="whitespace-nowrap">
                      <p className="font-medium">{formatDate(appointment.appointment_date)}</p>
                      <p className={`text-xs ${isPast && appointment.status === "programada" ? "text-amber-600" : "text-muted-foreground"}`}>
                        {appointment.appointment_time} hs
                      </p>
                    </TableCell>
                    <TableCell>
                      {employee ? (
                        <Link href={`/empleados/${employee.id}`} className="hover:text-primary">
                          <p className="font-medium">{employee.last_name}, {employee.first_name}</p>
                          <p className="text-xs text-muted-foreground">DNI {employee.dni}</p>
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="max-w-44 truncate">{appointment.reason}</TableCell>
                    <TableCell className="max-w-40 truncate">{appointment.professional_id ? professionalById.get(appointment.professional_id) ?? "—" : "—"}</TableCell>
                    <TableCell className="max-w-40 truncate text-sm">{appointment.institution_id ? institutionById.get(appointment.institution_id) ?? "—" : "—"}</TableCell>
                    <TableCell><AppointmentStatusBadge status={appointment.status} /></TableCell>
                    {canEdit ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {appointment.status === "programada" ? (
                            <>
                              <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => void setAppointmentStatus(appointment, "atendida")} aria-label="Marcar atendida">
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => void setAppointmentStatus(appointment, "cancelada")} aria-label="Cancelar">
                                <X className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => void setAppointmentStatus(appointment, "ausente")} aria-label="Marcar ausente">
                                <span className="text-[10px] font-semibold">AUS</span>
                              </Button>
                            </>
                          ) : null}
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeAppointment(appointment)} aria-label="Eliminar">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <AppointmentForm
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        professionals={professionals}
        institutions={institutions}
        onCreate={async (values) => {
          const created = await create("appointments", values);
          await logAudit("create", "Citas", "appointment", created.id, `Cita ${values.appointment_date} ${values.appointment_time}`);
          toast.success("Cita agendada");
        }}
      />
    </>
  );
}

function AppointmentForm({
  open,
  onOpenChange,
  employees,
  professionals,
  institutions,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: { id: string; first_name: string; last_name: string; dni: string }[];
  professionals: { id: string; full_name: string }[];
  institutions: { id: string; name: string }[];
  onCreate: (values: {
    employee_id: string;
    professional_id: string | null;
    institution_id: string | null;
    appointment_date: string;
    appointment_time: string;
    reason: string;
    status: AppointmentStatus;
    notes: string | null;
  }) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employee_id: "",
    professional_id: "",
    institution_id: "",
    appointment_date: todayISO(),
    appointment_time: "09:00",
    reason: REASONS[0],
    notes: "",
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.employee_id) {
      toast.error("Seleccioná un empleado.");
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        employee_id: form.employee_id,
        professional_id: form.professional_id || null,
        institution_id: form.institution_id || null,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        reason: form.reason,
        status: "programada",
        notes: form.notes.trim() || null,
      });
      onOpenChange(false);
      setForm({ ...form, employee_id: "", notes: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo agendar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Nueva cita</DialogTitle>
        <DialogDescription>Agendá un turno médico o examen.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Empleado" required>
          <Select value={form.employee_id} onChange={(event) => setForm({ ...form, employee_id: event.target.value })} required>
            <option value="">Seleccionar...</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.last_name}, {employee.first_name} · DNI {employee.dni}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" required>
            <Input type="date" value={form.appointment_date} onChange={(event) => setForm({ ...form, appointment_date: event.target.value })} required />
          </Field>
          <Field label="Hora" required>
            <Input type="time" value={form.appointment_time} onChange={(event) => setForm({ ...form, appointment_time: event.target.value })} required />
          </Field>
          <Field label="Profesional">
            <Select value={form.professional_id} onChange={(event) => setForm({ ...form, professional_id: event.target.value })}>
              <option value="">Sin asignar</option>
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>{professional.full_name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Institución">
            <Select value={form.institution_id} onChange={(event) => setForm({ ...form, institution_id: event.target.value })}>
              <option value="">Sin institución</option>
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>{institution.name}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Motivo">
          <Select value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })}>
            {REASONS.map((reason) => (
              <option key={reason} value={reason}>{reason}</option>
            ))}
          </Select>
        </Field>
        <Field label="Notas">
          <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Agendando..." : "Agendar cita"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
