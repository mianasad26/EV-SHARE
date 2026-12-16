"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BatteryCharging, CalendarDays, CheckCircle2, Clock3, LocateFixed, Search, X } from "lucide-react";
import BookingCard from "@/components/BookingCard";
import BookingModal from "@/components/BookingModal";
import ChargerCard from "@/components/ChargerCard";
import DashboardFrame from "@/components/DashboardFrame";
import DashboardDataSkeletons from "@/components/DashboardDataSkeletons";
import EvRoutePlanner, { EvPlannedRoute, RouteSummary } from "@/components/EvRoutePlanner";
import GrokChatWidget from "@/components/GrokChatWidget";
import LocationFilters from "@/components/LocationFilters";
import { DashboardTab } from "@/components/Sidebar";
import { useBookingNotifications } from "@/lib/bookingNotifications";
import { api, Booking, Charger, clearSession, User } from "@/lib/api";
import { Coordinates, distanceKm, drivingDistanceKm } from "@/lib/geo";
import { cityCoordinates } from "@/lib/locations";
import { PUBLIC_CHARGERS } from "@/data/pakistanEvData";

const ChargerMap = dynamic(() => import("@/components/ChargerMap"), {
  ssr: false,
  loading: () => <div className="panel flex h-[380px] items-center justify-center text-sm text-[#8C9991] sm:h-[520px]">Loading Pakistan map...</div>
});

const CONNECTORS = ["Type 2", "CCS2", "GB/T", "Type 1"];

export default function CustomerDashboardView({ user }: { user: User }) {
  const [tab, setTab] = useState<DashboardTab>("Home");
  const [chargers, setChargers] = useState<Charger[]>([]);
  const [chargerTypeFilter, setChargerTypeFilter] = useState<"all" | "public" | "home">("all");
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [city, setCity] = useState("");
  const [zone, setZone] = useState("");
  const [connector, setConnector] = useState("");
  const [keyword, setKeyword] = useState("");
  const [maxPrice, setMaxPrice] = useState(150);
  const [maxDistance, setMaxDistance] = useState(100);
  const [driverLocation, setDriverLocation] = useState<Coordinates | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "loading" | "ready" | "denied" | "error">("idle");
  const [rangeKm, setRangeKm] = useState<number | null>(null);
  const [rangeInput, setRangeInput] = useState("15");
  const [navigationTarget, setNavigationTarget] = useState<Charger | null>(null);
  const [plannedRoute, setPlannedRoute] = useState<EvPlannedRoute | null>(null);
  const [mapFocusRequest, setMapFocusRequest] = useState<{ chargerId: number; sequence: number } | null>(null);
  const mapFocusSequence = useRef(0);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedCharger, setSelectedCharger] = useState<Charger | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.chargers({ city: city || undefined, zone: zone || undefined }),
      api.bookings()
    ]).then(([chargerData, bookingData]) => {
      if (!active) return;
      setChargers(chargerData.map((charger) => ({ ...charger, listingType: "home" as const })));
      setBookings(bookingData);
      setError("");
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : "Unable to load charger data.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [city, zone]);

  const allChargers = useMemo(
    () => [...PUBLIC_CHARGERS, ...chargers],
    [chargers]
  );

  const liveNotifications = useBookingNotifications({
    role: "Customer",
    userId: user.id,
    enabled: !loading,
    initialBookings: bookings,
    onBookings: setBookings,
    onError: setError
  });

  const filteredChargers = useMemo(() => {
    const selectedCityCenter = cityCoordinates(city);
    return allChargers.filter((charger) => {
      const matchesListingType = chargerTypeFilter === "all" || charger.listingType === chargerTypeFilter;
      const matchesCity = !city || charger.city.toLowerCase() === city.toLowerCase();
      const matchesZone = !zone || charger.zone.toLowerCase() === zone.toLowerCase();
      const matchesConnector = !connector || charger.connector_type === connector;
      const matchesKeyword = !keyword || `${charger.title} ${charger.city} ${charger.zone}`.toLowerCase().includes(keyword.toLowerCase());
      const matchesPrice = charger.price_per_kwh <= maxPrice;
      const matchesCityDistance = !city || !selectedCityCenter
        || distanceKm(selectedCityCenter, [charger.latitude, charger.longitude]) <= maxDistance;
      const matchesRange = !driverLocation || rangeKm === null
        || drivingDistanceKm(driverLocation, [charger.latitude, charger.longitude]) <= rangeKm;
      return matchesListingType && matchesCity && matchesZone && matchesConnector && matchesKeyword && matchesPrice && matchesCityDistance && matchesRange;
    }).sort((left, right) => driverLocation
      ? drivingDistanceKm(driverLocation, [left.latitude, left.longitude]) - drivingDistanceKm(driverLocation, [right.latitude, right.longitude])
      : 0);
  }, [allChargers, city, zone, connector, keyword, maxPrice, maxDistance, driverLocation, rangeKm, chargerTypeFilter]);

  const hasChargersBeyondRangeOrRate = useMemo(() => {
    const selectedCityCenter = cityCoordinates(city);
    return allChargers.some((charger) => {
      const matchesListingType = chargerTypeFilter === "all" || charger.listingType === chargerTypeFilter;
      const matchesCity = !city || charger.city.toLowerCase() === city.toLowerCase();
      const matchesZone = !zone || charger.zone.toLowerCase() === zone.toLowerCase();
      const matchesConnector = !connector || charger.connector_type === connector;
      const matchesKeyword = !keyword || `${charger.title} ${charger.city} ${charger.zone}`.toLowerCase().includes(keyword.toLowerCase());
      const matchesCityDistance = !city || !selectedCityCenter
        || distanceKm(selectedCityCenter, [charger.latitude, charger.longitude]) <= maxDistance;
      return matchesListingType && matchesCity && matchesZone && matchesConnector && matchesKeyword && matchesCityDistance;
    });
  }, [allChargers, city, zone, connector, keyword, maxDistance, chargerTypeFilter]);
  const showRangeRateReset = !loading
    && filteredChargers.length === 0
    && chargers.length > 0
    && hasChargersBeyondRangeOrRate
    && (rangeKm !== null || maxPrice < 200);

  function navigate(nextTab: DashboardTab) {
    setTab(nextTab);
    setNotice("");
  }

  const locateMe = useCallback(() => {
    setError("");
    if (!navigator.geolocation) {
      setLocationStatus("error");
      setError("Location is not supported by this browser. You can still search chargers or navigate to their map pins.");
      return;
    }
    setLocationStatus("loading");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDriverLocation([coords.latitude, coords.longitude]);
        setLocationStatus("ready");
        setError("");
      },
      (reason) => {
        const denied = reason.code === reason.PERMISSION_DENIED;
        setLocationStatus(denied ? "denied" : "error");
        setError(denied
          ? "Location permission was denied. Allow location access in your browser settings to see distances and range filtering."
          : "We couldn't determine your location. Check your device location settings and try again.");
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 }
    );
  }, []);

  function resetRangeAndRateFilters() {
    setRangeKm(null);
    setRangeInput("15");
    setMaxPrice(200);
  }

  const navigateToCharger = useCallback((charger: Charger) => {
    setNavigationTarget(charger);
    setPlannedRoute(null);
    setTab("Find Chargers");
    if (!driverLocation) {
      setNotice("Allow location access to draw the in-app route from your current position. Turn-by-turn directions are also available from the station popup.");
      locateMe();
    }
  }, [driverLocation, locateMe]);

  const openGoogleMaps = useCallback((charger: Charger) => {
    const directions = new URLSearchParams({
      api: "1",
      destination: `${charger.latitude},${charger.longitude}`,
      travelmode: "driving"
    });
    if (driverLocation) directions.set("origin", `${driverLocation[0]},${driverLocation[1]}`);
    window.open(`https://www.google.com/maps/dir/?${directions.toString()}`, "_blank", "noopener,noreferrer");
  }, [driverLocation]);

  const focusChargerOnMap = useCallback((charger: Charger) => {
    mapFocusSequence.current += 1;
    setMapFocusRequest({ chargerId: charger.id, sequence: mapFocusSequence.current });
    setNavigationTarget(null);
    setPlannedRoute(null);
    setTab("Find Chargers");
  }, []);

  function logout() {
    setLoggingOut(true);
    clearSession();
    window.location.replace("/login");
  }

  async function updateBooking(booking: Booking, status: Booking["status"]) {
    setBusyId(booking.id);
    setError("");
    try {
      const result = await api.updateBooking(booking.id, status);
      setBookings((current) => current.map((item) => item.id === result.id ? result : item));
      setSelectedBooking((current) => current?.id === result.id ? result : current);
      setNotice(status === "Cancelled" ? "Booking request cancelled." : `Booking ${status.toLowerCase()}.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this booking.");
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = bookings.filter((booking) => booking.status === "Pending").length;
  const acceptedCount = bookings.filter((booking) => booking.status === "Accepted").length;
  const completedCount = bookings.filter((booking) => booking.status === "Completed").length;
  const upcoming = bookings.filter((booking) => ["Pending", "Accepted"].includes(booking.status));
  const mapChargers = useMemo(() => {
    if (!plannedRoute) return filteredChargers;
    const visibleIds = new Set(filteredChargers.map((charger) => charger.id));
    return [
      ...filteredChargers,
      ...plannedRoute.stops.map((stop) => stop.charger).filter((charger) => !visibleIds.has(charger.id))
    ];
  }, [filteredChargers, plannedRoute]);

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
        {tab === "Home" && (
          <section className="space-y-8">
            <header className="relative overflow-hidden rounded-3xl border border-[#26372D] bg-[radial-gradient(ellipse_at_85%_10%,rgba(34,197,94,.20),transparent_35%),linear-gradient(115deg,#121A15,#0D1510)] px-6 py-9 sm:px-10 sm:py-12">
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-lime/20 bg-lime/10 px-3 py-1.5 text-[11px] font-semibold text-lime">THE NEIGHBOURHOOD CHARGING NETWORK</p>
              <h1 className="relative z-10 max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl xl:text-[42px]">Charge your EV at verified neighbor homes across Pakistan.</h1>
              <p className="mt-4 max-w-xl text-sm leading-6 text-[#AAB6AE]">Get EV Share connects you with trusted home chargers, transparent PKR rates, and convenient stops along your route.</p>
              <button onClick={() => navigate("Find Chargers")} className="primary-button mt-6">Find a charger <Search size={16} /></button>
              <BatteryCharging className="pointer-events-none absolute -right-4 bottom-[-50px] hidden text-lime/[.08] lg:block" size={310} strokeWidth={0.75} />
            </header>

            <section>
              <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-bold tracking-[.15em] text-lime">YOUR CHARGING ACTIVITY</p><h2 className="mt-1 text-xl font-bold">Driver booking summary</h2></div><button onClick={() => navigate("My Bookings")} className="text-sm font-semibold text-lime">View bookings</button></div>
              {loading
                ? <DashboardDataSkeletons count={3} className="grid gap-3 sm:grid-cols-3" />
                : <div className="grid gap-3 sm:grid-cols-3">
                    <Summary icon={Clock3} label="Awaiting host" value={pendingCount} />
                    <Summary icon={CheckCircle2} label="Accepted sessions" value={acceptedCount} />
                    <Summary icon={CalendarDays} label="Completed charges" value={completedCount} />
                  </div>}
            </section>

            <section>
              <div className="mb-4"><p className="text-xs font-bold tracking-[.15em] text-lime">SEARCH ALL PAKISTAN</p><h2 className="mt-1 text-xl font-bold">Find your next charge</h2></div>
              <div className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
                <LocationFilters city={city} zone={zone} onCityChange={(value) => { setCity(value); setZone(""); }} onZoneChange={setZone} />
                <label className="text-xs font-medium text-[#A7B2AB]">Connector type<select className="field mt-2 py-2.5" value={connector} onChange={(event) => setConnector(event.target.value)}><option value="">Any connector</option>{CONNECTORS.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="text-xs font-medium text-[#A7B2AB]">Search keyword<span className="relative mt-2 block"><Search size={16} className="absolute left-3 top-3 text-[#738078]" /><input className="field py-2.5 pl-9" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="City, zone, charger" /></span></label>
              </div>
            </section>
            <section>
              <div className="mb-4 flex items-end justify-between"><div><p className="text-xs font-bold tracking-[.15em] text-lime">NEARBY & READY</p><h2 className="mt-1 text-xl font-bold">Available chargers</h2></div><span className="text-xs text-[#829087]">{filteredChargers.length} available</span></div>
              {loading
                ? <DashboardDataSkeletons count={3} />
                : filteredChargers.length
                  ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filteredChargers.slice(0, 3).map((charger) => <ChargerCard key={charger.id} charger={charger} onBook={setSelectedCharger} onNavigate={navigateToCharger} onGoogleMaps={openGoogleMaps} onFocusOnMap={focusChargerOnMap} distanceKm={driverLocation ? drivingDistanceKm(driverLocation, [charger.latitude, charger.longitude]) : undefined} />)}</div>
                  : <EmptyState title="No chargers match these filters" text="Select another city or adjust your search." />}
            </section>
            {(loading || upcoming.length > 0) && <section><h2 className="mb-4 text-lg font-bold">Upcoming requests</h2>{loading ? <DashboardDataSkeletons count={2} className="grid gap-3" /> : <div className="space-y-3">{upcoming.slice(0, 2).map((booking) => <BookingCard key={booking.id} booking={booking} host={false} busy={false} onOpen={() => setSelectedBooking(booking)} onUpdate={(status) => updateBooking(booking, status)} />)}</div>}</section>}
          </section>
        )}

        {tab === "Find Chargers" && (
          <section>
            <Heading eyebrow="DISCOVER YOUR NEXT CHARGE" title="Find chargers across Pakistan" description="Explore public drive-in stations and host-listed home chargers. Home charger pins are approximate; exact addresses remain private until a booking is accepted." />
            <EvRoutePlanner
              chargers={allChargers}
              userLocation={driverLocation}
              onRequestLocation={locateMe}
              onPlan={(route) => {
                setPlannedRoute(route);
                setNavigationTarget(null);
                setNotice("");
              }}
            />
            {plannedRoute && <RouteSummary route={plannedRoute} />}
            <p className="mb-5 rounded-xl border border-amber-300/20 bg-amber-300/[.04] px-4 py-3 text-xs leading-5 text-amber-100/90">
              Public station points and sample tariffs are location references, not live operator confirmations. Verify the charger is installed, open, compatible, and accepting direct drive-ins before setting out.
            </p>
            <div className="panel mb-5 grid gap-5 p-5 md:grid-cols-2 xl:grid-cols-3">
              <LocationFilters city={city} zone={zone} onCityChange={(value) => { setCity(value); setZone(""); }} onZoneChange={setZone} />
              <label className="text-xs font-medium text-[#AAB6AE]">Connector type<select className="field mt-2 py-2.5" value={connector} onChange={(event) => setConnector(event.target.value)}><option value="">Any connector</option>{CONNECTORS.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label className="text-xs font-medium text-[#AAB6AE]">Search keyword<input className="field mt-2 py-2.5" value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="City, zone, charger" /></label>
              <label className="text-xs font-medium text-[#AAB6AE]">Max rate <span className="text-lime">PKR {maxPrice}/kWh</span><input className="mt-3 block w-full accent-lime" type="range" min="40" max="200" step="2" value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} /></label>
              {city && <label className="text-xs font-medium text-[#AAB6AE]">Distance from {city} center <span className="text-lime">{maxDistance} km</span><input className="mt-3 block w-full accent-lime" type="range" min="2" max="100" value={maxDistance} onChange={(event) => setMaxDistance(Number(event.target.value))} /></label>}
              <div className="space-y-3">
                <button type="button" className="secondary-button w-full justify-center border-sky-500/30 text-sky-300 hover:border-sky-400/60 hover:text-sky-200" onClick={locateMe} disabled={locationStatus === "loading"}>
                  <LocateFixed size={15} />{locationStatus === "loading" ? "Locating…" : locationStatus === "ready" ? "Update Location" : "Locate Me"}
                </button>
                {locationStatus === "ready" && <p className="text-[11px] text-sky-300">GPS active · distances shown from your location</p>}
                <div className="block text-xs font-medium text-[#AAB6AE]">
                  <span>EV Max Range</span>
                  <select className="field mt-2 py-2.5" aria-label="EV Max Range" value={rangeKm === null ? "all" : "limited"} onChange={(event) => {
                    if (event.target.value === "all") {
                      setRangeKm(null);
                    } else {
                      setRangeKm(15);
                      setRangeInput("15");
                    }
                  }}>
                    <option value="all">All Distances</option>
                    <option value="limited">Set range limit</option>
                  </select>
                  {rangeKm !== null && (
                    <div className="mt-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-lime">{rangeKm} km max</span>
                        <label className="inline-flex items-center gap-2 text-[#AAB6AE]">
                          <span className="sr-only">Enter maximum EV driving range in kilometers</span>
                          <input
                            className="w-20 rounded-lg border border-line bg-[#0B100E] px-2 py-1 text-right text-xs text-white outline-none focus:border-lime"
                            type="number"
                            min={1}
                            max={150}
                            aria-label="EV Max Range in kilometers"
                            value={rangeInput}
                            onChange={(event) => {
                              const value = event.target.value;
                              setRangeInput(value);
                              if (value !== "" && Number.isFinite(Number(value))) {
                                const nextRange = Math.max(1, Math.min(150, Number(value)));
                                setRangeKm(nextRange);
                                if (Number(value) !== nextRange) setRangeInput(String(nextRange));
                              }
                            }}
                          />
                          km
                        </label>
                      </div>
                      <input
                        className="mt-2 block w-full accent-lime"
                        type="range"
                        min={1}
                        max={150}
                        step={1}
                        aria-label="EV Max Range slider"
                        value={rangeKm}
                        onChange={(event) => {
                          const nextRange = Number(event.target.value);
                          setRangeKm(nextRange);
                          setRangeInput(String(nextRange));
                        }}
                      />
                    </div>
                  )}
                </div>
                {rangeKm !== null && !driverLocation && <p className="text-[11px] text-amber-300">Locate Me to filter chargers by EV range.</p>}
              </div>
            </div>
            {showRangeRateReset && (
              <div role="status" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
                <p className="text-sm leading-6 text-amber-100">No chargers within your current range/rate filter ({chargers.length} total chargers available) — Reset Filters</p>
                <button type="button" className="secondary-button shrink-0 border-amber-300/30 text-amber-100 hover:border-amber-200/60" onClick={resetRangeAndRateFilters}>Reset Filters</button>
              </div>
            )}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-[#AAB6AE]"><span className="font-semibold text-white">{filteredChargers.length}</span> chargers {city ? `in ${city}` : "across Pakistan"}</p>
              <div className="flex flex-wrap gap-2" aria-label="Filter charger listing types">
                {([
                  ["all", "All Chargers"],
                  ["public", "Public Stations"],
                  ["home", "Home Chargers"]
                ] as const).map(([value, label]) => (
                  <button key={value} type="button" aria-pressed={chargerTypeFilter === value} onClick={() => setChargerTypeFilter(value)}
                    className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${chargerTypeFilter === value ? "border-lime/40 bg-lime/10 text-lime" : "border-line text-[#9BA79F] hover:border-[#526158]"}`}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="w-full text-[11px] text-[#839087]">Public pins are exact site references · home pins use a 450 m privacy radius</p>
            </div>
            <ChargerMap
              chargers={mapChargers}
              city={city}
              zone={zone}
              onBook={setSelectedCharger}
              onNavigate={navigateToCharger}
              userLocation={driverLocation}
              rangeKm={driverLocation ? rangeKm : null}
              navigationTarget={navigationTarget}
              plannedRoute={plannedRoute}
              focusRequest={mapFocusRequest}
              onUserLocationChange={setDriverLocation}
            />
            {loading
              ? <div className="mt-7"><DashboardDataSkeletons count={3} /></div>
              : <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filteredChargers.map((charger) => <ChargerCard key={charger.id} charger={charger} onBook={setSelectedCharger} onNavigate={navigateToCharger} onGoogleMaps={openGoogleMaps} onFocusOnMap={focusChargerOnMap} distanceKm={driverLocation ? drivingDistanceKm(driverLocation, [charger.latitude, charger.longitude]) : undefined} />)}</div>}
            {!loading && !filteredChargers.length && !showRangeRateReset && <EmptyState title="No chargers match these filters" text="Try clearing the zone or selecting another city." />}
          </section>
        )}

        {tab === "My Bookings" && (
          <section>
            <Heading eyebrow="YOUR CHARGING ACTIVITY" title="My bookings" description="Track your booking requests and see private arrival details for accepted sessions." />
            {loading
              ? <DashboardDataSkeletons count={2} className="grid gap-4" />
              : bookings.length
                ? <div className="space-y-4">{bookings.map((booking) => <BookingCard key={booking.id} booking={booking} host={false} busy={busyId === booking.id} onOpen={() => setSelectedBooking(booking)} onUpdate={(status) => updateBooking(booking, status)} />)}</div>
                : <EmptyState title="No bookings yet" text="Choose a city and find a home charger to get started." action="Find chargers" onAction={() => navigate("Find Chargers")} />}
          </section>
        )}

        {tab === "Profile" && <Profile user={user} />}
      </DashboardFrame>

      {selectedCharger && <BookingModal charger={selectedCharger} onClose={() => setSelectedCharger(null)} onBooked={(booking) => { liveNotifications.trackBooking(booking); setBookings((current) => [booking, ...current]); setNotice("Booking request sent. Your host will review it shortly."); }} />}
      {selectedBooking && <BookingModal booking={selectedBooking} onClose={() => setSelectedBooking(null)} />}
      <GrokChatWidget />
    </>
  );
}

function Summary({ icon: Icon, label, value }: { icon: typeof Clock3; label: string; value: number }) {
  return <div className="panel flex items-center gap-3 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime/10 text-lime"><Icon size={18} /></div><div><p className="text-xs text-[#829087]">{label}</p><p className="mt-1 text-base font-bold">{value}</p></div></div>;
}

function Heading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-7"><p className="text-[10px] font-bold tracking-[.2em] text-lime">{eyebrow}</p><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#93A097]">{description}</p></div>;
}

function EmptyState({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
  return <div className="panel flex flex-col items-center px-6 py-12 text-center"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime/10 text-lime"><BatteryCharging size={23} /></div><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-[#8F9C94]">{text}</p>{action && onAction && <button className="primary-button mt-5" onClick={onAction}>{action}</button>}</div>;
}

function Profile({ user }: { user: User }) {
  return (
    <section className="max-w-3xl">
      <Heading eyebrow="YOUR ACCOUNT" title="Profile & preferences" description="Your EV Share driver account." />
      <div className="panel flex flex-col gap-5 p-6 sm:flex-row sm:items-center"><div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-lime/10 text-2xl font-bold text-lime">{user.name[0].toUpperCase()}</div><div><h2 className="text-lg font-bold">{user.name}</h2><p className="mt-1 text-sm text-[#93A097]">{user.email}</p><span className="mt-3 inline-flex rounded-full bg-lime/10 px-3 py-1 text-xs font-semibold text-lime">EV Driver</span></div></div>
      <div className="panel mt-5 p-5"><h3 className="font-semibold">Privacy promise</h3><p className="mt-2 text-sm leading-6 text-[#9BA79F]">Map pins show only approximate neighbourhood locations. Exact street addresses and host arrival instructions are made available only for an accepted booking.</p></div>
    </section>
  );
}

function Notice({ kind, text, onClose }: { kind: "error" | "success"; text: string; onClose: () => void }) {
  return <div role={kind === "error" ? "alert" : "status"} className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${kind === "error" ? "border-red-900/70 bg-red-950/30 text-red-200" : "border-lime/25 bg-lime/5 text-lime"}`}><span>{text}</span><button aria-label="Dismiss message" onClick={onClose}><X size={16} /></button></div>;
}

