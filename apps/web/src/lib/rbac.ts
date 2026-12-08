/**
 * rbac.ts — Client-side RBAC role matrix for dashboard routes.
 * NOTE: This is a defence-in-depth UX guard only. Real authorization is enforced
 * server-side via requireAuth/requireTenantContext/requireRole on every API route.
 */

export type AppRole = "OWNER" | "ADMIN" | "OPS" | "STAFF";

export const STAFF_ROLES: AppRole[] = ["OWNER", "ADMIN", "OPS", "STAFF"];
export const OPS_ROLES: AppRole[] = ["OWNER", "ADMIN", "OPS"];
export const ADMIN_ROLES: AppRole[] = ["OWNER", "ADMIN"];

const ROUTE_ROLES: Array<{ prefix: string; roles: AppRole[] }> = [
  { prefix: "/dashboard/analytics", roles: ADMIN_ROLES },
  { prefix: "/dashboard/settings", roles: ADMIN_ROLES },
  { prefix: "/dashboard/integrations", roles: ADMIN_ROLES },
  { prefix: "/dashboard/couriers", roles: OPS_ROLES },
  { prefix: "/dashboard/mfs", roles: OPS_ROLES },
  { prefix: "/dashboard/orders", roles: STAFF_ROLES },
  { prefix: "/dashboard/inventory", roles: STAFF_ROLES },
  { prefix: "/dashboard", roles: STAFF_ROLES },
];

export function rolesForPath(pathname: string): AppRole[] {
  const match = ROUTE_ROLES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  return match?.roles ?? STAFF_ROLES;
}

export function canAccessPath(role: string | undefined, pathname: string): boolean {
  const userRole = (role as AppRole) || "STAFF";
  return rolesForPath(pathname).includes(userRole);
}
