import Link from "next/link";
import { Logo, PartnerLogos } from "./Logo";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-navy/10 bg-surface/90 backdrop-blur">
      <div className="container-site flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
        <div className="flex items-center gap-3">
          <Link href="/" aria-label="RotorSoft — на главную"><Logo /></Link>
          <PartnerLogos />
        </div>
        <nav className="order-last flex w-full flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium sm:order-none sm:w-auto">
          <Link href="/" className="hover:text-cyan-dark">Главная</Link>
          <Link href="/products" className="hover:text-cyan-dark">Продукты</Link>
          <Link href="/#contacts" className="hidden hover:text-cyan-dark sm:block">Контакты</Link>
          <Link href="/products" className="btn-primary !px-4 !py-2 sm:!px-5">Оставить заявку</Link>
        </nav>
      </div>
    </header>
  );
}