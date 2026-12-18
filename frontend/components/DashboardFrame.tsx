"use client";

import { Bell, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import BookingNotificationBanner from "@/components/BookingNotificationBanner";
import NotificationPermissionBanner from "@/components/NotificationPermissionBanner";
import ThemeToggle from "@/components/ThemeToggle";
import { BookingAlert } from "@/lib/bookingNotifications";
import { User } from "@/lib/api";
import Sidebar, { DashboardTab, tabsForUser } from "@/components/Sidebar";

export default function DashboardFrame({
  user,
  active,
  onNavigate,
  onLogout,
  bookingAlert,
  unreadNotificationCount,
  onDismissBookingAlert,
  onClearUnreadNotifications,
  children
}: {
  user: User;
  active: DashboardTab;
  onNavigate: (tab: DashboardTab) => void;
  onLogout: () => void;
  bookingAlert: BookingAlert | null;
  unreadNotificationCount: number;
  onDismissBookingAlert: () => void;
  onClearUnreadNotifications: () => void;
  children: React.ReactNode;
}) {
  const [mobileMenu, setMobileMenu] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  function navigate(tab: DashboardTab) {
    onNavigate(tab);
    setMobileMenu(false);
  }

  useEffect(() => {
    if (!mobileMenu) return;

    function closeOnOutsidePointer(event: PointerEvent) {
      if (window.matchMedia("(min-width: 768px)").matches) return;
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) {
        setMobileMenu(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [mobileMenu]);

  const showCustomerBottomNav = user.role !== "Host";

  return (
    <div className="min-h-screen bg-ink">
      <Sidebar user={user} active={active} onNavigate={navigate} onLogout={onLogout} />
      <div className="min-h-screen md:pl-64 lg:pl-72">
        <header ref={headerRef} className="sticky top-0 z-20 border-b border-line bg-ink/90 px-4 py-3 backdrop-blur-md sm:px-7 lg:px-10">
          <div className="flex items-center justify-between">
            <button className="flex items-center gap-2 text-lg font-black md:hidden" onClick={() => navigate("Home")}><span className="text-lime">⚡</span>EV <span className="text-lime">Share</span></button>
            <div className="hidden md:block"><p className="text-xs text-[#839087]">EV Share / {active}</p><p className="mt-1 text-sm font-semibold">{active}</p></div>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <ThemeToggle compact />
              <button
                type="button"
                aria-label={`${unreadNotificationCount} unread booking notifications`}
                title="Clear unread notification badge"
                onClick={onClearUnreadNotifications}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-[#B8C3BB] transition hover:border-lime/50 hover:text-lime"
              >
                <Bell size={17} />
                {unreadNotificationCount > 0 && <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-lime px-1 text-[9px] font-bold text-[#0A0B0A]">{unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}</span>}
              </button>
              <span className="hidden rounded-full border border-line bg-panel px-3 py-1.5 text-xs text-[#A6B1AA] sm:inline-flex">{user.role === "Host" ? "Home Owner" : "EV Driver"}</span>
              {showCustomerBottomNav ? (
                <button
                  type="button"
                  aria-label="Open profile"
                  onClick={() => navigate("Profile")}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-lime/15 text-sm font-bold text-lime ring-1 ring-lime/30 transition hover:ring-lime/60 md:hidden"
                >
                  {user.name[0].toUpperCase()}
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={mobileMenu ? "Close navigation menu" : "Open navigation menu"}
                  aria-expanded={mobileMenu}
                  aria-controls="dashboard-mobile-navigation"
                  onClick={() => setMobileMenu((open) => !open)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-full bg-lime/15 text-sm font-bold text-lime ring-1 ring-lime/30 transition hover:ring-lime/60 md:hidden"
                >
                  {user.name[0].toUpperCase()}
                  <ChevronDown size={11} className={`absolute -bottom-1 -right-1 rounded-full bg-panel transition-transform ${mobileMenu ? "rotate-180" : ""}`} />
                </button>
              )}
              <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-lime/15 text-sm font-bold text-lime md:flex">{user.name[0].toUpperCase()}</div>
            </div>
          </div>
          {!showCustomerBottomNav && mobileMenu && <nav id="dashboard-mobile-navigation" className="mt-3 flex gap-2 overflow-x-auto pb-1 md:hidden">{tabsForUser(user).map((tab) => <button key={tab} onClick={() => navigate(tab)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs ${active === tab ? "bg-lime font-bold text-[#0A0B0A]" : "bg-panel text-[#B5C0B9]"}`}>{tab}</button>)}<button onClick={() => { setMobileMenu(false); onLogout(); }} className="whitespace-nowrap rounded-lg bg-panel px-3 py-2 text-xs text-[#B5C0B9]">Log out</button></nav>}
        </header>
        {bookingAlert && <BookingNotificationBanner alert={bookingAlert} onDismiss={onDismissBookingAlert} />}
        <main className={active === "Plan Route"
          ? "min-h-[calc(100dvh-61px)] pb-24 md:h-[calc(100dvh-61px)] md:min-h-[560px] md:overflow-hidden md:pb-0"
          : "mx-auto max-w-[1500px] px-4 pt-7 pb-24 sm:px-7 sm:pt-9 md:pb-6 lg:px-10"}>
          {active !== "Plan Route" && <NotificationPermissionBanner />}
          {children}
        </main>
      </div>
    </div>
  );
}
