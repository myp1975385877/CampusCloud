export const registrationStatusLabel: Record<string, string> = {
  PENDING: "待审核",
  APPROVED: "已通过",
  REJECTED: "已拒绝",
  CANCELLED: "已取消",
  LEAVE_REQUESTED: "请假待批",
  LEAVE_APPROVED: "请假已通过",
};

export const registrationStatusStyle: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-100 text-slate-500",
  LEAVE_REQUESTED: "bg-orange-100 text-orange-700",
  LEAVE_APPROVED: "bg-purple-100 text-purple-700",
};

export function formatRegistrationStatus(status: string) {
  return registrationStatusLabel[status] ?? status;
}

export function canRegisterActivity(status: string) {
  return status === "PUBLISHED" || status === "ONGOING";
}

export function canCheckInActivity(status: string) {
  return status === "PUBLISHED" || status === "ONGOING";
}
