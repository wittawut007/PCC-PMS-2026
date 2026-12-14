import { Suspense } from "react";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { userRoleLabel } from "@/lib/utils";
import { LoginClient, type LoginDemoUser } from "./LoginClient";

export const dynamic = "force-dynamic";

const ROLE_ORDER: Record<string, number> = {
  PM: 1,
  QC_INSPECTOR: 2,
  SITE_ENGINEER: 3,
  EXECUTIVE: 4,
  OWNER: 5,
  TRANSPORT: 6,
  ENGINEER: 7,
  WAREHOUSE: 8,
  SYSTEM_ADMIN: 9,
  STAFF: 10,
};

const KNOWN_DEMO_PASSWORDS = ["PccDemo2026!", "PccAdmin2026!"] as const;

async function detectDemoPassword(
  passwordHash: string | null
): Promise<string | null> {
  if (!passwordHash) return null;
  for (const candidate of KNOWN_DEMO_PASSWORDS) {
    if (await bcrypt.compare(candidate, passwordHash)) {
      return candidate;
    }
  }
  return null;
}

export default async function LoginPage() {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department: true,
      passwordHash: true,
    },
    orderBy: { email: "asc" },
  });

  const sorted = [...users].sort((a, b) => {
    const rA = ROLE_ORDER[a.role] ?? 99;
    const rB = ROLE_ORDER[b.role] ?? 99;
    if (rA !== rB) return rA - rB;
    return a.email.localeCompare(b.email);
  });

  const demoUsers: LoginDemoUser[] = await Promise.all(
    sorted.map(async (u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      roleLabel: userRoleLabel[u.role] || u.role,
      department: u.department,
      demoPassword: await detectDemoPassword(u.passwordHash),
    }))
  );

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC]">
          <div className="w-10 h-10 border-4 border-[#075DD8] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginClient initialUsers={demoUsers} />
    </Suspense>
  );
}
