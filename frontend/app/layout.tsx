import type { Metadata } from "next";
import PwaServiceWorker from "@/components/PwaServiceWorker";
import "mapbox-gl/dist/mapbox-gl.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "EV Share — Charge together. Go further.",
  description: "Find and share trusted home EV chargers across Pakistan.",
  manifest: "/manifest.json"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaServiceWorker />
        {children}
      </body>
    </html>
  );
}
