"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, FileText, FolderOpen, HardDrive, Search, ShieldCheck, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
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
import { createClient } from "@/lib/supabase/client";
import { formatBytes, formatDate } from "@/lib/format";
import type { DocumentRow } from "@/lib/types";

export default function DocumentsPage() {
  const { data, mode, remove, logAudit, getFile, saveFile } = useData();
  const { user } = useSession();
  const [query, setQuery] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [open, setOpen] = useState(false);

  const employees = useMemo(() => data.employees.filter((item) => !item.deleted_at), [data.employees]);
  const employeeById = useMemo(() => new Map(employees.map((item) => [item.id, item])), [employees]);
  const documents = useMemo(() => {
    const term = query.trim().toLowerCase();
    return data.documents
      .filter((doc) => !doc.deleted_at)
      .filter((doc) => {
        if (employeeId && doc.employee_id !== employeeId) return false;
        if (!term) return true;
        const employee = doc.employee_id ? employeeById.get(doc.employee_id) : null;
        return [doc.title, doc.file_name, employee?.first_name ?? "", employee?.last_name ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(term);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data.documents, query, employeeId, employeeById]);

  const totalSize = documents.reduce((total, doc) => total + doc.file_size, 0);
  const pdfCount = documents.filter((doc) => doc.mime_type.includes("pdf")).length;
  const withDocs = new Set(documents.map((doc) => doc.employee_id).filter(Boolean)).size;
  const canDelete = !user || ["admin", "rrhh", "medico"].includes(user.role);
  const canRead = !user || user.role !== "empresa";

  if (!canRead) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6" />}
        title="Acceso restringido"
        description="La documentación clínica está reservada al equipo de salud laboral."
      />
    );
  }

  async function download(doc: DocumentRow) {
    if (mode === "demo") {
      const stored = getFile(doc.id);
      if (!stored) {
        toast.info("El archivo demo no está disponible en este navegador.");
        return;
      }
      const link = document.createElement("a");
      link.href = stored;
      link.download = doc.file_name;
      link.click();
      return;
    }

    const supabase = createClient();
    if (!supabase) return;
    const { data: signed, error } = await supabase.storage.from("medical-docs").createSignedUrl(doc.storage_path, 60);
    if (error || !signed) {
      toast.error(error?.message ?? "No se pudo generar el enlace.");
      return;
    }
    window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function removeDoc(doc: DocumentRow) {
    if (!window.confirm(`¿Eliminar "${doc.title}"?`)) return;
    if (mode === "supabase") {
      const supabase = createClient();
      await supabase?.storage.from("medical-docs").remove([doc.storage_path]);
    }
    await remove("documents", doc.id);
    await logAudit("delete", "Documentos", "document", doc.id, `Baja de ${doc.file_name}`);
    toast.success("Documento eliminado");
  }

  return (
    <>
      <PageHeader
        title="Documentos"
        description="Certificados, estudios e informes del legajo digital."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Upload className="h-4 w-4" /> Subir documento
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Documentos" value={documents.length} icon={<FolderOpen className="h-5 w-5" />} />
        <StatCard label="Espacio usado" value={formatBytes(totalSize)} tone="sky" icon={<HardDrive className="h-5 w-5" />} />
        <StatCard label="PDFs" value={pdfCount} tone="rose" icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Legajos con documentación" value={withDocs} tone="violet" />
      </div>

      <Card className="mb-5">
        <CardContent className="grid gap-3 p-4 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por título, archivo o empleado..." className="pl-9" />
          </div>
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} aria-label="Empleado">
            <option value="">Todos los empleados</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.last_name}, {employee.first_name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      <Card>
        {documents.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="Sin documentos"
            description="Subí certificados médicos, estudios o informes para adjuntarlos al legajo."
            action={<Button size="sm" onClick={() => setOpen(true)}><Upload className="h-4 w-4" /> Subir documento</Button>}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Documento</TableHead>
                <TableHead>Empleado</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Tamaño</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {documents.slice(0, 200).map((doc) => {
                const employee = doc.employee_id ? employeeById.get(doc.employee_id) : null;
                return (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{doc.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{doc.file_name}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {employee ? (
                        <Link href={`/empleados/${employee.id}`} className="text-sm hover:text-primary">
                          {employee.last_name}, {employee.first_name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Sin legajo</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs uppercase text-muted-foreground">{doc.mime_type.split("/").pop()}</TableCell>
                    <TableCell>{formatBytes(doc.file_size)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(doc.created_at)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => void download(doc)} aria-label="Descargar">
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        {canDelete ? (
                          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void removeDoc(doc)} aria-label="Eliminar">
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

      <UploadDialog
        open={open}
        onOpenChange={setOpen}
        employees={employees}
        mode={mode}
        saveFile={saveFile}
      />
    </>
  );
}

function UploadDialog({
  open,
  onOpenChange,
  employees,
  mode,
  saveFile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: { id: string; first_name: string; last_name: string; dni: string }[];
  mode: "demo" | "supabase";
  saveFile: (id: string, dataUrl: string) => boolean;
}) {
  const { data, create, logAudit } = useData();
  const [employeeId, setEmployeeId] = useState("");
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
    if (mode === "demo" && file.size > 1.5 * 1024 * 1024) {
      toast.error("En modo demo el archivo debe pesar menos de 1,5 MB.");
      return;
    }
    setSaving(true);
    try {
      const employee = employeeId ? data.employees.find((item) => item.id === employeeId) : null;
      let storagePath = `demo/${file.name}`;
      let documentId = "";

      if (mode === "supabase") {
        const supabase = createClient();
        if (!supabase) throw new Error("Supabase no está configurado.");
        storagePath = `${employeeId || "general"}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
        const { error: uploadError } = await supabase.storage.from("medical-docs").upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (uploadError) throw new Error(uploadError.message);
      }

      const created = await create("documents", {
        employee_id: employee?.id ?? null,
        record_id: null,
        title: title.trim(),
        file_name: file.name,
        storage_path: storagePath,
        mime_type: file.type || "application/octet-stream",
        file_size: file.size,
      });
      documentId = created.id;

      if (mode === "demo") {
        const reader = new FileReader();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
          reader.readAsDataURL(file);
        });
        saveFile(documentId, dataUrl);
      }

      await logAudit("create", "Documentos", "document", documentId, `Documento cargado: ${title}`);
      toast.success("Documento subido");
      setEmployeeId("");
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
        <DialogDescription>
          {mode === "demo"
            ? "En modo demo el archivo se guarda en este navegador (máx. 1,5 MB)."
            : "El archivo se guarda en el bucket medical-docs de Supabase."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Empleado">
          <Select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
            <option value="">Sin legajo asociado</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employee.last_name}, {employee.first_name} · DNI {employee.dni}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Título" required>
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Certificado médico" required />
        </Field>
        <Field label="Archivo" required>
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
