import type { Metadata } from "next";
import PwaServiceWorker from "@/components/PwaServiceWorker";
import "mapbox-gl/dist/mapbox-gl.css";
import "./globals.css";

const siteUrl = "https://www.getevshare.com";
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "Get EV Share",
      alternateName: ["EV Share", "getevshare"],
      url: siteUrl,
      logo: `${siteUrl}/icon-512.png`
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Get EV Share",
      alternateName: ["EV Share", "getevshare"],
      url: siteUrl,
      publisher: { "@id": `${siteUrl}/#organization` }
    }
  ]
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Get EV Share — Home EV Charging Network in Pakistan | EV Share",
  description: "Get EV Share connects EV drivers with verified home EV chargers across Pakistan. Find, book, and share affordable residential chargers in Lahore, Islamabad, Karachi, and beyond.",
  keywords: [
    "Get EV Share",
    "EV Share",
    "EV Share Pakistan",
    "EV charging Pakistan",
    "home EV charger Lahore",
    "electric vehicle charging network Pakistan"
  ],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" }
    ]
  },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "EV Share",
    title: "Get EV Share — Home EV Charging Network in Pakistan | EV Share",
    description: "Get EV Share connects EV drivers with verified home EV chargers across Pakistan. Find, book, and share affordable residential chargers in Lahore, Islamabad, Karachi, and beyond.",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "EV Share green lightning logo"
      }
    ]
  },
  verification: {
    google: "CGC0EZn395tUeWQpUDX_2ZLLFrDmR-c92J44hgqxRts"
  },
  manifest: "/manifest.json"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PwaServiceWorker />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
        />
        {children}
      </body>
    </html>
  );
}
