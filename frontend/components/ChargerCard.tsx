"use client";

import Image from "next/image";
import { BatteryCharging, Clock3, MapPin, Navigation, Star } from "lucide-react";
import { Charger } from "@/lib/api";

export default function ChargerCard({
  charger,
  onBook,
  canBook = true,
  distanceKm,
  onNavigate,
  onFocusOnMap
}: {
  charger: Charger;
  onBook: (charger: Charger) => void;
  canBook?: boolean;
  distanceKm?: number;
  onNavigate?: (charger: Charger) => void;
  onGoogleMaps?: (charger: Charger) => void;
  onFocusOnMap?: (charger: Charger) => void;
}) {
  const isPublic = charger.listingType === "public";
  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${charger.latitude},${charger.longitude}&travelmode=driving`;

  return (
    <article
      className={`panel group flex flex-col p-5 transition hover:border-lime/35 ${onFocusOnMap ? "cursor-pointer" : ""}`}
      onClick={onFocusOnMap ? (event) => {
        if (event.target instanceof Element && event.target.closest("button, a, input")) return;
        onFocusOnMap(charger);
      } : undefined}
    >
      {charger.photos.length > 0 && (
        <div className="relative mb-4 aspect-[16/9] overflow-hidden rounded-xl border border-line">
          <Image
            src={charger.photos[0]}
            alt={`${charger.title} charger setup`}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 33vw"
            className="object-cover"
          />
          <span className="absolute bottom-2 left-2 rounded-full border border-lime/40 bg-[#0A0B0A]/90 px-2.5 py-1 text-[10px] font-bold !text-[#D4F936]">Photo Verified</span>
        </div>
      )}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-lime/10 text-lime"><BatteryCharging size={21} /></div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${charger.is_available ? "bg-lime/10 text-lime" : "bg-amber-400/10 text-amber-300"}`}>{charger.is_available ? "Available" : "Paused"}</span>
      </div>
      <h3 className="text-base font-semibold leading-snug">{charger.title}</h3>
      <span className={`mt-2 inline-flex w-fit rounded-full border px-2.5 py-1 text-[10px] font-bold ${isPublic ? "border-sky-300/25 bg-sky-400/10 text-sky-200" : "border-lime/30 bg-lime/10 text-lime"}`}>
        {isPublic ? "Public Station • Direct Charge" : "Home Charger • Host Verified"}
      </span>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#94A19A]"><MapPin size={13} />{charger.zone}, {charger.city}</p>
      {distanceKm !== undefined && <p className="mt-1 text-xs font-semibold text-lime">{distanceKm.toFixed(1)} km away</p>}
      {onFocusOnMap && <p className="mt-1 text-[10px] text-[#829087]">Select this card to show its pin on the map</p>}
      <div className="mt-5 grid grid-cols-2 gap-3 border-y border-line py-4">
        <div><p className="text-[11px] text-[#849188]">Rate</p><p className="mt-1 text-sm font-bold text-lime">PKR {charger.price_per_kwh}<span className="font-normal text-[#8C9991]"> / kWh</span></p></div>
        <div><p className="text-[11px] text-[#849188]">Power · plug</p><p className="mt-1 text-sm font-semibold"><span className="text-lime">{charger.power_kw} kW</span> · {charger.connector_type}</p></div>
        <div className="col-span-2 flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-[#A8B3AC]"><Clock3 size={13} className="shrink-0" />{charger.availability}</p>
          <p className="flex shrink-0 items-center gap-1 text-xs"><Star size={13} className="fill-amber-400 text-amber-400" />{charger.rating.toFixed(1)} <span className="text-[#829087]">({charger.reviews})</span></p>
        </div>
      </div>
      <div className={`relative z-20 mt-4 grid gap-2 ${isPublic ? "grid-cols-2" : "grid-cols-1"}`}>
        {isPublic ? (
          <>
            <button
              type="button"
              className="secondary-button relative z-20 pointer-events-auto cursor-pointer touch-manipulation justify-center border-line text-white hover:border-lime/40 hover:text-lime"
              onClick={(event) => {
                event.stopPropagation();
                (onFocusOnMap ?? onNavigate)?.(charger);
              }}
            >
              <MapPin size={14} />
              View on Map
            </button>
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-20 pointer-events-auto cursor-pointer touch-manipulation inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4F936] px-4 py-2.5 text-sm font-bold text-[#0A0B0A] transition hover:bg-[#B8E600]"
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              <Navigation size={14} />
              Google Maps
            </a>
          </>
        ) : (
          <button
            type="button"
            className="secondary-button relative z-20 pointer-events-auto cursor-pointer touch-manipulation justify-center border-lime/30 bg-lime/10 text-lime hover:border-lime/60 hover:bg-[#D4F936] hover:text-[#0A0B0A] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!canBook}
            onClick={(e) => {
              e.stopPropagation();
              onBook(charger);
            }}
          >
            {canBook ? "Request Booking" : "For customer bookings"}
          </button>
        )}
      </div>
    </article>
  );
}
