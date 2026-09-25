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
// Kept under ~60 characters so Google never truncates it in results — the
// geographic keywords (Chitwan/Kathmandu) still carry through the
// description, JSON-LD, and the homepage's own H1 (see Hero.tsx). Also
// dropped the "Best" superlative: self-declared superlatives in a <title>
// read as a spam signal rather than a ranking help.
const SITE_TITLE = `${SITE_NAME} | Construction & Civil Engineers`;
const SITE_DESCRIPTION =
  "Ojaskaraa Builders is a construction company and civil engineering firm serving Bharatpur, Chitwan and Kathmandu, Nepal — house construction, structural engineering, architecture and interior design under one roof.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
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
  phoneSecondary: string | null;
  email: string | null;
  locationPrimaryName: string | null;
  locationPrimaryLabel: string | null;
  locationSecondaryName: string | null;
  locationSecondaryLabel: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
  tiktokUrl: string | null;
  whatsappUrl: string | null;
} | null) {
  if (!settings) return null;

  const toE164 = (raw: string | null) => (raw ? `+977${raw.replace(/\D/g, "")}` : undefined);
  const telephone = toE164(settings.phone);
  const telephoneSecondary = toE164(settings.phoneSecondary);
  // The WhatsApp click-to-chat link already carries the number Google
  // needs; parsing it out here means the WhatsApp contact point can never
  // silently drift from the number the Floating WhatsApp button actually
  // dials, without hand-maintaining a second copy of it anywhere.
  const whatsappNumber = settings.whatsappUrl?.match(/phone=(\d+)/)?.[1];

  // Three real numbers, each labeled for what it actually is, instead of
  // picking one to call "the" phone number — a construction-SEO audit
  // flagged the previous single-telephone field as inconsistent with the
  // WhatsApp number shown elsewhere on the site. They're different
  // legitimate contact channels, not an error, so structured data should
  // say that explicitly rather than paper over it.
  const contactPoints = [
    telephone && { "@type": "ContactPoint", telephone, contactType: "customer service", areaServed: "NP" },
    telephoneSecondary && {
      "@type": "ContactPoint",
      telephone: telephoneSecondary,
      contactType: "customer service",
      areaServed: "NP",
    },
    whatsappNumber && {
      "@type": "ContactPoint",
      telephone: `+${whatsappNumber}`,
      contactType: "customer service",
      contactOption: "WhatsApp",
      areaServed: "NP",
    },
  ].filter(Boolean);

  const sameAs = [settings.instagramUrl, settings.facebookUrl, settings.tiktokUrl].filter(Boolean) as string[];
  const logo = `${SITE_URL}/icon.png`;

  // The services actually offered (matches /services content) — helps
  // search engines match this business to "civil engineer"/"contractor"
  // style queries, not just "Ojaskaraa Builders" by name.
  const knowsAbout = [
    "Civil Engineering",
    "House Construction",
    "Building Construction",
    "Structural Engineering",
    "Architecture",
    "Interior Design",
    "Construction Cost Estimation",
  ];

  // Broader coverage than just the two office towns — every place a local
  // search for "civil engineer"/"builders" in this general area should
  // plausibly surface the business for.
  const broadAreaServed = [
    { "@type": "City", name: "Bharatpur" },
    { "@type": "AdministrativeArea", name: "Chitwan District" },
    { "@type": "City", name: "Kathmandu" },
    { "@type": "AdministrativeArea", name: "Kathmandu District" },
    { "@type": "AdministrativeArea", name: "Bagmati Province" },
    { "@type": "Country", name: "Nepal" },
  ];

  // Verified directly against the business's actual Google Maps listing
  // (the place pin's own coordinates, not the map viewport) — only for the
  // Bharatpur/main office, since that's the one location we have a
  // confirmed listing for. Left off the Kathmandu branch rather than
  // reusing Bharatpur's coordinates for it, which would be wrong data.
  const BHARATPUR_MAPS_URL =
    "https://www.google.com/maps/place/Ojaskaraa_Builders/@27.6806875,84.4396875,17z/data=!3m1!4b1!4m6!3m5!1s0x3994e521c9b48197:0xbbf299c13e6c61f7!8m2!3d27.6806875!4d84.4396875!16s%2Fg%2F11t62sj3hw";
  const bharatpurGeo = {
    geo: { "@type": "GeoCoordinates", latitude: 27.6806875, longitude: 84.4396875 },
    hasMap: BHARATPUR_MAPS_URL,
    addressStreet: "MCJQ+7VF",
    postalCode: "44200",
  };

  type OfficeCandidate = {
    name: string | null;
    locality: string | null;
    geo?: { "@type": string; latitude: number; longitude: number };
    hasMap?: string;
    addressStreet?: string;
    postalCode?: string;
  };
  const officeCandidates: OfficeCandidate[] = [
    { name: settings.locationPrimaryLabel, locality: settings.locationPrimaryName, ...bharatpurGeo },
    { name: settings.locationSecondaryLabel, locality: settings.locationSecondaryName },
  ];
  const offices = officeCandidates.filter(
    (o): o is OfficeCandidate & { name: string; locality: string } => Boolean(o.name && o.locality)
  );

  const businessCommon = {
    image: logo,
    logo,
    url: SITE_URL,
    telephone,
    contactPoint: contactPoints.length ? contactPoints : undefined,
    email: settings.email ?? undefined,
    knowsAbout,
    areaServed: broadAreaServed,
    sameAs: sameAs.length ? sameAs : undefined,
  };

  const graph: Record<string, unknown>[] = offices.map((office) => ({
    "@type": "GeneralContractor",
    "@id": `${SITE_URL}/#${office.name.toLowerCase().replace(/\s+/g, "-")}`,
    name: `${SITE_NAME} — ${office.name}`,
    ...businessCommon,
    geo: office.geo,
    hasMap: office.hasMap,
    address: {
      "@type": "PostalAddress",
      streetAddress: office.addressStreet,
      addressLocality: office.locality,
      postalCode: office.postalCode,
      addressCountry: "NP",
    },
  }));

  if (graph.length === 0) {
    graph.push({
      "@type": "GeneralContractor",
      "@id": `${SITE_URL}/#business`,
      name: SITE_NAME,
      ...businessCommon,
    });
  }

  // A WebSite entity, separate from the business listing(s) — establishes
  // the site itself as a distinct indexable entity tied to the same name.
  graph.push({
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "en",
  });

  return { "@context": "https://schema.org", "@graph": graph };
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
