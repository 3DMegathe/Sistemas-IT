# MediGestión

Aplicación de **medicina laboral y salud ocupacional**: legajos, historia clínica, licencias, ART, citas, documentos, reportes y auditoría. Construida con **Next.js 15 + React 19 + TypeScript + Tailwind** y preparada para **Supabase** (Auth, PostgreSQL y Storage).

> Proyecto original inspirado en la funcionalidad de un panel de medicina laboral. No copia marca, assets ni código de terceros.

## Inicio rápido (modo demo)

```bash
npm install
npm run dev
```

Abrí http://localhost:3000. Los datos se guardan en el navegador (localStorage), así que la app funciona sin configuración.

### Cuentas demo

| Correo | Rol | Contraseña |
| --- | --- | --- |
| `admin@demo.com` | Administración | `demo1234` |
| `medico@demo.com` | Médica | `demo1234` |
| `rrhh@demo.com` | RRHH | `demo1234` |
| `empresa@demo.com` | Empresa | `demo1234` |

La contraseña demo se puede cambiar desde **Mi perfil → Seguridad** (queda guardada en el navegador).

## Funcionalidad

- **Panel**: KPIs, filtros por rango de fechas, empresa, sector, ART y certificados; gráficos de días de baja por mes, licencias por sector, ART por estado y dotación con/sin licencia; próximas citas y alertas.
- **Empleados**: alta y edición de legajos, importación de nómina CSV (crea empresas y sectores faltantes), exportación, baja lógica, foto, datos personales y laborales.
- **Ficha del empleado**: resumen, atenciones, licencias, citas, ART, documentos, notas de RRHH y auditoría del legajo.
- **Historias clínicas**: atenciones con diagnóstico, tratamiento, observaciones, días de reposo, profesional e institución; **versionado** al editar y registro de auditoría.
- **Licencias**: certificados, estados, cálculo de días y sincronización del estado del empleado.
- **Citas**: agenda por rango, citas del día, estados (programada/atendida/cancelada/ausente).
- **ART**: casos de accidentes, prestadores, días de reposo y alta médica.
- **Documentos**: carga y descarga de archivos; URLs firmadas en Supabase.
- **Reportes**: ausentismo por sector, detalle de licencias, ART por empresa, atenciones por profesional y dotación; exportación **CSV** y **PDF** (impresión).
- **Alertas**: sugerencias automáticas de citas vencidas/próximas, licencias por vencer y empleados sin control; generación y resolución.
- **Auditoría**: últimas 300 operaciones con filtros y exportación.
- **Configuración**: usuarios y roles, empresas, sectores, profesionales, instituciones, ART, catálogos, SMTP y plantilla de correo.
- **Perfil**: datos de cuenta, cambio de contraseña, tema y permisos del rol.
- Modo claro/oscuro, navegación responsive y roles (`admin`, `medico`, `rrhh`, `empresa`, `profesional`).

## Supabase

### 1. Crear el proyecto

1. Creá un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecutá `supabase/schema.sql` y después `supabase/seed.sql`.
3. En **Authentication → Users**, creá tu usuario.
4. Asignale el rol de administración:

```sql
update public.profiles
set role = 'admin', full_name = 'Tu Nombre'
where email = 'tu@email.com';
```

### 2. Variables de entorno

Copiá `.env.example` a `.env.local`:

```env
NEXT_PUBLIC_DEMO_MODE=false
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
```

Reiniciá el servidor. La app usa `@supabase/ssr` para la sesión y el middleware protege las rutas.

### 3. Storage

El esquema crea los buckets:

- `medical-docs` (privado): documentos clínicos, descarga por URL firmada.
- `employee-photos` (público): fotos de legajo.

### 4. Roles y RLS

El esquema incluye RLS y helpers (`is_admin`, `is_staff`, `can_manage_people`, `can_read_clinical`, `can_write_clinical`):

- Lectura autenticada de estructura, legajos, licencias, citas, ART, alertas y configuración.
- Historia clínica y documentos: lectura para administración, médicos, RRHH y profesionales; escritura solo para administración, médicos y profesionales. El portal de empresa no accede a la historia clínica detallada.
- Licencias, citas, ART, documentos y alertas: escritura para administración, médicos, RRHH y profesionales (el portal de empresa es de solo lectura).
- Notas internas de RRHH: solo administración y RRHH.
- Perfiles: cada usuario ve el suyo; administración administra todos. Un usuario no puede cambiarse el rol a sí mismo.
- Auditoría: todos insertan; solo administración/RRHH leen.

La interfaz replica estas reglas: el rol **Empresa** ve dotación, licencias, citas, ART y reportes en modo consulta, sin historia clínica ni documentos clínicos.

> Para producción multinacional/multiempresa conviene endurecer las políticas para que el rol `empresa` solo acceda a su propia dotación y a datos agregados. El MVP prioriza una puesta en marcha simple.

### 5. Correo SMTP

La configuración de host, remitente y plantilla se guarda en `notification_settings`. La contraseña SMTP **no** se guarda en la base: debe configurarse como secreto del backend (por ejemplo `SMTP_PASSWORD`) al implementar el envío real. En modo demo el botón “Enviar prueba” solo informa que no se envían correos.

## Scripts

```bash
npm run dev        # desarrollo
npm run build      # build de producción
npm run start      # servidor de producción
npm run typecheck  # TypeScript
```

## Estructura

```
src/
  app/
    (app)/            # rutas protegidas con shell: panel, empleados, historias...
    login/            # ingreso
    layout.tsx
  components/
    ui/               # componentes base (button, card, table, dialog, tabs...)
    app-shell.tsx     # sidebar, header, tema, sesión
    data-provider.tsx # acceso a datos demo/Supabase
    session-provider.tsx
    employee-form.tsx
  lib/
    types.ts          # modelo de datos
    demo-seed.ts      # datos de ejemplo
    demo-store.ts     # persistencia local
    auth.ts           # sesión demo/Supabase
    supabase/         # clientes browser/server
supabase/
  schema.sql          # tablas, triggers, RLS, storage
  seed.sql            # datos iniciales
```

## Notas

- En modo demo, los archivos se guardan como data URL en localStorage (límite de 1,5 MB por archivo). En Supabase se suben al bucket `medical-docs`.
- La baja de registros es **lógica** (`deleted_at`), preservando trazabilidad.
- El PDF de reportes usa la impresión del navegador (Guardar como PDF); no requiere dependencias nativas.
- Fechas y textos en español (Argentina).
