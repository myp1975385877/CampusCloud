const SCHOOL_PORTAL_ROLES = new Set(["SCHOOL_ADMIN", "PLATFORM_ADMIN"]);

export function isSchoolPortalRole(role?: string | null) {
  return role != null && SCHOOL_PORTAL_ROLES.has(role);
}

export function getDefaultDashboardPath(role?: string | null) {
  return isSchoolPortalRole(role) ? "/school/stats" : "/dashboard";
}
