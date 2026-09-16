"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { api, type AdminOrder } from "@/lib/adminApi";
import { STATUS_RU } from "@/lib/statuses";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (status) p.set("status", status);
    if (q) p.set("q", q);
    api<AdminOrder[]>(`/api/admin/orders?${p}`).then(setOrders).catch(() => setOrders([]));
  }, [status, q]);
  useEffect(() => { load(); }, [load]);

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Заказы</h1>
        <div className="flex gap-2">
          <input className="input w-56" placeholder="Поиск: №, компания, email" value={q}
                 onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} />
          <select className="input w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Все статусы</option>
            {Object.entries(STATUS_RU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="card mt-6 overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-navy/10 text-left">
            <th className="px-4 py-3">№</th><th className="px-4 py-3">Дата</th><th className="px-4 py-3">Клиент</th>
            <th className="px-4 py-3">Продукт</th><th className="px-4 py-3">Сумма</th><th className="px-4 py-3">Статус</th><th className="px-4 py-3" />
          </tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id} className="border-b border-navy/5 last:border-0">
                <td className="px-4 py-3 font-semibold">#{o.number}</td>
                <td className="px-4 py-3">{new Date(o.created_at).toLocaleDateString("ru-RU")}</td>
                <td className="px-4 py-3">{o.company || o.contact_person}<br /><span className="text-navy/60">{o.email}</span></td>
                <td className="px-4 py-3">{o.product_name ?? "—"}</td>
                <td className="px-4 py-3">{o.amount ? `${o.amount.toLocaleString("ru-RU")} ₽` : "—"}</td>
                <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                <td className="px-4 py-3"><Link className="btn-outline !px-4 !py-1.5" href={`/admin/orders/${o.id}`}>Открыть</Link></td>
              </tr>
            ))}
            {!orders.length && <tr><td colSpan={7} className="px-4 py-6 text-center text-navy/60">Заказов пока нет</td></tr>}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}