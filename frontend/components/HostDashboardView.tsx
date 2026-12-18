"use client";

import Image from "next/image";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { BatteryCharging, Clock3, MapPin, Pencil, Plus, Wallet, Zap, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import BookingCard from "@/components/BookingCard";
import BookingModal from "@/components/BookingModal";
import ChargerEditor from "@/components/ChargerEditor";
import DashboardFrame from "@/components/DashboardFrame";
import DashboardDataSkeletons from "@/components/DashboardDataSkeletons";
import { DashboardTab } from "@/components/Sidebar";
import ThemeToggle from "@/components/ThemeToggle";
import { useBookingNotifications } from "@/lib/bookingNotifications";
import { api, Booking, Charger, ChargerPayload, ChargerUpdatePayload, clearSession, User } from "@/lib/api";

export default function HostDashboardView({ user }: { user: User }) {
  const [tab, setTab] = useState<DashboardTab>("Host Overview");
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [addingCharger, setAddingCharger] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadData = useCallback(async () => {
    try {
      const [chargerData, bookingData] = await Promise.all([api.myChargers(), api.bookings()]);
      setChargers(chargerData);
      setBookings(bookingData);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load your host dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([api.myChargers(), api.bookings()]).then(([chargerData, bookingData]) => {
      if (!active) return;
      setChargers(chargerData);
      setBookings(bookingData);
      setError("");
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load your host dashboard.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const liveNotifications = useBookingNotifications({
    role: "Host",
    userId: user.id,
    enabled: !loading,
    initialBookings: bookings,
    onBookings: setBookings,
    onError: setError
  });

  const pending = useMemo(() => bookings.filter((booking) => booking.status === "Pending"), [bookings]);
  const completed = useMemo(() => bookings.filter((booking) => booking.status === "Completed"), [bookings]);
  const earnings = completed.reduce((total, booking) => total + booking.estimated_cost, 0);
  const energyDelivered = completed.reduce((total, booking) => total + booking.estimated_kwh, 0);
  const activeCount = chargers.filter((charger) => charger.is_available).length;
  const selectedCharger = chargers.find((charger) => charger.id === editingId) ?? null;

  function navigate(nextTab: DashboardTab) {
    setTab(nextTab);
    setNotice("");
  }

  async function saveCharger(event: FormEvent<HTMLFormElement>, chargerId: number | null, photos: string[]): Promise<boolean> {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const body: Omit<ChargerPayload, "photos"> = {
      title: String(formData.get("title")).trim(),
      city: String(formData.get("city")),
      area: String(formData.get("area")),
      zone: String(formData.get("zone")).trim(),
      connector_type: String(formData.get("connector_type")),
      power_kw: Number(formData.get("power_kw")),
      price_per_kwh: Number(formData.get("price_per_kwh")),
      availability: String(formData.get("availability")).trim(),
      latitude: Number(formData.get("latitude")),
      longitude: Number(formData.get("longitude")),
      exact_address: String(formData.get("exact_address")).trim(),
      arrival_instructions: String(formData.get("arrival_instructions")).trim()
    };
    setError("");
    try {
      if (chargerId !== null) {
        const existing = chargers.find((charger) => charger.id === chargerId);
        if (!existing) throw new Error("The charger being edited could not be found.");
        await api.updateCharger(chargerId, { ...body, is_available: existing.is_available });
      } else {
        await api.createCharger({ ...body, photos });
      }
      setEditingId(null);
      setAddingCharger(false);
      setTab("My Chargers");
      setError("");
      setNotice("Charger uploaded successfully! Your charger is now live for drivers.");
      void loadData();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your charger.");
      return false;
    }
  }

  async function toggleAvailability(charger: Charger) {
    const body: ChargerUpdatePayload = {
      title: charger.title,
      city: charger.city,
      area: charger.area,
      zone: charger.zone,
      connector_type: charger.connector_type,
      power_kw: charger.power_kw,
      price_per_kwh: charger.price_per_kwh,
      availability: charger.availability,
      latitude: charger.latitude,
      longitude: charger.longitude
    };
    try {
      await api.updateCharger(charger.id, { ...body, is_available: !charger.is_available });
      setNotice(charger.is_available ? "Charger paused." : "Charger is now available.");
      await loadData();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not change availability.");
    }
  }

  async function updateBooking(booking: Booking, status: Booking["status"]) {
    setBusyId(booking.id);
    setError("");
    try {
      const updated = await api.updateBooking(booking.id, status);
      setBookings((current) => current.map((item) => item.id === updated.id ? updated : item));
      setSelectedBooking((current) => current?.id === updated.id ? updated : current);
      setNotice(status === "Accepted" ? "Booking accepted. Private arrival details are now available to the driver." : `Booking ${status.toLowerCase()}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this booking.");
    } finally {
      setBusyId(null);
    }
  }

  function logout() {
    setLoggingOut(true);
    clearSession();
    window.location.replace("/login");
  }

  if (loggingOut) return null;

  return (
    <>
      <DashboardFrame
        user={user}
        active={tab}
        onNavigate={navigate}
        onLogout={logout}
        bookingAlert={liveNotifications.alert}
        unreadNotificationCount={liveNotifications.unreadCount}
        onDismissBookingAlert={liveNotifications.clearAlert}
        onClearUnreadNotifications={liveNotifications.clearUnread}
      >
        {error && <Notice kind="error" text={error} onClose={() => setError("")} />}
        {notice && <Notice kind="success" text={notice} onClose={() => setNotice("")} />}
        {tab === "Host Overview" && (
          <section className="space-y-8">
            <header className="relative overflow-hidden rounded-3xl border border-line bg-[radial-gradient(ellipse_at_85%_10%,rgba(212,249,54,.26),transparent_42%),linear-gradient(115deg,#FFFFFF,#F1F4EC)] px-6 py-9 dark:bg-[radial-gradient(ellipse_at_85%_10%,rgba(212,249,54,.18),transparent_38%),linear-gradient(115deg,#141614,#0A0B0A)] sm:px-10 sm:py-11">
              <p className="text-xs font-bold tracking-[.19em] text-lime">HOME OWNER DASHBOARD</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Welcome back, {user.name.split(" ")[0]}.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-[#AAB6AE]">Your home charger helps drivers travel further and earns you PKR for every completed session.</p>
              <button onClick={() => { setEditingId(null); navigate("My Chargers"); }} className="primary-button mt-5"><Plus size={16} />Add New Charger</button>
              <BatteryCharging className="pointer-events-none absolute -right-4 bottom-[-50px] hidden text-lime/[.08] lg:block" size={300} strokeWidth={0.75} />
            </header>

            {loading
              ? <DashboardDataSkeletons count={4} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" />
              : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <Stat icon={Wallet} label="Total earnings" value={`PKR ${earnings.toLocaleString()}`} />
                  <Stat icon={BatteryCharging} label="Active chargers" value={`${activeCount} / ${chargers.length}`} />
                  <Stat icon={Clock3} label="Pending requests" value={String(pending.length)} />
                  <Stat icon={Zap} label="Energy delivered" value={`${energyDelivered.toLocaleString()} kWh`} />
                </div>}

            <section>
              <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-bold tracking-[.15em] text-lime">DRIVER REQUESTS</p><h2 className="mt-1 text-xl font-bold">Incoming booking approvals</h2></div><button onClick={() => navigate("Booking Requests")} className="text-sm font-semibold text-lime">All requests</button></div>
              {loading
                ? <DashboardDataSkeletons count={2} className="grid gap-4" />
                : pending.length
                  ? <div className="space-y-4">{pending.slice(0, 3).map((booking) => <BookingCard key={booking.id} booking={booking} host busy={busyId === booking.id} onOpen={() => setSelectedBooking(booking)} onUpdate={(status) => updateBooking(booking, status)} />)}</div>
                  : <EmptyState title="You're all caught up" text="New driver booking requests will appear here." />}
            </section>

            <section id="quick-add-charger">
              <div className="mb-4"><p className="text-xs font-bold tracking-[.15em] text-lime">GROW YOUR NETWORK</p><h2 className="mt-1 text-xl font-bold">Quick add a charger</h2></div>
              <ChargerEditor compact onSave={(event, photos) => saveCharger(event, null, photos)} />
            </section>
          </section>
        )}

        {tab === "My Chargers" && (
          <section>
            <Heading eyebrow="YOUR LISTINGS" title="My Chargers" description="Add chargers anywhere in Pakistan, update pricing, edit map coordinates, or pause availability." />
            <div className="mb-6 flex flex-wrap gap-3">
              {editingId === null && !addingCharger && <button className="primary-button" onClick={() => { setEditingId(null); setAddingCharger(true); }}><Plus size={16} />Add New Charger</button>}
              {(editingId !== null || addingCharger) && <button className="secondary-button" onClick={() => { setEditingId(null); setAddingCharger(false); }}>Cancel</button>}
            </div>
            {editingId !== null && <div className="mb-6"><ChargerEditor key={selectedCharger?.id ?? editingId} charger={selectedCharger} onSave={(event, photos) => saveCharger(event, editingId, photos)} /></div>}
            {addingCharger && <div className="mb-6"><ChargerEditor key="new-charger" onSave={(event, photos) => saveCharger(event, null, photos)} /></div>}
            {loading
              ? <div className="mb-6"><DashboardDataSkeletons count={3} /></div>
              : <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {chargers.map((charger) => (
                <article key={charger.id} className="panel p-5">
                  {charger.photos.length > 0 && <div className="relative mb-4 aspect-[16/9] overflow-hidden rounded-xl border border-line"><Image src={charger.photos[0]} alt={`${charger.title} charger setup`} fill unoptimized sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" /><span className="absolute bottom-2 left-2 rounded-full border border-lime/30 bg-[#0A0B0A]/90 px-2.5 py-1 text-[10px] font-bold text-lime">Photo Verified</span></div>}
                  <div className="flex items-start justify-between gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/10 text-lime"><MapPin size={20} /></div><span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${charger.is_available ? "bg-lime/10 text-lime" : "bg-amber-400/10 text-amber-300"}`}>{charger.is_available ? "Available" : "Paused"}</span></div>
                  <h3 className="mt-4 font-semibold">{charger.title}</h3>
                  <p className="mt-1 text-xs text-[#8F9C94]">{charger.zone}, {charger.city}</p>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-sm"><p><span className="block text-[10px] text-[#829087]">Rate</span><strong className="mt-1 inline-block text-lime">PKR {charger.price_per_kwh}/kWh</strong></p><p><span className="block text-[10px] text-[#829087]">Power · plug</span><strong className="mt-1 inline-block">{charger.power_kw} kW · {charger.connector_type}</strong></p></div>
                  <div className="mt-4 flex flex-wrap gap-2"><button className="secondary-button py-2 text-xs" onClick={() => setEditingId(charger.id)}><Pencil size={14} />Edit</button><button className="secondary-button py-2 text-xs" onClick={() => toggleAvailability(charger)}>{charger.is_available ? "Pause listing" : "Make available"}</button></div>
                </article>
              ))}
            </div>}
            {!chargers.length && <div className="mt-6"><EmptyState title="No chargers listed yet" text="Add your first home charger to accept bookings from EV drivers." /></div>}
          </section>
        )}

        {tab === "Booking Requests" && (
          <section>
            <Heading eyebrow="DRIVER BOOKINGS" title="Booking Requests" description="Accept or reject incoming requests. Accepted bookings reveal private arrival details only to the involved driver and host." />
            {loading
              ? <DashboardDataSkeletons count={2} className="grid gap-4" />
              : bookings.length
                ? <div className="space-y-4">{bookings.map((booking) => <BookingCard key={booking.id} booking={booking} host busy={busyId === booking.id} onOpen={() => setSelectedBooking(booking)} onUpdate={(status) => updateBooking(booking, status)} />)}</div>
                : <EmptyState title="No booking requests yet" text="Bookings for your active chargers will be listed here." />}
          </section>
        )}

        {tab === "Profile" && <Profile user={user} />}
      </DashboardFrame>
      {selectedBooking && <BookingModal booking={selectedBooking} onClose={() => setSelectedBooking(null)} />}
    </>
  );
}

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return <div className="panel flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime/10 text-lime"><Icon size={18} /></div><div><p className="text-xs text-[#829087]">{label}</p><p className="mt-1 text-base font-bold">{value}</p></div></div>;
}

function Heading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-7"><p className="text-[10px] font-bold tracking-[.2em] text-lime">{eyebrow}</p><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#93A097]">{description}</p></div>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="panel flex flex-col items-center px-6 py-10 text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime/10 text-lime"><BatteryCharging size={23} /></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-[#8F9C94]">{text}</p></div>;
}

function Profile({ user }: { user: User }) {
  return (
    <section className="max-w-3xl">
      <Heading eyebrow="YOUR ACCOUNT" title="Profile" description="Home Owner account details and EV Share membership." />
      <div className="panel flex flex-col gap-5 p-6 sm:flex-row sm:items-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-lime/10 text-2xl font-bold text-lime">{user.name[0].toUpperCase()}</div><div><h2 className="text-lg font-bold">{user.name}</h2><p className="mt-1 text-sm text-[#93A097]">{user.email}</p><span className="mt-3 inline-flex rounded-full bg-lime/10 px-3 py-1 text-xs font-semibold text-lime">Home Owner</span></div></div>
      <div className="panel mt-5 flex items-center justify-between gap-4 p-5">
        <div>
          <h3 className="font-semibold">Appearance</h3>
          <p className="mt-1 text-sm text-[#9BA79F]">Switch between Dark and Light mode.</p>
        </div>
        <ThemeToggle />
      </div>
    </section>
  );
}

function Notice({ kind, text, onClose }: { kind: "error" | "success"; text: string; onClose: () => void }) {
  return <div role={kind === "error" ? "alert" : "status"} className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 text-sm ${kind === "error" ? "border-red-900/70 bg-red-950/30 py-3 text-red-200" : "border-lime/40 bg-lime/10 py-4 font-semibold text-lime shadow-[0_0_24px_rgba(212,249,54,0.12)]"}`}><span>{text}</span><button aria-label="Dismiss message" onClick={onClose}><X size={16} /></button></div>;
}

