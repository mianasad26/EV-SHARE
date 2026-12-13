"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import CustomerDashboardView from "@/components/CustomerDashboardView";
import HostDashboardView from "@/components/HostDashboardView";
import { useSavedUser } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const user = useSavedUser();

  useEffect(() => {
    if (!user) router.replace("/login");
  }, [router, user]);

  if (!user) {
    return <main className="flex min-h-screen items-center justify-center bg-ink text-sm text-[#96A39B]">Preparing your EV Share dashboard...</main>;
  }

  return user.role === "Host"
    ? <HostDashboardView user={user} />
    : <CustomerDashboardView user={user} />;
}
