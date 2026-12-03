"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { format, parseISO, subMonths } from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  CalendarOff,
  HardHat,
  RefreshCw,
  Users,
} from "lucide-react";
import { useData } from "@/components/data-provider";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, todayISO } from "@/lib/format";
import {
  ALERT_TYPE_LABELS,
  ART_STATUS_LABELS,
  type ArtStatus,
} from "@/lib/types";

const COLORS = ["#0d9488", "#0ea5e9", "#8b5cf6", "#f59e0b", "#ef4444", "#10b981", "#64748b"];

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

const tooltipStyle = {
  backgroundColor: "hsl(var(--card))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  fontSize: 12,
  color: "hsl(var(--foreground))",
};

export default function DashboardPage() {
  const { data, refresh } = useData();
  const [from, setFrom] = useState(isoDaysAgo(120));
  const [to, setTo] = useState(todayISO());
  const [companyId, setCompanyId] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [onlyArt, setOnlyArt] = useState(false);
  const [onlyCertificates, setOnlyCertificates] = useState(false);

  const employees = useMemo(
    () => data.employees.filter((employee) => !employee.deleted_at),
    [data.employees]
  );
  const sectors = useMemo(
    () => data.sectors.filter((sector) => !sector.deleted_at),
    [data.sectors]
  );
  const companies = useMemo(
    () => data.companies.filter((company) => !company.deleted_at),
    [data.companies]
  );
  const leaves = useMemo(
    () => data.medical_leaves.filter((leave) => !leave.deleted_at),
    [data.medical_leaves]
  );
  const records = useMemo(
    () => data.medical_records.filter((record) => !record.deleted_at),
    [data.medical_records]
  );
  const appointments = useMemo(
    () => data.appointments.filter((appointment) => !appointment.deleted_at),
    [data.appointments]
  );
  const artCases = useMemo(
    () => data.art_cases.filter((item) => !item.deleted_at),
    [data.art_cases]
  );
  const alerts = useMemo(
    () =>
      data.alerts
        .filter((alert) => !alert.deleted_at && alert.status === "pendiente")
        .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")),
    [data.alerts]
  );

  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees]
  );
  const sectorById = useMemo(
    () => new Map(sectors.map((sector) => [sector.id, sector])),
    [sectors]
  );
  const professionalById = useMemo(
    () => new Map(data.professionals.map((professional) => [professional.id, professional])),
    [data.professionals]
  );

  const filteredEmployees = useMemo(
    () =>
      employees.filter(
        (employee) =>
          (!companyId || employee.company_id === companyId) &&
          (!sectorId || employee.sector_id === sectorId)
      ),
    [employees, companyId, sectorId]
  );
  const employeeIds = useMemo(
    () => new Set(filteredEmployees.map((employee) => employee.id)),
    [filteredEmployees]
  );

  const inRange = (date: string | null | undefined) => {
    if (!date) return false;
    const value = date.slice(0, 10);
    return value >= from && value <= to;
  };
  const overlapsRange = (start: string, end: string) => start <= to && end >= from;

  const filteredLeaves = useMemo(
    () =>
      leaves.filter(
        (leave) =>
          employeeIds.has(leave.employee_id) &&
          overlapsRange(leave.date_from, leave.date_to) &&
          (!onlyCertificates || Boolean(leave.certificate_number))
      ),
    [leaves, employeeIds, from, to, onlyCertificates]
  );

  const filteredRecords = useMemo(
    () => records.filter((record) => employeeIds.has(record.employee_id) && inRange(record.record_date)),
    [records, employeeIds, from, to]
  );

  const filteredAppointments = useMemo(
    () =>
      appointments.filter(
        (appointment) =>
          employeeIds.has(appointment.employee_id) && inRange(appointment.appointment_date)
      ),
    [appointments, employeeIds, from, to]
  );

  const filteredArt = useMemo(
    () =>
      artCases.filter(
        (item) =>
          employeeIds.has(item.employee_id) &&
          (onlyArt || inRange(item.case_date))
      ),
    [artCases, employeeIds, from, to, onlyArt]
  );

  const activeEmployees = filteredEmployees.filter((employee) => employee.status !== "inactivo");
  const activeLeaves = filteredLeaves.filter((leave) => leave.status === "activa");
  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter(
          (appointment) =>
            employeeIds.has(appointment.employee_id) &&
            appointment.status === "programada" &&
            appointment.appointment_date >= todayISO()
        )
        .sort((a, b) =>
          `${a.appointment_date}T${a.appointment_time}`.localeCompare(
            `${b.appointment_date}T${b.appointment_time}`
          )
        ),
    [appointments, employeeIds]
  );
  const artInTreatment = filteredArt.filter((item) => item.status === "en_tratamiento");

  const daysByMonth = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, index) => {
      const date = subMonths(new Date(), 5 - index);
      return { key: format(date, "yyyy-MM"), label: format(date, "MMM", { locale: es }) };
    });
    return months.map((month) => ({
      name: month.label,
      dias: filteredLeaves
        .filter((leave) => leave.date_from.slice(0, 7) === month.key)
        .reduce((total, leave) => total + leave.days, 0),
    }));
  }, [filteredLeaves]);

  const leavesBySector = useMemo(() => {
    const map = new Map<string, number>();
    for (const leave of activeLeaves) {
      const employee = employeeById.get(leave.employee_id);
      const sector = employee?.sector_id ? sectorById.get(employee.sector_id) : null;
      const name = sector?.name ?? "Sin sector";
      map.set(name, (map.get(name) ?? 0) + leave.days);
    }
    return Array.from(map.entries())
      .map(([name, dias]) => ({ name, dias }))
      .sort((a, b) => b.dias - a.dias)
      .slice(0, 7);
  }, [activeLeaves, employeeById, sectorById]);

  const daysByCompany = useMemo(() => {
    const map = new Map<string, number>();
    for (const leave of filteredLeaves) {
      const employee = employeeById.get(leave.employee_id);
      const company = employee?.company_id
        ? companies.find((item) => item.id === employee.company_id)
        : null;
      const name = company?.name ?? "Sin empresa";
      map.set(name, (map.get(name) ?? 0) + leave.days);
    }
    return Array.from(map.entries())
      .map(([name, dias]) => ({ name: name.length > 18 ? `${name.slice(0, 18)}…` : name, dias }))
      .sort((a, b) => b.dias - a.dias)
      .slice(0, 6);
  }, [filteredLeaves, employeeById, companies]);

  const artByStatus = useMemo(() => {
    const counts = new Map<ArtStatus, number>();
    for (const item of filteredArt) {
      counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([status, value]) => ({
      name: ART_STATUS_LABELS[status],
      value,
    }));
  }, [filteredArt]);

  const licenseSplit = useMemo(() => {
    const withLicense = new Set(activeLeaves.map((leave) => leave.employee_id));
    const conLicencia = activeEmployees.filter((employee) => withLicense.has(employee.id)).length;
    const sinLicencia = activeEmployees.length - conLicencia;
    return [
      { name: "Con licencia", value: conLicencia },
      { name: "Sin licencia", value: sinLicencia },
    ];
  }, [activeEmployees, activeLeaves]);

  const hasFilters = Boolean(companyId || sectorId || onlyArt || onlyCertificates);

  function clearFilters() {
    setCompanyId("");
    setSectorId("");
    setOnlyArt(false);
    setOnlyCertificates(false);
    setFrom(isoDaysAgo(120));
    setTo(todayISO());
  }

  return (
    <>
      <PageHeader
        title="Panel"
        description="Estado general de medicina laboral y salud ocupacional."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void refresh()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
            <Link href="/empleados" className={buttonVariants({ size: "sm" })}>
              <Users className="h-4 w-4" />
              Ver empleados
            </Link>
          </>
        }
      />

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="grid gap-1.5">
            <Label htmlFor="from" className="text-xs text-muted-foreground">Desde</Label>
            <Input id="from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="to" className="text-xs text-muted-foreground">Hasta</Label>
            <Input id="to" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="company" className="text-xs text-muted-foreground">Empresa</Label>
            <Select
              id="company"
              value={companyId}
              onChange={(event) => {
                setCompanyId(event.target.value);
                setSectorId("");
              }}
            >
              <option value="">Todas</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>{company.name}</option>
              ))}
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="sector" className="text-xs text-muted-foreground">Sector</Label>
            <Select id="sector" value={sectorId} onChange={(event) => setSectorId(event.target.value)}>
              <option value="">Todos</option>
              {sectors
                .filter((sector) => !companyId || sector.company_id === companyId)
                .map((sector) => (
                  <option key={sector.id} value={sector.id}>{sector.name}</option>
                ))}
            </Select>
          </div>
          <div className="flex flex-col justify-end gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input text-primary focus:ring-ring"
                checked={onlyArt}
                onChange={(event) => setOnlyArt(event.target.checked)}
              />
              Solo casos ART
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input text-primary focus:ring-ring"
                checked={onlyCertificates}
                onChange={(event) => setOnlyCertificates(event.target.checked)}
              />
              Solo con certificados
            </label>
          </div>
          <div className="flex items-end justify-end">
            <Button variant="ghost" size="sm" onClick={clearFilters} disabled={!hasFilters}>
              Limpiar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Empleados activos"
          value={activeEmployees.length}
          hint={`${filteredEmployees.length} legajos en el filtro`}
          icon={<Users className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Licencias activas"
          value={activeLeaves.length}
          hint={`${filteredLeaves.reduce((total, leave) => total + leave.days, 0)} días registrados`}
          icon={<CalendarOff className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Citas próximas"
          value={upcomingAppointments.length}
          hint={`${filteredAppointments.length} citas en el período`}
          icon={<CalendarClock className="h-5 w-5" />}
          tone="sky"
        />
        <StatCard
          label="ART en tratamiento"
          value={artInTreatment.length}
          hint={`${filteredArt.length} casos en el período`}
          icon={<HardHat className="h-5 w-5" />}
          tone="rose"
        />
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Días de baja por mes</CardTitle>
            <CardDescription>Últimos 6 meses según el filtro aplicado.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={daysByMonth} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="daysFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0d9488" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="dias"
                  name="Días"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  fill="url(#daysFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>ART por estado</CardTitle>
            <CardDescription>Casos abiertos y altas médicas.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={artByStatus}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={62}
                  outerRadius={92}
                  paddingAngle={3}
                >
                  {artByStatus.map((entry, index) => (
                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Licencias por sector</CardTitle>
            <CardDescription>Días de baja de licencias activas.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={leavesBySector} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} interval={0} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="dias" name="Días" fill="#0d9488" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Empleados activos</CardTitle>
            <CardDescription>Con licencia vs. sin licencia.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={licenseSplit}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  <Cell fill="#f59e0b" />
                  <Cell fill="#10b981" />
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Próximas citas</CardTitle>
              <CardDescription>Turnos programados en el período.</CardDescription>
            </div>
            <Link href="/citas" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Ver todas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingAppointments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No hay citas próximas.</p>
            ) : (
              upcomingAppointments.slice(0, 5).map((appointment) => {
                const employee = employeeById.get(appointment.employee_id);
                const professional = appointment.professional_id
                  ? professionalById.get(appointment.professional_id)
                  : null;
                return (
                  <div
                    key={appointment.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5"
                  >
                    <Avatar
                      name={employee ? `${employee.first_name} ${employee.last_name}` : "Empleado"}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {employee ? `${employee.last_name}, ${employee.first_name}` : "Empleado"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {professional?.full_name ?? "Sin profesional"} · {appointment.reason}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{formatDate(appointment.appointment_date)}</p>
                      <p className="text-xs text-muted-foreground">{appointment.appointment_time} hs</p>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Alertas pendientes</CardTitle>
              <CardDescription>{alerts.length} sin resolver.</CardDescription>
            </div>
            <Link href="/alertas" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Ver <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Sin alertas pendientes.</p>
            ) : (
              alerts.slice(0, 5).map((alert) => (
                <div key={alert.id} className="rounded-lg border border-border/70 px-3 py-2.5">
                  <div className="mb-1 flex items-center gap-2">
                    <BellRing className="h-3.5 w-3.5 text-amber-500" />
                    <Badge variant="warning" className="px-2 py-0 text-[10px]">
                      {ALERT_TYPE_LABELS[alert.type]}
                    </Badge>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      {alert.due_date ? formatDate(alert.due_date) : ""}
                    </span>
                  </div>
                  <p className="text-sm font-medium">{alert.title}</p>
                  {alert.description ? (
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{alert.description}</p>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
