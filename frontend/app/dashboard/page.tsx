"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CustomerDashboardView from "@/components/CustomerDashboardView";
import HostDashboardView from "@/components/HostDashboardView";
import { ApiError, api, clearSession, getToken, saveSession, useSavedUser } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const user = useSavedUser();
  const [verificationError, setVerificationError] = useState("");

  useEffect(() => {
    let active = true;
    const token = getToken();
    Promise.all([
      api.me(),
      api.chargers().catch(() => []),
      api.bookings().catch(() => [])
    ]).then(([verifiedUser]) => {
      if (active && token) saveSession(token, verifiedUser);
    }).catch((reason: unknown) => {
      if (!active) return;
      if (reason instanceof ApiError && reason.path === "/api/auth/me" && reason.status === 401) {
        clearSession();
        router.replace("/login");
      } else {
        setVerificationError("We couldn't verify your session right now. Please try again.");
      }
    });
    return () => { active = false; };
  }, [router]);

  if (!user) {
    if (verificationError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-ink px-5">
          <section className="panel max-w-md p-7 text-center">
            <h1 className="text-lg font-semibold">Dashboard unavailable</h1>
            <p className="mt-2 text-sm text-[#96A39B]">{verificationError}</p>
            <div className="mt-5 flex justify-center gap-4 text-sm">
              <button onClick={() => window.location.reload()} className="font-semibold text-lime">Try again</button>
              <Link href="/login" className="font-semibold text-lime">Sign in</Link>
            </div>
          </section>
        </main>
      );
    }
    return (
      <main className="min-h-screen bg-ink px-5 py-10 sm:px-8">
        <div className="mx-auto max-w-5xl animate-pulse space-y-6" aria-label="Loading dashboard">
          <div className="h-14 w-56 rounded-xl bg-white/[0.06]" />
          <div className="h-48 rounded-3xl bg-white/[0.06]" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-24 rounded-2xl bg-white/[0.06]" />)}
          </div>
        </div>
      </main>
    );
  }

  return user.role === "Host"
    ? <HostDashboardView user={user} />
    : <CustomerDashboardView user={user} />;
}
