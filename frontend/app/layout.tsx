import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Particles } from "@/components/Particles";

export const metadata: Metadata = {
  metadataBase: new URL("https://rotorsoft.pro"),
  title: { default: "RotorSoft — инженерное ПО и VR/AR-решения", template: "%s | RotorSoft" },
  description: "Комплекс для проектирования некруглых планетарно‑роторных механизмов, VR-тренажёры для профориентации и обучения, AR-решения для объектов культурного наследия, иммерсивная реклама. Работаем с юридическими лицами по всей России.",
  openGraph: { type: "website", locale: "ru_RU", siteName: "RotorSoft" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className="flex min-h-screen flex-col">
        <div className="pointer-events-none fixed inset-0 -z-10">
          <Particles />
        </div>
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}