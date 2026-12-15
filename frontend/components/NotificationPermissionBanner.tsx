"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellOff } from "lucide-react";

type PermissionState = NotificationPermission | "unsupported" | "ios-install";
const PERMISSION_EVENT = "evshare-notification-permission-change";

function isIOSDevice() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isStandalonePwa() {
  return window.matchMedia("(display-mode: standalone)").matches
    || ("standalone" in navigator && navigator.standalone === true);
}

function getPermission(): PermissionState {
  if (typeof window === "undefined") return "default";
  if (!("Notification" in window)) {
    return isIOSDevice() && !isStandalonePwa() ? "ios-install" : "unsupported";
  }
  return window.Notification.permission;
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

  const iosInstall = permission === "ios-install";
  const unavailable = permission === "unsupported";
  const denied = permission === "denied";
  const needsGuidance = iosInstall || unavailable || denied;

  return (
    <aside className={`mb-5 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${needsGuidance ? "border-amber-400/20 bg-amber-400/5" : "border-lime/20 bg-lime/5"}`} role="status">
      <div className="flex items-start gap-3">
        {needsGuidance ? <BellOff className="mt-0.5 shrink-0 text-amber-300" size={18} /> : <Bell className="mt-0.5 shrink-0 text-lime" size={18} />}
        <div>
          <p className="text-sm font-semibold">{iosInstall ? "Enable iPhone Push Alerts" : unavailable ? "Notifications are not supported in this browser" : denied ? "Notifications are blocked" : "Stay on top of booking updates"}</p>
          <p className="mt-1 text-xs leading-5 text-[#9BA79F]">
            {iosInstall
              ? "Tap Share (↑) → 'Add to Home Screen' in Safari, then open EV Share from your Home Screen to enable live booking notifications."
              : unavailable
              ? "Use a supported browser to receive live booking alerts."
              : denied
                ? "Allow notifications for this site in your browser or device settings."
                : "Enable live notifications for new requests and booking decisions."}
          </p>
          {message && <p className="mt-1 text-xs text-amber-200">{message}</p>}
        </div>
      </div>
      {!needsGuidance && (
        <button className="secondary-button shrink-0 py-2 text-xs" onClick={enableNotifications}>
          <Bell size={14} />Enable Live Notifications
        </button>
      )}
    </aside>
  );
}
