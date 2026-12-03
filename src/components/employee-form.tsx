"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useData } from "@/components/data-provider";
import type { Employee, EmployeeStatus } from "@/lib/types";
import { uid } from "@/lib/utils";

const emptyForm = {
  employee_number: "",
  first_name: "",
  last_name: "",
  dni: "",
  birth_date: "",
  gender: "",
  email: "",
  phone: "",
  address: "",
  position: "",
  hire_date: "",
  company_id: "",
  sector_id: "",
  status: "activo" as EmployeeStatus,
  notes: "",
};

type FormState = typeof emptyForm;

function toForm(employee: Employee | null): FormState {
  if (!employee) {
    return {
      ...emptyForm,
      employee_number: `EMP-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      hire_date: new Date().toISOString().slice(0, 10),
    };
  }
  return {
    employee_number: employee.employee_number,
    first_name: employee.first_name,
    last_name: employee.last_name,
    dni: employee.dni,
    birth_date: employee.birth_date ?? "",
    gender: employee.gender ?? "",
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    address: employee.address ?? "",
    position: employee.position ?? "",
    hire_date: employee.hire_date ?? "",
    company_id: employee.company_id ?? "",
    sector_id: employee.sector_id ?? "",
    status: employee.status,
    notes: employee.notes ?? "",
  };
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee?: Employee | null;
}) {
  const { data, create, update, logAudit } = useData();
  const [form, setForm] = useState<FormState>(() => toForm(employee ?? null));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(employee ?? null));
      setError(null);
    }
  }, [open, employee]);

  const companies = useMemo(
    () => data.companies.filter((company) => !company.deleted_at),
    [data.companies]
  );
  const sectors = useMemo(
    () =>
      data.sectors.filter(
        (sector) =>
          !sector.deleted_at && (!form.company_id || sector.company_id === form.company_id)
      ),
    [data.sectors, form.company_id]
  );

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.first_name.trim() || !form.last_name.trim() || !form.dni.trim()) {
      setError("Nombre, apellido y DNI son obligatorios.");
      return;
    }
    if (!/^\d{7,9}$/.test(form.dni.replace(/\./g, "").trim())) {
      setError("El DNI debe tener entre 7 y 9 dígitos.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        employee_number: form.employee_number.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        dni: form.dni.replace(/\./g, "").trim(),
        birth_date: form.birth_date || null,
        gender: form.gender || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        position: form.position.trim() || null,
        hire_date: form.hire_date || null,
        company_id: form.company_id || null,
        sector_id: form.sector_id || null,
        status: form.status,
        notes: form.notes.trim() || null,
      };
      if (employee) {
        await update("employees", employee.id, payload);
        await logAudit("update", "Empleados", "employee", employee.id, `Actualización del legajo ${payload.employee_number}`);
        toast.success("Legajo actualizado");
      } else {
        const created = await create("employees", { ...payload, photo_url: null });
        await logAudit("create", "Empleados", "employee", created.id, `Alta del legajo ${payload.employee_number}`);
        toast.success("Empleado dado de alta");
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
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-3xl">
      <DialogHeader>
        <DialogTitle>{employee ? "Editar legajo" : "Nuevo empleado"}</DialogTitle>
        <DialogDescription>
          {employee ? "Actualizá los datos del legajo." : "Completá los datos básicos para dar de alta el legajo."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Legajo" htmlFor="employee_number" required>
            <Input
              id="employee_number"
              value={form.employee_number}
              onChange={(event) => set("employee_number", event.target.value)}
              required
            />
          </Field>
          <Field label="Apellido" htmlFor="last_name" required>
            <Input
              id="last_name"
              value={form.last_name}
              onChange={(event) => set("last_name", event.target.value)}
              required
            />
          </Field>
          <Field label="Nombre" htmlFor="first_name" required>
            <Input
              id="first_name"
              value={form.first_name}
              onChange={(event) => set("first_name", event.target.value)}
              required
            />
          </Field>
          <Field label="DNI" htmlFor="dni" required>
            <Input
              id="dni"
              inputMode="numeric"
              value={form.dni}
              onChange={(event) => set("dni", event.target.value)}
              required
            />
          </Field>
          <Field label="Fecha de nacimiento" htmlFor="birth_date">
            <Input
              id="birth_date"
              type="date"
              value={form.birth_date}
              onChange={(event) => set("birth_date", event.target.value)}
            />
          </Field>
          <Field label="Género" htmlFor="gender">
            <Select id="gender" value={form.gender} onChange={(event) => set("gender", event.target.value)}>
              <option value="">Sin especificar</option>
              <option value="F">Femenino</option>
              <option value="M">Masculino</option>
              <option value="X">Otro</option>
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Correo electrónico" htmlFor="email">
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(event) => set("email", event.target.value)}
            />
          </Field>
          <Field label="Teléfono" htmlFor="phone">
            <Input
              id="phone"
              value={form.phone}
              onChange={(event) => set("phone", event.target.value)}
            />
          </Field>
          <Field label="Domicilio" htmlFor="address" className="sm:col-span-2">
            <Input
              id="address"
              value={form.address}
              onChange={(event) => set("address", event.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Empresa" htmlFor="company_id">
            <Select
              id="company_id"
              value={form.company_id}
              onChange={(event) => {
                set("company_id", event.target.value);
                set("sector_id", "");
              }}
            >
              <option value="">Sin empresa</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Sector" htmlFor="sector_id">
            <Select
              id="sector_id"
              value={form.sector_id}
              onChange={(event) => set("sector_id", event.target.value)}
            >
              <option value="">Sin sector</option>
              {sectors.map((sector) => (
                <option key={sector.id} value={sector.id}>
                  {sector.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Puesto" htmlFor="position">
            <Input
              id="position"
              value={form.position}
              onChange={(event) => set("position", event.target.value)}
            />
          </Field>
          <Field label="Fecha de ingreso" htmlFor="hire_date">
            <Input
              id="hire_date"
              type="date"
              value={form.hire_date}
              onChange={(event) => set("hire_date", event.target.value)}
            />
          </Field>
          <Field label="Estado" htmlFor="status">
            <Select
              id="status"
              value={form.status}
              onChange={(event) => set("status", event.target.value as EmployeeStatus)}
            >
              <option value="activo">Activo</option>
              <option value="licencia">Con licencia</option>
              <option value="inactivo">Inactivo</option>
            </Select>
          </Field>
        </div>

        <Field label="Observaciones" htmlFor="notes">
          <Textarea
            id="notes"
            value={form.notes}
            onChange={(event) => set("notes", event.target.value)}
            placeholder="Información adicional del legajo"
          />
        </Field>

        {error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Guardando..." : employee ? "Guardar cambios" : "Dar de alta"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

export function patientLabel(employee?: Employee | null) {
  if (!employee) return "Empleado";
  return `${employee.last_name}, ${employee.first_name}`;
}

export function demoEmployeeNumber() {
  return `EMP-${uid().slice(0, 4).toUpperCase()}`;
}
