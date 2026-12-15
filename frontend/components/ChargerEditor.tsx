"use client";

import Image from "next/image";
import { FormEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, MapPin, Plus, X } from "lucide-react";
import { Charger } from "@/lib/api";
import { PAKISTANI_CITIES, cityCoordinates, zonesForCity, zoneCoordinates } from "@/lib/locations";
import ChargerLocationPicker from "@/components/ChargerLocationPicker";

const CONNECTORS = ["Type 2", "CCS2", "GB/T", "Type 1"];
const MAX_COMPRESSED_PHOTO_BYTES = 150_000;

export default function ChargerEditor({
  charger,
  compact = false,
  onSave
}: {
  charger?: Charger | null;
  compact?: boolean;
  onSave: (event: FormEvent<HTMLFormElement>, photos: string[]) => Promise<boolean>;
}) {
  const initialCity = charger?.city || "Lahore";
  const initialZone = charger?.zone || zonesForCity(initialCity)[0];
  const initialCoordinates = zoneCoordinates(initialCity, initialZone) ?? cityCoordinates(initialCity) ?? [31.5204, 74.3587];
  const [city, setCity] = useState(initialCity);
  const [zone, setZone] = useState(initialZone);
  const [latitude, setLatitude] = useState(charger?.latitude ?? initialCoordinates[0]);
  const [longitude, setLongitude] = useState(charger?.longitude ?? initialCoordinates[1]);
  const [pinStatus, setPinStatus] = useState<"gps" | "manual">("manual");
  const [step, setStep] = useState(1);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const listId = `zones-${charger?.id ?? (compact ? "quick" : "new")}`;
  const photoInputId = `charger-photos-${charger?.id ?? (compact ? "quick" : "new")}`;
  const isNewCharger = !charger;

  function chooseCity(nextCity: string) {
    const nextZone = zonesForCity(nextCity)[0] || "";
    const center = zoneCoordinates(nextCity, nextZone) ?? cityCoordinates(nextCity) ?? initialCoordinates;
    setCity(nextCity);
    setZone(nextZone);
    setLatitude(center[0]);
    setLongitude(center[1]);
    setPinStatus("manual");
  }

  function chooseZone(nextZone: string) {
    setZone(nextZone);
    const coordinates = zoneCoordinates(city, nextZone);
    if (coordinates) {
      setLatitude(coordinates[0]);
      setLongitude(coordinates[1]);
      setPinStatus("manual");
    }
  }

  async function compressPhoto(file: File): Promise<string> {
    if (!file.type.startsWith("image/")) throw new Error("Choose an image file for charger verification.");
    if (file.size > 20_000_000) throw new Error("Choose a photo smaller than 20 MB.");
    const bitmap = await createImageBitmap(file);
    const maxDimension = 1024;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    let width = Math.max(1, Math.round(bitmap.width * scale));
    let height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      throw new Error("Your browser could not prepare this photo.");
    }
    let compressed: Blob | null = null;
    try {
      while (true) {
        canvas.width = width;
        canvas.height = height;
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, width, height);
        compressed = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
        if (!compressed || compressed.type !== "image/jpeg") {
          throw new Error("Your browser could not compress this photo as JPEG.");
        }
        if (compressed.size <= MAX_COMPRESSED_PHOTO_BYTES) break;

        const currentDimension = Math.max(width, height);
        if (currentDimension <= 256) {
          throw new Error("This photo could not be compressed under 150 KB. Choose a smaller image.");
        }
        const nextDimension = Math.max(256, Math.floor(currentDimension * 0.85));
        const resizeScale = nextDimension / currentDimension;
        width = Math.max(1, Math.round(width * resizeScale));
        height = Math.max(1, Math.round(height * resizeScale));
      }
    } finally {
      bitmap.close();
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read the compressed photo."));
      reader.onerror = () => reject(new Error("Could not read the compressed photo."));
      reader.readAsDataURL(compressed);
    });
  }

  async function selectPhotos(files: FileList | null) {
    if (!files || files.length === 0 || isSubmittingRef.current) return;
    const selected = Array.from(files);
    const remainingSlots = 2 - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError("Remove a photo before adding another.");
      return;
    }
    const selectedForUpload = selected.slice(0, remainingSlots);
    setPhotoError(selected.length > remainingSlots ? "A charger can have up to two photos; extra selections were ignored." : "");
    setCompressing(true);
    try {
      const newPhotos = await Promise.all(selectedForUpload.map(compressPhoto));
      setPhotos((current) => [...current, ...newPhotos].slice(0, 2));
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : "Could not process these photos.");
    } finally {
      setCompressing(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmittingRef.current) return;
    if (isNewCharger && step === 1) {
      setStep(2);
      return;
    }
    if (isNewCharger && photos.length === 0) {
      setPhotoError("Upload at least one photo of your charger and parking setup.");
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const saved = await onSave(event, photos);
      if (!saved) {
        isSubmittingRef.current = false;
        setIsSubmitting(false);
      }
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : "Could not publish this charger.");
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  const inputColumns = compact ? "md:grid-cols-2" : "md:grid-cols-2 xl:grid-cols-3";
  return (
    <form className="panel p-5 sm:p-6" onSubmit={submit}>
      <div className="mb-5">
        <p className="text-[10px] font-bold tracking-[.19em] text-lime">{charger ? "EDIT LISTING" : "HOST A HOME CHARGER"}</p>
        <h2 className="mt-1 text-lg font-bold">{charger ? charger.title : "Add a charger anywhere in Pakistan"}</h2>
        <p className="mt-1 text-sm text-[#89968E]">Public map pins are approximate. Private address and arrival details are shared after acceptance.</p>
        {isNewCharger && (
          <div className="mt-4 flex items-center gap-2 text-xs">
            {[1, 2].map((number) => (
              <span key={number} className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${step === number ? "border-lime/40 bg-lime/10 text-lime" : "border-line text-[#829087]"}`}>
                {step > number ? <Check size={13} /> : number} {number === 1 ? "Charger details" : "Photo verification"}
              </span>
            ))}
          </div>
        )}
      </div>

      <fieldset hidden={isNewCharger && step !== 1}>
        <div className={`grid gap-4 ${inputColumns}`}>
          <Field label="Listing name" name="title" defaultValue={charger?.title} placeholder="e.g. F-7 Neighbour Chargepoint" required />
          <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">City
            <select className="field" name="city" value={city} onChange={(event) => chooseCity(event.target.value)}>{PAKISTANI_CITIES.map((name) => <option key={name}>{name}</option>)}</select>
          </label>
          <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">Area / Zone
            <input className="field" name="zone" list={listId} value={zone} onChange={(event) => chooseZone(event.target.value)} required placeholder="Select or enter a zone" />
            <datalist id={listId}>{zonesForCity(city).map((name) => <option key={name} value={name} />)}</datalist>
            <input type="hidden" name="area" value={zone} />
          </label>
          <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">Connector type
            <select className="field" name="connector_type" defaultValue={charger?.connector_type || "Type 2"}>{CONNECTORS.map((connector) => <option key={connector}>{connector}</option>)}</select>
          </label>
          <Field label="Power (kW)" name="power_kw" type="number" defaultValue={charger?.power_kw ?? 11} required />
          <Field label="Rate (PKR / kWh)" name="price_per_kwh" type="number" defaultValue={charger?.price_per_kwh ?? 65} required />
          <Field label="Availability hours" name="availability" defaultValue={charger?.availability || "Daily · 8 AM – 10 PM"} required />
          <div className="space-y-2 text-xs font-medium text-[#A8B4AC] md:col-span-2 xl:col-span-3">
            <p className="font-semibold">Pin on Map</p>
            <p className="font-normal text-[#829087]">Use the city and area search above, then click the charger’s spot, drag the pin, or select your GPS location. Confirm the coordinates before publishing.</p>
            <ChargerLocationPicker
              latitude={latitude}
              longitude={longitude}
              autoLocate={isNewCharger}
              onChange={(nextLatitude, nextLongitude, source) => {
                setLatitude(nextLatitude);
                setLongitude(nextLongitude);
                setPinStatus(source);
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <p className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[11px] ${pinStatus === "gps" ? "border-sky-400/25 bg-sky-400/[0.06] text-sky-300" : "border-lime/20 bg-lime/[0.06] text-lime"}`} aria-live="polite">
                <MapPin size={13} />{pinStatus === "gps" ? "GPS location pinned" : "Tap map or drag pin to adjust"}
              </p>
              <p className="inline-flex items-center gap-2 rounded-lg border border-lime/20 bg-lime/[0.06] px-3 py-2 font-mono text-[11px] text-lime" aria-live="polite">
                <MapPin size={13} /> Selected pin: {latitude.toFixed(5)}, {longitude.toFixed(5)}
              </p>
            </div>
          </div>
          <Field label="Map latitude (approximate)" name="latitude" type="number" value={latitude} step="any" min={23.5} max={37.5} onChange={(value) => { setLatitude(Number(value)); setPinStatus("manual"); }} required />
          <Field label="Map longitude (approximate)" name="longitude" type="number" value={longitude} step="any" min={60} max={78} onChange={(value) => { setLongitude(Number(value)); setPinStatus("manual"); }} required />
          <Field label="Private street address" name="exact_address" defaultValue={charger?.exact_address} placeholder="Shared only after acceptance" required />
          <label className="block space-y-2 text-xs font-medium text-[#A8B4AC] md:col-span-2">Private arrival instructions
            <textarea className="field min-h-20 resize-y" name="arrival_instructions" defaultValue={charger?.arrival_instructions} placeholder="Gate, parking, or arrival details shared after acceptance" required />
          </label>
        </div>
      </fieldset>

      {isNewCharger && (
        <fieldset hidden={step !== 2} className="space-y-4">
          <div>
            <h3 className="font-semibold">2-step verification photos</h3>
            <p className="mt-1 text-sm leading-6 text-[#89968E]">Add one or two clear photos: show the charger and plug, then the parking spot. Photos are compressed on your device before they are saved.</p>
          </div>
          {photos.length === 0 && (
            <label htmlFor={photoInputId} className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-lime/30 bg-lime/[0.03] p-5 text-center hover:bg-lime/[0.06]">
              <ImagePlus size={25} className="text-lime" />
              <span className="mt-2 text-sm font-semibold">Choose charger photos</span>
              <span className="mt-1 text-xs text-[#829087]">JPEG, PNG, or WebP · choose one or two</span>
            </label>
          )}
          {photos.length === 1 && (
            <button type="button" className="secondary-button" disabled={compressing || isSubmitting} onClick={() => photoInputRef.current?.click()}>
              <Plus size={15} />Add 2nd photo
            </button>
          )}
          <input
            id={photoInputId}
            ref={photoInputRef}
            className="sr-only"
            type="file"
            accept="image/*"
            multiple
            aria-label="Upload one or two charger verification photos"
            disabled={compressing || isSubmitting || photos.length >= 2}
            onChange={(event) => { void selectPhotos(event.target.files); }}
          />
          {compressing && <p role="status" className="text-xs text-sky-300">Compressing photos on your device…</p>}
          {photoError && <p role="alert" className="text-xs text-red-300">{photoError}</p>}
          {photos.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {photos.map((photo, index) => (
                <div key={photo} className="relative aspect-[16/10] overflow-hidden rounded-xl border border-line">
                  <Image src={photo} alt={`Charger verification photo ${index + 1} preview`} fill unoptimized sizes="(max-width: 640px) 100vw, 50vw" className="object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove verification photo ${index + 1}`}
                    disabled={compressing || isSubmitting}
                    onClick={() => {
                      setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index));
                      if (photoInputRef.current) photoInputRef.current.value = "";
                    }}
                    className="absolute right-2 top-2 rounded-full bg-black/75 p-1.5 text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </fieldset>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {isNewCharger && step === 2 && <button type="button" className="secondary-button" onClick={() => setStep(1)}><ArrowLeft size={15} />Back to details</button>}
        <button className="primary-button w-full sm:w-auto" disabled={isSubmitting || compressing || (isNewCharger && step === 2 && photos.length === 0)}>
          {isSubmitting ? "Publishing charger..." : isNewCharger ? step === 1 ? <>Continue to verification <ArrowRight size={15} /></> : "Verify photos & add charger" : "Save charger updates"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  defaultValue,
  value,
  placeholder,
  type = "text",
  required = false,
  step,
  min,
  max,
  onChange
}: {
  label: string;
  name: string;
  defaultValue?: string | number;
  value?: string | number;
  placeholder?: string;
  type?: string;
  required?: boolean;
  step?: string;
  min?: number;
  max?: number;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="block space-y-2 text-xs font-medium text-[#A8B4AC]">{label}
      <input className="field" name={name} type={type} step={step} defaultValue={defaultValue} value={value} onChange={onChange ? (event) => onChange(event.target.value) : undefined} placeholder={placeholder} required={required} min={min ?? (type === "number" ? 0 : undefined)} max={max} />
    </label>
  );
}
