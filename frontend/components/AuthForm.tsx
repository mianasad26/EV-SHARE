"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowRight, Check, ChevronDown, Eye, EyeOff, LockKeyhole, Mail, UserRound, Zap } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { api, saveSession, User } from "@/lib/api";
import { useTheme } from "@/lib/theme";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<User["role"]>("Customer");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordHelp, setShowPasswordHelp] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = isRegister
        ? await api.register({ name, email, password, role })
        : await api.login({ email, password, role });
      saveSession(result.access_token, result.user);
      router.prefetch("/dashboard");
      router.replace("/dashboard");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!isRegister) {
    return (
      <main className={`relative z-10 isolate min-h-screen w-full overflow-hidden ${isDark ? "bg-[#0A0B0A]" : "bg-[#F6F8F6]"}`}>
        <div className="fixed right-5 top-5 z-30">
          <ThemeToggle />
        </div>
        <div className="fixed inset-0 -z-20 h-full w-full">
          <img
            src="/images/login.png"
            alt="EV Share Home Charger"
            className="h-full w-full object-cover object-center"
          />
        </div>
        <div
          aria-hidden="true"
          className={`fixed inset-0 -z-10 ${
            isDark
              ? "bg-gradient-to-r from-[#0A0B0A]/90 via-[#0A0B0A]/55 to-[#0A0B0A]/80"
              : "bg-gradient-to-r from-[#F6F8F6]/92 via-[#F6F8F6]/75 to-[#F6F8F6]/92"
          }`}
        />

        <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-between px-6 py-10 sm:px-12 lg:flex-row lg:px-20">
          <section className="z-10 flex min-h-[50vh] w-full max-w-xl flex-col justify-between self-stretch lg:min-h-0">
            <Link href="/" className="inline-flex w-fit items-center gap-3">
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${isDark ? "border-[#D4F936]/30 bg-[#141614]/85 shadow-[0_0_24px_rgba(212,249,54,0.25)]" : "border-[#84CC16]/40 bg-[#D4F936] shadow-md"}`}>
                <Zap size={24} className={isDark ? "fill-[#D4F936] text-[#D4F936] drop-shadow-[0_0_10px_rgba(212,249,54,0.65)]" : "fill-[#0A0B0A] text-[#0A0B0A]"} />
              </span>
              <span className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${isDark ? "text-white" : "text-[#0F1410]"}`}>
                EV <span className={isDark ? "text-[#D4F936]" : "text-[#4D7C0F]"}>Share</span>
              </span>
            </Link>

            <div className="my-auto max-w-xl py-10 lg:py-0">
              <p className={`mb-3 text-xs font-bold uppercase tracking-[0.22em] ${isDark ? "text-[#D4F936]" : "text-[#4D7C0F]"}`}>
                CHARGE TOGETHER. GO FURTHER.
              </p>
              <h1 className={`mb-4 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[54px] ${isDark ? "text-white" : "text-[#0F1410]"}`}>
                Power your next<br />great journey.
              </h1>
              <p className={`mb-7 max-w-md text-sm leading-relaxed sm:text-base ${isDark ? "text-slate-300" : "text-[#4A554C]"}`}>
                A better way to charge. Plug in to the power of your community.
              </p>
              <div className={`space-y-3 text-sm ${isDark ? "text-slate-200" : "text-[#1E2620]"}`}>
                {[
                  "Trusted home chargers in your neighbourhood",
                  "Fair, transparent pricing in PKR",
                  "Every booking supports a cleaner Pakistan"
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${isDark ? "bg-[#D4F936]/20 text-[#D4F936]" : "bg-[#D4F936] text-[#0A0B0A]"}`}>
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <p className={`pt-6 text-xs lg:pl-8 ${isDark ? "text-slate-400" : "text-[#5A665C]"}`}>A little closer to a greener tomorrow.</p>
          </section>

          <section className="z-10 mt-8 w-full max-w-[430px] lg:mr-[6%] lg:mt-0 xl:mr-[7%]">
            <div className={`rounded-2xl border p-7 backdrop-blur-xl sm:p-9 ${isDark ? "border-[#262A26] bg-[#141614]/85 shadow-[0_25px_60px_rgba(0,0,0,0.75)]" : "border-[#DCE2DC] bg-white/95 shadow-[0_20px_50px_rgba(15,20,16,0.10)]"}`}>
              <div className="mb-6">
                <div className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${isDark ? "border-[#D4F936]/25 bg-[#D4F936]/10 text-[#D4F936]" : "border-[#84CC16]/40 bg-[#D4F936]/35 text-[#365314]"}`}>
                  <span aria-hidden="true">⚡</span>
                  Welcome to EV Share
                </div>
                <h2 className={`mb-1 text-2xl font-bold sm:text-3xl ${isDark ? "text-white" : "text-[#0F1410]"}`}>Welcome back</h2>
                <p className={`text-xs sm:text-sm ${isDark ? "text-slate-400" : "text-[#5A665C]"}`}>Sign in to find your next charge.</p>
              </div>

              <form onSubmit={submit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className={`mb-1.5 block text-xs font-medium ${isDark ? "text-slate-300" : "text-[#374239]"}`}>Email address</label>
                  <div className="relative">
                    <Mail aria-hidden="true" size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-slate-400" : "text-[#6B786D]"}`} />
                    <input
                      id="login-email"
                      className={`w-full rounded-xl border py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#84CC16] focus:ring-1 focus:ring-[#84CC16] dark:focus:border-[#D4F936] dark:focus:ring-[#D4F936] ${isDark ? "border-[#262A26] bg-[#0A0B0A]/80 text-white placeholder:text-slate-400" : "border-[#DCE2DC] bg-[#F9FAF9] text-[#0F1410] placeholder:text-[#7A877C]"}`}
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <label htmlFor="login-password" className={`block text-xs font-medium ${isDark ? "text-slate-300" : "text-[#374239]"}`}>Password</label>
                    <button
                      type="button"
                      onClick={() => setShowPasswordHelp((visible) => !visible)}
                      className={`text-xs font-medium hover:underline ${isDark ? "text-[#D4F936] hover:text-[#B8E600]" : "text-[#4D7C0F] hover:text-[#365314]"}`}
                      aria-expanded={showPasswordHelp}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <LockKeyhole aria-hidden="true" size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-slate-400" : "text-[#6B786D]"}`} />
                    <input
                      id="login-password"
                      className={`w-full rounded-xl border py-3 pl-10 pr-11 text-sm outline-none transition focus:border-[#84CC16] focus:ring-1 focus:ring-[#84CC16] dark:focus:border-[#D4F936] dark:focus:ring-[#D4F936] ${isDark ? "border-[#262A26] bg-[#0A0B0A]/80 text-white placeholder:text-slate-400" : "border-[#DCE2DC] bg-[#F9FAF9] text-[#0F1410] placeholder:text-[#7A877C]"}`}
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      className={`absolute right-3 top-1/2 -translate-y-1/2 transition ${isDark ? "text-slate-400 hover:text-white" : "text-[#6B786D] hover:text-[#0F1410]"}`}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {showPasswordHelp && (
                    <p role="status" className={`mt-2 text-xs ${isDark ? "text-slate-400" : "text-[#5A665C]"}`}>Password reset is not available here yet.</p>
                  )}
                </div>

                <div>
                  <label htmlFor="login-role" className={`mb-1.5 block text-xs font-medium ${isDark ? "text-slate-300" : "text-[#374239]"}`}>I&apos;m joining as</label>
                  <div className="relative">
                    <UserRound aria-hidden="true" size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-slate-400" : "text-[#6B786D]"}`} />
                    <select
                      id="login-role"
                      className={`w-full appearance-none rounded-xl border py-3 pl-10 pr-10 text-sm outline-none transition focus:border-[#84CC16] focus:ring-1 focus:ring-[#84CC16] dark:focus:border-[#D4F936] dark:focus:ring-[#D4F936] ${isDark ? "border-[#262A26] bg-[#0A0B0A]/80 text-white" : "border-[#DCE2DC] bg-[#F9FAF9] text-[#0F1410]"}`}
                      value={role}
                      onChange={(event) => setRole(event.target.value as User["role"])}
                    >
                      <option className={isDark ? "bg-[#141614]" : "bg-white"} value="Customer">Customer</option>
                      <option className={isDark ? "bg-[#141614]" : "bg-white"} value="Host">Host</option>
                    </select>
                    <ChevronDown aria-hidden="true" size={16} className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? "text-slate-400" : "text-[#6B786D]"}`} />
                  </div>
                </div>

                {error && <p role="alert" className="rounded-xl border border-red-400/25 bg-red-950/40 px-3 py-2.5 text-xs text-red-300">{error}</p>}
                <button
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4F936] py-3.5 text-sm font-bold text-[#0A0B0A] shadow-[0_0_25px_rgba(212,249,54,0.28)] transition-all hover:bg-[#B8E600] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={loading}
                >
                  {loading ? "Please wait..." : "Sign in"}
                  {!loading && <ArrowRight aria-hidden="true" size={16} />}
                </button>
              </form>

              <p className={`mt-5 text-center text-xs ${isDark ? "text-slate-400" : "text-[#5A665C]"}`}>
                New to EV Share?{" "}
                <Link className={`font-semibold hover:underline ${isDark ? "text-[#D4F936] hover:text-[#B8E600]" : "text-[#4D7C0F] hover:text-[#365314]"}`} href="/register">
                  Create an account
                </Link>
              </p>
              <p className={`mt-5 text-center text-[11px] ${isDark ? "text-slate-400/80" : "text-[#6B786D]"}`}>
                By continuing, you agree to keep your neighbourhood charging safe and welcoming.
              </p>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="relative grid min-h-screen bg-ink lg:grid-cols-[1.05fr_.95fr]">
      <div className="fixed right-5 top-5 z-30">
        <ThemeToggle />
      </div>
      <section
        className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-line bg-[radial-gradient(ellipse_at_20%_15%,rgba(212,249,54,0.22),transparent_48%),linear-gradient(135deg,#FFFFFF,#F6F8F6)] px-14 py-12 dark:bg-[radial-gradient(ellipse_at_20%_15%,rgba(212,249,54,0.10),transparent_45%),linear-gradient(135deg,#141614,#0D0E0D,#0A0B0A)] lg:flex"
      >
        <Link href="/" className="relative z-10 inline-flex items-center gap-3 text-3xl font-black tracking-tight">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-lime/40 bg-[#D4F936] shadow-[0_0_20px_rgba(132,204,22,0.2)] dark:bg-[#141614] dark:shadow-[0_0_20px_rgba(212,249,54,0.2)]">
            <Zap size={22} className="fill-[#0A0B0A] text-[#0A0B0A] dark:fill-[#D4F936] dark:text-[#D4F936]" />
          </span>
          <span>EV <span className="text-lime">Share</span></span>
        </Link>
        <div className="relative z-10 max-w-xl pb-8">
          <p className="mb-5 text-xs font-bold tracking-[.28em] text-lime">CHARGE TOGETHER. GO FURTHER.</p>
          <h1 className="max-w-lg text-5xl font-bold leading-[1.08] xl:text-6xl">Power your next great journey.</h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#C1CCC5]">A better way to charge. Plug in to the power of your community.</p>
          <div className="mt-9 space-y-4 text-sm text-[#E1E9E4]">
            {["Trusted home chargers in your neighbourhood", "Fair, transparent pricing in PKR", "Every booking supports a cleaner Pakistan"].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime/25 text-lime dark:bg-lime/15">
                  <Check size={13} strokeWidth={3} />
                </span>
                {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative z-10 text-xs text-[#8C9991]">A little closer to a greener tomorrow.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center bg-ink px-5 py-12 sm:px-10 lg:px-14">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 text-center lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2 text-2xl font-black"><span className="text-lime">⚡</span> EV <span className="text-lime">Share</span></Link>
            <p className="mt-2 text-[10px] font-bold tracking-[.23em] text-[#95A39B]">CHARGE TOGETHER. GO FURTHER.</p>
          </div>
          <div className="panel px-7 py-9 sm:px-10 sm:py-11">
            <div className="mb-8">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[.16em] text-lime">{isRegister ? "Join the neighbourhood network" : "Welcome to EV Share"}</p>
              <h2 className="text-3xl font-bold tracking-tight">{isRegister ? "Create your account" : "Welcome back"}</h2>
              <p className="mt-2 text-sm text-[#94A19A]">{isRegister ? "Start charging or sharing with your community." : "Sign in to find your next charge."}</p>
            </div>
            <form onSubmit={submit} className="space-y-5">
              {isRegister && (
                <label className="block space-y-2 text-sm font-medium text-[#D4DDD7]">
                  Full name
                  <input className="field" autoComplete="name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" />
                </label>
              )}
              <label className="block space-y-2 text-sm font-medium text-[#D4DDD7]">
                Email address
                <input className="field" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[#D4DDD7]">
                Password
                <input className="field" type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
              </label>
              <label className="block space-y-2 text-sm font-medium text-[#D4DDD7]">
                I&apos;m joining as
                <select className="field" value={role} onChange={(event) => setRole(event.target.value as User["role"])}>
                  <option value="Customer">Customer</option>
                  <option value="Host">Host</option>
                </select>
              </label>
              {error && <p role="alert" className="rounded-xl border border-red-900/70 bg-red-950/40 px-4 py-3 text-sm text-red-300">{error}</p>}
              <button className="primary-button w-full py-3.5" disabled={loading}>
                {loading ? "Please wait..." : isRegister ? "Create account" : "Sign in"}
              </button>
            </form>
            <p className="mt-7 text-center text-sm text-[#A6B1AA]">
              {isRegister ? "Already have an account?" : "New to EV Share?"}{" "}
              <Link className="font-semibold text-lime hover:underline" href={isRegister ? "/login" : "/register"}>
                {isRegister ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>
          <p className="mt-6 text-center text-xs text-[#78847D]">By continuing, you agree to keep your neighbourhood charging safe and welcoming.</p>
        </div>
      </section>
    </main>
  );
}
