import { Reveal } from "@/components/ui/Reveal";
import { GoldLabel } from "@/components/ui/GoldLabel";

const areas = [
  { name: "Bharatpur", note: "Main office" },
  { name: "Chitwan District", note: "Shardanagar, Shivaghat, Patihani, Baseni, Lankhu" },
  { name: "Kathmandu", note: "Branch office, Teku" },
  { name: "Kaski", note: "Lekhnath" },
  { name: "Nawalpur", note: "Devchuli" },
  { name: "Rupandehi", note: "Butwal" },
];

const faqs = [
  {
    q: "What areas does Ojaskaraa Builders serve?",
    a: "We're based in Bharatpur, Chitwan with a branch office in Teku, Kathmandu, and we take on construction and civil engineering projects across both cities and the wider Chitwan and Kathmandu districts. We've also completed projects in Kaski, Nawalpur and Rupandehi, so if you're building outside our two office towns, it's still worth reaching out.",
  },
  {
    q: "What construction and civil engineering services do you offer?",
    a: "Ojaskaraa Builders handles the full building process under one roof: civil engineering and structural design, architecture, residential and commercial construction, and interior and exterior design. Rather than coordinating separate firms for each stage, one team carries your project from the first drawing to final handover.",
  },
  {
    q: "How much does it cost to build a house in Nepal?",
    a: "Cost depends heavily on location, structure size, floor count and finish quality, but as a starting point we've built a free online cost estimator covering cement, sand, aggregate, steel and per-square-foot rates for economy, standard and premium builds. For an accurate number for your specific plot and plan, contact us directly.",
  },
  {
    q: "Do you handle both residential and commercial construction?",
    a: "Yes. Our completed work spans private homes, boutique hotels, schools, and commercial and industrial buildings across Chitwan and Kathmandu.",
  },
  {
    q: "Do you provide interior and exterior design services separately from construction?",
    a: "Yes — our interior and exterior design work covers both residential and commercial spaces, and clients can commission design work on its own or as part of a full construction project.",
  },
  {
    q: "How long does it take to build a house in Nepal?",
    a: "Timeline depends on the size of the home, number of floors and site conditions, but a typical residential build runs from a few months for a single-storey structure to over a year for a larger, multi-storey house. We'll give you a realistic schedule once we've seen your land and plan.",
  },
  {
    q: "Do you handle the design (naksa) approval process?",
    a: "Yes — since architecture, structural engineering and construction sit under one roof at Ojaskaraa Builders, our team can prepare and manage the building design (naksa) needed for municipal approval, not just the physical construction.",
  },
  {
    q: "How do I get a quote or start a project with Ojaskaraa Builders?",
    a: "Call or WhatsApp our Bharatpur or Kathmandu office, or send your project details through the contact page. We'll ask about your land, requirements and budget to help you take the first step.",
  },
];

// Areas-served + FAQ content for search engines and genuinely curious
// visitors — the homepage previously had almost no real body text for
// Google to match against searches like "house construction cost in Nepal"
// or "civil engineer Chitwan". FAQPage JSON-LD mirrors the same Q&A so it's
// eligible for a rich result, not just crawlable text.
export function AreasServedFaq() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <section className="relative overflow-hidden bg-ink-950 py-20 md:py-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <div className="relative mx-auto max-w-5xl px-6 md:px-10">
        <Reveal className="text-center">
          <GoldLabel>Where We Build</GoldLabel>
          <h2 className="mt-4 font-display text-3xl font-light leading-tight text-gold-3d sm:text-4xl">
            Areas We Serve
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-bone/60">
            Ojaskaraa Builders is based in Bharatpur, Chitwan with a branch office in Teku, Kathmandu, taking on
            construction, civil engineering and design projects across both cities and beyond.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {areas.map((area, i) => (
            <Reveal key={area.name} delay={i * 0.05} className="border border-gold-700/20 p-4 text-center">
              <p className="font-display text-sm text-bone sm:text-base">{area.name}</p>
              <p className="mt-1 text-[11px] text-bone/45">{area.note}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-20 text-center" delay={0.1}>
          <GoldLabel>Questions</GoldLabel>
          <h2 className="mt-4 font-display text-3xl font-light leading-tight text-gold-3d sm:text-4xl">
            Frequently Asked Questions
          </h2>
        </Reveal>

        <div className="mt-10 space-y-4">
          {faqs.map((faq, i) => (
            <Reveal key={faq.q} delay={i * 0.05}>
              <details className="group border border-gold-700/20 px-5 py-4 open:pb-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-sm text-bone sm:text-base">
                  {faq.q}
                  <span className="shrink-0 text-gold-400 transition-transform duration-300 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-bone/60">{faq.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
