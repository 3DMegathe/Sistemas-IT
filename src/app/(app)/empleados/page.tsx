"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { EmployeeFormDialog } from "@/components/employee-form";
import { EmployeeStatusBadge } from "@/components/status-badge";
import { Avatar } from "@/components/ui/avatar";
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
import { downloadCSV, parseCSV } from "@/lib/csv";
import { formatDate } from "@/lib/format";
import { EMPLOYEE_STATUS_LABELS, type Employee } from "@/lib/types";
import { useSession } from "@/components/session-provider";

function EmployeesContent() {
  const searchParams = useSearchParams();
  const { user } = useSession();
  const canManage = !user || user.role === "admin" || user.role === "rrhh";
  const { data, create, remove, logAudit } = useData();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [companyId, setCompanyId] = useState("");
  const [sectorId, setSectorId] = useState("");
  const [status, setStatus] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importPreview, setImportPreview] = useState<Record<string, string>[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const employees = useMemo(
    () => data.employees.filter((employee) => !employee.deleted_at),
    [data.employees]
  );
  const companies = useMemo(
    () => data.companies.filter((company) => !company.deleted_at),
    [data.companies]
  );
  const sectors = useMemo(
    () => data.sectors.filter((sector) => !sector.deleted_at),
    [data.sectors]
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return employees
      .filter((employee) => {
        if (companyId && employee.company_id !== companyId) return false;
        if (sectorId && employee.sector_id !== sectorId) return false;
        if (status && employee.status !== status) return false;
        if (!term) return true;
        return [
          employee.first_name,
          employee.last_name,
          employee.dni,
          employee.employee_number,
          employee.position ?? "",
          employee.email ?? "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => a.last_name.localeCompare(b.last_name));
  }, [employees, query, companyId, sectorId, status]);

  const companyById = useMemo(
    () => new Map(companies.map((company) => [company.id, company.name])),
    [companies]
  );
  const sectorById = useMemo(
    () => new Map(sectors.map((sector) => [sector.id, sector.name])),
    [sectors]
  );

  const activeCount = employees.filter((employee) => employee.status === "activo").length;
  const leaveCount = employees.filter((employee) => employee.status === "licencia").length;

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(employee: Employee) {
    setEditing(employee);
    setFormOpen(true);
  }

  function handleExport() {
    downloadCSV(
      `empleados-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered,
      [
        { key: "employee_number", label: "Legajo" },
        { key: "last_name", label: "Apellido" },
        { key: "first_name", label: "Nombre" },
        { key: "dni", label: "DNI" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Teléfono" },
        { key: "position", label: "Puesto" },
        {
          key: "company_id",
          label: "Empresa",
          value: (row) => (row.company_id ? companyById.get(row.company_id) ?? "" : ""),
        },
        {
          key: "sector_id",
          label: "Sector",
          value: (row) => (row.sector_id ? sectorById.get(row.sector_id) ?? "" : ""),
        },
        { key: "hire_date", label: "Ingreso", value: (row) => formatDate(row.hire_date) },
        {
          key: "status",
          label: "Estado",
          value: (row) => EMPLOYEE_STATUS_LABELS[row.status],
        },
      ]
    );
    toast.success("Nómina exportada");
    void logAudit("export", "Empleados", "employee", null, "Exportación de nómina CSV");
  }

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const { rows } = parseCSV(String(reader.result ?? ""));
        if (rows.length === 0) {
          toast.error("El archivo no tiene filas de datos.");
          return;
        }
        setImportPreview(rows);
      } catch {
        toast.error("No se pudo leer el archivo.");
      }
    };
    reader.readAsText(file);
  }

  async function confirmImport() {
    if (importPreview.length === 0) return;
    setImporting(true);
    let createdCount = 0;
    let skipped = 0;
    const companyCache = new Map(companies.map((company) => [company.name.toLowerCase(), company.id]));
    const sectorCache = new Map(
      sectors.map((sector) => [`${sector.company_id}:${sector.name.toLowerCase()}`, sector.id])
    );

    try {
      for (const row of importPreview) {
        const firstName = row.nombre ?? row.first_name ?? "";
        const lastName = row.apellido ?? row.last_name ?? "";
        const dni = (row.dni ?? "").replace(/\./g, "").trim();
        if (!firstName || !lastName || !/^\d{7,9}$/.test(dni)) {
          skipped += 1;
          continue;
        }
        const companyName = row.empresa ?? "";
        let companyIdValue = "";
        if (companyName) {
          const key = companyName.toLowerCase();
          companyIdValue = companyCache.get(key) ?? "";
          if (!companyIdValue) {
            const company = await create("companies", { name: companyName });
            companyIdValue = company.id;
            companyCache.set(key, company.id);
          }
        }
        const sectorName = row.sector ?? "";
        let sectorIdValue = "";
        if (sectorName && companyIdValue) {
          const key = `${companyIdValue}:${sectorName.toLowerCase()}`;
          sectorIdValue = sectorCache.get(key) ?? "";
          if (!sectorIdValue) {
            const sector = await create("sectors", { name: sectorName, company_id: companyIdValue });
            sectorIdValue = sector.id;
            sectorCache.set(key, sector.id);
          }
        }
        await create("employees", {
          employee_number: row.legajo || row.employee_number || `EMP-${dni.slice(-4)}`,
          first_name: firstName,
          last_name: lastName,
          dni,
          birth_date: row.fecha_nacimiento || null,
          gender: row.genero || null,
          email: row.email || null,
          phone: row.telefono || null,
          address: row.domicilio || null,
          position: row.puesto || null,
          hire_date: row.fecha_ingreso || null,
          company_id: companyIdValue || null,
          sector_id: sectorIdValue || null,
          status: "activo",
          photo_url: null,
          notes: null,
        });
        createdCount += 1;
      }
      await logAudit(
        "create",
        "Empleados",
        "employee",
        null,
        `Importación de nómina: ${createdCount} legajos, ${skipped} omitidos`
      );
      toast.success(`Importados ${createdCount} legajos${skipped ? ` · ${skipped} omitidos` : ""}`);
      setImportOpen(false);
      setImportPreview([]);
      if (fileRef.current) fileRef.current.value = "";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falló la importación.");
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(employee: Employee) {
    if (!window.confirm(`¿Dar de baja el legajo de ${employee.last_name}, ${employee.first_name}?`)) {
      return;
    }
    await remove("employees", employee.id);
    await logAudit("delete", "Empleados", "employee", employee.id, `Baja del legajo ${employee.employee_number}`);
    toast.success("Legajo dado de baja");
  }

  return (
    <>
      <PageHeader
        title="Empleados"
        description="Legajos, dotación y datos de contacto."
        actions={
          canManage ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" />
                Importar nómina
              </Button>
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                Exportar
              </Button>
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" />
                Nuevo empleado
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Exportar
            </Button>
          )
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="Legajos" value={employees.length} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Activos" value={activeCount} tone="emerald" hint="Sin licencia ni baja" />
        <StatCard label="Con licencia" value={leaveCount} tone="amber" hint="Requieren seguimiento" />
      </div>

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nombre, DNI, legajo o puesto..."
              className="pl-9"
              aria-label="Buscar empleados"
            />
          </div>
          <Select
            value={companyId}
            onChange={(event) => {
              setCompanyId(event.target.value);
              setSectorId("");
            }}
            aria-label="Empresa"
          >
            <option value="">Todas las empresas</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Estado">
            <option value="">Todos los estados</option>
            {Object.entries(EMPLOYEE_STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          {companyId ? (
            <Select
              value={sectorId}
              onChange={(event) => setSectorId(event.target.value)}
              aria-label="Sector"
            >
              <option value="">Todos los sectores</option>
              {sectors
                .filter((sector) => sector.company_id === companyId)
                .map((sector) => (
                  <option key={sector.id} value={sector.id}>
                    {sector.name}
                  </option>
                ))}
            </Select>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No hay empleados que coincidan"
            description={canManage ? "Probá con otro filtro o importá la nómina desde un archivo CSV." : "Probá con otro filtro de búsqueda."}
            action={canManage ? (
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" />
                Nuevo empleado
              </Button>
            ) : undefined}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Empleado</TableHead>
                <TableHead>Legajo</TableHead>
                <TableHead>Empresa / Sector</TableHead>
                <TableHead>Puesto</TableHead>
                <TableHead>Ingreso</TableHead>
                <TableHead>Estado</TableHead>
                {canManage ? <TableHead className="text-right">Acciones</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((employee) => (
                <TableRow key={employee.id}>
                  <TableCell>
                    <Link href={`/empleados/${employee.id}`} className="flex items-center gap-3 group">
                      <Avatar name={`${employee.first_name} ${employee.last_name}`} size="md" />
                      <div className="min-w-0">
                        <p className="truncate font-medium group-hover:text-primary">
                          {employee.last_name}, {employee.first_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">DNI {employee.dni}</p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs">{employee.employee_number}</TableCell>
                  <TableCell>
                    <p className="text-sm">{employee.company_id ? companyById.get(employee.company_id) ?? "—" : "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {employee.sector_id ? sectorById.get(employee.sector_id) ?? "" : "Sin sector"}
                    </p>
                  </TableCell>
                  <TableCell className="max-w-44 truncate text-sm">{employee.position ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{formatDate(employee.hire_date)}</TableCell>
                  <TableCell>
                    <EmployeeStatusBadge status={employee.status} />
                  </TableCell>
                  {canManage ? (
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(employee)} aria-label="Editar">
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleDelete(employee)}
                          aria-label="Dar de baja"
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <EmployeeFormDialog open={formOpen} onOpenChange={setFormOpen} employee={editing} />

      <Dialog open={importOpen} onOpenChange={setImportOpen} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar nómina</DialogTitle>
          <DialogDescription>
            Subí un CSV con columnas <code className="text-xs">legajo, apellido, nombre, dni, email, telefono,
            puesto, empresa, sector, fecha_ingreso</code>. Las empresas y sectores que no existan se crean
            automáticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
            <FileSpreadsheet className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="mb-3 text-sm text-muted-foreground">Seleccioná el archivo CSV de la nómina.</p>
            <Input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleFile} className="mx-auto max-w-sm" />
          </div>

          {importPreview.length > 0 ? (
            <div className="max-h-60 overflow-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(importPreview[0]).slice(0, 6).map((header) => (
                      <TableHead key={header}>{header}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {importPreview.slice(0, 8).map((row, index) => (
                    <TableRow key={index}>
                      {Object.keys(importPreview[0]).slice(0, 6).map((header) => (
                        <TableCell key={header} className="max-w-40 truncate text-xs">
                          {row[header]}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
                {importPreview.length} filas detectadas.
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setImportOpen(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void confirmImport()} disabled={importPreview.length === 0 || importing}>
            {importing ? "Importando..." : `Importar ${importPreview.length || ""}`}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-muted-foreground">Cargando...</div>}>
      <EmployeesContent />
    </Suspense>
  );
}
