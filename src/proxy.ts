import { auth } from "@/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  getRedirectForRoleAndPath,
  type DynamicRoleRoutingOverrides,
  type MobileModule,
} from "@/lib/mobile/role-routing";
import {
  getMenuConfigs,
  getRoleRoutingSettings,
} from "@/lib/settings-phase2-store";

// Routes that don't require authentication
const publicRoutes = ["/login", "/api/auth"];

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public routes
  if (publicRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Allow static files
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const session = await auth();

  if (!session?.user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // API routes handle their own JSON auth/403 checks
  if (!pathname.startsWith("/api")) {
    let overrides: DynamicRoleRoutingOverrides | undefined;
    try {
      const [routing, mobileModules] = await Promise.all([
        getRoleRoutingSettings(),
        getMenuConfigs("MOBILE_MODULE"),
      ]);
      const mobileModuleRoles: Partial<Record<MobileModule, string[]>> = {};
      for (const m of mobileModules) {
        if (m.code === "site" || m.code === "qc" || m.code === "transport" || m.code === "owner") {
          mobileModuleRoles[m.code] = m.isVisible ? m.allowedRoles : [];
        }
      }
      overrides = {
        landingRoutes: routing.landingRoutes,
        mobileOnlyRoles: routing.mobileOnlyRoles,
        mobileModuleRoles,
      };
    } catch {
      overrides = undefined;
    }
    const target = getRedirectForRoleAndPath(session.user.role, pathname, overrides);
    if (target && target !== pathname) {
      return NextResponse.redirect(new URL(target, request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
