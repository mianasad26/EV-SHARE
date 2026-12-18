"use client";

import { BatteryCharging, CalendarDays, Compass, Home, LogOut, MapPinned, Route, UserRound, Wallet, Zap } from "lucide-react";
import { User } from "@/lib/api";

export type DashboardTab =
  | "Home"
  | "Find Chargers"
  | "My Bookings"
  | "Plan Route"
  | "Host Overview"
  | "My Chargers"
  | "Booking Requests"
  | "Profile";

const icons = {
  Home,
  "Find Chargers": Compass,
  "My Bookings": CalendarDays,
  "Plan Route": Route,
  "Host Overview": Wallet,
  "My Chargers": BatteryCharging,
  "Booking Requests": MapPinned,
  Profile: UserRound
};

export function tabsForUser(user: User): DashboardTab[] {
  return user.role === "Host"
    ? ["Host Overview", "My Chargers", "Booking Requests", "Profile"]
    : ["Home", "Find Chargers", "My Bookings", "Plan Route", "Profile"];
}

export default function Sidebar({
  user,
  active,
  onNavigate,
  onLogout
}: {
  user: User;
  active: DashboardTab;
  onNavigate: (tab: DashboardTab) => void;
  onLogout: () => void;
}) {
  const tabs = tabsForUser(user);
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden md:flex md:w-64 lg:w-72 flex-col border-r border-line bg-[var(--ev-sidebar)] px-5 py-7">
      <button onClick={() => onNavigate(tabs[0])} className="mb-11 flex items-center gap-2.5 px-3 text-left text-xl font-black tracking-tight">
        <Zap className="fill-[#D4F936] text-[#D4F936]" size={23} /> EV <span className="text-lime">Share</span>
      </button>
      <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.19em] text-[#66736B]">Menu</p>
      <nav className="space-y-2">
        {tabs.map((tab) => {
          const Icon = icons[tab];
          return (
            <button key={tab} onClick={() => onNavigate(tab)} className={`flex h-12 w-full items-center gap-3 rounded-xl border px-3.5 text-left text-sm font-medium transition ${active === tab ? "border-lime/45 bg-lime/20 text-lime dark:bg-lime/15" : "border-transparent text-[#9BA79F] hover:border-line hover:bg-[var(--ev-surface)] hover:text-white"}`}>
              <Icon size={18} strokeWidth={1.8} />{tab}
              {active === tab && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lime" />}
            </button>
          );
        })}
      </nav>
      <div className="mt-auto">
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-line bg-panel p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-lime/15 text-sm font-bold text-lime">{user.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{user.name}</p><p className="text-xs text-[#829087]">{user.role === "Host" ? "Home Owner" : "EV Driver"}</p></div>
        </div>
        <button onClick={onLogout} className="flex h-12 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-[#9BA79F] transition hover:bg-red-950/30 hover:text-red-300"><LogOut size={18} />Log out</button>
      </div>
    </aside>
  );
}
