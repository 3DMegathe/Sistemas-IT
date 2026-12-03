"use client";

import { useMemo, useState } from "react";
import { Download, History, Search, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCSV } from "@/lib/csv";
import { formatDateTime, todayISO } from "@/lib/format";

const ACTION_VARIANTS: Record<string, "success" | "info" | "warning" | "danger" | "violet" | "neutral"> = {
  create: "success",
  update: "info",
  delete: "danger",
  login: "violet",
  logout: "neutral",
  export: "warning",
  resolve: "success",
};

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

export default function AuditPage() {
  const { data } = useData();
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const [module, setModule] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState(isoDaysAgo(30));
  const [to, setTo] = useState(todayISO());

  const allowed = !user || user.role === "admin" || user.role === "rrhh";

  const logs = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.audit_logs
      .filter((log) => !log.deleted_at)
      .filter((log) => {
        const date = log.created_at.slice(0, 10);
        if (date < from || date > to) return false;
        if (module && log.module !== module) return false;
        if (action && log.action !== action) return false;
        if (!term) return true;
        return [log.user_email, log.module, log.entity, log.detail ?? "", log.action]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 300);
  }, [data.audit_logs, query, module, action, from, to]);

  const modules = useMemo(
    () => Array.from(new Set(data.audit_logs.filter((log) => !log.deleted_at).map((log) => log.module))).sort(),
    [data.audit_logs]
  );
  const actions = useMemo(
    () => Array.from(new Set(data.audit_logs.filter((log) => !log.deleted_at).map((log) => log.action))).sort(),
    [data.audit_logs]
  );
  const today = todayISO();
  const todayCount = data.audit_logs.filter((log) => !log.deleted_at && log.created_at.slice(0, 10) === today).length;
  const users = new Set(data.audit_logs.filter((log) => !log.deleted_at).map((log) => log.user_email)).size;

  function handleExport() {
    downloadCSV(`auditoria-${today}.csv`, logs, [
      { key: "created_at", label: "Fecha y hora", value: (row) => formatDateTime(row.created_at) },
      { key: "user_email", label: "Usuario" },
      { key: "action", label: "Acción" },
      { key: "module", label: "Módulo" },
      { key: "entity", label: "Entidad" },
      { key: "entity_id", label: "ID entidad" },
      { key: "detail", label: "Detalle" },
    ]);
    toast.success("Auditoría exportada");
  }

  if (!allowed) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6" />}
        title="Acceso restringido"
        description="La auditoría está disponible para administración y RRHH."
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Auditoría"
        description="Registro de operaciones del sistema. Se muestran las últimas 300 coincidencias."
        actions={
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" /> Exportar
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Operaciones (30 días)" value={data.audit_logs.filter((log) => !log.deleted_at).length} icon={<History className="h-5 w-5" />} />
        <StatCard label="Hoy" value={todayCount} tone="sky" />
        <StatCard label="Usuarios activos" value={users} tone="violet" icon={<Users className="h-5 w-5" />} />
        <StatCard label="Módulos" value={modules.length} tone="emerald" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-3 xl:grid-cols-5">
          <div className="relative md:col-span-2 xl:col-span-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar..." className="pl-9" />
          </div>
          <Select value={module} onChange={(event) => setModule(event.target.value)} aria-label="Módulo">
            <option value="">Todos los módulos</option>
            {modules.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </Select>
          <Select value={action} onChange={(event) => setAction(event.target.value)} aria-label="Acción">
            <option value="">Todas las acciones</option>
            {actions.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
        </CardContent>
      </Card>

      <Card>
        {logs.length === 0 ? (
          <EmptyState icon={<History className="h-6 w-6" />} title="Sin operaciones" description="No hay registros que coincidan con los filtros aplicados." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha y hora</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Acción</TableHead>
                <TableHead>Módulo</TableHead>
                <TableHead>Entidad</TableHead>
                <TableHead>Detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(log.created_at)}</TableCell>
                  <TableCell className="max-w-44 truncate text-sm">{log.user_email}</TableCell>
                  <TableCell>
                    <Badge variant={ACTION_VARIANTS[log.action] ?? "neutral"} className="capitalize">
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{log.module}</TableCell>
                  <TableCell className="font-mono text-[11px] text-muted-foreground">{log.entity}</TableCell>
                  <TableCell className="max-w-md truncate text-sm">{log.detail ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </>
  );
}
