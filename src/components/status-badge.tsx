import { Badge } from "@/components/ui/badge";
import {
  ALERT_TYPE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  ART_STATUS_LABELS,
  EMPLOYEE_STATUS_LABELS,
  LEAVE_STATUS_LABELS,
  ROLE_LABELS,
  type AlertType,
  type AppointmentStatus,
  type ArtStatus,
  type EmployeeStatus,
  type LeaveStatus,
  type Role,
} from "@/lib/types";

export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const variant = status === "activo" ? "success" : status === "licencia" ? "warning" : "neutral";
  return <Badge variant={variant}>{EMPLOYEE_STATUS_LABELS[status]}</Badge>;
}

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const variant = status === "activa" ? "warning" : status === "pendiente" ? "info" : "success";
  return <Badge variant={variant}>{LEAVE_STATUS_LABELS[status]}</Badge>;
}

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const variant =
    status === "programada"
      ? "info"
      : status === "atendida"
        ? "success"
        : status === "cancelada"
          ? "neutral"
          : "danger";
  return <Badge variant={variant}>{APPOINTMENT_STATUS_LABELS[status]}</Badge>;
}

export function ArtStatusBadge({ status }: { status: ArtStatus }) {
  return (
    <Badge variant={status === "en_tratamiento" ? "warning" : "success"}>
      {ART_STATUS_LABELS[status]}
    </Badge>
  );
}

export function AlertTypeBadge({ type }: { type: AlertType }) {
  const variant =
    type === "cita_vencida" ? "danger" : type === "sin_control" ? "neutral" : "warning";
  return (
    <Badge variant={variant} className="whitespace-nowrap">
      {ALERT_TYPE_LABELS[type]}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const variant =
    role === "admin" ? "violet" : role === "medico" ? "info" : role === "rrhh" ? "success" : "neutral";
  return <Badge variant={variant}>{ROLE_LABELS[role]}</Badge>;
}
