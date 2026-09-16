import type { Metadata } from "next";
import { getProducts } from "@/lib/api";
import { ProductCard } from "@/components/ProductCard";

export const metadata: Metadata = {
  title: "Продукты",
  description:
    "Продукты RotorSoft: «Ротор Дизайнер» для проектирования роторных механизмов, VR-профориентация, цифровые музеи с AR, VR/AR-реклама и симуляторы безопасного поведения.",
};

export default async function ProductsPage() {
  const products = await getProducts();
  return (
    <div className="container-site py-12">
      <nav className="text-sm text-navy/60">
        <a href="/" className="hover:text-cyan-dark">Главная</a> / <span>Продукты</span>
      </nav>
      <h1 className="mt-3 text-4xl font-extrabold">Продукты</h1>
      <p className="mt-3 max-w-2xl text-navy/70">
        От автоматизации проектирования до иммерсивного обучения: выберите направление под вашу задачу —
        и оставьте заявку, мы подготовим предложение и счёт.
      </p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      {!products.length && <p className="mt-8 text-navy/60">Каталог временно пуст — загляните позже.</p>}
    </div>
  );
}