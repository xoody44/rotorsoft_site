"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearToken, getToken } from "@/lib/adminApi";
import { LogoMark } from "@/components/Logo";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!getToken()) router.replace("/admin/login"); else setReady(true);
  }, [router]);

  const item = (href: string, label: string) => (
    <Link href={href}
      className={`block px-5 py-2.5 text-sm font-medium ${pathname.startsWith(href) ? "bg-cyan text-navy-dark" : "text-white/80 hover:bg-white/10"}`}>
      {label}
    </Link>
  );

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <p className="text-sm text-navy/60">Проверка доступа…</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <aside className="w-56 shrink-0 bg-navy pt-6">
        <div className="mb-8 flex items-center gap-2 px-5">
          <LogoMark className="h-8 w-8" onDark />
          <span className="text-lg font-bold text-white">RotorSoft</span>
        </div>
        <nav className="flex flex-col gap-1">
          {item("/admin/orders", "Заказы")}
          {item("/admin/products", "Продукты")}
          {item("/admin/news", "Новости")}
          <button onClick={() => { clearToken(); router.replace("/admin/login"); }}
            className="px-5 py-2.5 text-left text-sm font-medium text-white/80 hover:bg-white/10">Выйти</button>
        </nav>
      </aside>
      <main className="flex-1 overflow-x-hidden p-8">{children}</main>
    </div>
  );
}