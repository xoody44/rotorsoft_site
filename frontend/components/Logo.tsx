export function LogoMark({ className = "h-9 w-9", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`${className} inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg ${onDark ? "bg-white p-1.5" : ""}`}>
      <img src="/logo.png" alt="RotorSoft" className="h-full w-full object-contain" />
    </span>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark onDark={light} />
      <span className={`text-xl font-bold ${light ? "text-white" : "text-navy"}`}>RotorSoft</span>
    </span>
  );
}

/* партнёрские логотипы лежат в frontend/public/, имена меняются здесь. */
const PARTNERS = [
  { src: "/logo-fsi.png", alt: "Фонд содействия инновациям", title: "Фонд содействия инновациям" },
  { src: "/logo-platform.png", alt: "Платформа университетского технологического предпринимательства", title: "Платформа университетского технологического предпринимательства" },
];

export function PartnerLogos({
  onDark = false,
  height = "h-9",
  from = "md",
}: { onDark?: boolean; height?: string; from?: "md" | "lg" }) {
  return (
    <span className={`items-center gap-3 ${from === "lg" ? "hidden lg:inline-flex" : "hidden md:inline-flex"}`}>
      <span className={`h-7 w-px ${onDark ? "bg-white/25" : "bg-navy/15"}`} aria-hidden="true" />
      {PARTNERS.map((p) => (
        <span key={p.src} title={p.title} className={`inline-flex items-center ${onDark ? "rounded-lg bg-white p-1" : ""}`}>
          <img src={p.src} alt={p.alt} className={`${height} w-auto max-w-[150px] object-contain`} />
        </span>
      ))}
    </span>
  );
}