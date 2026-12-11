export type MobileModule = "site" | "transport" | "owner";

export const MOBILE_ONLY_ROLES = new Set([
  "SITE_ENGINEER",
  "QC_INSPECTOR",
  "TRANSPORT",
  "OWNER",
]);

const ROLE_HOME_ROUTES: Record<string, string> = {
  SITE_ENGINEER: "/m/site",
  QC_INSPECTOR: "/m/site",
  TRANSPORT: "/m/transport",
  OWNER: "/m/owner",
};

const MODULE_ACCESS_ROLES: Record<MobileModule, Set<string>> = {
  site: new Set([
    "SITE_ENGINEER",
    "QC_INSPECTOR",
    "SYSTEM_ADMIN",
    "PM",
    "EXECUTIVE",
    "ENGINEER",
  ]),
  transport: new Set([
    "TRANSPORT",
    "SYSTEM_ADMIN",
    "PM",
    "EXECUTIVE",
    "WAREHOUSE",
  ]),
  owner: new Set(["OWNER", "SYSTEM_ADMIN", "PM", "EXECUTIVE"]),
};

const PREVIEW_ALL_ROLES = new Set(["SYSTEM_ADMIN", "PM", "EXECUTIVE"]);

/** Returns the default post-login landing path for the given UserRole. */
export function getHomeRouteForRole(role?: string | null): string {
  if (!role) return "/dashboard";
  return ROLE_HOME_ROUTES[role] || "/dashboard";
}

/** Returns true if this role operates strictly within mobile routes. */
export function isMobileOnlyRole(role?: string | null): boolean {
  return Boolean(role && MOBILE_ONLY_ROLES.has(role));
}

/** Returns true if this role is allowed to access the specified mobile module. */
export function canAccessMobileModule(
  role: string | null | undefined,
  module: MobileModule
): boolean {
  if (!role) return false;
  return MODULE_ACCESS_ROLES[module].has(role);
}

/** Returns true for supervisory Desktop roles allowed to preview all 3 mobile modules. */
export function canPreviewAllMobileModules(role?: string | null): boolean {
  return Boolean(role && PREVIEW_ALL_ROLES.has(role));
}

/** Extracts the mobile module ("site" | "transport" | "owner") from a pathname, or null. */
export function getMobileModuleFromPath(pathname: string): MobileModule | null {
  if (pathname === "/m/site" || pathname.startsWith("/m/site/")) return "site";
  if (pathname === "/m/transport" || pathname.startsWith("/m/transport/")) return "transport";
  if (pathname === "/m/owner" || pathname.startsWith("/m/owner/")) return "owner";
  return null;
}

/**
 * Computes whether an authenticated user with `role` should be redirected from `pathname`.
 * Returns null if the navigation is permitted.
 */
export function getRedirectForRoleAndPath(
  role: string | null | undefined,
  pathname: string
): string | null {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/_next")
  ) {
    return null;
  }

  if (pathname === "/") {
    return getHomeRouteForRole(role);
  }

  const mod = getMobileModuleFromPath(pathname);

  if (isMobileOnlyRole(role)) {
    if (!mod || !canAccessMobileModule(role, mod)) {
      return getHomeRouteForRole(role);
    }
    return null;
  }

  if (mod && !canAccessMobileModule(role, mod)) {
    return "/dashboard";
  }

  return null;
}
