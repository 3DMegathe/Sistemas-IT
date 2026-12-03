-- MediGestión · esquema para Supabase (PostgreSQL)
-- Ejecutar en el SQL Editor de un proyecto nuevo, antes de seed.sql.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Organización
-- ---------------------------------------------------------------------------

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  cuit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company_id uuid references public.companies(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_number text not null,
  first_name text not null,
  last_name text not null,
  dni text not null,
  birth_date date,
  gender text,
  email text,
  phone text,
  address text,
  position text,
  hire_date date,
  company_id uuid references public.companies(id) on delete set null,
  sector_id uuid references public.sectors(id) on delete set null,
  status text not null default 'activo' check (status in ('activo', 'inactivo', 'licencia')),
  photo_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create unique index if not exists employees_employee_number_key
  on public.employees (employee_number) where deleted_at is null;
create unique index if not exists employees_dni_key
  on public.employees (dni) where deleted_at is null;
create index if not exists employees_company_idx on public.employees (company_id);
create index if not exists employees_sector_idx on public.employees (sector_id);
create index if not exists employees_status_idx on public.employees (status);

-- ---------------------------------------------------------------------------
-- Catálogos clínicos y prestadores
-- ---------------------------------------------------------------------------

create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  license text not null,
  specialty text,
  phone text,
  email text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.art_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table if not exists public.catalogs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('record_type', 'hr_category', 'leave_type')),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'medico' check (role in ('admin', 'medico', 'rrhh', 'empresa', 'profesional')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'usuario'), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'medico')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Historia clínica
-- ---------------------------------------------------------------------------

create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  professional_id uuid references public.professionals(id) on delete set null,
  institution_id uuid references public.institutions(id) on delete set null,
  record_date date not null,
  record_type text not null,
  diagnosis text not null,
  treatment text,
  observations text,
  rest_days integer not null default 0 check (rest_days >= 0),
  next_appointment date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists medical_records_employee_idx on public.medical_records (employee_id);
create index if not exists medical_records_date_idx on public.medical_records (record_date);

create table if not exists public.medical_record_versions (
  id uuid primary key default gen_random_uuid(),
  medical_record_id uuid not null references public.medical_records(id) on delete cascade,
  version integer not null,
  snapshot jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists medical_record_versions_record_idx
  on public.medical_record_versions (medical_record_id);

create table if not exists public.medical_leaves (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  date_from date not null,
  date_to date not null,
  days integer not null default 0 check (days >= 0),
  diagnosis text,
  status text not null default 'activa' check (status in ('activa', 'finalizada', 'pendiente')),
  certificate_number text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists medical_leaves_employee_idx on public.medical_leaves (employee_id);
create index if not exists medical_leaves_status_idx on public.medical_leaves (status);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  professional_id uuid references public.professionals(id) on delete set null,
  institution_id uuid references public.institutions(id) on delete set null,
  appointment_date date not null,
  appointment_time text not null,
  reason text not null,
  status text not null default 'programada' check (status in ('programada', 'atendida', 'cancelada', 'ausente')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists appointments_date_idx on public.appointments (appointment_date);
create index if not exists appointments_employee_idx on public.appointments (employee_id);

create table if not exists public.art_cases (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  art_provider_id uuid references public.art_providers(id) on delete set null,
  case_number text,
  case_date date not null,
  injury_type text not null,
  body_part text,
  status text not null default 'en_tratamiento' check (status in ('en_tratamiento', 'alta_medica')),
  rest_days integer not null default 0 check (rest_days >= 0),
  next_attention date,
  discharge_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists art_cases_employee_idx on public.art_cases (employee_id);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid references public.employees(id) on delete set null,
  record_id uuid references public.medical_records(id) on delete set null,
  title text not null,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  file_size bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists documents_employee_idx on public.documents (employee_id);

create table if not exists public.hr_notes (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  category text not null,
  content text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists hr_notes_employee_idx on public.hr_notes (employee_id);

-- ---------------------------------------------------------------------------
-- Operación
-- ---------------------------------------------------------------------------

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('cita_vencida', 'cita_proxima', 'licencia_por_vencer', 'sin_control')),
  title text not null,
  description text,
  employee_id uuid references public.employees(id) on delete set null,
  due_date date,
  status text not null default 'pendiente' check (status in ('pendiente', 'resuelta')),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists alerts_status_idx on public.alerts (status);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  user_email text not null,
  action text not null,
  module text not null,
  entity text not null,
  entity_id text,
  detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

create table if not exists public.notification_settings (
  id uuid primary key default gen_random_uuid(),
  smtp_host text,
  smtp_port integer,
  smtp_user text,
  smtp_from text,
  smtp_secure text not null default 'starttls' check (smtp_secure in ('starttls', 'ssl', 'none')),
  template_subject text,
  template_body text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'companies', 'sectors', 'employees', 'professionals', 'institutions',
    'art_providers', 'catalogs', 'profiles', 'medical_records',
    'medical_record_versions', 'medical_leaves', 'appointments', 'art_cases',
    'documents', 'hr_notes', 'alerts', 'audit_logs', 'notification_settings'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers de autorización
-- ---------------------------------------------------------------------------

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles
  where id = auth.uid() and active = true and deleted_at is null
  limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$ select coalesce(public.current_user_role() = 'admin', false); $$;

create or replace function public.can_manage_people()
returns boolean
language sql
stable
as $$ select coalesce(public.current_user_role() in ('admin', 'rrhh'), false); $$;

create or replace function public.can_read_clinical()
returns boolean
language sql
stable
as $$ select coalesce(public.current_user_role() in ('admin', 'medico', 'rrhh', 'profesional'), false); $$;

create or replace function public.can_write_clinical()
returns boolean
language sql
stable
as $$ select coalesce(public.current_user_role() in ('admin', 'medico', 'profesional'), false); $$;

create or replace function public.is_staff()
returns boolean
language sql
stable
as $$ select coalesce(public.current_user_role() in ('admin', 'medico', 'rrhh'), false); $$;

-- Evita que un usuario se ascienda de rol a sí mismo.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role and auth.uid() = old.id and not public.is_admin() then
    raise exception 'No tenés permisos para cambiar tu propio rol';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role
  before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.sectors enable row level security;
alter table public.employees enable row level security;
alter table public.professionals enable row level security;
alter table public.institutions enable row level security;
alter table public.art_providers enable row level security;
alter table public.catalogs enable row level security;
alter table public.profiles enable row level security;
alter table public.medical_records enable row level security;
alter table public.medical_record_versions enable row level security;
alter table public.medical_leaves enable row level security;
alter table public.appointments enable row level security;
alter table public.art_cases enable row level security;
alter table public.documents enable row level security;
alter table public.hr_notes enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notification_settings enable row level security;

-- Lectura para usuarios autenticados (ajustar a multi-empresa en producción).
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'companies', 'sectors', 'employees', 'professionals', 'institutions',
    'art_providers', 'catalogs', 'medical_leaves', 'appointments', 'art_cases',
    'alerts', 'notification_settings'
  ] loop
    execute format('drop policy if exists "read_authenticated" on public.%I', table_name);
    execute format(
      'create policy "read_authenticated" on public.%I for select to authenticated using (true)',
      table_name
    );
  end loop;
end;
$$;

-- Lectura clínica: administración, salud laboral y profesionales.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'medical_records', 'medical_record_versions', 'documents'
  ] loop
    execute format('drop policy if exists "clinical_read" on public.%I', table_name);
    execute format(
      'create policy "clinical_read" on public.%I for select to authenticated using (public.can_read_clinical())',
      table_name
    );
  end loop;
end;
$$;

-- Notas internas de RRHH: solo administración y RRHH.
drop policy if exists "hr_notes_read" on public.hr_notes;
create policy "hr_notes_read" on public.hr_notes
  for select to authenticated
  using (public.is_admin() or public.can_manage_people());

-- Perfiles: cada usuario ve su perfil; administración ve todos.
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.can_manage_people());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_admin_insert" on public.profiles;
create policy "profiles_admin_insert" on public.profiles
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete" on public.profiles
  for delete to authenticated
  using (public.is_admin());

-- Escrituras de estructura y legajos.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'companies', 'sectors', 'employees', 'professionals', 'institutions',
    'art_providers', 'catalogs'
  ] loop
    execute format('drop policy if exists "structure_write" on public.%I', table_name);
    execute format(
      'create policy "structure_write" on public.%I for all to authenticated using (public.can_manage_people()) with check (public.can_manage_people())',
      table_name
    );
  end loop;
end;
$$;

-- Escrituras de historia clínica: administración, médicos y profesionales.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['medical_records', 'medical_record_versions'] loop
    execute format('drop policy if exists "clinical_write" on public.%I', table_name);
    execute format(
      'create policy "clinical_write" on public.%I for all to authenticated using (public.can_write_clinical()) with check (public.can_write_clinical())',
      table_name
    );
  end loop;
end;
$$;

-- Escrituras operativas (licencias, citas, ART, documentos y alertas):
-- administración, médicos, RRHH y profesionales, nunca el portal de empresa.
do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'medical_leaves', 'appointments', 'art_cases', 'documents'
  ] loop
    execute format('drop policy if exists "operations_write" on public.%I', table_name);
    execute format(
      'create policy "operations_write" on public.%I for all to authenticated using (public.can_read_clinical()) with check (public.can_read_clinical())',
      table_name
    );
  end loop;
end;
$$;

drop policy if exists "hr_notes_write" on public.hr_notes;
create policy "hr_notes_write" on public.hr_notes
  for all to authenticated
  using (public.is_admin() or public.can_manage_people())
  with check (public.is_admin() or public.can_manage_people());

-- Alertas.
drop policy if exists "alerts_write" on public.alerts;
create policy "alerts_write" on public.alerts
  for all to authenticated
  using (public.can_read_clinical()) with check (public.can_read_clinical());

-- Auditoría: todos insertan, solo administración/RRHH lee.
drop policy if exists "audit_insert" on public.audit_logs;
create policy "audit_insert" on public.audit_logs
  for insert to authenticated
  with check (true);

drop policy if exists "audit_read" on public.audit_logs;
create policy "audit_read" on public.audit_logs
  for select to authenticated
  using (public.is_admin() or public.can_manage_people());

-- Configuración de notificaciones.
drop policy if exists "settings_read" on public.notification_settings;
create policy "settings_read" on public.notification_settings
  for select to authenticated using (true);

drop policy if exists "settings_write" on public.notification_settings;
create policy "settings_write" on public.notification_settings
  for all to authenticated
  using (public.is_admin() or public.can_manage_people())
  with check (public.is_admin() or public.can_manage_people());

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('medical-docs', 'medical-docs', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('employee-photos', 'employee-photos', true)
on conflict (id) do nothing;

drop policy if exists "medical_docs_read" on storage.objects;
create policy "medical_docs_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'medical-docs' and public.can_read_clinical());

drop policy if exists "medical_docs_write" on storage.objects;
create policy "medical_docs_write" on storage.objects
  for all to authenticated
  using (bucket_id = 'medical-docs' and public.can_read_clinical())
  with check (bucket_id = 'medical-docs' and public.can_read_clinical());

drop policy if exists "employee_photos_write" on storage.objects;
create policy "employee_photos_write" on storage.objects
  for all to authenticated
  using (bucket_id = 'employee-photos' and public.can_manage_people())
  with check (bucket_id = 'employee-photos' and public.can_manage_people());
