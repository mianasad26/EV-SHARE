"use client";

import { BatteryCharging, Clock3, MapPin, Star } from "lucide-react";
import { Charger } from "@/lib/api";

export default function ChargerCard({ charger, onBook, canBook = true }: { charger: Charger; onBook: (charger: Charger) => void; canBook?: boolean }) {
  return (
    <article className="panel group flex flex-col p-5 transition hover:border-[#31483A]">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/10 text-lime"><BatteryCharging size={21} /></div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${charger.is_available ? "bg-lime/10 text-lime" : "bg-amber-400/10 text-amber-300"}`}>{charger.is_available ? "Available" : "Paused"}</span>
      </div>
      <h3 className="text-base font-semibold leading-snug">{charger.title}</h3>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#94A19A]"><MapPin size={13} />{charger.zone}, {charger.city}</p>
      <div className="mt-5 grid grid-cols-2 gap-3 border-y border-line py-4">
        <div><p className="text-[11px] text-[#849188]">Rate</p><p className="mt-1 text-sm font-bold text-lime">PKR {charger.price_per_kwh}<span className="font-normal text-[#8C9991]"> / kWh</span></p></div>
        <div><p className="text-[11px] text-[#849188]">Power · plug</p><p className="mt-1 text-sm font-semibold">{charger.power_kw} kW · {charger.connector_type}</p></div>
        <div className="col-span-2 flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-[#A8B3AC]"><Clock3 size={13} className="shrink-0" />{charger.availability}</p>
          <p className="flex shrink-0 items-center gap-1 text-xs"><Star size={13} className="fill-amber-400 text-amber-400" />{charger.rating.toFixed(1)} <span className="text-[#829087]">({charger.reviews})</span></p>
        </div>
      </div>
      <button className="secondary-button mt-4 w-full justify-center group-hover:border-lime/30 group-hover:text-lime disabled:cursor-not-allowed disabled:opacity-60" disabled={!canBook} onClick={() => onBook(charger)}>{canBook ? "View Details & Book" : "For customer bookings"}</button>
    </article>
  );
}
