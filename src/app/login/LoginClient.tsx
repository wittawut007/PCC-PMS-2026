"use client";

import { useMemo, useState, useTransition } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import "./login.css";

export interface LoginDemoUser {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  department: string | null;
  demoPassword: string | null;
}

interface LoginClientProps {
  initialUsers: LoginDemoUser[];
}

export function LoginClient({ initialUsers }: LoginClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/";

  const defaultUser =
    initialUsers.find((u) => u.email === "pm@pcc.co.th") ||
    initialUsers.find((u) => u.demoPassword !== null) ||
    initialUsers[0];

  const [username, setUsername] = useState(defaultUser?.email || "pm@pcc.co.th");
  const [password, setPassword] = useState(
    defaultUser?.demoPassword || "PccDemo2026!"
  );
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  // Modals state
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [demoSearch, setDemoSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(defaultUser?.id || "");

  const filteredDemoUsers = useMemo(() => {
    const q = demoSearch.trim().toLowerCase();
    if (!q) return initialUsers;
    return initialUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.roleLabel.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        (u.department || "").toLowerCase().includes(q)
    );
  }, [initialUsers, demoSearch]);

  const selectedDemoUser =
    filteredDemoUsers.find((u) => u.id === selectedUserId) ||
    filteredDemoUsers[0] ||
    initialUsers[0];

  // Dynamic branding text based on user input
  const lowerUser = username.trim().toLowerCase();
  const isDriver = lowerUser.includes("driver") || lowerUser.includes("transport");
  const isQc = lowerUser.includes("qc");
  const isSite = lowerUser.includes("site");

  let brandTitle = "PCC PMS";
  let subbrandTitle = "P R O J E C T   M A N A G E M E N T   S Y S T E M";
  let introTitle = "กรอกข้อมูลบัญชีเพื่อเข้าใช้งานระบบ";

  if (isDriver) {
    brandTitle = "PCC DELIVERY";
    subbrandTitle = "TRANSPORT OPERATIONS";
    introTitle = "สำหรับพนักงานขนส่งและผู้ที่ได้รับมอบหมาย";
  } else if (isQc) {
    brandTitle = "PCC QC";
    subbrandTitle = "QUALITY CONTROL";
    introTitle = "สำหรับเจ้าหน้าที่ตรวจคุณภาพ (QC Inspector)";
  } else if (isSite) {
    brandTitle = "PCC SITE";
    subbrandTitle = "SITE OPERATIONS";
    introTitle = "สำหรับเจ้าหน้าที่หน้างาน (Site Engineer)";
  }

  function performSignIn(emailToUse: string, passwordToUse: string) {
    setError("");
    startTransition(async () => {
      try {
        const result = await signIn("credentials", {
          email: emailToUse.trim(),
          password: passwordToUse,
          redirect: false,
        });

        if (result?.error) {
          setError("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
        } else {
          router.push(callbackUrl);
          router.refresh();
        }
      } catch {
        setError("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่");
      }
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!username.trim()) {
      setError("กรุณากรอกอีเมลหรือชื่อผู้ใช้");
      return;
    }
    if (!password) {
      setError("กรุณากรอกรหัสผ่าน");
      return;
    }

    performSignIn(username, password);
  }

  function handleUseDemoAccount() {
    if (selectedDemoUser) {
      setUsername(selectedDemoUser.email);
      setPassword(selectedDemoUser.demoPassword ?? "");
      setError("");
    }
    setShowDemoModal(false);
  }

  function handleInstantDemoLogin() {
    if (!selectedDemoUser || !selectedDemoUser.demoPassword) return;
    setUsername(selectedDemoUser.email);
    setPassword(selectedDemoUser.demoPassword);
    setShowDemoModal(false);
    performSignIn(selectedDemoUser.email, selectedDemoUser.demoPassword);
  }

  return (
    <>
      <main className="login login-reference">
        {/* Top-right motto */}
        <div className="login-motto" aria-hidden="true">
          B U I L D<br />
          T O  A<br />
          B E T T E R<br />
          T O M O R R O W
        </div>

        {/* Bottom footer texts */}
        <div className="login-footer-brand" aria-hidden="true">
          —   P C C   P R O J E C T   M A N A G E M E N T   S Y S T E M
        </div>
        <div className="login-footer-caption" aria-hidden="true">
          บริหารงานก่อสร้าง ตั้งแต่แผนงานจนถึงส่งมอบ
        </div>

        {/* Center Login Card */}
        <section className="login-card" aria-labelledby="login-title">
          <img
            className="login-logo"
            src="/assets/logo.svg"
            alt="PCC"
            width={80}
            height={72}
          />

          <div className="login-brand">{brandTitle}</div>
          <div className="login-subbrand">{subbrandTitle}</div>

          <h1 id="login-title">เข้าสู่ระบบ</h1>
          <p className="login-intro">{introTitle}</p>

          <form id="login-form" onSubmit={handleSubmit}>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <div className="login-field login-username">
              <label htmlFor="login-user">อีเมล / ชื่อผู้ใช้</label>
              <div className="login-input">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="15" rx="2" />
                  <path d="m3 7 9 8 9-8" />
                </svg>
                <input
                  id="login-user"
                  name="userId"
                  placeholder="name@company.com"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="login-field login-password">
              <label htmlFor="login-password">รหัสผ่าน</label>
              <div className="login-input">
                <svg viewBox="0 0 24 30" aria-hidden="true">
                  <rect x="3" y="12" width="18" height="17" rx="3" />
                  <path d="M7 12V7a5 5 0 0 1 10 0v5" />
                </svg>
                <input
                  type={showPassword ? "text" : "password"}
                  id="login-password"
                  name="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  disabled={isPending}
                />
                <button
                  type="button"
                  className="login-eye"
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  <svg viewBox="0 0 34 26" aria-hidden="true">
                    <path d="M2 13c9-12 22-12 31 0-9 12-22 12-31 0Z" />
                    <circle cx="17.5" cy="13" r="4.5" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="login-options">
              <label>
                <input
                  type="checkbox"
                  id="login-remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                จดจำการเข้าสู่ระบบ
              </label>
              <button
                type="button"
                className="login-forgot"
                onClick={() => setShowForgotModal(true)}
              >
                ลืมรหัสผ่าน?
              </button>
            </div>

            <button className="login-submit" type="submit" disabled={isPending}>
              {isPending ? (
                <span>กำลังเข้าสู่ระบบ...</span>
              ) : (
                <>
                  <span>เข้าสู่ระบบ</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <div className="login-security">
            <span>
              <svg viewBox="0 0 30 34" aria-hidden="true">
                <path d="M15 3l11 5v8c0 8-11 15-11 15S4 24 4 16V8Z" />
              </svg>
            </span>
            <div>
              <b>การเข้าสู่ระบบที่ปลอดภัย</b>
              <p>
                ระบบของเรามีการป้องกันข้อมูลและเฉพาะโครงการ<br />
                ที่บัญชีของคุณได้รับอนุญาตเท่านั้น
              </p>
            </div>
          </div>
        </section>

        {/* Quick Demo Switcher Link */}
        <button
          type="button"
          className="login-demo"
          onClick={() => setShowDemoModal(true)}
        >
          เลือกบัญชีสำหรับทดสอบเดโม ({initialUsers.length} บัญชี)
        </button>
      </main>

      {/* Demo Account Modal Dialog */}
      {showDemoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h2 className="text-base font-bold text-[#0D255B]">
                  บัญชีสำหรับทดสอบเดโม
                </h2>
                <p className="text-[11px] text-[#596780] mt-0.5">
                  แสดงบัญชีที่เปิดใช้งานทั้งหมดในระบบ ({initialUsers.length} บัญชี)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="demo-account-search"
                  className="block text-xs font-semibold text-[#0D255B] mb-1"
                >
                  ค้นหาบัญชีผู้ใช้
                </label>
                <input
                  id="demo-account-search"
                  type="text"
                  placeholder="พิมพ์ชื่อ อีเมล หรือบทบาท..."
                  value={demoSearch}
                  onChange={(e) => setDemoSearch(e.target.value)}
                  className="w-full h-10 px-3 border border-[#D5E4FD] rounded-lg text-xs bg-white text-[#0D255B] focus:border-[#075DD8] focus:ring-2 focus:ring-[#075DD8]/20 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="demo-account-select"
                  className="block text-xs font-semibold text-[#0D255B] mb-1"
                >
                  เลือกบัญชีผู้ใช้งานทดสอบ ({filteredDemoUsers.length} รายการ)
                </label>
                <select
                  id="demo-account-select"
                  value={selectedDemoUser?.id || ""}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full h-11 px-3 border border-[#D5E4FD] rounded-lg text-xs bg-white text-[#0D255B] focus:border-[#075DD8] focus:ring-2 focus:ring-[#075DD8]/20 outline-none"
                >
                  {filteredDemoUsers.length === 0 ? (
                    <option value="">ไม่พบบัญชีผู้ใช้ที่ตรงกับคำค้นหา</option>
                  ) : (
                    filteredDemoUsers.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.roleLabel} · {user.name} ({user.email})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {selectedDemoUser && (
                <div className="bg-[#EFF6FF] border border-[#D5E4FD] rounded-xl p-3.5 text-xs text-[#0D255B] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#596780]">ชื่อผู้ใช้งาน:</span>
                    <span className="font-bold">{selectedDemoUser.name}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#596780]">บทบาท:</span>
                    <span className="font-semibold">
                      {selectedDemoUser.roleLabel} ({selectedDemoUser.role})
                    </span>
                  </div>
                  {selectedDemoUser.department && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#596780]">แผนก:</span>
                      <span className="font-medium">
                        {selectedDemoUser.department}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#596780]">อีเมล:</span>
                    <span className="font-mono text-[#075DD8]">
                      {selectedDemoUser.email}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#596780]">รหัสผ่าน:</span>
                    {selectedDemoUser.demoPassword ? (
                      <span className="font-mono bg-white px-2 py-0.5 rounded border border-[#D5E4FD] font-semibold">
                        {selectedDemoUser.demoPassword}
                      </span>
                    ) : (
                      <span className="text-[11px] text-amber-700 font-semibold">
                        ใช้รหัสผ่านที่ผู้ดูแลระบบกำหนด
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={!selectedDemoUser}
                onClick={handleUseDemoAccount}
                className="px-4 py-2 text-xs font-bold text-[#075DD8] bg-[#EFF6FF] hover:bg-[#DCEBFF] border border-[#D5E4FD] rounded-lg transition disabled:opacity-50"
              >
                กรอกข้อมูลบัญชีนี้
              </button>
              {selectedDemoUser?.demoPassword && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleInstantDemoLogin}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#075DD8] hover:bg-[#064eb8] rounded-lg transition shadow-xs disabled:opacity-60"
                >
                  {isPending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบทันที"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Forgot Password Modal Dialog */}
      {showForgotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h2 className="text-base font-bold text-[#0D255B]">ลืมรหัสผ่าน?</h2>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-[#596780] space-y-2.5 leading-relaxed">
              <p>รหัสผ่านสำหรับบัญชีทดสอบเดโมในระบบ:</p>
              <div className="bg-[#EFF6FF] border border-[#D5E4FD] p-2.5 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px]">บัญชีทดสอบทั่วไป:</span>
                  <span className="font-mono text-[#075DD8] font-bold">
                    PccDemo2026!
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px]">ผู้ดูแลระบบ (admin):</span>
                  <span className="font-mono text-[#075DD8] font-bold">
                    PccAdmin2026!
                  </span>
                </div>
              </div>
              <p>
                ท่านสามารถคลิก <b>“เลือกบัญชีสำหรับทดสอบเดโม”</b> ที่ด้านล่างหน้าจอเพื่อเลือกบัญชีและรหัสผ่านที่ตรงกับแต่ละ User โดยอัตโนมัติ
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="px-5 py-2 text-xs font-bold text-white bg-[#075DD8] hover:bg-[#064eb8] rounded-lg transition shadow-xs"
              >
                รับทราบ
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
