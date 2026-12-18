"use client";

import { CheckCircle2, TriangleAlert, X } from "lucide-react";
import { BookingAlert } from "@/lib/bookingNotifications";

export default function BookingNotificationBanner({
  alert,
  onDismiss
}: {
  alert: BookingAlert;
  onDismiss: () => void;
}) {
  const positive = alert.tone === "positive";

  return (
    <div
      role={positive ? "status" : "alert"}
      className={`notification-slide-down fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-3xl items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl sm:items-center sm:px-5 sm:py-4 lg:left-[19rem] lg:right-6 ${positive ? "border-lime/40 bg-panel/95 text-[var(--ev-text)]" : "border-amber-400/40 bg-panel/95 text-[var(--ev-text)]"}`}
    >
      <div className={`mt-0.5 shrink-0 sm:mt-0 ${positive ? "text-lime" : "text-amber-300"}`}>
        {positive ? <CheckCircle2 size={20} /> : <TriangleAlert size={20} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{alert.title}</p>
        <p className="mt-0.5 text-xs leading-5 text-[#B8C3BB]">{alert.message}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss booking notification"
        className="shrink-0 rounded-lg p-1 text-[#93A097] hover:bg-white/10 hover:text-white"
        onClick={onDismiss}
      >
        <X size={17} />
      </button>
    </div>
  );
}
