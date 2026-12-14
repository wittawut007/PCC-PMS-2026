import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";
import { recordActivityLog } from "@/lib/activity-log";
import { getActivityLogPolicy } from "@/lib/settings-store";
import { getSecurityPolicy } from "@/lib/settings-phase34-store";
import bcrypt from "bcryptjs";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().min(1),
  password: z.string().min(1),
});

const shorthandToEmail: Record<string, string> = {
  admin: "admin@pcc.co.th",
  exec: "exec@pcc.co.th",
  executive: "exec@pcc.co.th",
  pm: "pm@pcc.co.th",
  engineer: "engineer@pcc.co.th",
  site: "site@pcc.co.th",
  qc: "qc@pcc.co.th",
  wh: "warehouse@pcc.co.th",
  warehouse: "warehouse@pcc.co.th",
  transport: "transport@pcc.co.th",
  driver: "transport@pcc.co.th",
  owner: "owner@pcc.co.th",
};

export const authConfig = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const input = parsed.data.email.trim();
        const securityPolicy = await getSecurityPolicy().catch(() => ({
          allowShorthandLogin: true,
        }));
        const normalizedEmail = (
          input.includes("@")
            ? input
            : securityPolicy.allowShorthandLogin
              ? shorthandToEmail[input.toLowerCase()] || input
              : input
        ).toLowerCase();

        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: { equals: normalizedEmail, mode: "insensitive" } },
              { id: { equals: input, mode: "insensitive" } },
            ],
          },
        });
        const policy = await getActivityLogPolicy();

        if (!user || !user.passwordHash) {
          if (policy.captureAuthEvents) {
            await recordActivityLog({
              action: "LOGIN_FAILED",
              module: "AUTH",
              actionKind: "LOGIN",
              status: "FAILED",
              severity: "SECURITY",
              actorEmail: normalizedEmail,
              summary: `เข้าสู่ระบบไม่สำเร็จ: ไม่พบบัญชี (${normalizedEmail})`,
              reason: "ไม่พบบัญชีผู้ใช้หรือไม่มีรหัสผ่าน",
              data: { attemptedIdentifier: input },
            });
          }
          return null;
        }

        if (!user.isActive) {
          if (policy.captureAuthEvents) {
            await recordActivityLog({
              action: "LOGIN_BLOCKED_INACTIVE",
              module: "AUTH",
              actionKind: "LOGIN",
              status: "DENIED",
              severity: "WARNING",
              userId: user.id,
              actorName: user.name,
              actorEmail: user.email,
              actorRole: user.role,
              summary: `บัญชีถูกระงับการใช้งาน พยายามเข้าสู่ระบบ (${user.email})`,
              reason: "บัญชีผู้ใช้ถูกระงับ (isActive = false)",
            });
          }
          return null;
        }

        const isValid = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );
        if (!isValid) {
          if (policy.captureAuthEvents) {
            await recordActivityLog({
              action: "LOGIN_FAILED",
              module: "AUTH",
              actionKind: "LOGIN",
              status: "FAILED",
              severity: "SECURITY",
              userId: user.id,
              actorName: user.name,
              actorEmail: user.email,
              actorRole: user.role,
              summary: `เข้าสู่ระบบไม่สำเร็จ: รหัสผ่านไม่ถูกต้อง (${user.email})`,
              reason: "รหัสผ่านไม่ถูกต้อง",
            });
          }
          return null;
        }

        await prisma.user
          .update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
          })
          .catch(() => {});

        if (policy.captureAuthEvents) {
          await recordActivityLog({
            action: "LOGIN_SUCCESS",
            module: "AUTH",
            actionKind: "LOGIN",
            status: "SUCCESS",
            severity: "INFO",
            userId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            summary: `เข้าสู่ระบบสำเร็จ (${user.email})`,
          });
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      const policy = await getActivityLogPolicy().catch(() => ({
        captureAuthEvents: true,
      }));
      if (!policy.captureAuthEvents) return;
      const token = "token" in message ? message.token : null;
      const userId = typeof token?.id === "string" ? token.id : null;
      const actorName = typeof token?.name === "string" ? token.name : null;
      const actorEmail = typeof token?.email === "string" ? token.email : null;
      const actorRole = typeof token?.role === "string" ? token.role : null;
      await recordActivityLog({
        action: "LOGOUT",
        module: "AUTH",
        actionKind: "LOGOUT",
        status: "SUCCESS",
        severity: "INFO",
        userId,
        actorName,
        actorEmail,
        actorRole,
        summary: `ออกจากระบบ (${actorEmail || actorName || "ผู้ใช้งาน"})`,
      });
    },
  },
} satisfies NextAuthConfig;
