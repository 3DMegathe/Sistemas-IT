"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  Database,
  HardHat,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCog,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/components/data-provider";
import { useSession } from "@/components/session-provider";
import { RoleBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ROLE_LABELS, type CatalogItem, type NotificationSettings, type Profile, type Role } from "@/lib/types";

type CatalogKind = CatalogItem["kind"];
const CATALOG_KINDS: Array<{ kind: CatalogKind; label: string }> = [
  { kind: "record_type", label: "Tipos de atención" },
  { kind: "hr_category", label: "Categorías de notas RRHH" },
  { kind: "leave_type", label: "Tipos de licencia" },
];

export default function SettingsPage() {
  const { user, refresh } = useSession();
  const { data, create, update, remove, resetDemo, logAudit, mode } = useData();
  const [userDialog, setUserDialog] = useState(false);

  const allowed = !user || user.role === "admin" || user.role === "rrhh";
  const isAdmin = !user || user.role === "admin";

  const profiles = useMemo(
    () => data.profiles.filter((profile) => !profile.deleted_at).sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [data.profiles]
  );
  const companies = useMemo(
    () => data.companies.filter((company) => !company.deleted_at).sort((a, b) => a.name.localeCompare(b.name)),
    [data.companies]
  );
  const sectors = useMemo(
    () => data.sectors.filter((sector) => !sector.deleted_at).sort((a, b) => a.name.localeCompare(b.name)),
    [data.sectors]
  );

  if (!allowed) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-6 w-6" />}
        title="Acceso restringido"
        description="La configuración está disponible para administración y RRHH."
      />
    );
  }

  async function changeRole(profile: Profile, role: Role) {
    await update("profiles", profile.id, { role });
    await logAudit("update", "Configuración", "profile", profile.id, `Rol de ${profile.email} → ${ROLE_LABELS[role]}`);
    if (user && profile.email === user.email) await refresh();
    toast.success("Rol actualizado");
  }

  async function toggleActive(profile: Profile) {
    await update("profiles", profile.id, { active: !profile.active });
    await logAudit("update", "Configuración", "profile", profile.id, `${profile.active ? "Desactivación" : "Activación"} de ${profile.email}`);
    toast.success(profile.active ? "Usuario desactivado" : "Usuario activado");
  }

  async function deleteProfile(profile: Profile) {
    if (profile.email === user?.email) {
      toast.error("No podés eliminar tu propio usuario.");
      return;
    }
    if (!window.confirm(`¿Eliminar a ${profile.full_name}?`)) return;
    if (mode !== "demo" && !window.confirm("En Supabase, eliminar el perfil no borra el usuario de Auth. ¿Continuar?")) return;
    await remove("profiles", profile.id);
    await logAudit("delete", "Configuración", "profile", profile.id, `Baja de usuario ${profile.email}`);
    toast.success("Usuario eliminado");
  }

  return (
    <>
      <PageHeader
        title="Configuración"
        description="Usuarios, catálogos, prestadores y notificaciones."
        actions={
          mode === "demo" ? (
            <Badge variant="warning">Modo demo · datos locales</Badge>
          ) : (
            <Badge variant="success">Supabase conectado</Badge>
          )
        }
      />

      <Tabs defaultValue={isAdmin ? "usuarios" : "estructura"}>
        <TabsList className="w-full justify-start">
          {isAdmin ? <TabsTrigger value="usuarios"><UserCog className="h-3.5 w-3.5" /> Usuarios</TabsTrigger> : null}
          <TabsTrigger value="estructura"><Building2 className="h-3.5 w-3.5" /> Estructura</TabsTrigger>
          <TabsTrigger value="prestadores"><Stethoscope className="h-3.5 w-3.5" /> Prestadores</TabsTrigger>
          <TabsTrigger value="catalogos"><Settings2 className="h-3.5 w-3.5" /> Catálogos</TabsTrigger>
          <TabsTrigger value="notificaciones"><Mail className="h-3.5 w-3.5" /> Notificaciones</TabsTrigger>
          <TabsTrigger value="datos"><Database className="h-3.5 w-3.5" /> Datos</TabsTrigger>
        </TabsList>

        {isAdmin ? (
          <TabsContent value="usuarios">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>Usuarios y roles</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    El rol define qué módulos y acciones están disponibles.
                  </p>
                </div>
                <Button size="sm" onClick={() => setUserDialog(true)} disabled={mode !== "demo"}>
                  <Plus className="h-4 w-4" /> Agregar usuario
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {profiles.map((profile) => (
                    <div key={profile.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium">{profile.full_name}</p>
                          <RoleBadge role={profile.role} />
                          {!profile.active ? <Badge variant="neutral">Inactivo</Badge> : null}
                          {profile.email === user?.email ? <Badge variant="info">Vos</Badge> : null}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
                      </div>
                      <Select
                        value={profile.role}
                        onChange={(event) => void changeRole(profile, event.target.value as Role)}
                        className="h-9 w-44"
                        aria-label={`Rol de ${profile.full_name}`}
                      >
                        {Object.entries(ROLE_LABELS).map(([role, label]) => (
                          <option key={role} value={role}>{label}</option>
                        ))}
                      </Select>
                      <Button variant="outline" size="sm" onClick={() => void toggleActive(profile)}>
                        {profile.active ? "Desactivar" : "Activar"}
                      </Button>
                      <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void deleteProfile(profile)} aria-label="Eliminar usuario">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
                <p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  {mode === "demo"
                    ? "En modo demo las cuentas de acceso predefinidas son admin@demo.com, medico@demo.com, rrhh@demo.com y empresa@demo.com (contraseña demo1234). Los cambios de rol sobre esas cuentas se aplican al volver a ingresar."
                    : "Los usuarios se crean desde Supabase Auth con su correo; el perfil y el rol se administran acá. Para habilitar el alta desde Auth, configurá el trigger incluido en supabase/schema.sql."}
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        ) : null}

        <TabsContent value="estructura">
          <div className="grid gap-4 lg:grid-cols-2">
            <CompanySection
              companies={companies}
              onCreate={async (name, cuit) => {
                const created = await create("companies", { name, cuit: cuit || null });
                await logAudit("create", "Configuración", "company", created.id, `Alta de empresa ${name}`);
                toast.success("Empresa creada");
              }}
              onDelete={async (id, name) => {
                if (!window.confirm(`¿Eliminar la empresa ${name}?`)) return;
                await remove("companies", id);
                await logAudit("delete", "Configuración", "company", id, `Baja de empresa ${name}`);
                toast.success("Empresa eliminada");
              }}
            />
            <SectorSection
              companies={companies}
              sectors={sectors}
              onCreate={async (name, companyId) => {
                const created = await create("sectors", { name, company_id: companyId });
                await logAudit("create", "Configuración", "sector", created.id, `Alta de sector ${name}`);
                toast.success("Sector creado");
              }}
              onDelete={async (id, name) => {
                if (!window.confirm(`¿Eliminar el sector ${name}?`)) return;
                await remove("sectors", id);
                await logAudit("delete", "Configuración", "sector", id, `Baja de sector ${name}`);
                toast.success("Sector eliminado");
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="prestadores">
          <div className="grid gap-4 lg:grid-cols-3">
            <ProfessionalSection
              professionals={data.professionals.filter((item) => !item.deleted_at)}
              onCreate={async (values) => {
                const created = await create("professionals", { ...values, active: true });
                await logAudit("create", "Configuración", "professional", created.id, `Alta de profesional ${values.full_name}`);
                toast.success("Profesional agregado");
              }}
              onDelete={async (id, name) => {
                if (!window.confirm(`¿Eliminar a ${name}?`)) return;
                await remove("professionals", id);
                toast.success("Profesional eliminado");
              }}
            />
            <InstitutionSection
              institutions={data.institutions.filter((item) => !item.deleted_at)}
              onCreate={async (values) => {
                const created = await create("institutions", { ...values });
                await logAudit("create", "Configuración", "institution", created.id, `Alta de institución ${values.name}`);
                toast.success("Institución agregada");
              }}
              onDelete={async (id, name) => {
                if (!window.confirm(`¿Eliminar ${name}?`)) return;
                await remove("institutions", id);
                toast.success("Institución eliminada");
              }}
            />
            <ArtSection
              providers={data.art_providers.filter((item) => !item.deleted_at)}
              onCreate={async (values) => {
                const created = await create("art_providers", { ...values });
                await logAudit("create", "Configuración", "art_provider", created.id, `Alta de ART ${values.name}`);
                toast.success("Prestador ART agregado");
              }}
              onDelete={async (id, name) => {
                if (!window.confirm(`¿Eliminar ${name}?`)) return;
                await remove("art_providers", id);
                toast.success("Prestador eliminado");
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="catalogos">
          <div className="grid gap-4 lg:grid-cols-3">
            {CATALOG_KINDS.map((group) => (
              <CatalogSection
                key={group.kind}
                label={group.label}
                items={data.catalogs.filter((item) => item.kind === group.kind && !item.deleted_at)}
                onCreate={async (name) => {
                  const created = await create("catalogs", { kind: group.kind, name });
                  await logAudit("create", "Configuración", "catalog", created.id, `Alta en ${group.label}: ${name}`);
                  toast.success("Ítem agregado");
                }}
                onDelete={async (id, name) => {
                  if (!window.confirm(`¿Eliminar "${name}"?`)) return;
                  await remove("catalogs", id);
                  toast.success("Ítem eliminado");
                }}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="notificaciones">
          <NotificationsSection
            settings={data.notification_settings.find((item) => !item.deleted_at) ?? null}
            onSave={async (values, existingId) => {
              if (existingId) {
                await update("notification_settings", existingId, values);
                await logAudit("update", "Configuración", "notification_settings", existingId, "Actualización de configuración SMTP");
              } else {
                const created = await create("notification_settings", values);
                await logAudit("create", "Configuración", "notification_settings", created.id, "Configuración SMTP creada");
              }
              toast.success("Configuración guardada");
            }}
            onTest={() => toast.info("En modo demo no se envían correos. La configuración SMTP se usa en producción.")}
          />
        </TabsContent>

        <TabsContent value="datos">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Estado de los datos</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Modo</span>
                  <Badge variant={mode === "demo" ? "warning" : "success"}>{mode === "demo" ? "Demo local" : "Supabase"}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Empleados</span>
                  <span className="font-medium">{data.employees.filter((item) => !item.deleted_at).length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Atenciones</span>
                  <span className="font-medium">{data.medical_records.filter((item) => !item.deleted_at).length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Operaciones auditadas</span>
                  <span className="font-medium">{data.audit_logs.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Almacenamiento local</span>
                  <span className="font-medium">{mode === "demo" ? "Navegador (localStorage)" : "Supabase"}</span>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `medigestion-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    link.click();
                    URL.revokeObjectURL(url);
                    toast.success("Backup descargado");
                  }}
                >
                  <Database className="h-4 w-4" /> Descargar backup JSON
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Datos de demostración</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Restablecé los datos de ejemplo. Se eliminan los cambios guardados en este navegador
                  (legajos, atenciones, documentos y configuraciones).
                </p>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={mode !== "demo"}
                  onClick={() => {
                    if (!window.confirm("¿Restablecer todos los datos demo? Esta acción no se puede deshacer.")) return;
                    resetDemo();
                    toast.success("Datos demo restablecidos");
                  }}
                >
                  <RotateCcw className="h-4 w-4" /> Restablecer datos demo
                </Button>
                {mode !== "demo" ? (
                  <p className="text-xs text-muted-foreground">
                    El restablecimiento solo está disponible en modo demo.
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <NewUserDialog
        open={userDialog}
        onOpenChange={setUserDialog}
        onCreate={async (values) => {
          const created = await create("profiles", { ...values, active: true });
          await logAudit("create", "Configuración", "profile", created.id, `Alta de usuario ${values.email}`);
          toast.success("Usuario agregado");
        }}
      />
    </>
  );
}

/* ------------------------------- Sections ------------------------------- */

function CompanySection({
  companies,
  onCreate,
  onDelete,
}: {
  companies: { id: string; name: string; cuit?: string | null }[];
  onCreate: (name: string, cuit: string) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [cuit, setCuit] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate(name.trim(), cuit.trim());
      setName("");
      setCuit("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Empresas</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 flex gap-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Razón social" />
          <Input value={cuit} onChange={(event) => setCuit(event.target.value)} placeholder="CUIT" className="w-36" />
          <Button type="submit" size="sm" disabled={saving || !name.trim()}>Agregar</Button>
        </form>
        <div className="space-y-1">
          {companies.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Sin empresas.</p>
          ) : (
            companies.map((company) => (
              <div key={company.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{company.name}</p>
                  <p className="text-xs text-muted-foreground">{company.cuit ?? "Sin CUIT"}</p>
                </div>
                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(company.id, company.name)} aria-label="Eliminar">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function SectorSection({
  companies,
  sectors,
  onCreate,
  onDelete,
}: {
  companies: { id: string; name: string }[];
  sectors: { id: string; name: string; company_id: string | null }[];
  onCreate: (name: string, companyId: string) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [companyId, setCompanyId] = useState(companies[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const companyById = new Map(companies.map((company) => [company.id, company.name]));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !companyId) return;
    setSaving(true);
    try {
      await onCreate(name.trim(), companyId);
      setName("");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sectores</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 space-y-2">
          <Select value={companyId} onChange={(event) => setCompanyId(event.target.value)} aria-label="Empresa">
            {companies.length === 0 ? <option value="">Sin empresas</option> : null}
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </Select>
          <div className="flex gap-2">
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del sector" />
            <Button type="submit" size="sm" disabled={saving || !name.trim() || !companyId}>Agregar</Button>
          </div>
        </form>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {sectors.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Sin sectores.</p>
          ) : (
            sectors.map((sector) => (
              <div key={sector.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{sector.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {sector.company_id ? companyById.get(sector.company_id) ?? "Sin empresa" : "Sin empresa"}
                  </p>
                </div>
                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(sector.id, sector.name)} aria-label="Eliminar">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function ProfessionalSection({
  professionals,
  onCreate,
  onDelete,
}: {
  professionals: { id: string; full_name: string; license: string; specialty: string | null }[];
  onCreate: (values: { full_name: string; license: string; specialty: string | null; phone: string | null; email: string | null }) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [license, setLicense] = useState("");
  const [specialty, setSpecialty] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !license.trim()) return;
    await onCreate({ full_name: name.trim(), license: license.trim(), specialty: specialty.trim() || null, phone: null, email: null });
    setName("");
    setLicense("");
    setSpecialty("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profesionales</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 space-y-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre y apellido" />
          <div className="flex gap-2">
            <Input value={license} onChange={(event) => setLicense(event.target.value)} placeholder="Matrícula" />
            <Input value={specialty} onChange={(event) => setSpecialty(event.target.value)} placeholder="Especialidad" />
          </div>
          <Button type="submit" size="sm" className="w-full" disabled={!name.trim() || !license.trim()}>Agregar profesional</Button>
        </form>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {professionals.map((professional) => (
            <div key={professional.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
              <Stethoscope className="h-4 w-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{professional.full_name}</p>
                <p className="text-xs text-muted-foreground">{professional.license} · {professional.specialty ?? "Sin especialidad"}</p>
              </div>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(professional.id, professional.full_name)} aria-label="Eliminar">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {professionals.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Sin profesionales.</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function InstitutionSection({
  institutions,
  onCreate,
  onDelete,
}: {
  institutions: { id: string; name: string; address?: string | null }[];
  onCreate: (values: { name: string; address: string | null; phone: string | null }) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate({ name: name.trim(), address: address.trim() || null, phone: null });
    setName("");
    setAddress("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Instituciones</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 space-y-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre" />
          <div className="flex gap-2">
            <Input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Dirección" />
            <Button type="submit" size="sm" disabled={!name.trim()}>Agregar</Button>
          </div>
        </form>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {institutions.map((institution) => (
            <div key={institution.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{institution.name}</p>
                <p className="truncate text-xs text-muted-foreground">{institution.address ?? "Sin dirección"}</p>
              </div>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(institution.id, institution.name)} aria-label="Eliminar">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {institutions.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Sin instituciones.</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function ArtSection({
  providers,
  onCreate,
  onDelete,
}: {
  providers: { id: string; name: string; contact?: string | null }[];
  onCreate: (values: { name: string; contact: string | null; phone: string | null }) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate({ name: name.trim(), contact: contact.trim() || null, phone: null });
    setName("");
    setContact("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Prestadores ART</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 space-y-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre de la ART" />
          <div className="flex gap-2">
            <Input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Contacto" />
            <Button type="submit" size="sm" disabled={!name.trim()}>Agregar</Button>
          </div>
        </form>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {providers.map((provider) => (
            <div key={provider.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
              <HardHat className="h-4 w-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{provider.name}</p>
                <p className="truncate text-xs text-muted-foreground">{provider.contact ?? "Sin contacto"}</p>
              </div>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(provider.id, provider.name)} aria-label="Eliminar">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {providers.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Sin prestadores.</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function CatalogSection({
  label,
  items,
  onCreate,
  onDelete,
}: {
  label: string;
  items: { id: string; name: string }[];
  onCreate: (name: string) => Promise<void>;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate(name.trim());
    setName("");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="mb-3 flex gap-2">
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nuevo ítem" />
          <Button type="submit" size="sm" disabled={!name.trim()}>Agregar</Button>
        </form>
        <div className="space-y-1">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-2 border-b border-border/60 py-2 last:border-0">
              <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => void onDelete(item.id, item.name)} aria-label="Eliminar">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {items.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">Sin ítems.</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}

function NotificationsSection({
  settings,
  onSave,
  onTest,
}: {
  settings: NotificationSettings | null;
  onSave: (values: Omit<NotificationSettings, "id" | "created_at" | "updated_at" | "deleted_at">, existingId?: string) => Promise<void>;
  onTest: () => void;
}) {
  const [form, setForm] = useState({
    smtp_host: settings?.smtp_host ?? "",
    smtp_port: settings?.smtp_port ? String(settings.smtp_port) : "587",
    smtp_user: settings?.smtp_user ?? "",
    smtp_from: settings?.smtp_from ?? "",
    smtp_secure: settings?.smtp_secure ?? "starttls",
    template_subject: settings?.template_subject ?? "Aviso de vencimiento de licencia",
    template_body:
      settings?.template_body ??
      "<p>Hola {{empleado}},</p><p>Tu licencia médica vence el {{fecha}}. Por favor comunicate con el área de Salud Laboral.</p>",
  });
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(
        {
          smtp_host: form.smtp_host || null,
          smtp_port: Number(form.smtp_port) || null,
          smtp_user: form.smtp_user || null,
          smtp_from: form.smtp_from || null,
          smtp_secure: form.smtp_secure as NotificationSettings["smtp_secure"],
          template_subject: form.template_subject || null,
          template_body: form.template_body || null,
        },
        settings?.id
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" /> Servidor SMTP
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Host">
                <Input value={form.smtp_host} onChange={(event) => setForm({ ...form, smtp_host: event.target.value })} placeholder="smtp.empresa.com" />
              </Field>
              <Field label="Puerto">
                <Input value={form.smtp_port} onChange={(event) => setForm({ ...form, smtp_port: event.target.value })} inputMode="numeric" />
              </Field>
              <Field label="Usuario">
                <Input value={form.smtp_user} onChange={(event) => setForm({ ...form, smtp_user: event.target.value })} placeholder="notificaciones@empresa.com" />
              </Field>
              <Field label="Seguridad">
                <Select value={form.smtp_secure} onChange={(event) => setForm({ ...form, smtp_secure: event.target.value as NotificationSettings["smtp_secure"] })}>
                  <option value="starttls">STARTTLS</option>
                  <option value="ssl">SSL/TLS</option>
                  <option value="none">Sin cifrado</option>
                </Select>
              </Field>
            </div>
            <Field label="Remitente">
              <Input value={form.smtp_from} onChange={(event) => setForm({ ...form, smtp_from: event.target.value })} placeholder="Medicina Laboral <no-reply@empresa.com>" />
            </Field>
            <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
              La contraseña SMTP se configura como secreto en el backend (variable de entorno). No se guarda en la base de datos.
            </p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? "Guardando..." : "Guardar configuración"}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={onTest}>
                Enviar prueba
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Plantilla de correo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Field label="Asunto">
            <Input value={form.template_subject} onChange={(event) => setForm({ ...form, template_subject: event.target.value })} />
          </Field>
          <Field label="Cuerpo (HTML)" hint="Variables disponibles: {{empleado}}, {{fecha}}, {{empresa}}.">
            <Textarea
              value={form.template_body}
              onChange={(event) => setForm({ ...form, template_body: event.target.value })}
              className="min-h-40 font-mono text-xs"
            />
          </Field>
          <div className="rounded-lg border border-border bg-white p-3 text-sm dark:bg-slate-900">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Vista previa</p>
            <p className="mb-1 font-medium">{form.template_subject}</p>
            <iframe
              title="Vista previa de la plantilla de correo"
              sandbox=""
              srcDoc={form.template_body
                .replace(/\{\{empleado\}\}/g, "Juan Pérez")
                .replace(/\{\{fecha\}\}/g, "15/12/2026")
                .replace(/\{\{empresa\}\}/g, "Metalúrgica del Sur S.A.")}
              className="h-40 w-full rounded-md border border-border bg-white"
            />
          </div>
          <Button type="submit" size="sm">
            <Save className="h-4 w-4" /> Guardar plantilla
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}

function NewUserDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (values: { full_name: string; email: string; role: Role }) => Promise<void>;
}) {
  const [form, setForm] = useState({ full_name: "", email: "", role: "medico" as Role });
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await onCreate({ full_name: form.full_name.trim(), email: form.email.trim().toLowerCase(), role: form.role });
      onOpenChange(false);
      setForm({ full_name: "", email: "", role: "medico" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo crear el usuario.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogHeader>
        <DialogTitle>Agregar usuario</DialogTitle>
        <DialogDescription>
          Se crea el perfil con su rol. En Supabase, el acceso se crea desde Auth con el mismo correo.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre completo" required>
          <Input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required />
        </Field>
        <Field label="Correo electrónico" required>
          <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
        </Field>
        <Field label="Rol" required>
          <Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role })}>
            {Object.entries(ROLE_LABELS).map(([role, label]) => (
              <option key={role} value={role}>{label}</option>
            ))}
          </Select>
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Agregar"}</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
