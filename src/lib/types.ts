export type Role = "admin" | "medico" | "rrhh" | "empresa" | "profesional";

export type EmployeeStatus = "activo" | "inactivo" | "licencia";
export type LeaveStatus = "activa" | "finalizada" | "pendiente";
export type AppointmentStatus = "programada" | "atendida" | "cancelada" | "ausente";
export type ArtStatus = "en_tratamiento" | "alta_medica";
export type AlertStatus = "pendiente" | "resuelta";
export type AlertType = "cita_vencida" | "cita_proxima" | "licencia_por_vencer" | "sin_control";

export interface BaseRow {
  id: string;
  created_at: string;
  updated_at?: string | null;
  deleted_at?: string | null;
}

export interface Company extends BaseRow {
  name: string;
  cuit?: string | null;
}

export interface Sector extends BaseRow {
  name: string;
  company_id: string | null;
}

export interface Employee extends BaseRow {
  employee_number: string;
  first_name: string;
  last_name: string;
  dni: string;
  birth_date: string | null;
  gender: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  position: string | null;
  hire_date: string | null;
  company_id: string | null;
  sector_id: string | null;
  status: EmployeeStatus;
  photo_url: string | null;
  notes: string | null;
}

export interface Professional extends BaseRow {
  full_name: string;
  license: string;
  specialty: string | null;
  phone: string | null;
  email: string | null;
  active: boolean;
}

export interface Institution extends BaseRow {
  name: string;
  address: string | null;
  phone: string | null;
}

export interface ArtProvider extends BaseRow {
  name: string;
  contact: string | null;
  phone: string | null;
}

export interface MedicalRecord extends BaseRow {
  employee_id: string;
  professional_id: string | null;
  institution_id: string | null;
  record_date: string;
  record_type: string;
  diagnosis: string;
  treatment: string | null;
  observations: string | null;
  rest_days: number;
  next_appointment: string | null;
  created_by: string | null;
}

export interface RecordVersion extends BaseRow {
  medical_record_id: string;
  version: number;
  snapshot: Record<string, unknown>;
  created_by: string | null;
}

export interface MedicalLeave extends BaseRow {
  employee_id: string;
  date_from: string;
  date_to: string;
  days: number;
  diagnosis: string | null;
  status: LeaveStatus;
  certificate_number: string | null;
  created_by: string | null;
}

export interface Appointment extends BaseRow {
  employee_id: string;
  professional_id: string | null;
  institution_id: string | null;
  appointment_date: string;
  appointment_time: string;
  reason: string;
  status: AppointmentStatus;
  notes: string | null;
}

export interface ArtCase extends BaseRow {
  employee_id: string;
  art_provider_id: string | null;
  case_number: string | null;
  case_date: string;
  injury_type: string;
  body_part: string | null;
  status: ArtStatus;
  rest_days: number;
  next_attention: string | null;
  discharge_date: string | null;
  notes: string | null;
}

export interface DocumentRow extends BaseRow {
  employee_id: string | null;
  record_id: string | null;
  title: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
}

export interface Alert extends BaseRow {
  type: AlertType;
  title: string;
  description: string | null;
  employee_id: string | null;
  due_date: string | null;
  status: AlertStatus;
}

export interface AuditLog extends BaseRow {
  user_id: string | null;
  user_email: string;
  action: string;
  module: string;
  entity: string;
  entity_id: string | null;
  detail: string | null;
}

export interface Profile extends BaseRow {
  email: string;
  full_name: string;
  role: Role;
  active: boolean;
}

export interface NotificationSettings extends BaseRow {
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_from: string | null;
  smtp_secure: "starttls" | "ssl" | "none";
  template_subject: string | null;
  template_body: string | null;
}

export interface HrNote extends BaseRow {
  employee_id: string;
  category: string;
  content: string;
  created_by: string | null;
}

export interface CatalogItem extends BaseRow {
  kind: "record_type" | "hr_category" | "leave_type";
  name: string;
}

export interface DataShape {
  employees: Employee[];
  companies: Company[];
  sectors: Sector[];
  professionals: Professional[];
  institutions: Institution[];
  art_providers: ArtProvider[];
  medical_records: MedicalRecord[];
  medical_record_versions: RecordVersion[];
  medical_leaves: MedicalLeave[];
  appointments: Appointment[];
  art_cases: ArtCase[];
  documents: DocumentRow[];
  alerts: Alert[];
  audit_logs: AuditLog[];
  profiles: Profile[];
  notification_settings: NotificationSettings[];
  hr_notes: HrNote[];
  catalogs: CatalogItem[];
}

export type TableName = keyof DataShape;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Administración",
  medico: "Médico/a",
  rrhh: "RRHH",
  empresa: "Empresa",
  profesional: "Profesional",
};

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  activo: "Activo",
  inactivo: "Inactivo",
  licencia: "Con licencia",
};

export const LEAVE_STATUS_LABELS: Record<LeaveStatus, string> = {
  activa: "Activa",
  finalizada: "Finalizada",
  pendiente: "Pendiente",
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  programada: "Programada",
  atendida: "Atendida",
  cancelada: "Cancelada",
  ausente: "Ausente",
};

export const ART_STATUS_LABELS: Record<ArtStatus, string> = {
  en_tratamiento: "En tratamiento",
  alta_medica: "Alta médica",
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  cita_vencida: "Cita vencida",
  cita_proxima: "Cita próxima",
  licencia_por_vencer: "Licencia por vencer",
  sin_control: "Sin control",
};
