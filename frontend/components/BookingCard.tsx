"use client";

import { CalendarDays, Check, Clock3, X } from "lucide-react";
import { Booking } from "@/lib/api";

const statusStyles: Record<Booking["status"], string> = {
  Pending: "bg-amber-400/10 text-amber-300",
  Accepted: "bg-lime/10 text-lime",
  Completed: "bg-blue-400/10 text-blue-300",
  Cancelled: "bg-[#323B35] text-[#A6B1AA]",
  Rejected: "bg-red-400/10 text-red-300"
};

export default function BookingCard({
  booking,
  host,
  busy,
  onOpen,
  onUpdate
}: {
  booking: Booking;
  host: boolean;
  busy: boolean;
  onOpen: () => void;
  onUpdate: (status: Booking["status"]) => void;
}) {
  return (
    <article className="panel p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{booking.charger_title}</h3>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[booking.status]}`}>{booking.status}</span>
          </div>
          <p className="mt-1 text-xs text-[#88958D]">Booking ID: EV-{booking.id} · {booking.area}, {booking.city}</p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-[#9FAAA3]"><CalendarDays size={14} />{booking.booking_date}<span className="px-1 text-[#536158]">·</span><Clock3 size={14} />{booking.time_slot}</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-y border-line py-4 sm:grid-cols-4">
        <Value label="Vehicle" value={booking.vehicle} />
        <Value label="Estimated energy" value={`${booking.estimated_kwh} kWh`} />
        <Value label="Estimated cost" value={`PKR ${booking.estimated_cost.toLocaleString()}`} />
        <Value label="Requested" value={new Date(booking.created_at).toLocaleDateString()} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={onOpen} className="secondary-button py-2 text-xs">{booking.status === "Accepted" ? "View Charger & Details" : "View Booking"}</button>
        {host && booking.status === "Pending" && <>
          <button disabled={busy} onClick={() => onUpdate("Accepted")} className="primary-button py-2 text-xs"><Check size={14} />Accept</button>
          <button disabled={busy} onClick={() => onUpdate("Rejected")} className="secondary-button py-2 text-xs text-red-300"><X size={14} />Reject</button>
        </>}
        {host && booking.status === "Accepted" && <button disabled={busy} onClick={() => onUpdate("Completed")} className="primary-button py-2 text-xs"><Check size={14} />Mark completed</button>}
        {!host && ["Pending", "Accepted"].includes(booking.status) && <button disabled={busy} onClick={() => onUpdate("Cancelled")} className="secondary-button py-2 text-xs text-[#A9B4AC]">Cancel Request</button>}
      </div>
    </article>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[10px] text-[#829087]">{label}</p><p className="mt-1 truncate text-sm font-medium">{value}</p></div>;
}
