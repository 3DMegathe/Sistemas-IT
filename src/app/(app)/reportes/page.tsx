"use client";

import { useMemo, useState } from "react";
import { BarChart3, Download, FileDown, Printer, Table2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCSV } from "@/lib/csv";
import { formatDate, todayISO } from "@/lib/format";
import { ART_STATUS_LABELS } from "@/lib/types";
type ReportKey = "ausentismo" | "licencias" | "art" | "profesionales" | "dotacion";

const REPORTS: Array<{ key: ReportKey; label: string; description: string }> = [
  { key: "ausentismo", label: "Ausentismo por sector", description: "Días de licencia y empleados afectados por sector y empresa." },
  { key: "licencias", label: "Detalle de licencias", description: "Certificados, diagnósticos y días por licencia." },
  { key: "art", label: "ART por empresa", description: "Casos, días de reposo y estado de los siniestros." },
  { key: "profesionales", label: "Atenciones por profesional", description: "Productividad y días de reposo indicados." },
  { key: "dotacion", label: "Dotación y estado", description: "Empleados activos, con licencia e inactivos por empresa." },
];

type Column = { key: string; label: string; type?: "date" | "number" };
type Row = Record<string, string | number>;
type Report = { columns: Column[]; rows: Row[]; summary: Array<{ label: string; value: string | number }> };

function isoDaysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function ReportsPage() {
  const { data, logAudit } = useData();
  const [reportKey, setReportKey] = useState<ReportKey>("ausentismo");
  const [from, setFrom] = useState(isoDaysAgo(180));
  const [to, setTo] = useState(todayISO());
  const [companyId, setCompanyId] = useState("");

  const companies = useMemo(() => data.companies.filter((item) => !item.deleted_at), [data.companies]);
  const companyById = useMemo(() => new Map(companies.map((item) => [item.id, item.name])), [companies]);

  const employees = useMemo(
    () =>
      data.employees
        .filter((item) => !item.deleted_at)
        .filter((employee) => !companyId || employee.company_id === companyId),
    [data.employees, companyId]
  );
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const sectors = useMemo(() => data.sectors.filter((item) => !item.deleted_at), [data.sectors]);
  const sectorById = useMemo(() => new Map(sectors.map((item) => [item.id, item.name])), [sectors]);

  const report = useMemo<Report>(() => {
    const leaves = data.medical_leaves.filter(
      (leave) =>
        !leave.deleted_at &&
        employeeById.has(leave.employee_id) &&
        leave.date_from <= to &&
        leave.date_to >= from
    );
    const records = data.medical_records.filter(
      (record) =>
        !record.deleted_at &&
        employeeById.has(record.employee_id) &&
        record.record_date >= from &&
        record.record_date <= to
    );
    const artCases = data.art_cases.filter(
      (item) =>
        !item.deleted_at &&
        employeeById.has(item.employee_id) &&
        item.case_date >= from &&
        item.case_date <= to
    );

    if (reportKey === "ausentismo") {
      const map = new Map<string, { days: number; employees: Set<string>; leaves: number }>();
      for (const leave of leaves) {
        const employee = employeeById.get(leave.employee_id);
        const sectorName = employee?.sector_id ? sectorById.get(employee.sector_id) ?? "Sin sector" : "Sin sector";
        const companyName = employee?.company_id ? companyById.get(employee.company_id) ?? "Sin empresa" : "Sin empresa";
        const key = `${companyName} · ${sectorName}`;
        const entry = map.get(key) ?? { days: 0, employees: new Set<string>(), leaves: 0 };
        entry.days += leave.days;
        entry.employees.add(leave.employee_id);
        entry.leaves += 1;
        map.set(key, entry);
      }
      const rows = Array.from(map.entries())
        .map(([sector, entry]) => ({
          sector,
          employees: entry.employees.size,
          leaves: entry.leaves,
          days: entry.days,
          average: entry.employees.size > 0 ? Number((entry.days / entry.employees.size).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.days - a.days);
      return {
        columns: [
          { key: "sector", label: "Empresa · Sector" },
          { key: "employees", label: "Empleados", type: "number" },
          { key: "leaves", label: "Licencias", type: "number" },
          { key: "days", label: "Días", type: "number" },
          { key: "average", label: "Promedio x empleado", type: "number" },
        ],
        rows,
        summary: [
          { label: "Sectores con ausentismo", value: rows.length },
          { label: "Licencias", value: leaves.length },
          { label: "Días totales", value: leaves.reduce((total, leave) => total + leave.days, 0) },
          { label: "Empleados afectados", value: new Set(leaves.map((leave) => leave.employee_id)).size },
        ],
      };
    }

    if (reportKey === "licencias") {
      const rows = leaves
        .map((leave) => {
          const employee = employeeById.get(leave.employee_id);
          return {
            employee: employee ? `${employee.last_name}, ${employee.first_name}` : "—",
            dni: employee?.dni ?? "—",
            company: employee?.company_id ? companyById.get(employee.company_id) ?? "—" : "—",
            from: leave.date_from,
            to: leave.date_to,
            days: leave.days,
            diagnosis: leave.diagnosis ?? "—",
            certificate: leave.certificate_number ?? "—",
            status: leave.status,
          };
        })
        .sort((a, b) => b.from.localeCompare(a.from));
      return {
        columns: [
          { key: "employee", label: "Empleado" },
          { key: "dni", label: "DNI" },
          { key: "company", label: "Empresa" },
          { key: "from", label: "Desde", type: "date" },
          { key: "to", label: "Hasta", type: "date" },
          { key: "days", label: "Días", type: "number" },
          { key: "diagnosis", label: "Diagnóstico" },
          { key: "certificate", label: "Certificado" },
          { key: "status", label: "Estado" },
        ],
        rows,
        summary: [
          { label: "Licencias", value: rows.length },
          { label: "Días", value: leaves.reduce((total, leave) => total + leave.days, 0) },
          { label: "Con certificado", value: leaves.filter((leave) => leave.certificate_number).length },
          { label: "Activas", value: leaves.filter((leave) => leave.status === "activa").length },
        ],
      };
    }

    if (reportKey === "art") {
      const rows = artCases
        .map((item) => {
          const employee = employeeById.get(item.employee_id);
          return {
            case_number: item.case_number ?? "—",
            employee: employee ? `${employee.last_name}, ${employee.first_name}` : "—",
            company: employee?.company_id ? companyById.get(employee.company_id) ?? "—" : "—",
            date: item.case_date,
            injury: item.injury_type,
            body_part: item.body_part ?? "—",
            rest_days: item.rest_days,
            status: ART_STATUS_LABELS[item.status],
          };
        })
        .sort((a, b) => b.date.localeCompare(a.date));
      return {
        columns: [
          { key: "case_number", label: "Caso" },
          { key: "employee", label: "Empleado" },
          { key: "company", label: "Empresa" },
          { key: "date", label: "Fecha", type: "date" },
          { key: "injury", label: "Lesión" },
          { key: "body_part", label: "Zona" },
          { key: "rest_days", label: "Días", type: "number" },
          { key: "status", label: "Estado" },
        ],
        rows,
        summary: [
          { label: "Casos", value: rows.length },
          { label: "En tratamiento", value: artCases.filter((item) => item.status === "en_tratamiento").length },
          { label: "Días de reposo", value: artCases.reduce((total, item) => total + item.rest_days, 0) },
          { label: "Empresas afectadas", value: new Set(rows.map((row) => row.company)).size },
        ],
      };
    }

    if (reportKey === "profesionales") {
      const map = new Map<string, { records: number; rest: number; patients: Set<string> }>();
      for (const record of records) {
        const professional = record.professional_id
          ? data.professionals.find((item) => item.id === record.professional_id)?.full_name ?? "Sin profesional"
          : "Sin profesional";
        const entry = map.get(professional) ?? { records: 0, rest: 0, patients: new Set<string>() };
        entry.records += 1;
        entry.rest += record.rest_days;
        entry.patients.add(record.employee_id);
        map.set(professional, entry);
      }
      const rows = Array.from(map.entries())
        .map(([professional, entry]) => ({
          professional,
          records: entry.records,
          patients: entry.patients.size,
          rest: entry.rest,
          average: entry.records > 0 ? Number((entry.rest / entry.records).toFixed(1)) : 0,
        }))
        .sort((a, b) => b.records - a.records);
      return {
        columns: [
          { key: "professional", label: "Profesional" },
          { key: "records", label: "Atenciones", type: "number" },
          { key: "patients", label: "Pacientes", type: "number" },
          { key: "rest", label: "Días indicados", type: "number" },
          { key: "average", label: "Promedio x atención", type: "number" },
        ],
        rows,
        summary: [
          { label: "Profesionales con atención", value: rows.length },
          { label: "Atenciones", value: records.length },
          { label: "Pacientes", value: new Set(records.map((record) => record.employee_id)).size },
          { label: "Días indicados", value: records.reduce((total, record) => total + record.rest_days, 0) },
        ],
      };
    }

    const rows = companies
      .filter((company) => !companyId || company.id === companyId)
      .map((company) => {
        const companyEmployees = data.employees.filter(
          (employee) => !employee.deleted_at && employee.company_id === company.id
        );
        const active = companyEmployees.filter((employee) => employee.status === "activo").length;
        const onLeave = companyEmployees.filter((employee) => employee.status === "licencia").length;
        const inactive = companyEmployees.filter((employee) => employee.status === "inactivo").length;
        const companySectors = sectors.filter((sector) => sector.company_id === company.id).length;
        return {
          company: company.name,
          sectors: companySectors,
          total: companyEmployees.length,
          active,
          on_leave: onLeave,
          inactive,
          presence: companyEmployees.length > 0 ? `${Math.round(((active + onLeave) / companyEmployees.length) * 100)}%` : "0%",
        };
      })
      .sort((a, b) => b.total - a.total);
    return {
      columns: [
        { key: "company", label: "Empresa" },
        { key: "sectors", label: "Sectores", type: "number" },
        { key: "total", label: "Dotación", type: "number" },
        { key: "active", label: "Activos", type: "number" },
        { key: "on_leave", label: "Con licencia", type: "number" },
        { key: "inactive", label: "Inactivos", type: "number" },
        { key: "presence", label: "Presencia" },
      ],
      rows,
      summary: [
        { label: "Empresas", value: rows.length },
        { label: "Dotación total", value: rows.reduce((total, row) => total + Number(row.total), 0) },
        { label: "Activos", value: rows.reduce((total, row) => total + Number(row.active), 0) },
        { label: "Con licencia", value: rows.reduce((total, row) => total + Number(row.on_leave), 0) },
      ],
    };
  }, [reportKey, data, employeeById, sectorById, companyById, companies, sectors, from, to, companyId]);

  const selected = REPORTS.find((item) => item.key === reportKey)!;

  function exportCsv() {
    downloadCSV(
      `${reportKey}-${from}-${to}.csv`,
      report.rows,
      report.columns.map((column) => ({ key: column.key, label: column.label }))
    );
    toast.success("Reporte exportado en CSV");
    void logAudit("export", "Reportes", "report", null, `Exportación CSV: ${selected.label}`);
  }

  function exportPdf() {
    const printWindow = window.open("", "_blank", "width=1100,height=800");
    if (!printWindow) {
      toast.error("Habilitá las ventanas emergentes para exportar el PDF.");
      return;
    }
    const head = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(selected.label)}</title>
      <style>
        *{box-sizing:border-box}
        body{font-family:Inter,Segoe UI,Arial,sans-serif;margin:32px;color:#0f172a}
        h1{font-size:22px;margin:0 0 4px}
        .meta{font-size:12px;color:#64748b;margin-bottom:20px}
        .summary{display:flex;gap:16px;margin:16px 0 24px;flex-wrap:wrap}
        .summary div{border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px;min-width:130px}
        .summary span{display:block;font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}
        .summary strong{font-size:18px}
        table{width:100%;border-collapse:collapse;font-size:11px}
        th{text-align:left;background:#f1f5f9;padding:7px 8px;border-bottom:1px solid #cbd5e1;text-transform:uppercase;font-size:10px;letter-spacing:.04em;color:#475569}
        td{padding:6px 8px;border-bottom:1px solid #e2e8f0}
        tr:nth-child(even) td{background:#f8fafc}
        footer{margin-top:24px;font-size:10px;color:#94a3b8}
      </style></head><body>
      <h1>${escapeHtml(selected.label)}</h1>
      <p class="meta">Período ${formatDate(from)} al ${formatDate(to)}${companyId ? ` · ${escapeHtml(companyById.get(companyId) ?? "")}` : ""} · Generado ${formatDate(todayISO())}</p>
      <div class="summary">${report.summary
        .map((item) => `<div><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(item.value)}</strong></div>`)
        .join("")}</div>
      <table><thead><tr>${report.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("")}</tr></thead>
      <tbody>${report.rows
        .map(
          (row) =>
            `<tr>${report.columns
              .map((column) => {
                const value = row[column.key];
                return `<td>${escapeHtml(column.type === "date" ? formatDate(String(value)) : value)}</td>`;
              })
              .join("")}</tr>`
        )
        .join("")}</tbody></table>
      <footer>MediGestión · Medicina laboral · Documento generado automáticamente</footer>
      </body></html>`;
    printWindow.document.open();
    printWindow.document.write(head);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 400);
    void logAudit("export", "Reportes", "report", null, `Exportación PDF: ${selected.label}`);
  }

  return (
    <>
      <PageHeader
        title="Reportes"
        description="Indicadores de ausentismo, siniestralidad y dotación."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={report.rows.length === 0}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={exportPdf} disabled={report.rows.length === 0}>
              <Printer className="h-4 w-4" /> PDF
            </Button>
          </>
        }
      />

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-5">
          <Select value={reportKey} onChange={(event) => setReportKey(event.target.value as ReportKey)} className="xl:col-span-2" aria-label="Reporte">
            {REPORTS.map((item) => (
              <option key={item.key} value={item.key}>{item.label}</option>
            ))}
          </Select>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
          <Select value={companyId} onChange={(event) => setCompanyId(event.target.value)} aria-label="Empresa">
            <option value="">Todas las empresas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {report.summary.map((item) => (
          <StatCard key={item.label} label={item.label} value={item.value} />
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Table2 className="h-4 w-4 text-muted-foreground" /> {selected.label}
            </CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={exportPdf} className="hidden sm:inline-flex">
            <FileDown className="h-3.5 w-3.5" /> Exportar PDF
          </Button>
        </CardHeader>
        <CardContent>
          {report.rows.length === 0 ? (
            <EmptyState icon={<BarChart3 className="h-6 w-6" />} title="Sin datos para el período" description="Cambiá el rango de fechas o la empresa seleccionada." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {report.columns.map((column) => (
                    <TableHead key={column.key} className={column.type === "number" ? "text-right" : ""}>
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.map((row, index) => (
                  <TableRow key={index}>
                    {report.columns.map((column) => {
                      const value = row[column.key];
                      return (
                        <TableCell key={column.key} className={column.type === "number" ? "text-right tabular-nums" : ""}>
                          {column.type === "date" ? formatDate(String(value)) : value}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}
