import Link from "next/link";
import { LogoMark, PartnerLogos } from "./Logo";

export function Footer() {
  return (
    <footer id="contacts" className="mt-16 bg-navy text-white">
      <div className="container-site flex flex-col gap-8 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <LogoMark className="h-10 w-10" onDark />
          <span className="text-xl font-bold">RotorSoft</span>
          <PartnerLogos onDark height="h-8" from="lg" />
        </div>
        <div className="text-sm leading-7">
          <a className="hover:text-cyan" href="mailto:melnikov2007@list.ru">melnikov2007@list.ru</a><br />
          <a className="hover:text-cyan" href="tel:+79195672651">+7 (919) 567-26-51</a><br />
          г. Курган
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <Link className="hover:text-cyan" href="/privacy">Политика конфиденциальности</Link>
          <Link className="hover:text-cyan" href="/terms">Оферта</Link>
        </div>
        <p className="text-sm text-white/70">© 2026 RotorSoft</p>
      </div>
    </footer>
  );
}