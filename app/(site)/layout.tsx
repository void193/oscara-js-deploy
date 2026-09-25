import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "../globals.css";
import { Navigation } from "@/components/Navigation";
import { Footer } from "@/components/Footer";
import { LoadingScreen } from "@/components/LoadingScreen";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { DriftingDiamonds } from "@/components/DriftingDiamonds";
import { prisma } from "@/lib/prisma";

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-sans",
});

const brand = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700", "800", "900"],
  variable: "--font-brand",
});

const SITE_URL = "https://www.ojaskaraabuilders.com";
const SITE_NAME = "Ojaskaraa Builders";
const SITE_DESCRIPTION =
  "Ojaskaraa Builders is a construction, architecture and interior design company serving Bharatpur, Chitwan and Kathmandu, Nepal — bringing home design, engineering, construction and interiors together under one roof.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | Construction & Architecture in Bharatpur & Kathmandu, Nepal`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    "Ojaskaraa Builders",
    "construction company Nepal",
    "house construction Bharatpur",
    "house construction Kathmandu",
    "building contractor Chitwan",
    "architecture Nepal",
    "interior design Nepal",
    "home builders Nepal",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Construction & Architecture in Bharatpur & Kathmandu, Nepal`,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Construction & Architecture in Bharatpur & Kathmandu, Nepal`,
    description: SITE_DESCRIPTION,
  },
  // Favicon/apple-touch-icon come from app/icon.png + app/apple-icon.png
  // (Next.js file convention — picked up automatically, no manual link needed)
  // plus public/favicon.ico for the legacy /favicon.ico browsers request directly.
};

// LocalBusiness/GeneralContractor structured data, built from the same
// SiteSettings the rest of the site already displays (phone, offices,
// social links) — one source of truth, so this never drifts out of sync
// with what's actually shown on the page. Two office entries (Bharatpur is
// the registered "Main Office", Kathmandu the branch) rather than one
// address, since the business genuinely operates both. Fields we have no
// verified value for (precise geo-coordinates, opening hours, review
// ratings) are left out entirely rather than guessed — inaccurate
// structured data is worse than incomplete structured data.
function buildLocalBusinessJsonLd(settings: {
  phone: string | null;
  email: string | null;
  locationPrimaryName: string | null;
  locationPrimaryLabel: string | null;
  locationSecondaryName: string | null;
  locationSecondaryLabel: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
} | null) {
  if (!settings) return null;

  const telephone = settings.phone ? `+977${settings.phone.replace(/\D/g, "")}` : undefined;
  const sameAs = [settings.instagramUrl, settings.facebookUrl, settings.tiktokUrl].filter(Boolean) as string[];
  const logo = `${SITE_URL}/icon.png`;

  const offices = [
    { name: settings.locationPrimaryLabel, locality: settings.locationPrimaryName },
    { name: settings.locationSecondaryLabel, locality: settings.locationSecondaryName },
  ].filter((o): o is { name: string; locality: string } => Boolean(o.name && o.locality));

  const graph = offices.map((office) => ({
    "@type": "GeneralContractor",
    "@id": `${SITE_URL}/#${office.name.toLowerCase().replace(/\s+/g, "-")}`,
    name: `${SITE_NAME} — ${office.name}`,
    image: logo,
    logo,
    url: SITE_URL,
    telephone,
    email: settings.email ?? undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: office.locality,
      addressCountry: "NP",
    },
    areaServed: office.locality,
    sameAs: sameAs.length ? sameAs : undefined,
  }));

  return {
    "@context": "https://schema.org",
    "@graph":
      graph.length > 0
        ? graph
        : [
            {
              "@type": "GeneralContractor",
              "@id": `${SITE_URL}/#business`,
              name: SITE_NAME,
              image: logo,
              logo,
              url: SITE_URL,
              telephone,
              email: settings.email ?? undefined,
              sameAs: sameAs.length ? sameAs : undefined,
            },
          ],
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await prisma.siteSettings.findUnique({ where: { id: "singleton" } });
  const jsonLd = buildLocalBusinessJsonLd(settings);

  return (
    <html lang="en" className={`${sans.variable} ${brand.variable}`} data-scroll-behavior="smooth">
      <body className="font-sans bg-ink-950 text-bone antialiased">
        {jsonLd && (
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        )}
        <div className="grain-overlay" />
        <DriftingDiamonds />
        <LoadingScreen />
        <Navigation phone={settings?.phone} />
        <main>{children}</main>
        <Footer
          phone={settings?.phone}
          phoneSecondary={settings?.phoneSecondary}
          email={settings?.email}
          locationPrimaryName={settings?.locationPrimaryName}
          locationPrimaryLabel={settings?.locationPrimaryLabel}
          locationSecondaryName={settings?.locationSecondaryName}
          locationSecondaryLabel={settings?.locationSecondaryLabel}
          instagramUrl={settings?.instagramUrl}
          facebookUrl={settings?.facebookUrl}
          tiktokUrl={settings?.tiktokUrl}
          whatsappUrl={settings?.whatsappUrl}
        />
        <FloatingWhatsApp phone={settings?.phone} />
      </body>
    </html>
  );
}
