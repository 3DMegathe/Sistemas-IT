"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, HardHat, Plus, Search, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { ArtStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatDate, todayISO } from "@/lib/format";
import { ART_STATUS_LABELS, type ArtCase } from "@/lib/types";

const INJURY_TYPES = ["Esguince", "Contusión", "Herida cortante", "Lumbalgia", "Fractura", "Quemadura", "Intoxicación", "Enfermedad profesional"];
const BODY_PARTS = ["Tobillo derecho", "Tobillo izquierdo", "Mano izquierda", "Mano derecha", "Zona lumbar", "Rodilla", "Muñeca", "Cabeza", "Ojo", "Otro"];

export default function ArtPage() {
  const { data, create, update, remove, logAudit } = useData();
  const { user } = useSession();
  const canEdit = !user || user.role !== "empresa";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [providerId, setProviderId] = useState("");
  const [open, setOpen] = useState(false);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const providers = useMemo(() => data.art_providers.filter((item) => !item.deleted_at), [data.art_providers]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const providerById = useMemo(() => new Map(providers.map((item) => [item.id, item.name])), [providers]);

  const cases = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.art_cases
      .filter((item) => !item.deleted_at)
      .filter((item) => {
        if (status && item.status !== status) return false;
        if (providerId && item.art_provider_id !== providerId) return false;
        if (!term) return true;
        const employee = employeeById.get(item.employee_id);
        return [item.case_number ?? "", item.injury_type, item.body_part ?? "", employee?.first_name ?? "", employee?.last_name ?? "", employee?.dni ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.case_date.localeCompare(a.case_date));
  }, [data.art_cases, query, status, providerId, employeeById]);

  const openCases = cases.filter((item) => item.status === "en_tratamiento");
  const discharged = cases.filter((item) => item.status === "alta_medica");
  const restDays = cases.reduce((total, item) => total + item.rest_days, 0);

  async function discharge(item: ArtCase) {
    if (!window.confirm(`¿Registrar alta médica del caso ${item.case_number ?? ""}?`)) return;
    await update("art_cases", item.id, { status: "alta_medica", discharge_date: todayISO(), next_attention: null });
    await logAudit("update", "ART", "art_case", item.id, "Alta médica registrada");
    toast.success("Alta médica registrada");
  }

  async function removeCase(item: ArtCase) {
    if (!window.confirm("¿Eliminar este caso ART?")) return;
    await remove("art_cases", item.id);
    await logAudit("delete", "ART", "art_case", item.id, "Baja de caso ART");
    toast.success("Caso eliminado");
  }

  function handleExport() {
    downloadCSV(`art-${todayISO()}.csv`, cases, [
      { key: "case_number", label: "Caso" },
      {
        key: "employee_id",
        label: "Empleado",
        value: (row) => {
          const employee = employeeById.get(row.employee_id);
          return employee ? `${employee.last_name}, ${employee.first_name}` : "";
        },
      },
      { key: "case_date", label: "Fecha" },
      { key: "injury_type", label: "Lesión" },
      { key: "body_part", label: "Zona" },
      { key: "art_provider_id", label: "ART", value: (row) => (row.art_provider_id ? providerById.get(row.art_provider_id) ?? "" : "") },
      { key: "rest_days", label: "Días de reposo" },
      { key: "status", label: "Estado", value: (row) => ART_STATUS_LABELS[row.status] },
      { key: "discharge_date", label: "Alta médica" },
    ]);
    toast.success("Casos exportados");
  }

  return (
    <>
      <PageHeader
        title="ART y accidentes"
        description="Casos de accidentes de trabajo y enfermedades profesionales."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Exportar
            </Button>
            {canEdit ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Abrir caso
              </Button>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="En tratamiento" value={openCases.length} icon={<HardHat className="h-5 w-5" />} tone="amber" hint="Casos abiertos" />
        <StatCard label="Altas médicas" value={discharged.length} tone="emerald" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Días de reposo" value={restDays} tone="rose" />
        <StatCard label="Prestadores ART" value={providers.length} tone="violet" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-4">
        <Card className="lg:col-span-3">
          <CardContent className="grid gap-3 p-4 md:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar caso, empleado o lesión..." className="pl-9" />
            </div>
            <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Estado">
              <option value="">Todos los estados</option>
              {Object.entries(ART_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
            <Select value={providerId} onChange={(event) => setProviderId(event.target.value)} aria-label="Prestador">
              <option value="">Todas las ART</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.name}</option>
              ))}
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Casos por ART</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {providers.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sin prestadores cargados.</p>
            ) : (
              providers.map((provider) => (
                <div key={provider.id} className="flex items-center justify-between text-xs">
                  <span className="truncate text-muted-foreground">{provider.name}</span>
                  <span className="font-semibold">
                    {data.art_cases.filter((item) => !item.deleted_at && item.art_provider_id === provider.id).length}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        {cases.length === 0 ? (
          <EmptyState
            icon={<HardHat className="h-6 w-6" />}
            title="No hay casos ART"
            description={canEdit ? "Registrá un accidente de trabajo para iniciar el seguimiento." : "No hay casos para los filtros aplicados."}
            action={canEdit ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Abrir caso</Button> : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Caso</TableHead>
                <TableHead>Empleado</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Lesión</TableHead>
                <TableHead>ART</TableHead>
                <TableHead>Reposo</TableHead>
                <TableHead>Próxima atención</TableHead>
                <TableHead>Estado</TableHead>
                {canEdit ? <TableHead className="text-right">Acciones</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {cases.map((item) => {
                const employee = employeeById.get(item.employee_id);
                return (
                  <TableRow key={item.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{item.case_number ?? "—"}</TableCell>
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
                    <TableCell className="whitespace-nowrap">{formatDate(item.case_date)}</TableCell>
                    <TableCell>
                      <p className="font-medium">{item.injury_type}</p>
                      <p className="text-xs text-muted-foreground">{item.body_part ?? "—"}</p>
                    </TableCell>
                    <TableCell className="max-w-36 truncate text-sm">{item.art_provider_id ? providerById.get(item.art_provider_id) ?? "—" : "—"}</TableCell>
                    <TableCell>{item.rest_days} días</TableCell>
                    <TableCell className="whitespace-nowrap">{item.status === "en_tratamiento" ? formatDate(item.next_attention) : `Alta ${formatDate(item.discharge_date)}`}</TableCell>
                    <TableCell><ArtStatusBadge status={item.status} /></TableCell>
                    {canEdit ? (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {item.status === "en_tratamiento" ? (
                            <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => void discharge(item)} aria-label="Alta médica">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </Button>
                          ) : null}
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeCase(item)} aria-label="Eliminar">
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

      <ArtForm
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        providers={providers}
        nextNumber={`ART-${new Date().getFullYear()}-${String(data.art_cases.length + 121)}`}
        onCreate={async (values) => {
          const created = await create("art_cases", values);
          await logAudit("create", "ART", "art_case", created.id, `Caso ${values.case_number}: ${values.injury_type}`);
          toast.success("Caso ART abierto");
        }}
      />
    </>
  );
}

function ArtForm({
  open,
  onOpenChange,
  employees,
  providers,
  nextNumber,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: { id: string; first_name: string; last_name: string; dni: string }[];
  providers: { id: string; name: string }[];
  nextNumber: string;
  onCreate: (values: {
    employee_id: string;
    art_provider_id: string | null;
    case_number: string;
    case_date: string;
    injury_type: string;
    body_part: string | null;
    status: ArtCase["status"];
    rest_days: number;
    next_attention: string | null;
    discharge_date: string | null;
    notes: string | null;
  }) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employee_id: "",
    art_provider_id: providers[0]?.id ?? "",
    case_number: nextNumber,
    case_date: todayISO(),
    injury_type: INJURY_TYPES[0],
    body_part: BODY_PARTS[0],
    rest_days: "7",
    next_attention: "",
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
        art_provider_id: form.art_provider_id || null,
        case_number: form.case_number,
        case_date: form.case_date,
        injury_type: form.injury_type,
        body_part: form.body_part || null,
        status: "en_tratamiento",
        rest_days: Number(form.rest_days) || 0,
        next_attention: form.next_attention || null,
        discharge_date: null,
        notes: form.notes.trim() || null,
      });
      onOpenChange(false);
      setForm({ ...form, employee_id: "", notes: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo abrir el caso.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Abrir caso ART</DialogTitle>
        <DialogDescription>Registrá el accidente o enfermedad profesional.</DialogDescription>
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
          <Field label="N° de caso">
            <Input value={form.case_number} onChange={(event) => setForm({ ...form, case_number: event.target.value })} />
          </Field>
          <Field label="Fecha del siniestro">
            <Input type="date" value={form.case_date} onChange={(event) => setForm({ ...form, case_date: event.target.value })} />
          </Field>
          <Field label="Tipo de lesión">
            <Select value={form.injury_type} onChange={(event) => setForm({ ...form, injury_type: event.target.value })}>
              {INJURY_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </Select>
          </Field>
          <Field label="Zona afectada">
            <Select value={form.body_part} onChange={(event) => setForm({ ...form, body_part: event.target.value })}>
              {BODY_PARTS.map((part) => (
                <option key={part} value={part}>{part}</option>
              ))}
            </Select>
          </Field>
          <Field label="Prestador ART">
            <Select value={form.art_provider_id} onChange={(event) => setForm({ ...form, art_provider_id: event.target.value })}>
              <option value="">Sin prestador</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Días de reposo">
            <Input type="number" min={0} value={form.rest_days} onChange={(event) => setForm({ ...form, rest_days: event.target.value })} />
          </Field>
        </div>
        <Field label="Próxima atención">
          <Input type="date" value={form.next_attention} onChange={(event) => setForm({ ...form, next_attention: event.target.value })} />
        </Field>
        <Field label="Notas">
          <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Abrir caso"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
