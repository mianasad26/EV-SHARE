"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, Booking, isTransientApiFailure } from "@/lib/api";

export type BookingAlert = {
  id: number;
  title: string;
  message: string;
  tone: "positive" | "negative";
};

type BookingNotificationOptions = {
  role: "Host" | "Customer";
  userId: number;
  enabled: boolean;
  initialBookings: Booking[];
  onBookings: (bookings: Booking[]) => void;
  onError: (message: string) => void;
};

function readStorageValue<T>(key: string): T | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw) as T;
  } catch (error) {
    console.error(`Could not read EV Share notification state (${key}).`, error);
    return undefined;
  }
}

function writeStorageValue(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Could not save EV Share notification state (${key}).`, error);
  }
}

function playNotificationChime() {
  try {
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(740, start);
    oscillator.frequency.setValueAtTime(988, start + 0.12);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.36);
    oscillator.onended = () => { void context.close(); };
  } catch (error) {
    console.error("Could not play the EV Share notification chime.", error);
  }
}

async function showNativeNotification(alert: BookingAlert, tag: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  const options: NotificationOptions = {
    body: alert.message,
    icon: "/icons/ev-share-192.svg",
    badge: "/icons/ev-share-192.svg",
    tag,
    data: { url: "/dashboard" }
  };

  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.getRegistration()
      ?? await navigator.serviceWorker.register("/sw.js");
    await registration.showNotification(alert.title, options);
    return;
  }

  new Notification(alert.title, options);
}

export function useBookingNotifications({
  role,
  userId,
  enabled,
  initialBookings,
  onBookings,
  onError
}: BookingNotificationOptions) {
  const unreadKey = `evshare:notification-unread:${role}:${userId}`;
  const [alert, setAlert] = useState<BookingAlert | null>(null);
  const [unreadCount, setUnreadCount] = useState(() => {
    const savedUnread = readStorageValue<unknown>(unreadKey);
    return Array.isArray(savedUnread)
      ? savedUnread.filter((value): value is string => typeof value === "string").length
      : 0;
  });
  const initialBookingsRef = useRef(initialBookings);
  const callbacksRef = useRef({ onBookings, onError });
  const unreadIdsRef = useRef<Set<string>>(new Set());
  const previousStatusesRef = useRef<Record<string, string>>({});

  useEffect(() => {
    initialBookingsRef.current = initialBookings;
  }, [initialBookings]);

  useEffect(() => {
    callbacksRef.current = { onBookings, onError };
  }, [onBookings, onError]);

  const clearUnread = useCallback(() => {
    unreadIdsRef.current.clear();
    writeStorageValue(unreadKey, []);
    setUnreadCount(0);
  }, [unreadKey]);
  const trackBooking = useCallback((booking: Booking) => {
    if (role !== "Customer") return;
    const trackingKey = `evshare:customer:booking-status:${userId}`;
    previousStatusesRef.current[String(booking.id)] = booking.status.toLowerCase();
    writeStorageValue(trackingKey, previousStatusesRef.current);
  }, [role, userId]);

  useEffect(() => {
    if (!enabled) return;

    const trackingKey = role === "Host"
      ? `evshare:host:seen-bookings:${userId}`
      : `evshare:customer:booking-status:${userId}`;
    const startingBookings = initialBookingsRef.current;
    const savedUnread = readStorageValue<unknown>(unreadKey);
    const unreadIds = new Set(
      Array.isArray(savedUnread) ? savedUnread.filter((value): value is string => typeof value === "string") : []
    );
    unreadIdsRef.current = unreadIds;

    const storedTracking = readStorageValue<unknown>(trackingKey);
    const seenIds = new Set<number>();
    const previousStatuses: Record<string, string> = {};

    if (role === "Host") {
      if (Array.isArray(storedTracking)) {
        storedTracking.forEach((value) => {
          if (typeof value === "number") seenIds.add(value);
        });
      } else {
        startingBookings.forEach((booking) => seenIds.add(booking.id));
        writeStorageValue(trackingKey, [...seenIds]);
      }
    } else if (storedTracking && typeof storedTracking === "object" && !Array.isArray(storedTracking)) {
      Object.entries(storedTracking).forEach(([id, status]) => {
        if (typeof status === "string") previousStatuses[id] = status;
      });
    } else {
      startingBookings.forEach((booking) => {
        previousStatuses[String(booking.id)] = booking.status.toLowerCase();
      });
      writeStorageValue(trackingKey, previousStatuses);
    }
    previousStatusesRef.current = previousStatuses;

    let active = true;
    let polling = false;
    const poll = async () => {
      if (!active || polling) return;
      polling = true;

      try {
        const latestBookings = await api.bookings();
        if (!active) return;
        callbacksRef.current.onBookings(latestBookings);

        const alerts: Array<{ alert: BookingAlert; tag: string }> = [];
        if (role === "Host") {
          for (const booking of latestBookings) {
            if (!seenIds.has(booking.id) && booking.status.toLowerCase() === "pending") {
              const customerName = booking.customer_name || "a customer";
              alerts.push({
                tag: `host-booking-${booking.id}`,
                alert: {
                  id: booking.id,
                  title: `New Charging Request from ${customerName}`,
                  message: `${customerName} requested ${booking.charger_title}.`,
                  tone: "positive"
                }
              });
            }
            seenIds.add(booking.id);
          }
          writeStorageValue(trackingKey, [...seenIds]);
        } else {
          for (const booking of latestBookings) {
            const id = String(booking.id);
            const previousStatus = previousStatuses[id]?.toLowerCase();
            const currentStatus = booking.status.toLowerCase();

            if (previousStatus === "pending" && ["accepted", "confirmed"].includes(currentStatus)) {
              alerts.push({
                tag: `customer-booking-${booking.id}-${currentStatus}`,
                alert: {
                  id: booking.id,
                  title: "Booking Accepted!",
                  message: `Your charger at ${booking.charger_title} is confirmed.`,
                  tone: "positive"
                }
              });
            } else if (previousStatus === "pending" && ["rejected", "declined"].includes(currentStatus)) {
              alerts.push({
                tag: `customer-booking-${booking.id}-${currentStatus}`,
                alert: {
                  id: booking.id,
                  title: "Booking Declined by host",
                  message: `Your request for ${booking.charger_title} was declined by the host.`,
                  tone: "negative"
                }
              });
            }
            previousStatuses[id] = currentStatus;
          }
          writeStorageValue(trackingKey, previousStatuses);
        }

        if (alerts.length) {
          for (const item of alerts) {
            unreadIds.add(item.tag);
            playNotificationChime();
            void showNativeNotification(item.alert, item.tag).catch((error: unknown) => {
              console.error("Could not display the EV Share OS notification.", error);
            });
          }
          unreadIdsRef.current = unreadIds;
          writeStorageValue(unreadKey, [...unreadIds]);
          setUnreadCount(unreadIds.size);
          setAlert(alerts[0].alert);
        }
      } catch (reason) {
        if (isTransientApiFailure(reason)) return;
        callbacksRef.current.onError(
          reason instanceof Error ? reason.message : "Could not check for live booking updates."
        );
      } finally {
        polling = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => { void poll(); }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [enabled, role, unreadKey, userId]);

  return { alert, clearAlert: () => setAlert(null), unreadCount, clearUnread, trackBooking };
}
