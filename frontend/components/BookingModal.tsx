"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { X, Zap } from "lucide-react";
import { api, Booking, Charger } from "@/lib/api";

export default function BookingModal({
  charger,
  booking,
  onClose,
  onBooked
}: {
  charger?: Charger;
  booking?: Booking;
  onClose: () => void;
  onBooked?: (booking: Booking) => void;
}) {
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("9:00 AM – 11:00 AM");
  const [vehicle, setVehicle] = useState("");
  const [kwh, setKwh] = useState(30);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!charger) return;
    setLoading(true);
    setError("");
    try {
      const created = await api.createBooking({ charger_id: charger.id, booking_date: date, time_slot: timeSlot, vehicle, estimated_kwh: kwh });
      onBooked?.(created);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create booking.");
    } finally {
      setLoading(false);
    }
  }

  const activeCharger = charger;
  const accepted = booking?.status === "Accepted";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" className="panel max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 sm:p-7">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-lime">{activeCharger ? "Neighbourhood charger" : `Booking #EV-${booking?.id}`}</p>
            <h2 className="mt-2 text-xl font-bold">{activeCharger ? "Request a charge" : booking?.charger_title}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-[#92A097] hover:bg-[#202A24] hover:text-white"><X size={19} /></button>
        </div>
        {activeCharger ? (
          <>
            <div className="mb-5 rounded-xl border border-line bg-[var(--ev-field-bg)] p-4">
              {activeCharger.photos.length > 0 && (
                <>
                  <div className="relative mb-3 aspect-[16/9] overflow-hidden rounded-lg">
                    <Image src={activeCharger.photos[0]} alt={`${activeCharger.title} charger setup`} fill unoptimized sizes="(max-width: 768px) 100vw, 450px" className="object-cover" />
                  </div>
                  <p className="mb-2 inline-flex rounded-full border border-lime/25 bg-lime/10 px-2.5 py-1 text-[10px] font-bold text-lime">Photo Verified</p>
                </>
              )}
              <p className="font-semibold">{activeCharger.title}</p>
              <p className="mt-1 text-sm text-[#91A098]">{activeCharger.area} · {activeCharger.connector_type} · {activeCharger.power_kw} kW</p>
              <p className="mt-3 text-sm font-semibold text-lime">PKR {activeCharger.price_per_kwh} / kWh</p>
              <p className="mt-1 text-xs text-[#86938B]">The precise address is shared only after host acceptance.</p>
            </div>
            <form className="space-y-4" onSubmit={submit}>
              <label className="block space-y-2 text-sm text-[#D1DAD4]">Date<input className="field" type="date" min={new Date().toISOString().slice(0, 10)} required value={date} onChange={(event) => setDate(event.target.value)} /></label>
              <label className="block space-y-2 text-sm text-[#D1DAD4]">Time slot<select className="field" value={timeSlot} onChange={(event) => setTimeSlot(event.target.value)}>{["8:00 AM – 10:00 AM", "9:00 AM – 11:00 AM", "12:00 PM – 2:00 PM", "3:00 PM – 5:00 PM", "6:00 PM – 8:00 PM", "8:00 PM – 10:00 PM"].map((slot) => <option key={slot}>{slot}</option>)}</select></label>
              <label className="block space-y-2 text-sm text-[#D1DAD4]">Vehicle<input className="field" required minLength={2} value={vehicle} onChange={(event) => setVehicle(event.target.value)} placeholder="e.g. BYD Atto 3" /></label>
              <label className="block space-y-2 text-sm text-[#D1DAD4]">Estimated energy: <span className="font-semibold text-lime">{kwh} kWh · PKR {(kwh * activeCharger.price_per_kwh).toLocaleString()}</span><input className="w-full accent-lime" type="range" min="5" max="100" step="5" value={kwh} onChange={(event) => setKwh(Number(event.target.value))} /></label>
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="primary-button w-full" disabled={loading}><Zap size={16} />{loading ? "Sending request..." : "Send booking request"}</button>
            </form>
          </>
        ) : booking && (
          <div className="space-y-4">
            {(booking?.charger_photos.length ?? 0) > 0 && booking && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-lime">Photo Verified</p>
                  <span className="text-[11px] text-[#829087]">{booking.charger_photos.length} charger photo{booking.charger_photos.length === 1 ? "" : "s"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {booking.charger_photos.map((photo, index) => (
                    <div key={`${booking.id}-photo-${index}`} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line">
                      <Image src={photo} alt={`${booking.charger_title} verification photo ${index + 1}`} fill unoptimized sizes="(max-width: 640px) 50vw, 220px" className="object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Detail label="Status" value={booking.status} />
              <Detail label="Date & time" value={`${booking.booking_date} · ${booking.time_slot}`} />
              <Detail label="Vehicle" value={booking.vehicle} />
              <Detail label="Energy & estimate" value={`${booking.estimated_kwh} kWh · PKR ${booking.estimated_cost.toLocaleString()}`} />
            </div>
            {accepted ? (
              <div className="rounded-xl border border-lime/25 bg-lime/5 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-lime">Private arrival details</p>
                <p className="mt-3 text-sm font-semibold">{booking.exact_address}</p>
                <p className="mt-2 text-sm leading-6 text-[#B5C1B9]">{booking.arrival_instructions}</p>
              </div>
            ) : <p className="rounded-xl border border-line bg-[var(--ev-field-bg)] p-4 text-sm leading-6 text-[#9DAAA2]">Exact street address and host arrival instructions are available here once the host accepts your request.</p>}
          </div>
        )}
      </section>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-line bg-[var(--ev-field-bg)] p-3"><p className="text-[11px] text-[#829087]">{label}</p><p className="mt-1 font-medium">{value}</p></div>;
}
