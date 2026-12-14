export type MobileModule = "site" | "qc" | "transport" | "owner";

export const MOBILE_ONLY_ROLES = new Set([
  "SITE_ENGINEER",
  "TRANSPORT",
  "OWNER",
]);

const ROLE_HOME_ROUTES: Record<string, string> = {
  SITE_ENGINEER: "/m/site",
  QC_INSPECTOR: "/m/qc",
  TRANSPORT: "/m/transport",
  OWNER: "/m/owner",
};

const MODULE_ACCESS_ROLES: Record<MobileModule, Set<string>> = {
  site: new Set([
    "SITE_ENGINEER",
    "SYSTEM_ADMIN",
    "PM",
    "EXECUTIVE",
    "ENGINEER",
  ]),
  qc: new Set([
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

const QC_ALLOWED_DESKTOP_EXACT = new Set([
  "/installation",
  "/transport",
  "/approvals",
  "/projects",
  "/reports",
]);

/** Returns the default post-login landing path for the given UserRole. */
export function getHomeRouteForRole(role?: string | null): string {
  if (!role) return "/dashboard";
  return ROLE_HOME_ROUTES[role] || "/dashboard";
}

/** Returns the default Desktop landing path for roles allowed on Desktop. */
export function getDesktopHomeForRole(role?: string | null): string {
  if (role === "QC_INSPECTOR") return "/installation";
  return "/dashboard";
}

/** Returns true if a QC Inspector is allowed to access the given Desktop pathname. */
export function isQcDesktopRouteAllowed(pathname: string): boolean {
  if (QC_ALLOWED_DESKTOP_EXACT.has(pathname)) return true;
  if (
    pathname.startsWith("/installation/inspection/") &&
    pathname !== "/installation/inspection/new"
  ) {
    return true;
  }
  if (
    pathname.startsWith("/installation/ncr/") ||
    pathname.startsWith("/installation/gates/")
  ) {
    return true;
  }
  if (
    pathname.startsWith("/transport/") ||
    pathname.startsWith("/approvals/") ||
    pathname.startsWith("/reports/")
  ) {
    return true;
  }
  if (
    pathname.startsWith("/projects/") &&
    pathname !== "/projects/new" &&
    !pathname.startsWith("/projects/new/") &&
    !pathname.endsWith("/edit")
  ) {
    return true;
  }
  return false;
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

/** Returns true for supervisory Desktop roles allowed to preview all 4 mobile modules. */
export function canPreviewAllMobileModules(role?: string | null): boolean {
  return Boolean(role && PREVIEW_ALL_ROLES.has(role));
}

/** Extracts the mobile module ("site" | "qc" | "transport" | "owner") from a pathname, or null. */
export function getMobileModuleFromPath(pathname: string): MobileModule | null {
  if (pathname === "/m/site" || pathname.startsWith("/m/site/")) return "site";
  if (pathname === "/m/qc" || pathname.startsWith("/m/qc/")) return "qc";
  if (pathname === "/m/transport" || pathname.startsWith("/m/transport/")) return "transport";
  if (pathname === "/m/owner" || pathname.startsWith("/m/owner/")) return "owner";
  return null;
}

export interface DynamicRoleRoutingOverrides {
  landingRoutes?: Record<string, string>;
  mobileOnlyRoles?: string[];
  mobileModuleRoles?: Partial<Record<MobileModule, string[]>>;
}

/** Computes whether an authenticated user with `role` should be redirected from `pathname`. */
export function getRedirectForRoleAndPath(
  role: string | null | undefined,
  pathname: string,
  overrides?: DynamicRoleRoutingOverrides
): string | null {
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/_next")
  ) {
    return null;
  }

  const landingRoute =
    (role && overrides?.landingRoutes?.[role]) || getHomeRouteForRole(role);

  if (pathname === "/") {
    return landingRoute;
  }

  const mod = getMobileModuleFromPath(pathname);

  const canAccessMod = (m: MobileModule) => {
    const customList = overrides?.mobileModuleRoles?.[m];
    if (customList) {
      return Boolean(role && (customList.length === 0 || customList.includes(role)));
    }
    return canAccessMobileModule(role, m);
  };

  if (role === "QC_INSPECTOR") {
    if (mod) {
      return canAccessMod(mod) ? null : landingRoute;
    }
    if (overrides?.mobileOnlyRoles?.includes("QC_INSPECTOR")) {
      return landingRoute;
    }
    return isQcDesktopRouteAllowed(pathname) ? null : "/installation";
  }

  const mobileOnly = overrides?.mobileOnlyRoles
    ? Boolean(role && overrides.mobileOnlyRoles.includes(role))
    : isMobileOnlyRole(role);

  if (mobileOnly) {
    if (!mod || !canAccessMod(mod)) {
      return landingRoute;
    }
    return null;
  }

  if (mod && !canAccessMod(mod)) {
    return landingRoute.startsWith("/m/") ? "/dashboard" : landingRoute;
  }

  return null;
}
