"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Eye, Pencil, Plus, Search, ShieldCheck, Stethoscope, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { Badge } from "@/components/ui/badge";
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
import { formatDate, formatDateTime, todayISO } from "@/lib/format";
import type { MedicalRecord } from "@/lib/types";

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

export default function MedicalRecordsPage() {
  const { data, create, update, remove, logAudit } = useData();
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const [professionalId, setProfessionalId] = useState("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState(isoDaysAgo(180));
  const [to, setTo] = useState(todayISO());
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MedicalRecord | null>(null);
  const [viewing, setViewing] = useState<MedicalRecord | null>(null);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const professionals = useMemo(() => data.professionals.filter((item) => !item.deleted_at), [data.professionals]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const professionalById = useMemo(
    () => new Map(professionals.map((item) => [item.id, item.full_name])),
    [professionals]
  );

  const records = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.medical_records
      .filter((record) => !record.deleted_at)
      .filter((record) => {
        if (professionalId && record.professional_id !== professionalId) return false;
        if (type && record.record_type !== type) return false;
        if (record.record_date < from || record.record_date > to) return false;
        if (!term) return true;
        const employee = employeeById.get(record.employee_id);
        return [record.diagnosis, record.treatment ?? "", employee?.first_name ?? "", employee?.last_name ?? "", employee?.dni ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.record_date.localeCompare(a.record_date));
  }, [data.medical_records, query, professionalId, type, from, to, employeeById]);

  const types = useMemo(
    () => Array.from(new Set(data.catalogs.filter((item) => item.kind === "record_type" && !item.deleted_at).map((item) => item.name))),
    [data.catalogs]
  );

  const restDays = records.reduce((total, record) => total + record.rest_days, 0);
  const withRest = records.filter((record) => record.rest_days > 0).length;

  const canRead = !user || user.role !== "empresa";
  const canEdit = !user || ["admin", "medico", "profesional"].includes(user.role);

  if (!canRead) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6" />}
        title="Acceso restringido"
        description="La historia clínica detallada está reservada al equipo de salud laboral."
      />
    );
  }

  function handleExport() {
    downloadCSV(`atenciones-${todayISO()}.csv`, records, [
      { key: "record_date", label: "Fecha" },
      {
        key: "employee_id",
        label: "Empleado",
        value: (row) => {
          const employee = employeeById.get(row.employee_id);
          return employee ? `${employee.last_name}, ${employee.first_name}` : "";
        },
      },
      { key: "dni", label: "DNI", value: (row) => employeeById.get(row.employee_id)?.dni ?? "" },
      { key: "record_type", label: "Tipo" },
      { key: "diagnosis", label: "Diagnóstico" },
      { key: "treatment", label: "Tratamiento" },
      { key: "rest_days", label: "Días de reposo" },
      {
        key: "professional_id",
        label: "Profesional",
        value: (row) => (row.professional_id ? professionalById.get(row.professional_id) ?? "" : ""),
      },
    ]);
    toast.success("Atenciones exportadas");
    void logAudit("export", "Historias clínicas", "medical_record", null, "Exportación de atenciones");
  }

  async function removeRecord(record: MedicalRecord) {
    if (!window.confirm("¿Eliminar esta atención de la historia clínica? La acción queda auditada.")) return;
    await remove("medical_records", record.id);
    await logAudit("delete", "Historias clínicas", "medical_record", record.id, `Baja de atención: ${record.diagnosis}`);
    toast.success("Atención dada de baja");
  }

  return (
    <>
      <PageHeader
        title="Historias clínicas"
        description="Atenciones, diagnósticos y versiones de la historia laboral."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Exportar
            </Button>
            {canEdit ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Nueva atención
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Atenciones" value={records.length} hint="En el período seleccionado" icon={<Stethoscope className="h-5 w-5" />} />
        <StatCard label="Con reposo" value={withRest} hint="Atenciones que generaron baja" tone="amber" />
        <StatCard label="Días de reposo" value={restDays} hint="Total acumulado" tone="rose" />
      </div>

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-3 xl:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por empleado, DNI o diagnóstico..." className="pl-9" />
          </div>
          <Select value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} aria-label="Profesional">
            <option value="">Todos los profesionales</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>{professional.full_name}</option>
            ))}
          </Select>
          <Select value={type} onChange={(event) => setType(event.target.value)} aria-label="Tipo">
            <option value="">Todos los tipos</option>
            {types.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
        </CardContent>
      </Card>

      <Card>
        {records.length === 0 ? (
          <EmptyState
            icon={<Stethoscope className="h-6 w-6" />}
            title="No hay atenciones en el período"
            description={canEdit ? "Ajustá los filtros o registrá una nueva atención." : "Ajustá los filtros de búsqueda."}
            action={canEdit ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Nueva atención</Button> : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Empleado</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Diagnóstico</TableHead>
                <TableHead>Profesional</TableHead>
                <TableHead>Reposo</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.slice(0, 200).map((record) => {
                const employee = employeeById.get(record.employee_id);
                return (
                  <TableRow key={record.id}>
                    <TableCell className="whitespace-nowrap">{formatDate(record.record_date)}</TableCell>
                    <TableCell>
                      {employee ? (
                        <Link href={`/empleados/${employee.id}`} className="hover:text-primary">
                          <p className="font-medium">{employee.last_name}, {employee.first_name}</p>
                          <p className="text-xs text-muted-foreground">DNI {employee.dni}</p>
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-40 truncate text-sm">{record.record_type}</TableCell>
                    <TableCell className="max-w-56 truncate font-medium">{record.diagnosis}</TableCell>
                    <TableCell className="max-w-40 truncate text-sm">
                      {record.professional_id ? professionalById.get(record.professional_id) ?? "—" : "—"}
                    </TableCell>
                    <TableCell>
                      {record.rest_days > 0 ? <Badge variant="warning">{record.rest_days} días</Badge> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setViewing(record)} aria-label="Ver">
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {canEdit ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditing(record);
                              setOpen(true);
                            }}
                            aria-label="Editar"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                        {canEdit ? (
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeRecord(record)} aria-label="Eliminar">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <RecordEditor open={open} onOpenChange={setOpen} record={editing} />
      <RecordViewer record={viewing} onOpenChange={setViewing} />
    </>
  );
}

function RecordEditor({
  open,
  onOpenChange,
  record,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record: MedicalRecord | null;
}) {
  const { data, create, update, logAudit } = useData();
  const { user } = useSession();
  const employees = data.employees.filter((item) => !item.deleted_at).sort((a, b) => a.last_name.localeCompare(b.last_name));
  const professionals = data.professionals.filter((item) => !item.deleted_at);
  const institutions = data.institutions.filter((item) => !item.deleted_at);
  const types = data.catalogs.filter((item) => item.kind === "record_type" && !item.deleted_at);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    employee_id: employees[0]?.id ?? "",
    record_date: todayISO(),
    record_type: types[0]?.name ?? "Atención médica",
    professional_id: professionals[0]?.id ?? "",
    institution_id: "",
    diagnosis: "",
    treatment: "",
    observations: "",
    rest_days: "0",
    next_appointment: "",
  });

  const key = `${open}-${record?.id ?? "new"}`;
  const [lastKey, setLastKey] = useState(key);
  if (key !== lastKey) {
    setLastKey(key);
    setError(null);
    setForm(
      record
        ? {
            employee_id: record.employee_id,
            record_date: record.record_date,
            record_type: record.record_type,
            professional_id: record.professional_id ?? "",
            institution_id: record.institution_id ?? "",
            diagnosis: record.diagnosis,
            treatment: record.treatment ?? "",
            observations: record.observations ?? "",
            rest_days: String(record.rest_days),
            next_appointment: record.next_appointment ?? "",
          }
        : {
            employee_id: employees[0]?.id ?? "",
            record_date: todayISO(),
            record_type: types[0]?.name ?? "Atención médica",
            professional_id: professionals[0]?.id ?? "",
            institution_id: "",
            diagnosis: "",
            treatment: "",
            observations: "",
            rest_days: "0",
            next_appointment: "",
          }
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.employee_id) {
      setError("Seleccioná un empleado.");
      return;
    }
    if (!form.diagnosis.trim()) {
      setError("El diagnóstico es obligatorio.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        employee_id: form.employee_id,
        professional_id: form.professional_id || null,
        institution_id: form.institution_id || null,
        record_date: form.record_date,
        record_type: form.record_type,
        diagnosis: form.diagnosis.trim(),
        treatment: form.treatment.trim() || null,
        observations: form.observations.trim() || null,
        rest_days: Number(form.rest_days) || 0,
        next_appointment: form.next_appointment || null,
      };
      if (record) {
        const versions = data.medical_record_versions.filter((item) => item.medical_record_id === record.id);
        await create("medical_record_versions", {
          medical_record_id: record.id,
          version: versions.length + 1,
          snapshot: {
            diagnosis: record.diagnosis,
            treatment: record.treatment,
            observations: record.observations,
            rest_days: record.rest_days,
          },
          created_by: user?.id ?? null,
        });
        await update("medical_records", record.id, payload);
        await logAudit("update", "Historias clínicas", "medical_record", record.id, `Nueva versión: ${payload.diagnosis}`);
        toast.success("Atención actualizada");
      } else {
        const created = await create("medical_records", { ...payload, created_by: user?.id ?? null });
        await logAudit("create", "Historias clínicas", "medical_record", created.id, `Atención registrada: ${payload.diagnosis}`);
        toast.success("Atención registrada");
      }
      onOpenChange(false);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : "No se pudo guardar.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>{record ? "Editar atención" : "Nueva atención"}</DialogTitle>
        <DialogDescription>
          {record ? "Se guardará una versión con el contenido anterior." : "La atención queda asociada al legajo del empleado."}
        </DialogDescription>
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
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Fecha" required>
            <Input type="date" value={form.record_date} onChange={(event) => setForm({ ...form, record_date: event.target.value })} required />
          </Field>
          <Field label="Tipo">
            <Select value={form.record_type} onChange={(event) => setForm({ ...form, record_type: event.target.value })}>
              {(types.length > 0 ? types.map((item) => item.name) : ["Atención médica"]).map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Días de reposo">
            <Input type="number" min={0} value={form.rest_days} onChange={(event) => setForm({ ...form, rest_days: event.target.value })} />
          </Field>
          <Field label="Profesional" className="sm:col-span-2">
            <Select value={form.professional_id} onChange={(event) => setForm({ ...form, professional_id: event.target.value })}>
              <option value="">Sin profesional</option>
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
        <Field label="Diagnóstico" required>
          <Input value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} required />
        </Field>
        <Field label="Tratamiento">
          <Textarea value={form.treatment} onChange={(event) => setForm({ ...form, treatment: event.target.value })} />
        </Field>
        <Field label="Observaciones">
          <Textarea value={form.observations} onChange={(event) => setForm({ ...form, observations: event.target.value })} />
        </Field>
        <Field label="Próximo control">
          <Input type="date" value={form.next_appointment} onChange={(event) => setForm({ ...form, next_appointment: event.target.value })} />
        </Field>
        {error ? <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function RecordViewer({
  record,
  onOpenChange,
}: {
  record: MedicalRecord | null;
  onOpenChange: (record: MedicalRecord | null) => void;
}) {
  const { data } = useData();
  if (!record) return null;
  const employee = data.employees.find((item) => item.id === record.employee_id);
  const professional = data.professionals.find((item) => item.id === record.professional_id);
  const institution = data.institutions.find((item) => item.id === record.institution_id);
  const versions = data.medical_record_versions
    .filter((item) => item.medical_record_id === record.id && !item.deleted_at)
    .sort((a, b) => b.version - a.version);

  return (
    <Dialog open={Boolean(record)} onOpenChange={(open) => !open && onOpenChange(null)} className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>{record.diagnosis}</DialogTitle>
        <DialogDescription>
          {employee ? `${employee.last_name}, ${employee.first_name}` : "Empleado"} · {formatDate(record.record_date)} · {record.record_type}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Profesional</p>
            <p>{professional?.full_name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Institución</p>
            <p>{institution?.name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Reposo</p>
            <p>{record.rest_days} días</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Próximo control</p>
            <p>{formatDate(record.next_appointment)}</p>
          </div>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Tratamiento</p>
          <p className="mt-1 whitespace-pre-wrap">{record.treatment ?? "—"}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Observaciones</p>
          <p className="mt-1 whitespace-pre-wrap">{record.observations ?? "—"}</p>
        </div>
        {versions.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Versiones</p>
            {versions.map((version) => (
              <div key={version.id} className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                <p className="font-medium">v{version.version} · {formatDateTime(version.created_at)}</p>
                <p className="mt-1 text-muted-foreground">{String(version.snapshot.diagnosis ?? "")}</p>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(null)}>Cerrar</Button>
      </DialogFooter>
    </Dialog>
  );
}
