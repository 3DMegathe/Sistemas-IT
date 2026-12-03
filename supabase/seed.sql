-- MediGestión · datos iniciales de ejemplo
-- Ejecutar después de schema.sql. Es idempotente.

insert into public.companies (id, name, cuit) values
  ('11111111-1111-4111-8111-111111111111', 'Metalúrgica del Sur S.A.', '30-71234567-8'),
  ('11111111-1111-4111-8111-222222222222', 'Logística Andina SRL', '30-70987654-3'),
  ('11111111-1111-4111-8111-333333333333', 'Clínica San Rafael', '30-70456123-9')
on conflict (id) do nothing;

insert into public.sectors (id, name, company_id) values
  ('22222222-2222-4222-8222-111111111111', 'Producción', '11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222', 'Mantenimiento', '11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-333333333333', 'Administración', '11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-444444444444', 'Logística', '11111111-1111-4111-8111-222222222222'),
  ('22222222-2222-4222-8222-555555555555', 'Depósito', '11111111-1111-4111-8111-222222222222'),
  ('22222222-2222-4222-8222-666666666666', 'Enfermería', '11111111-1111-4111-8111-333333333333')
on conflict (id) do nothing;

insert into public.professionals (id, full_name, license, specialty, email) values
  ('33333333-3333-4333-8333-111111111111', 'Dra. Laura Méndez', 'MP 12.345', 'Clínica médica', 'laura.mendez@centromedico.com'),
  ('33333333-3333-4333-8333-222222222222', 'Dr. Martín Rossi', 'MP 23.456', 'Traumatología', 'martin.rossi@centromedico.com'),
  ('33333333-3333-4333-8333-333333333333', 'Dra. Sofía Aliaga', 'MP 34.567', 'Oftalmología', 'sofia.aliaga@centromedico.com')
on conflict (id) do nothing;

insert into public.institutions (id, name, address, phone) values
  ('44444444-4444-4444-8444-111111111111', 'Hospital Italiano', 'Tte. Gral. Perón 4190, CABA', '11-4959-0200'),
  ('44444444-4444-4444-8444-222222222222', 'Sanatorio Güemes', 'Av. Córdoba 3933, CABA', '11-4861-9000')
on conflict (id) do nothing;

insert into public.art_providers (id, name, contact, phone) values
  ('55555555-5555-4555-8555-111111111111', 'Provincia ART', 'Gestión de casos', '0800-333-7788'),
  ('55555555-5555-4555-8555-222222222222', 'La Segunda ART', 'Prestaciones médicas', '0800-444-2255')
on conflict (id) do nothing;

insert into public.employees
  (id, employee_number, first_name, last_name, dni, birth_date, gender, email, phone, position, hire_date, company_id, sector_id, status)
values
  ('66666666-6666-4666-8666-111111111111', 'EMP-0001', 'Juan', 'Pérez', '30111222', '1985-04-12', 'M', 'juan.perez@empresa.com', '11-4001-1001', 'Operario de producción', '2019-03-04', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-111111111111', 'activo'),
  ('66666666-6666-4666-8666-222222222222', 'EMP-0002', 'María', 'Gómez', '30222333', '1990-08-23', 'F', 'maria.gomez@empresa.com', '11-4002-1002', 'Administrativa', '2021-06-15', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-333333333333', 'licencia'),
  ('66666666-6666-4666-8666-333333333333', 'EMP-0003', 'Carlos', 'Rodríguez', '30333444', '1978-01-30', 'M', 'carlos.rodriguez@empresa.com', '11-4003-1003', 'Mecánico', '2015-11-02', '11111111-1111-4111-8111-222222222222', '22222222-2222-4222-8222-555555555555', 'activo'),
  ('66666666-6666-4666-8666-444444444444', 'EMP-0004', 'Lucía', 'Fernández', '30444555', '1995-12-05', 'F', 'lucia.fernandez@empresa.com', '11-4004-1004', 'Enfermera', '2022-02-21', '11111111-1111-4111-8111-333333333333', '22222222-2222-4222-8222-666666666666', 'activo'),
  ('66666666-6666-4666-8666-555555555555', 'EMP-0005', 'Santiago', 'López', '30555666', '1988-07-17', 'M', 'santiago.lopez@empresa.com', '11-4005-1005', 'Chofer', '2018-09-10', '11111111-1111-4111-8111-222222222222', '22222222-2222-4222-8222-444444444444', 'activo'),
  ('66666666-6666-4666-8666-666666666666', 'EMP-0006', 'Valentina', 'Martínez', '30666777', '1992-03-09', 'F', 'valentina.martinez@empresa.com', '11-4006-1006', 'Recepcionista', '2020-05-18', '11111111-1111-4111-8111-333333333333', '22222222-2222-4222-8222-666666666666', 'activo')
on conflict (id) do nothing;

insert into public.catalogs (kind, name)
select kind, name
from (values
  ('record_type', 'Atención médica'),
  ('record_type', 'Control periódico'),
  ('record_type', 'Examen preocupacional'),
  ('record_type', 'Accidente de trabajo'),
  ('record_type', 'Consulta espontánea'),
  ('record_type', 'Examen de egreso'),
  ('hr_category', 'Observación'),
  ('hr_category', 'Llamado de atención'),
  ('hr_category', 'Reconocimiento'),
  ('hr_category', 'Cambio de puesto'),
  ('hr_category', 'Capacitación'),
  ('leave_type', 'Licencia médica'),
  ('leave_type', 'Licencia por ART'),
  ('leave_type', 'Licencia especial'),
  ('leave_type', 'Licencia administrativa')
) as seed(kind, name)
where not exists (
  select 1 from public.catalogs c where c.kind = seed.kind and c.name = seed.name and c.deleted_at is null
);

insert into public.medical_records
  (id, employee_id, professional_id, institution_id, record_date, record_type, diagnosis, treatment, rest_days)
values
  ('77777777-7777-4777-8777-111111111111', '66666666-6666-4666-8666-111111111111', '33333333-3333-4333-8333-111111111111', '44444444-4444-4444-8444-111111111111', current_date - 40, 'Control periódico', 'Lumbalgia mecánica', 'Reposo relativo y analgesia.', 2),
  ('77777777-7777-4777-8777-222222222222', '66666666-6666-4666-8666-222222222222', '33333333-3333-4333-8333-222222222222', '44444444-4444-4444-8444-222222222222', current_date - 8, 'Atención médica', 'Esguince de tobillo', 'Fisioterapia y control en 7 días.', 10)
on conflict (id) do nothing;

insert into public.medical_leaves
  (id, employee_id, date_from, date_to, days, diagnosis, status, certificate_number)
values
  ('88888888-8888-4888-8888-111111111111', '66666666-6666-4666-8666-222222222222', current_date - 5, current_date + 4, 10, 'Esguince de tobillo', 'activa', 'CERT-2026-0001')
on conflict (id) do nothing;

insert into public.appointments
  (id, employee_id, professional_id, institution_id, appointment_date, appointment_time, reason, status)
values
  ('99999999-9999-4999-8999-111111111111', '66666666-6666-4666-8666-333333333333', '33333333-3333-4333-8333-111111111111', '44444444-4444-4444-8444-111111111111', current_date + 2, '09:30', 'Control periódico', 'programada'),
  ('99999999-9999-4999-8999-222222222222', '66666666-6666-4666-8666-111111111111', '33333333-3333-4333-8333-222222222222', '44444444-4444-4444-8444-222222222222', current_date + 5, '11:00', 'Control ART', 'programada')
on conflict (id) do nothing;

insert into public.art_cases
  (id, employee_id, art_provider_id, case_number, case_date, injury_type, body_part, status, rest_days, next_attention)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-111111111111', '66666666-6666-4666-8666-222222222222', '55555555-5555-4555-8555-111111111111', 'ART-2026-0121', current_date - 8, 'Esguince', 'Tobillo derecho', 'en_tratamiento', 10, current_date + 3)
on conflict (id) do nothing;

insert into public.alerts (id, type, title, description, employee_id, due_date, status)
values
  ('bbbbbbbb-bbbb-4bbb-8bbb-111111111111', 'licencia_por_vencer', 'Licencia próxima a finalizar', 'Verificar alta o extensión de la licencia.', '66666666-6666-4666-8666-222222222222', current_date + 4, 'pendiente')
on conflict (id) do nothing;

insert into public.notification_settings (smtp_host, smtp_port, smtp_user, smtp_from, smtp_secure, template_subject, template_body)
select 'smtp.empresa.com', 587, 'notificaciones@empresa.com', 'Medicina Laboral <notificaciones@empresa.com>', 'starttls',
  'Aviso de vencimiento de licencia',
  '<p>Hola {{empleado}},</p><p>Tu licencia médica vence el {{fecha}}. Por favor comunicate con el área de Salud Laboral.</p>'
where not exists (select 1 from public.notification_settings where deleted_at is null);
