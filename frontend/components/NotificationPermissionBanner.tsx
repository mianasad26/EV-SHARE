"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";

type PermissionState = NotificationPermission | "unsupported";
const PERMISSION_EVENT = "evshare-notification-permission-change";

function getPermission(): PermissionState {
  if (typeof window === "undefined") return "default";
  return typeof Notification === "undefined" ? "unsupported" : Notification.permission;
}

function subscribeToPermission(callback: () => void) {
  window.addEventListener(PERMISSION_EVENT, callback);
  document.addEventListener("visibilitychange", callback);
  return () => {
    window.removeEventListener(PERMISSION_EVENT, callback);
    document.removeEventListener("visibilitychange", callback);
  };
}

export default function NotificationPermissionBanner() {
  const permission = useSyncExternalStore(subscribeToPermission, getPermission, () => "default");
  const [message, setMessage] = useState("");

  async function enableNotifications() {
    setMessage("");
    if (typeof Notification === "undefined") {
      window.dispatchEvent(new Event(PERMISSION_EVENT));
      return;
    }

    try {
      const result = await Notification.requestPermission();
      window.dispatchEvent(new Event(PERMISSION_EVENT));
      if (result === "granted" && "serviceWorker" in navigator) {
        await navigator.serviceWorker.register("/sw.js");
      }
    } catch (error) {
      console.error("Could not enable EV Share notifications.", error);
      setMessage("Notifications could not be enabled. Check your browser settings and try again.");
    }
  }

  if (permission === "granted") return null;

  const unavailable = permission === "unsupported";
  const denied = permission === "denied";

  return (
    <aside className={`mb-5 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${denied || unavailable ? "border-amber-400/20 bg-amber-400/5" : "border-lime/20 bg-lime/5"}`} role="status">
      <div className="flex items-start gap-3">
        {unavailable || denied ? <BellOff className="mt-0.5 shrink-0 text-amber-300" size={18} /> : <Bell className="mt-0.5 shrink-0 text-lime" size={18} />}
        <div>
          <p className="text-sm font-semibold">{unavailable ? "Notifications are not supported in this browser" : denied ? "Notifications are blocked" : "Stay on top of booking updates"}</p>
          <p className="mt-1 text-xs leading-5 text-[#9BA79F]">
            {unavailable
              ? "Use a supported browser to receive live booking alerts."
              : denied
                ? "Allow notifications for this site in your browser or device settings."
                : "Enable live notifications for new requests and booking decisions."}
          </p>
          {message && <p className="mt-1 text-xs text-amber-200">{message}</p>}
        </div>
      </div>
      {!unavailable && !denied && (
        <button className="secondary-button shrink-0 py-2 text-xs" onClick={enableNotifications}>
          <Bell size={14} />Enable Live Notifications
        </button>
      )}
    </aside>
  );
}
