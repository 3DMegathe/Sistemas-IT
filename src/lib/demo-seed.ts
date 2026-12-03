import type {
  Alert,
  Appointment,
  ArtCase,
  ArtProvider,
  AuditLog,
  CatalogItem,
  Company,
  DataShape,
  DocumentRow,
  Employee,
  HrNote,
  Institution,
  MedicalLeave,
  MedicalRecord,
  NotificationSettings,
  Professional,
  Profile,
  RecordVersion,
  Sector,
} from "./types";
import { uid } from "./utils";

function dateOffset(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function timeOffset(days: number, hour = 9, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function createdAgo(days: number, hour = 10) {
  return timeOffset(-Math.abs(days), hour, 0);
}

const firstNames = [
  "Juan", "María", "Carlos", "Lucía", "Santiago", "Valentina", "Matías", "Camila",
  "Nicolás", "Florencia", "Federico", "Agustina", "Gonzalo", "Julieta", "Ramiro",
  "Micaela", "Emiliano", "Rocío", "Tomás", "Bárbara", "Leandro", "Celeste",
  "Facundo", "Daniela", "Hernán", "Marina", "Pablo", "Verónica", "Andrés", "Paula",
];

const lastNames = [
  "Pérez", "Gómez", "Rodríguez", "Fernández", "López", "Martínez", "Sánchez", "Romero",
  "Díaz", "Torres", "Ruiz", "Alvarez", "Castillo", "Vega", "Acosta", "Silva",
  "Medina", "Herrera", "Aguirre", "Benítez", "Sosa", "Ríos", "Castro", "Ortiz",
];

const positions = [
  "Operario de producción", "Administrativo/a", "Analista de logística", "Mecánico",
  "Enfermero/a", "Supervisor/a", "Chofer", "Depositero", "Recepcionista",
  "Técnico de mantenimiento", "Ingeniero/a", "Asistente contable", "Peón de campo",
  "Coordinador/a de seguridad", "Auxiliar administrativo/a",
];

const diagnoses = [
  "Lumbalgia mecánica", "Hipertensión arterial", "Conjuntivitis alérgica",
  "Estrés laboral", "Dermatitis de contacto", "Cefalea tensional",
  "Esguince de tobillo", "Tendinitis de muñeca", "Control de rutina",
  "Síndrome de ojo seco", "Bronquitis aguda", "Contractura cervical",
];

const treatments = [
  "Reposo relativo por 48 hs y analgesia.", "Control en 7 días con nuevos estudios.",
  "Derivación a traumatología.", "Hidratación, antiinflamatorios y control.",
  "Se indica fisioterapia 2 veces por semana.", "Continuar tratamiento habitual.",
  "Se solicita laboratorio completo.", "Alta con recomendaciones ergonómicas.",
];

const recordTypes = [
  "Atención médica", "Control periódico", "Examen preocupacional",
  "Accidente de trabajo", "Consulta espontánea", "Examen de egreso",
];

const hrCategories = [
  "Observación", "Llamado de atención", "Reconocimiento", "Cambio de puesto",
  "Capacitación", "Licencia especial",
];

const leaveTypes = ["Licencia médica", "Licencia por ART", "Licencia especial", "Licencia administrativa"];

export function buildSeed(): DataShape {
  const now = new Date().toISOString();
  const companies: Company[] = [
    { id: uid(), name: "Metalúrgica del Sur S.A.", cuit: "30-71234567-8", created_at: createdAgo(420), updated_at: null, deleted_at: null },
    { id: uid(), name: "Logística Andina SRL", cuit: "30-70987654-3", created_at: createdAgo(410), updated_at: null, deleted_at: null },
    { id: uid(), name: "Clínica San Rafael", cuit: "30-70456123-9", created_at: createdAgo(390), updated_at: null, deleted_at: null },
    { id: uid(), name: "Agropecuaria La Esperanza", cuit: "30-71555222-1", created_at: createdAgo(380), updated_at: null, deleted_at: null },
  ];

  const sectorNames: Record<string, string[]> = {
    [companies[0].id]: ["Producción", "Mantenimiento", "Administración"],
    [companies[1].id]: ["Logística", "Depósito", "Administración"],
    [companies[2].id]: ["Enfermería", "Administración", "Mantenimiento"],
    [companies[3].id]: ["Campo", "Administración", "Taller"],
  };

  const sectors: Sector[] = [];
  for (const company of companies) {
    for (const name of sectorNames[company.id]) {
      sectors.push({
        id: uid(),
        name,
        company_id: company.id,
        created_at: createdAgo(380),
        updated_at: null,
        deleted_at: null,
      });
    }
  }

  const professionals: Professional[] = [
    { full_name: "Dra. Laura Méndez", license: "MP 12.345", specialty: "Clínica médica", phone: "11-4455-1200", email: "laura.mendez@centromedico.com", active: true },
    { full_name: "Dr. Martín Rossi", license: "MP 23.456", specialty: "Traumatología", phone: "11-4455-1300", email: "martin.rossi@centromedico.com", active: true },
    { full_name: "Dra. Sofía Aliaga", license: "MP 34.567", specialty: "Oftalmología", phone: "11-4455-1400", email: "sofia.aliaga@centromedico.com", active: true },
    { full_name: "Lic. Pablo Ferreyra", license: "MP 45.678", specialty: "Psicología", phone: "11-4455-1500", email: "pablo.ferreyra@centromedico.com", active: true },
    { full_name: "Dra. Carolina Ruiz", license: "MP 56.789", specialty: "Dermatología", phone: "11-4455-1600", email: "carolina.ruiz@centromedico.com", active: true },
  ].map((professional, index) => ({
    id: uid(),
    ...professional,
    created_at: createdAgo(300 - index * 5),
    updated_at: null,
    deleted_at: null,
  }));

  const institutions: Institution[] = [
    { name: "Hospital Italiano", address: "Tte. Gral. Perón 4190, CABA", phone: "11-4959-0200" },
    { name: "Sanatorio Güemes", address: "Av. Córdoba 3933, CABA", phone: "11-4861-9000" },
    { name: "Centro Médico Olivos", address: "Av. Maipú 2100, Olivos", phone: "11-4711-8000" },
    { name: "Laboratorio Central", address: "Av. Belgrano 1234, CABA", phone: "11-4382-7000" },
  ].map((institution, index) => ({
    id: uid(),
    ...institution,
    created_at: createdAgo(290 - index * 3),
    updated_at: null,
    deleted_at: null,
  }));

  const artProviders: ArtProvider[] = [
    { name: "Provincia ART", contact: "Gestión de casos", phone: "0800-333-7788" },
    { name: "La Segunda ART", contact: "Prestaciones médicas", phone: "0800-444-2255" },
    { name: "Galeno ART", contact: "Atención al cliente", phone: "0800-555-3344" },
  ].map((provider, index) => ({
    id: uid(),
    ...provider,
    created_at: createdAgo(280 - index * 4),
    updated_at: null,
    deleted_at: null,
  }));

  const profiles: Profile[] = [
    { id: "demo-admin", email: "admin@demo.com", full_name: "Valentina Gómez", role: "admin" as const, active: true },
    { id: "demo-medico", email: "medico@demo.com", full_name: "Dra. Laura Méndez", role: "medico" as const, active: true },
    { id: "demo-rrhh", email: "rrhh@demo.com", full_name: "Diego Fernández", role: "rrhh" as const, active: true },
    { id: "demo-empresa", email: "empresa@demo.com", full_name: "Mariana López", role: "empresa" as const, active: true },
  ].map((profile, index) => ({
    ...profile,
    created_at: createdAgo(300 - index * 10),
    updated_at: null,
    deleted_at: null,
  }));

  const employees: Employee[] = [];
  const companyIds = companies.map((company) => company.id);
  for (let index = 0; index < 24; index += 1) {
    const companyId = companyIds[index % companyIds.length];
    const companySectors = sectors.filter((sector) => sector.company_id === companyId);
    const sector = companySectors[index % companySectors.length];
    const firstName = firstNames[index % firstNames.length];
    const lastName = lastNames[(index * 3) % lastNames.length];
    const status = index === 5 || index === 17 ? "inactivo" : index < 4 ? "licencia" : "activo";
    employees.push({
      id: uid(),
      employee_number: `EMP-${String(index + 1).padStart(4, "0")}`,
      first_name: firstName,
      last_name: lastName,
      dni: `30${String(1000000 + index * 137).slice(0, 7)}`,
      birth_date: `${1974 + (index % 20)}-${String((index % 12) + 1).padStart(2, "0")}-${String((index % 27) + 1).padStart(2, "0")}`,
      gender: index % 3 === 0 ? "F" : index % 3 === 1 ? "M" : "X",
      email: `${firstName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}.${lastName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")}@empresa.com`,
      phone: `11-${4000 + index}-${1000 + index}`,
      address: `Av. Siempre Viva ${100 + index * 7}, ${index % 2 === 0 ? "CABA" : "Provincia de Buenos Aires"}`,
      position: positions[index % positions.length],
      hire_date: dateOffset(-(500 + index * 31)),
      company_id: companyId,
      sector_id: sector.id,
      status,
      photo_url: null,
      notes: null,
      created_at: createdAgo(400 - index * 2),
      updated_at: null,
      deleted_at: null,
    });
  }

  const records: MedicalRecord[] = [];
  for (let index = 0; index < 34; index += 1) {
    const employee = employees[index % employees.length];
    const professional = professionals[index % professionals.length];
    const institution = institutions[index % institutions.length];
    const restDays = index % 7 === 0 ? 3 + (index % 4) : 0;
    records.push({
      id: uid(),
      employee_id: employee.id,
      professional_id: professional.id,
      institution_id: institution?.id ?? null,
      record_date: dateOffset(-(2 + index * 6)),
      record_type: recordTypes[index % recordTypes.length],
      diagnosis: diagnoses[index % diagnoses.length],
      treatment: treatments[index % treatments.length],
      observations: index % 4 === 0 ? "Se recomienda revisión ergonómica del puesto de trabajo." : null,
      rest_days: restDays,
      next_appointment: index % 5 === 0 ? dateOffset(7 + (index % 14)) : null,
      created_by: profiles[0].id,
      created_at: createdAgo(2 + index * 6),
      updated_at: null,
      deleted_at: null,
    });
  }

  const recordVersions: RecordVersion[] = records.slice(0, 4).map((record, index) => ({
    id: uid(),
    medical_record_id: record.id,
    version: 1,
    snapshot: {
      diagnosis: record.diagnosis,
      treatment: record.treatment,
      observations: record.observations,
      rest_days: Math.max(0, record.rest_days - 1),
    },
    created_by: profiles[1].id,
    created_at: createdAgo(30 + index * 2),
    updated_at: null,
    deleted_at: null,
  }));

  const leaves: MedicalLeave[] = [];
  for (let index = 0; index < 16; index += 1) {
    const employee = employees[(index * 2) % employees.length];
    const startOffset = index < 5 ? -(index * 3) : -(20 + index * 8);
    const days = 3 + (index % 12);
    const status: MedicalLeave["status"] = index < 5 ? "activa" : index === 5 ? "pendiente" : "finalizada";
    leaves.push({
      id: uid(),
      employee_id: employee.id,
      date_from: dateOffset(startOffset),
      date_to: dateOffset(startOffset + days - 1),
      days,
      diagnosis: diagnoses[index % diagnoses.length],
      status,
      certificate_number: `CERT-${2026}-${String(index + 1).padStart(4, "0")}`,
      created_by: profiles[1].id,
      created_at: createdAgo(20 + index * 3),
      updated_at: null,
      deleted_at: null,
    });
  }

  const appointments: Appointment[] = [];
  for (let index = 0; index < 20; index += 1) {
    const employee = employees[(index * 3) % employees.length];
    const professional = professionals[index % professionals.length];
    const institution = institutions[index % institutions.length];
    const dayOffset = index < 4 ? -(index + 1) : index < 14 ? index - 3 : 14 + index;
    const status: Appointment["status"] =
      dayOffset < 0 && index < 4 ? "programada" : index % 7 === 0 ? "atendida" : index % 11 === 0 ? "cancelada" : "programada";
    appointments.push({
      id: uid(),
      employee_id: employee.id,
      professional_id: professional.id,
      institution_id: institution?.id ?? null,
      appointment_date: dateOffset(dayOffset),
      appointment_time: `${String(8 + (index % 9)).padStart(2, "0")}:${index % 2 === 0 ? "00" : "30"}`,
      reason: recordTypes[index % recordTypes.length],
      status,
      notes: index % 6 === 0 ? "Confirmar asistencia el día previo." : null,
      created_at: createdAgo(15 + index),
      updated_at: null,
      deleted_at: null,
    });
  }

  const artCases: ArtCase[] = [];
  for (let index = 0; index < 9; index += 1) {
    const employee = employees[(index * 5) % employees.length];
    const provider = artProviders[index % artProviders.length];
    const status: ArtCase["status"] = index < 5 ? "en_tratamiento" : "alta_medica";
    artCases.push({
      id: uid(),
      employee_id: employee.id,
      art_provider_id: provider.id,
      case_number: `ART-2026-${String(120 + index)}`,
      case_date: dateOffset(-(10 + index * 12)),
      injury_type: ["Esguince", "Contusión", "Herida cortante", "Lumbalgia", "Fractura"][index % 5],
      body_part: ["Tobillo derecho", "Mano izquierda", "Zona lumbar", "Rodilla", "Muñeca"][index % 5],
      status,
      rest_days: 5 + index * 3,
      next_attention: status === "en_tratamiento" ? dateOffset(3 + index) : null,
      discharge_date: status === "alta_medica" ? dateOffset(-(index % 5)) : null,
      notes: index % 3 === 0 ? "Prestador asignado por la ART." : null,
      created_at: createdAgo(10 + index * 12),
      updated_at: null,
      deleted_at: null,
    });
  }

  const documents: DocumentRow[] = records.slice(0, 10).map((record, index) => ({
    id: uid(),
    employee_id: record.employee_id,
    record_id: record.id,
    title: ["Certificado médico", "Estudios complementarios", "Informe de ART", "Receta", "Apto físico"][index % 5],
    file_name: `documento-${index + 1}.pdf`,
    storage_path: `medical-docs/demo/documento-${index + 1}.pdf`,
    mime_type: "application/pdf",
    file_size: 180000 + index * 24000,
    created_at: createdAgo(3 + index * 4),
    updated_at: null,
    deleted_at: null,
  }));

  const alerts: Alert[] = [
    {
      id: uid(), type: "cita_vencida", title: "Cita vencida sin reprogramar",
      description: "El empleado tenía una cita el día de ayer y no se registró atención.",
      employee_id: employees[1].id, due_date: dateOffset(-1), status: "pendiente",
      created_at: createdAgo(1), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "licencia_por_vencer", title: "Licencia próxima a finalizar",
      description: "La licencia médica finaliza en 3 días. Verificar alta o extensión.",
      employee_id: employees[2].id, due_date: dateOffset(3), status: "pendiente",
      created_at: createdAgo(2), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "cita_proxima", title: "Cita próxima",
      description: "Control periódico programado para mañana a las 09:30.",
      employee_id: employees[4].id, due_date: dateOffset(1), status: "pendiente",
      created_at: createdAgo(1), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "sin_control", title: "Empleado sin control anual",
      description: "No registra controles en los últimos 12 meses.",
      employee_id: employees[7].id, due_date: null, status: "pendiente",
      created_at: createdAgo(5), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "licencia_por_vencer", title: "Certificado por vencer",
      description: "El certificado de Arturo Benítez vence en 10 días.",
      employee_id: employees[9].id, due_date: dateOffset(10), status: "pendiente",
      created_at: createdAgo(4), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "cita_proxima", title: "Cita próxima",
      description: "Evaluación traumatológica en 2 días.",
      employee_id: employees[11].id, due_date: dateOffset(2), status: "pendiente",
      created_at: createdAgo(2), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "cita_vencida", title: "Cita vencida sin reprogramar",
      description: "Turno del lunes sin asistencia registrada.",
      employee_id: employees[13].id, due_date: dateOffset(-4), status: "resuelta",
      created_at: createdAgo(6), updated_at: null, deleted_at: null,
    },
    {
      id: uid(), type: "sin_control", title: "Sector sin controles",
      description: "El sector Depósito no registra controles en el período.",
      employee_id: null, due_date: null, status: "pendiente",
      created_at: createdAgo(7), updated_at: null, deleted_at: null,
    },
  ];

  const auditLogs: AuditLog[] = [
    ["login", "Autenticación", "session", "Ingreso al sistema"],
    ["create", "Empleados", "employee", "Alta de legajo EMP-0024"],
    ["update", "Historias clínicas", "medical_record", "Actualización de atención y diagnóstico"],
    ["create", "Licencias", "medical_leave", "Registro de licencia médica"],
    ["update", "Citas", "appointment", "Reprogramación de turno"],
    ["create", "Documentos", "document", "Carga de certificado médico"],
    ["resolve", "Alertas", "alert", "Alerta marcada como resuelta"],
    ["update", "Configuración", "notification_settings", "Actualización de plantilla de correo"],
    ["create", "ART", "art_case", "Apertura de caso ART"],
    ["export", "Reportes", "report", "Exportación de ausentismo por sector"],
    ["login", "Autenticación", "session", "Ingreso al sistema"],
    ["update", "Empleados", "employee", "Cambio de sector"],
    ["create", "Empleados", "employee", "Importación de nómina CSV"],
    ["update", "Historias clínicas", "medical_record", "Nueva versión de atención"],
    ["create", "Citas", "appointment", "Alta de cita médica"],
    ["delete", "Documentos", "document", "Baja lógica de documento"],
    ["update", "Configuración", "profile", "Cambio de rol de usuario"],
    ["export", "Reportes", "report", "Exportación PDF de licencias"],
  ].map(([action, module, entity, detail], index) => ({
    id: uid(),
    user_id: profiles[index % 3].id,
    user_email: profiles[index % 3].email,
    action,
    module,
    entity,
    entity_id: null,
    detail,
    created_at: createdAgo(index + 1, 8 + (index % 9)),
    updated_at: null,
    deleted_at: null,
  }));

  const hrNotes: HrNote[] = employees.slice(0, 7).map((employee, index) => ({
    id: uid(),
    employee_id: employee.id,
    category: hrCategories[index % hrCategories.length],
    content: [
      "Se acordó flexibilidad horaria por cursada académica.",
      "Reconocimiento por desempeño en el último trimestre.",
      "Se actualizó la descripción del puesto.",
      "Capacitación en higiene y seguridad programada.",
      "Solicitud de cambio de sector en evaluación.",
      "Llamado de atención por incumplimiento de horario.",
      "Se registra entrega de indumentaria de trabajo.",
    ][index],
    created_by: profiles[2].id,
    created_at: createdAgo(8 + index * 5),
    updated_at: null,
    deleted_at: null,
  }));

  const notificationSettings: NotificationSettings[] = [
    {
      id: uid(),
      smtp_host: "smtp.empresa.com",
      smtp_port: 587,
      smtp_user: "notificaciones@empresa.com",
      smtp_from: "Medicina Laboral <notificaciones@empresa.com>",
      smtp_secure: "starttls",
      template_subject: "Aviso de vencimiento de licencia",
      template_body:
        "<p>Hola {{empleado}},</p><p>Tu licencia médica vence el {{fecha}}. Por favor comunicate con el área de Salud Laboral.</p>",
      created_at: createdAgo(90),
      updated_at: null,
      deleted_at: null,
    },
  ];

  const catalogs: CatalogItem[] = [
    ...recordTypes.map((name) => ({ kind: "record_type" as const, name })),
    ...hrCategories.map((name) => ({ kind: "hr_category" as const, name })),
    ...leaveTypes.map((name) => ({ kind: "leave_type" as const, name })),
  ].map((item) => ({
    id: uid(),
    ...item,
    created_at: createdAgo(200),
    updated_at: null,
    deleted_at: null,
  }));

  return {
    employees,
    companies,
    sectors,
    professionals,
    institutions,
    art_providers: artProviders,
    medical_records: records,
    medical_record_versions: recordVersions,
    medical_leaves: leaves,
    appointments,
    art_cases: artCases,
    documents,
    alerts,
    audit_logs: auditLogs,
    profiles,
    notification_settings: notificationSettings,
    hr_notes: hrNotes,
    catalogs,
  };
}

export const DEMO_NOW = new Date().toISOString();
export const SEED_NOW = nowStamp();

function nowStamp() {
  return new Date().toISOString();
}
