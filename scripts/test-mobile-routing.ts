import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canAccessMobileModule,
  canPreviewAllMobileModules,
  getHomeRouteForRole,
  getRedirectForRoleAndPath,
  isMobileOnlyRole,
} from "../src/lib/mobile/role-routing";

describe("getHomeRouteForRole", () => {
  it("routes mobile-only roles to their module homes and desktop roles to /dashboard", () => {
    assert.equal(getHomeRouteForRole("SITE_ENGINEER"), "/m/site");
    assert.equal(getHomeRouteForRole("QC_INSPECTOR"), "/m/site");
    assert.equal(getHomeRouteForRole("TRANSPORT"), "/m/transport");
    assert.equal(getHomeRouteForRole("OWNER"), "/m/owner");

    assert.equal(getHomeRouteForRole("SYSTEM_ADMIN"), "/dashboard");
    assert.equal(getHomeRouteForRole("EXECUTIVE"), "/dashboard");
    assert.equal(getHomeRouteForRole("PM"), "/dashboard");
    assert.equal(getHomeRouteForRole("ENGINEER"), "/dashboard");
    assert.equal(getHomeRouteForRole("WAREHOUSE"), "/dashboard");
    assert.equal(getHomeRouteForRole("STAFF"), "/dashboard");
  });
});

describe("getRedirectForRoleAndPath", () => {
  it("keeps SITE_ENGINEER and QC_INSPECTOR inside /m/site/**", () => {
    for (const role of ["SITE_ENGINEER", "QC_INSPECTOR"]) {
      assert.equal(isMobileOnlyRole(role), true);
      assert.equal(getRedirectForRoleAndPath(role, "/"), "/m/site");
      assert.equal(getRedirectForRoleAndPath(role, "/dashboard"), "/m/site");
      assert.equal(getRedirectForRoleAndPath(role, "/costs"), "/m/site");
      assert.equal(getRedirectForRoleAndPath(role, "/m/transport"), "/m/site");
      assert.equal(getRedirectForRoleAndPath(role, "/m/owner"), "/m/site");
      assert.equal(getRedirectForRoleAndPath(role, "/m/site"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/site/qc"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/site/work"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/site/documents"), null);
    }
  });

  it("keeps TRANSPORT inside /m/transport/**", () => {
    assert.equal(isMobileOnlyRole("TRANSPORT"), true);
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/"), "/m/transport");
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/dashboard"), "/m/transport");
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/costs"), "/m/transport");
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/m/site"), "/m/transport");
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/m/owner"), "/m/transport");
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/m/transport"), null);
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/m/transport/history"), null);
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/m/transport/trip-1"), null);
  });

  it("keeps OWNER inside /m/owner/**", () => {
    assert.equal(isMobileOnlyRole("OWNER"), true);
    assert.equal(getRedirectForRoleAndPath("OWNER", "/"), "/m/owner");
    assert.equal(getRedirectForRoleAndPath("OWNER", "/dashboard"), "/m/owner");
    assert.equal(getRedirectForRoleAndPath("OWNER", "/costs"), "/m/owner");
    assert.equal(getRedirectForRoleAndPath("OWNER", "/m/site"), "/m/owner");
    assert.equal(getRedirectForRoleAndPath("OWNER", "/m/transport"), "/m/owner");
    assert.equal(getRedirectForRoleAndPath("OWNER", "/m/owner"), null);
    assert.equal(getRedirectForRoleAndPath("OWNER", "/m/owner/billing"), null);
    assert.equal(getRedirectForRoleAndPath("OWNER", "/m/owner/updates"), null);
  });

  it("allows PM, SYSTEM_ADMIN, EXECUTIVE to access desktop and preview all 3 mobile modules", () => {
    for (const role of ["PM", "SYSTEM_ADMIN", "EXECUTIVE"]) {
      assert.equal(isMobileOnlyRole(role), false);
      assert.equal(canPreviewAllMobileModules(role), true);
      assert.equal(getRedirectForRoleAndPath(role, "/"), "/dashboard");
      assert.equal(getRedirectForRoleAndPath(role, "/dashboard"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/projects"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/site"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/transport"), null);
      assert.equal(getRedirectForRoleAndPath(role, "/m/owner"), null);
    }
  });

  it("scopes WAREHOUSE and ENGINEER mobile previews appropriately and never redirects /api or /login", () => {
    assert.equal(canAccessMobileModule("WAREHOUSE", "transport"), true);
    assert.equal(canAccessMobileModule("WAREHOUSE", "owner"), false);
    assert.equal(getRedirectForRoleAndPath("WAREHOUSE", "/m/transport"), null);
    assert.equal(getRedirectForRoleAndPath("WAREHOUSE", "/m/owner"), "/dashboard");

    assert.equal(canAccessMobileModule("ENGINEER", "site"), true);
    assert.equal(getRedirectForRoleAndPath("ENGINEER", "/m/site"), null);
    assert.equal(getRedirectForRoleAndPath("ENGINEER", "/m/owner"), "/dashboard");

    assert.equal(getRedirectForRoleAndPath("OWNER", "/api/projects/extract-document"), null);
    assert.equal(getRedirectForRoleAndPath("TRANSPORT", "/login"), null);
  });
});
