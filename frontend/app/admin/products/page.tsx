"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { api, type AdminProduct } from "@/lib/adminApi";

const PSTATUS: Record<string, string> = { draft: "черновик", published: "опубликован", archived: "в архиве" };

export default function AdminProductsPage() {
  const [items, setItems] = useState<AdminProduct[]>([]);
  const load = () => api<AdminProduct[]>("/api/admin/products").then(setItems).catch(() => setItems([]));
  useEffect(() => { load(); }, []);

  return (
    <AdminShell>
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-extrabold">Продукты</h1>
        <Link href="/admin/products/new" className="btn-primary">+ Добавить продукт</Link>
      </div>
      <div className="card mt-6 overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-navy/10 text-left">
            <th className="px-4 py-3">Название</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Цена</th>
            <th className="px-4 py-3">Тип</th><th className="px-4 py-3">Статус</th><th className="px-4 py-3">Действия</th>
          </tr></thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id} className="border-b border-navy/5 last:border-0">
                <td className="px-4 py-3 font-semibold">{p.name}</td>
                <td className="px-4 py-3 text-navy/60">{p.slug}</td>
                <td className="px-4 py-3">{p.price ? `от ${p.price.toLocaleString("ru-RU")} ₽` : "—"}</td>
                <td className="px-4 py-3">{p.product_type === "partner"
                  ? <span className="rounded-full bg-cyan/40 px-3 py-1 text-xs font-semibold">партнёрский</span> : "свой"}</td>
                <td className="px-4 py-3">{PSTATUS[p.status]}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <Link className="btn-outline !px-4 !py-1.5" href={`/admin/products/${p.id}`}>Редактировать</Link>
                    <button className="btn-outline !px-4 !py-1.5" onClick={async () => {
                      await api(`/api/admin/products/${p.id}/archive`, { method: "POST" }); load(); }}>В архив</button>
                    <button className="btn-outline !px-4 !py-1.5 !border-red-400 !text-red-600" onClick={async () => {
                      if (confirm("Удалить продукт?")) { await api(`/api/admin/products/${p.id}`, { method: "DELETE" }); load(); } }}>Удалить</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}