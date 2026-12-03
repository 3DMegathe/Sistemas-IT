"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  BellRing,
  Briefcase,
  CalendarClock,
  CalendarOff,
  Download,
  FileText,
  HardHat,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Stethoscope,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { EmployeeFormDialog } from "@/components/employee-form";
import {
  AppointmentStatusBadge,
  ArtStatusBadge,
  EmployeeStatusBadge,
  LeaveStatusBadge,
} from "@/components/status-badge";
import { useSession } from "@/components/session-provider";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { age, daysBetween, formatBytes, formatDate, formatDateTime, formatRelative, todayISO } from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS, ART_STATUS_LABELS, ROLE_LABELS, LEAVE_STATUS_LABELS } from "@/lib/types";
import type {
  Appointment,
  AppointmentStatus,
  ArtCase,
  DocumentRow,
  Employee,
  HrNote,
  MedicalLeave,
  MedicalRecord,
  RecordVersion,
} from "@/lib/types";

const POST = "Atención médica";
const POST_TYPES = ["Atención médica", "Control periódico", "Examen preocupacional", "Accidente de trabajo", "Consulta espontánea", "Examen de egreso"];

export default function EmployeeDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useSession();
  const { data, create, update, remove, logAudit, getFile, saveFile } = useData();

  const [editOpen, setEditOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MedicalRecord | null>(null);
  const [viewRecord, setViewRecord] = useState<MedicalRecord | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);

  const employee = useMemo(
    () => data.employees.find((item) => item.id === id && !item.deleted_at) ?? null,
    [data.employees, id]
  );
  const companies = useMemo(() => data.companies.filter((item) => !item.deleted_at), [data.companies]);
  const sectors = useMemo(() => data.sectors.filter((item) => !item.deleted_at), [data.sectors]);
  const professionals = useMemo(
    () => data.professionals.filter((item) => !item.deleted_at),
    [data.professionals]
  );
  const institutions = useMemo(
    () => data.institutions.filter((item) => !item.deleted_at),
    [data.institutions]
  );

  const records = useMemo(
    () =>
      data.medical_records
        .filter((record) => !record.deleted_at && record.employee_id === id)
        .sort((a, b) => b.record_date.localeCompare(a.record_date)),
    [data.medical_records, id]
  );
  const leaves = useMemo(
    () =>
      data.medical_leaves
        .filter((leave) => !leave.deleted_at && leave.employee_id === id)
        .sort((a, b) => b.date_from.localeCompare(a.date_from)),
    [data.medical_leaves, id]
  );
  const appointments = useMemo(
    () =>
      data.appointments
        .filter((appointment) => !appointment.deleted_at && appointment.employee_id === id)
        .sort((a, b) =>
          `${b.appointment_date}T${b.appointment_time}`.localeCompare(
            `${a.appointment_date}T${a.appointment_time}`
          )
        ),
    [data.appointments, id]
  );
  const artCases = useMemo(
    () =>
      data.art_cases
        .filter((item) => !item.deleted_at && item.employee_id === id)
        .sort((a, b) => b.case_date.localeCompare(a.case_date)),
    [data.art_cases, id]
  );
  const documents = useMemo(
    () =>
      data.documents
        .filter((doc) => !doc.deleted_at && doc.employee_id === id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data.documents, id]
  );
  const hrNotes = useMemo(
    () =>
      data.hr_notes
        .filter((note) => !note.deleted_at && note.employee_id === id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data.hr_notes, id]
  );
  const alerts = useMemo(
    () => data.alerts.filter((alert) => !alert.deleted_at && alert.employee_id === id),
    [data.alerts, id]
  );
  const auditLogs = useMemo(
    () =>
      data.audit_logs
        .filter((log) => !log.deleted_at && log.entity_id === id)
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 50),
    [data.audit_logs, id]
  );

  const company = employee?.company_id ? companies.find((item) => item.id === employee.company_id) : null;
  const sector = employee?.sector_id ? sectors.find((item) => item.id === employee.sector_id) : null;
  const professionalById = useMemo(
    () => new Map(professionals.map((item) => [item.id, item])),
    [professionals]
  );
  const institutionById = useMemo(
    () => new Map(institutions.map((item) => [item.id, item])),
    [institutions]
  );

  const activeLeave = leaves.find((leave) => leave.status === "activa");
  const nextAppointment = appointments
    .filter((item) => item.status === "programada" && item.appointment_date >= todayISO())
    .sort((a, b) => a.appointment_date.localeCompare(b.appointment_date))[0];
  const openArt = artCases.filter((item) => item.status === "en_tratamiento").length;
  const canEditEmployee = !user || ["admin", "rrhh"].includes(user.role);
  const canEditClinical = !user || ["admin", "medico", "profesional"].includes(user.role);
  const canEditLeave = !user || user.role !== "empresa";
  const canEditAppointment = !user || user.role !== "empresa";
  const canSeeClinical = !user || user.role !== "empresa";
  const canSeeAudit = !user || ["admin", "rrhh"].includes(user.role);

  if (!employee) {
    return (
      <EmptyState
        icon={<UserRound className="h-6 w-6" />}
        title="Legajo no encontrado"
        description="El empleado no existe o fue dado de baja."
        action={
          <Link href="/empleados">
            <Button size="sm">Volver a empleados</Button>
          </Link>
        }
      />
    );
  }

  async function handleDeleteDocument(doc: DocumentRow) {
    if (!window.confirm(`¿Eliminar "${doc.title}"?`)) return;
    await remove("documents", doc.id);
    await logAudit("delete", "Documentos", "document", doc.id, `Baja de documento ${doc.file_name}`);
    toast.success("Documento eliminado");
  }

  function downloadDocument(doc: DocumentRow) {
    const stored = getFile(doc.id);
    if (!stored) {
      toast.info("Documento demo sin archivo adjunto.");
      return;
    }
    const link = document.createElement("a");
    link.href = stored;
    link.download = doc.file_name;
    link.click();
  }

  return (
    <>
      <Link href="/empleados" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        Volver a empleados
      </Link>

      <Card className="mb-5">
        <CardContent className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center">
          <Avatar name={`${employee.first_name} ${employee.last_name}`} size="xl" src={employee.photo_url} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                {employee.last_name}, {employee.first_name}
              </h1>
              <EmployeeStatusBadge status={employee.status} />
              <Badge variant="outline" className="font-mono text-[11px]">
                {employee.employee_number}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {employee.position ?? "Sin puesto"} · {company?.name ?? "Sin empresa"} · {sector?.name ?? "Sin sector"}
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span>DNI {employee.dni}</span>
              {employee.birth_date ? <span>{age(employee.birth_date)} años</span> : null}
              {employee.email ? (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3 w-3" /> {employee.email}
                </span>
              ) : null}
              {employee.phone ? (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {employee.phone}
                </span>
              ) : null}
              {employee.address ? (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {employee.address}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEditEmployee ? (
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Editar legajo
              </Button>
            ) : null}
            {canEditClinical ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditingRecord(null);
                  setRecordOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Nueva atención
              </Button>
            ) : null}
            {canEditLeave ? (
              <Button variant="outline" size="sm" onClick={() => setLeaveOpen(true)}>
                <CalendarOff className="h-3.5 w-3.5" />
                Licencia
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className={`mb-5 grid gap-4 sm:grid-cols-2 ${canSeeClinical ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        {canSeeClinical ? (
          <StatCard label="Atenciones" value={records.length} hint={`Última: ${formatDate(records[0]?.record_date)}`} icon={<Stethoscope className="h-5 w-5" />} />
        ) : null}
        <StatCard
          label="Licencia actual"
          value={activeLeave ? `${activeLeave.days} días` : "—"}
          hint={activeLeave ? `Hasta ${formatDate(activeLeave.date_to)}` : "Sin licencia activa"}
          tone="amber"
          icon={<CalendarOff className="h-5 w-5" />}
        />
        <StatCard
          label="Próxima cita"
          value={nextAppointment ? formatDate(nextAppointment.appointment_date) : "—"}
          hint={nextAppointment ? `${nextAppointment.appointment_time} hs` : "Sin turnos"}
          tone="sky"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        {canSeeClinical ? (
          <StatCard label="ART abiertos" value={openArt} hint={`${artCases.length} casos totales`} tone="rose" icon={<HardHat className="h-5 w-5" />} />
        ) : null}
      </div>

      <Tabs defaultValue="resumen">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          {canSeeClinical ? <TabsTrigger value="atenciones">Atenciones</TabsTrigger> : null}
          <TabsTrigger value="licencias">Licencias</TabsTrigger>
          <TabsTrigger value="citas">Citas</TabsTrigger>
          {canSeeClinical ? <TabsTrigger value="art">ART</TabsTrigger> : null}
          {canSeeClinical ? <TabsTrigger value="documentos">Documentos</TabsTrigger> : null}
          {canEditEmployee ? <TabsTrigger value="rrhh">Notas RRHH</TabsTrigger> : null}
          {canSeeAudit ? <TabsTrigger value="auditoria">Auditoría</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="resumen">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-muted-foreground" /> Datos personales
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  ["DNI", employee.dni],
                  ["Fecha de nacimiento", formatDate(employee.birth_date)],
                  ["Género", employee.gender === "F" ? "Femenino" : employee.gender === "M" ? "Masculino" : employee.gender === "X" ? "Otro" : "Sin especificar"],
                  ["Edad", employee.birth_date ? `${age(employee.birth_date)} años` : "—"],
                  ["Email", employee.email ?? "—"],
                  ["Teléfono", employee.phone ?? "—"],
                  ["Domicilio", employee.address ?? "—"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
                    <p className="mt-0.5">{value}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-muted-foreground" /> Datos laborales
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                {[
                  ["Legajo", employee.employee_number],
                  ["Puesto", employee.position ?? "—"],
                  ["Empresa", company?.name ?? "—"],
                  ["Sector", sector?.name ?? "—"],
                  ["Fecha de ingreso", formatDate(employee.hire_date)],
                  ["Antigüedad", employee.hire_date ? formatRelative(employee.hire_date).replace("hace", "") : "—"],
                  ["Estado", <EmployeeStatusBadge key="status" status={employee.status} />],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{String(label)}</p>
                    <div className="mt-0.5">{value as React.ReactNode}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {canSeeClinical ? (
              <Card>
                <CardHeader>
                  <CardTitle>Última atención</CardTitle>
                </CardHeader>
                <CardContent>
                  {records[0] ? (
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium">{records[0].diagnosis}</p>
                        <span className="text-xs text-muted-foreground">{formatDate(records[0].record_date)}</span>
                      </div>
                      <p className="text-muted-foreground">{records[0].treatment ?? "Sin tratamiento registrado."}</p>
                      <p className="text-xs text-muted-foreground">
                        {records[0].professional_id ? professionalById.get(records[0].professional_id)?.full_name ?? "Profesional" : "Sin profesional"} · {records[0].record_type}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Sin atenciones registradas.</p>
                  )}
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-muted-foreground" /> Alertas del legajo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {alerts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin alertas para este empleado.</p>
                ) : (
                  alerts.map((alert) => (
                    <div key={alert.id} className="flex items-start gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm">
                      <Badge variant={alert.status === "pendiente" ? "warning" : "success"} className="mt-0.5 whitespace-nowrap text-[10px]">
                        {alert.status === "pendiente" ? "Pendiente" : "Resuelta"}
                      </Badge>
                      <div className="min-w-0">
                        <p className="font-medium">{alert.title}</p>
                        {alert.description ? <p className="text-xs text-muted-foreground">{alert.description}</p> : null}
                      </div>
                    </div>
                  ))
                )}
                {employee.notes && canEditEmployee ? (
                  <div className="mt-3 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    <p className="mb-1 font-medium text-foreground">Observaciones del legajo</p>
                    {employee.notes}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {canSeeClinical ? (
          <TabsContent value="atenciones">
            <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Historia clínica laboral</CardTitle>
              {canEditClinical ? (
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingRecord(null);
                    setRecordOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Nueva atención
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {records.length === 0 ? (
                <EmptyState icon={<Stethoscope className="h-6 w-6" />} title="Sin atenciones" description="Registrá la primera atención médica del legajo." />
              ) : (
                <div className="space-y-3">
                  {records.map((record) => {
                    const versions = data.medical_record_versions.filter(
                      (version) => !version.deleted_at && version.medical_record_id === record.id
                    );
                    return (
                      <div key={record.id} className="rounded-xl border border-border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium">{record.diagnosis}</p>
                              <Badge variant="outline">{record.record_type}</Badge>
                              {record.rest_days > 0 ? <Badge variant="warning">{record.rest_days} días de reposo</Badge> : null}
                              {versions.length > 0 ? <Badge variant="violet">v{versions.length + 1}</Badge> : null}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {formatDate(record.record_date)} ·{" "}
                              {record.professional_id ? professionalById.get(record.professional_id)?.full_name ?? "Profesional" : "Sin profesional"}
                              {record.institution_id ? ` · ${institutionById.get(record.institution_id)?.name ?? ""}` : ""}
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => setViewRecord(record)}>
                              Ver
                            </Button>
                            {canEditClinical ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingRecord(record);
                                  setRecordOpen(true);
                                }}
                                aria-label="Editar atención"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}
                          </div>
                        </div>
                        {record.treatment ? (
                          <p className="mt-2 text-sm text-muted-foreground">{record.treatment}</p>
                        ) : null}
                        {record.next_appointment ? (
                          <p className="mt-2 text-xs text-sky-600 dark:text-sky-400">
                            Próximo control: {formatDate(record.next_appointment)}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="licencias">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Licencias y certificados</CardTitle>
              {canEditLeave ? (
                <Button size="sm" onClick={() => setLeaveOpen(true)}>
                  <Plus className="h-4 w-4" /> Registrar licencia
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {leaves.length === 0 ? (
                <EmptyState icon={<CalendarOff className="h-6 w-6" />} title="Sin licencias" description="No hay licencias registradas para este empleado." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Desde</TableHead>
                      <TableHead>Hasta</TableHead>
                      <TableHead>Días</TableHead>
                      <TableHead>Diagnóstico</TableHead>
                      <TableHead>Certificado</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaves.map((leave) => (
                      <TableRow key={leave.id}>
                        <TableCell>{formatDate(leave.date_from)}</TableCell>
                        <TableCell>{formatDate(leave.date_to)}</TableCell>
                        <TableCell>{leave.days}</TableCell>
                        <TableCell className="max-w-52 truncate">{leave.diagnosis ?? "—"}</TableCell>
                        <TableCell className="font-mono text-xs">{leave.certificate_number ?? "—"}</TableCell>
                        <TableCell><LeaveStatusBadge status={leave.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="citas">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Citas médicas</CardTitle>
              {canEditAppointment ? (
                <Button size="sm" onClick={() => setAppointmentOpen(true)}>
                  <Plus className="h-4 w-4" /> Nueva cita
                </Button>
              ) : null}
            </CardHeader>
            <CardContent>
              {appointments.length === 0 ? (
                <EmptyState icon={<CalendarClock className="h-6 w-6" />} title="Sin citas" description="Agendá un turno para este empleado." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Hora</TableHead>
                      <TableHead>Motivo</TableHead>
                      <TableHead>Profesional</TableHead>
                      <TableHead>Estado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {appointments.map((appointment) => (
                      <TableRow key={appointment.id}>
                        <TableCell>{formatDate(appointment.appointment_date)}</TableCell>
                        <TableCell>{appointment.appointment_time}</TableCell>
                        <TableCell>{appointment.reason}</TableCell>
                        <TableCell>{appointment.professional_id ? professionalById.get(appointment.professional_id)?.full_name ?? "—" : "—"}</TableCell>
                        <TableCell><AppointmentStatusBadge status={appointment.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {canSeeClinical ? (
          <TabsContent value="art">
            <Card>
              <CardHeader>
                <CardTitle>Casos ART</CardTitle>
              </CardHeader>
            <CardContent>
              {artCases.length === 0 ? (
                <EmptyState icon={<HardHat className="h-6 w-6" />} title="Sin casos ART" description="No hay accidentes ni enfermedades profesionales registradas." />
              ) : (
                <div className="space-y-3">
                  {artCases.map((item) => (
                    <div key={item.id} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{item.injury_type} · {item.body_part ?? "Sin zona"}</p>
                        <ArtStatusBadge status={item.status} />
                        <span className="ml-auto font-mono text-xs text-muted-foreground">{item.case_number}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDate(item.case_date)} · {item.rest_days} días de reposo ·{" "}
                        {item.discharge_date ? `Alta ${formatDate(item.discharge_date)}` : `Próxima atención ${formatDate(item.next_attention)}`}
                      </p>
                      {item.notes ? <p className="mt-2 text-sm text-muted-foreground">{item.notes}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          </TabsContent>
        ) : null}

        {canSeeClinical ? (
          <TabsContent value="documentos">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Documentos</CardTitle>
                <Button size="sm" onClick={() => setDocumentOpen(true)}>
                  <Upload className="h-4 w-4" /> Subir documento
                </Button>
              </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <EmptyState icon={<FileText className="h-6 w-6" />} title="Sin documentos" description="Subí certificados, estudios o informes del legajo." />
              ) : (
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{doc.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{doc.file_name} · {formatBytes(doc.file_size)} · {formatDate(doc.created_at)}</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => downloadDocument(doc)}>
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void handleDeleteDocument(doc)} className="text-destructive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {canEditEmployee ? (
          <TabsContent value="rrhh">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Notas de RRHH</CardTitle>
                <Button size="sm" variant="outline" onClick={() => setNoteOpen(true)}>
                  <Plus className="h-4 w-4" /> Nueva nota
                </Button>
              </CardHeader>
            <CardContent>
              {hrNotes.length === 0 ? (
                <EmptyState icon={<Briefcase className="h-6 w-6" />} title="Sin notas" description="Las notas internas de RRHH se registran acá." />
              ) : (
                <div className="space-y-4">
                  {hrNotes.map((note) => (
                    <div key={note.id} className="border-l-2 border-primary/30 pl-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{note.category}</Badge>
                        <span className="text-xs text-muted-foreground">{formatDateTime(note.created_at)}</span>
                      </div>
                      <p className="mt-1.5 text-sm">{note.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        {canSeeAudit ? (
          <TabsContent value="auditoria">
            <Card>
              <CardHeader>
                <CardTitle>Actividad del legajo</CardTitle>
              </CardHeader>
            <CardContent>
              {auditLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No hay operaciones registradas para este legajo.
                </p>
              ) : (
                <div className="space-y-3">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center gap-3 text-sm">
                      <Badge variant="outline" className="capitalize">{log.action}</Badge>
                      <span className="font-medium">{log.module}</span>
                      <span className="text-muted-foreground">{log.detail}</span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {log.user_email} · {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
            </Card>
          </TabsContent>
        ) : null}
      </Tabs>

      <EmployeeFormDialog open={editOpen} onOpenChange={setEditOpen} employee={employee} />

      <RecordDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        employeeId={employee.id}
        record={editingRecord}
        onViewVersions={(record) => setViewRecord(record)}
      />
      <RecordDetailDialog record={viewRecord} onOpenChange={setViewRecord} />
      <LeaveDialog open={leaveOpen} onOpenChange={setLeaveOpen} employeeId={employee.id} />
      <AppointmentDialog open={appointmentOpen} onOpenChange={setAppointmentOpen} employeeId={employee.id} />
      <HrNoteDialog open={noteOpen} onOpenChange={setNoteOpen} employeeId={employee.id} />
      <DocumentDialog open={documentOpen} onOpenChange={setDocumentOpen} employee={employee} saveFile={saveFile} />
    </>
  );
}

/* ------------------------------ Sub-dialogs ------------------------------ */

function RecordDialog({
  open,
  onOpenChange,
  employeeId,
  record,
  onViewVersions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  record: MedicalRecord | null;
  onViewVersions: (record: MedicalRecord) => void;
}) {
  const { data, create, update, logAudit } = useData();
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const professionals = data.professionals.filter((item) => !item.deleted_at);
  const institutions = data.institutions.filter((item) => !item.deleted_at);
  const recordTypes = data.catalogs.filter((item) => item.kind === "record_type" && !item.deleted_at);
  const empty = {
    record_date: todayISO(),
    record_type: recordTypes[0]?.name ?? POST,
    professional_id: professionals[0]?.id ?? "",
    institution_id: institutions[0]?.id ?? "",
    diagnosis: "",
    treatment: "",
    observations: "",
    rest_days: "0",
    next_appointment: "",
  };
  const [form, setForm] = useState(empty);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (record) {
      setForm({
        record_date: record.record_date,
        record_type: record.record_type,
        professional_id: record.professional_id ?? "",
        institution_id: record.institution_id ?? "",
        diagnosis: record.diagnosis,
        treatment: record.treatment ?? "",
        observations: record.observations ?? "",
        rest_days: String(record.rest_days),
        next_appointment: record.next_appointment ?? "",
      });
    } else {
      setForm({
        ...empty,
        record_type: recordTypes[0]?.name ?? POST,
        professional_id: professionals[0]?.id ?? "",
        institution_id: institutions[0]?.id ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.diagnosis.trim()) {
      setError("El diagnóstico es obligatorio.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        employee_id: employeeId,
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
        const versions = data.medical_record_versions.filter(
          (version) => !version.deleted_at && version.medical_record_id === record.id
        );
        await create("medical_record_versions", {
          medical_record_id: record.id,
          version: versions.length + 1,
          snapshot: {
            diagnosis: record.diagnosis,
            treatment: record.treatment,
            observations: record.observations,
            rest_days: record.rest_days,
            next_appointment: record.next_appointment,
          },
          created_by: user?.id ?? null,
        });
        await update("medical_records", record.id, payload);
        await logAudit("update", "Historias clínicas", "medical_record", record.id, `Nueva versión de atención: ${payload.diagnosis}`);
        toast.success("Atención actualizada con nueva versión");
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
          {record ? "Al guardar se crea una nueva versión con el contenido anterior." : "Registrá el motivo de consulta, diagnóstico y tratamiento."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fecha" required>
            <Input type="date" value={form.record_date} onChange={(event) => setForm({ ...form, record_date: event.target.value })} required />
          </Field>
          <Field label="Tipo de atención">
            <Select value={form.record_type} onChange={(event) => setForm({ ...form, record_type: event.target.value })}>
              {(recordTypes.length > 0 ? recordTypes.map((item) => item.name) : POST_TYPES).map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </Select>
          </Field>
          <Field label="Profesional">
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
          <Input value={form.diagnosis} onChange={(event) => setForm({ ...form, diagnosis: event.target.value })} placeholder="Ej: Lumbalgia mecánica" required />
        </Field>
        <Field label="Tratamiento">
          <Textarea value={form.treatment} onChange={(event) => setForm({ ...form, treatment: event.target.value })} placeholder="Indicaciones y plan de tratamiento" />
        </Field>
        <Field label="Observaciones">
          <Textarea value={form.observations} onChange={(event) => setForm({ ...form, observations: event.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Días de reposo">
            <Input type="number" min={0} value={form.rest_days} onChange={(event) => setForm({ ...form, rest_days: event.target.value })} />
          </Field>
          <Field label="Próximo control">
            <Input type="date" value={form.next_appointment} onChange={(event) => setForm({ ...form, next_appointment: event.target.value })} />
          </Field>
        </div>
        {record ? (
          <button
            type="button"
            className="text-xs font-medium text-primary hover:underline"
            onClick={() => onViewVersions(record)}
          >
            Ver historial de versiones
          </button>
        ) : null}
        {error ? <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar atención"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function RecordDetailDialog({
  record,
  onOpenChange,
}: {
  record: MedicalRecord | null;
  onOpenChange: (record: MedicalRecord | null) => void;
}) {
  const { data } = useData();
  const professionals = data.professionals;
  const institutions = data.institutions;
  const versions = record
    ? (data.medical_record_versions
        .filter((version) => !version.deleted_at && version.medical_record_id === record.id)
        .sort((a, b) => b.version - a.version) as RecordVersion[])
    : [];

  return (
    <Dialog open={Boolean(record)} onOpenChange={(open) => !open && onOpenChange(null)} className="max-w-2xl">
      {record ? (
        <>
          <DialogHeader>
            <DialogTitle>{record.diagnosis}</DialogTitle>
            <DialogDescription>
              {formatDate(record.record_date)} · {record.record_type}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Profesional</p>
                <p>{record.professional_id ? professionals.find((item) => item.id === record.professional_id)?.full_name ?? "—" : "—"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Institución</p>
                <p>{record.institution_id ? institutions.find((item) => item.id === record.institution_id)?.name ?? "—" : "—"}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Días de reposo</p>
                <p>{record.rest_days}</p>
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
              <div>
                <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Versiones anteriores</p>
                <div className="space-y-2">
                  {versions.map((version) => (
                    <div key={version.id} className="rounded-lg border border-border bg-muted/30 p-3 text-xs">
                      <p className="mb-1 font-medium">
                        v{version.version} · {formatDateTime(version.created_at)}
                      </p>
                      <p><span className="text-muted-foreground">Diagnóstico:</span> {String(version.snapshot.diagnosis ?? "—")}</p>
                      <p><span className="text-muted-foreground">Tratamiento:</span> {String(version.snapshot.treatment ?? "—")}</p>
                      <p><span className="text-muted-foreground">Reposo:</span> {String(version.snapshot.rest_days ?? "—")} días</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(null)}>Cerrar</Button>
          </DialogFooter>
        </>
      ) : null}
    </Dialog>
  );
}

function LeaveDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const { create, logAudit } = useData();
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date_from: todayISO(),
    date_to: todayISO(),
    diagnosis: "",
    certificate_number: "",
    status: "activa" as MedicalLeave["status"],
  });
  const days = daysBetween(form.date_from, form.date_to);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (form.date_to < form.date_from) {
      toast.error("La fecha de fin no puede ser anterior al inicio.");
      return;
    }
    setSaving(true);
    try {
      const created = await create("medical_leaves", {
        employee_id: employeeId,
        date_from: form.date_from,
        date_to: form.date_to,
        days,
        diagnosis: form.diagnosis.trim() || null,
        status: form.status,
        certificate_number: form.certificate_number.trim() || null,
        created_by: user?.id ?? null,
      });
      await logAudit("create", "Licencias", "medical_leave", created.id, `Licencia ${form.date_from} a ${form.date_to} (${days} días)`);
      if (form.status === "activa") {
        await logAudit("update", "Empleados", "employee", employeeId, "Empleado marcado con licencia");
      }
      toast.success("Licencia registrada");
      onOpenChange(false);
      setForm({ ...form, diagnosis: "", certificate_number: "" });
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
        <DialogDescription>Certificados médicos y ausencias justificadas.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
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

function AppointmentDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const { data, create, logAudit } = useData();
  const professionals = data.professionals.filter((item) => !item.deleted_at);
  const institutions = data.institutions.filter((item) => !item.deleted_at);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    appointment_date: todayISO(),
    appointment_time: "09:00",
    professional_id: "",
    institution_id: "",
    reason: POST,
    status: "programada" as Appointment["status"],
    notes: "",
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await create("appointments", {
        employee_id: employeeId,
        professional_id: form.professional_id || null,
        institution_id: form.institution_id || null,
        appointment_date: form.appointment_date,
        appointment_time: form.appointment_time,
        reason: form.reason,
        status: form.status,
        notes: form.notes.trim() || null,
      });
      await logAudit("create", "Citas", "appointment", created.id, `Cita ${form.appointment_date} ${form.appointment_time}`);
      toast.success("Cita agendada");
      onOpenChange(false);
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
        <DialogDescription>Agendá un turno médico para el empleado.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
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
        <Field label="Motivo" required>
          <Input value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} required />
        </Field>
        <Field label="Estado">
          <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Appointment["status"] })}>
            {Object.entries(APPOINTMENT_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>
        <Field label="Notas">
          <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Agendar"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function HrNoteDialog({
  open,
  onOpenChange,
  employeeId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
}) {
  const { data, create, logAudit } = useData();
  const { user } = useSession();
  const categories = data.catalogs.filter((item) => item.kind === "hr_category" && !item.deleted_at);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState(categories[0]?.name ?? "Observación");
  const [content, setContent] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    try {
      const created = await create("hr_notes", {
        employee_id: employeeId,
        category,
        content: content.trim(),
        created_by: user?.id ?? null,
      });
      await logAudit("create", "Empleados", "hr_note", created.id, `Nota RRHH: ${category}`);
      toast.success("Nota registrada");
      setContent("");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Nueva nota de RRHH</DialogTitle>
        <DialogDescription>Registro interno, no forma parte de la historia clínica.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Categoría">
          <Select value={category} onChange={(event) => setCategory(event.target.value)}>
            {(categories.length > 0 ? categories.map((item) => item.name) : ["Observación"]).map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Contenido" required>
          <Textarea value={content} onChange={(event) => setContent(event.target.value)} required />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving || !content.trim()}>{saving ? "Guardando..." : "Guardar nota"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

function DocumentDialog({
  open,
  onOpenChange,
  employee,
  saveFile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
  saveFile: (id: string, dataUrl: string) => boolean;
}) {
  const { create, logAudit } = useData();
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!file || !title.trim()) {
      toast.error("Completá el título y seleccioná un archivo.");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      toast.error("En modo demo el archivo debe pesar menos de 1,5 MB.");
      return;
    }
    setSaving(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(file);
      });
      const created = await create("documents", {
        employee_id: employee.id,
        record_id: null,
        title: title.trim(),
        file_name: file.name,
        storage_path: `demo/${employee.id}/${file.name}`,
        mime_type: file.type || "application/octet-stream",
        file_size: file.size,
      });
      saveFile(created.id, dataUrl);
      await logAudit("create", "Documentos", "document", created.id, `Documento cargado: ${title}`);
      toast.success("Documento subido");
      setTitle("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo subir.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Subir documento</DialogTitle>
        <DialogDescription>Certificados, estudios o informes del legajo.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Título" required>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Certificado médico" required />
        </Field>
        <Field label="Archivo" required hint="En modo demo se guarda en el navegador (máx. 1,5 MB).">
          <Input ref={fileRef} type="file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Subiendo..." : "Subir"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
