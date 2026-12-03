"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarOff, CheckCircle2, Download, FileBadge, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { LeaveStatusBadge } from "@/components/status-badge";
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
import { downloadCSV } from "@/lib/csv";
import { daysBetween, formatDate, todayISO } from "@/lib/format";
import { LEAVE_STATUS_LABELS, type MedicalLeave } from "@/lib/types";

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

export default function LeavesPage() {
  const { data, create, update, remove, logAudit } = useData();
  const { user } = useSession();
  const canEdit = !user || user.role !== "empresa";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState(isoDaysAgo(180));
  const [to, setTo] = useState(todayISO());
  const [open, setOpen] = useState(false);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);

  const leaves = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.medical_leaves
      .filter((leave) => !leave.deleted_at)
      .filter((leave) => {
        if (status && leave.status !== status) return false;
        if (leave.date_to < from || leave.date_from > to) return false;
        if (!term) return true;
        const employee = employeeById.get(leave.employee_id);
        return [leave.diagnosis ?? "", leave.certificate_number ?? "", employee?.first_name ?? "", employee?.last_name ?? "", employee?.dni ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.date_from.localeCompare(a.date_from));
  }, [data.medical_leaves, query, status, from, to, employeeById]);

  const active = data.medical_leaves.filter((leave) => !leave.deleted_at && leave.status === "activa");
  const pending = data.medical_leaves.filter((leave) => !leave.deleted_at && leave.status === "pendiente");
  const totalDays = leaves.reduce((total, leave) => total + leave.days, 0);
  const withCertificate = leaves.filter((leave) => Boolean(leave.certificate_number)).length;

  async function finalize(leave: MedicalLeave) {
    await update("medical_leaves", leave.id, { status: "finalizada" });
    const otherActive = data.medical_leaves.some(
      (item) => item.id !== leave.id && !item.deleted_at && item.employee_id === leave.employee_id && item.status === "activa"
    );
    if (!otherActive) {
      await update("employees", leave.employee_id, { status: "activo" });
    }
    await logAudit("update", "Licencias", "medical_leave", leave.id, "Licencia finalizada");
    toast.success("Licencia finalizada");
  }

  async function removeLeave(leave: MedicalLeave) {
    if (!window.confirm("¿Eliminar esta licencia?")) return;
    await remove("medical_leaves", leave.id);
    await logAudit("delete", "Licencias", "medical_leave", leave.id, "Baja de licencia");
    toast.success("Licencia eliminada");
  }

  function handleExport() {
    downloadCSV(`licencias-${todayISO()}.csv`, leaves, [
      {
        key: "employee_id",
        label: "Empleado",
        value: (row) => {
          const employee = employeeById.get(row.employee_id);
          return employee ? `${employee.last_name}, ${employee.first_name}` : "";
        },
      },
      { key: "dni", label: "DNI", value: (row) => employeeById.get(row.employee_id)?.dni ?? "" },
      { key: "date_from", label: "Desde" },
      { key: "date_to", label: "Hasta" },
      { key: "days", label: "Días" },
      { key: "diagnosis", label: "Diagnóstico" },
      { key: "certificate_number", label: "Certificado" },
      { key: "status", label: "Estado", value: (row) => LEAVE_STATUS_LABELS[row.status] },
    ]);
    toast.success("Licencias exportadas");
    void logAudit("export", "Licencias", "medical_leave", null, "Exportación de licencias");
  }

  return (
    <>
      <PageHeader
        title="Licencias"
        description="Certificados médicos, ausentismo y estados de licencia."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Exportar
            </Button>
            {canEdit ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Registrar licencia
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Activas" value={active.length} icon={<CalendarOff className="h-5 w-5" />} tone="amber" hint="Requieren seguimiento" />
        <StatCard label="Pendientes" value={pending.length} tone="sky" hint="Sin certificado o aprobación" />
        <StatCard label="Días en el período" value={totalDays} tone="rose" />
        <StatCard label="Con certificado" value={withCertificate} tone="emerald" icon={<FileBadge className="h-5 w-5" />} />
      </div>

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar empleado, diagnóstico o certificado..." className="pl-9" />
          </div>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Estado">
            <option value="">Todos los estados</option>
            {Object.entries(LEAVE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
        </CardContent>
      </Card>

      <Card>
        {leaves.length === 0 ? (
          <EmptyState
            icon={<CalendarOff className="h-6 w-6" />}
            title="No hay licencias en el período"
            description={canEdit ? "Registrá una licencia o ampliá el rango de fechas." : "Ampliá el rango de fechas para ver otras licencias."}
            action={canEdit ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Registrar licencia</Button> : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empleado</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead>Hasta</TableHead>
                <TableHead>Días</TableHead>
                <TableHead>Diagnóstico</TableHead>
                <TableHead>Certificado</TableHead>
                <TableHead>Estado</TableHead>
                {canEdit ? <TableHead className="text-right">Acciones</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaves.slice(0, 200).map((leave) => {
                const employee = employeeById.get(leave.employee_id);
                return (
                  <TableRow key={leave.id}>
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
                    <TableCell className="whitespace-nowrap">{formatDate(leave.date_from)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(leave.date_to)}</TableCell>
                    <TableCell><span className="font-semibold">{leave.days}</span></TableCell>
                    <TableCell className="max-w-52 truncate">{leave.diagnosis ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{leave.certificate_number ?? "—"}</TableCell>
                    <TableCell><LeaveStatusBadge status={leave.status} /></TableCell>
                    {canEdit ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {leave.status !== "finalizada" ? (
                            <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => void finalize(leave)} aria-label="Finalizar">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeLeave(leave)} aria-label="Eliminar">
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

      <LeaveForm
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        onCreate={async (values) => {
          const created = await create("medical_leaves", values);
          if (values.status === "activa") {
            await update("employees", values.employee_id, { status: "licencia" });
          }
          await logAudit("create", "Licencias", "medical_leave", created.id, `Licencia ${values.date_from} a ${values.date_to}`);
          toast.success("Licencia registrada");
        }}
      />
    </>
  );
}

function LeaveForm({
  open,
  onOpenChange,
  employees,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: { id: string; first_name: string; last_name: string; dni: string }[];
  onCreate: (values: {
    employee_id: string;
    date_from: string;
    date_to: string;
    days: number;
    diagnosis: string | null;
    status: MedicalLeave["status"];
    certificate_number: string | null;
  }) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employee_id: "",
    date_from: todayISO(),
    date_to: todayISO(),
    diagnosis: "",
    certificate_number: "",
    status: "activa" as MedicalLeave["status"],
  });
  const days = daysBetween(form.date_from, form.date_to);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.employee_id) {
      toast.error("Seleccioná un empleado.");
      return;
    }
    if (form.date_to < form.date_from) {
      toast.error("La fecha de fin no puede ser anterior al inicio.");
      return;
    }
    setSaving(true);
    try {
      await onCreate({
        employee_id: form.employee_id,
        date_from: form.date_from,
        date_to: form.date_to,
        days,
        diagnosis: form.diagnosis.trim() || null,
        status: form.status,
        certificate_number: form.certificate_number.trim() || null,
      });
      onOpenChange(false);
      setForm({ ...form, employee_id: "", diagnosis: "", certificate_number: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo registrar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Registrar licencia</DialogTitle>
        <DialogDescription>La licencia activa marca al empleado como “con licencia”.</DialogDescription>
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
          <Field label="Desde" required>
            <Input type="date" value={form.date_from} onChange={(event) => setForm({ ...form, date_from: event.target.value })} required />
          </Field>
          <Field label="Hasta" required>
            <Input type="date" value={form.date_to} onChange={(event) => setForm({ ...form, date_to: event.target.value })} required />
          </Field>
          <Field label="Días" hint={`${days} días corridos`}>
            <Input value={days} readOnly />
          </Field>
          <Field label="Estado">
            <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as MedicalLeave["status"] })}>
              {Object.entries(LEAVE_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Certificado N°">
          <Input value={form.certificate_number} onChange={(event) => setForm({ ...form, certificate_number: event.target.value })} placeholder="CERT-2026-0001" />
        </Field>
        <Field label="Diagnóstico">
          <Input value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Registrar"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
