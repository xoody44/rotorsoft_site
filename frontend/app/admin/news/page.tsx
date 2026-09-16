"use client";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { api, apiForm, ApiError } from "@/lib/adminApi";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type NewsItem = { id: number; text: string; image_url: string | null; status: string; created_at: string };

export default function AdminNewsPage() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("published");
  const [editId, setEditId] = useState<number | null>(null);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(() => api<NewsItem[]>("/api/admin/news").then(setItems).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };
  const reset = () => { setText(""); setStatus("published"); setEditId(null); setErr(""); };

  const save = async () => {
    const t = text.trim();
    if (t.length < 2) { setErr("Слишком короткий текст."); return; }
    if (t.length > 2000) { setErr("Текст длиннее 2000 символов."); return; }
    try {
      if (editId == null) {
        await api("/api/admin/news", { method: "POST", body: JSON.stringify({ text: t, status }) });
        flash("Новость опубликована");
      } else {
        await api(`/api/admin/news/${editId}`, { method: "PUT", body: JSON.stringify({ text: t, status }) });
        flash("Новость сохранена");
      }
      reset(); load();
    } catch (e) {
      setErr(e instanceof ApiError ? `Ошибка ${e.status}: ${Object.values(e.fields)[0] ?? "проверьте данные."}` : "Ошибка сохранения.");
    }
  };

  const startEdit = (n: NewsItem) => { setEditId(n.id); setText(n.text); setStatus(n.status); setErr(""); window.scrollTo({ top: 0, behavior: "smooth" }); };

  const remove = async (id: number) => {
    if (!confirm("Удалить новость?")) return;
    try { await api(`/api/admin/news/${id}`, { method: "DELETE" }); flash("Новость удалена"); load(); }
    catch { flash("Ошибка удаления."); }
  };

  const uploadImage = async (id: number, file: File) => {
    const fd = new FormData(); fd.append("file", file);
    try { await apiForm(`/api/admin/news/${id}/image`, fd); flash("Изображение загружено"); load(); }
    catch (e) { flash(e instanceof ApiError ? `Ошибка загрузки (${e.status}).` : "Ошибка загрузки."); }
  };

  const deleteImage = async (id: number) => {
    try { await api(`/api/admin/news/${id}/image`, { method: "DELETE" }); flash("Изображение удалено"); load(); }
    catch { flash("Ошибка удаления изображения."); }
  };

  return (
    <AdminShell>
      <h1 className="text-3xl font-extrabold">Новости</h1>
      {msg && <p className="mt-3 inline-block rounded-lg bg-cyan/25 px-4 py-2 text-sm font-medium">{msg}</p>}

      <div className="card mt-6 max-w-3xl">
        <h2 className="text-lg font-bold">{editId == null ? "Новая новость" : `Редактирование новости #${editId}`}</h2>
        <label className="label mt-3">Текст новости *</label>
        <textarea className="input" rows={4} maxLength={2000} value={text}
                  onChange={(e) => { setText(e.target.value); setErr(""); }} />
        <p className="mt-1 text-right text-xs text-navy/40">{text.length}/2000</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <select className="input w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="published">опубликована</option>
            <option value="draft">черновик</option>
          </select>
          <button className="btn-primary" onClick={save}>{editId == null ? "Опубликовать" : "Сохранить"}</button>
          {editId != null && <button className="btn-outline" onClick={reset}>Отмена</button>}
        </div>
        {err && <p className="field-error mt-2">{err}</p>}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((n) => (
          <div key={n.id} className="card flex flex-col overflow-hidden">
            {n.image_url ? (
              <div className="relative">
                <img src={`${API_URL}${n.image_url}`} alt="Новость" className="h-44 w-full object-cover" />
                <button className="absolute right-2 top-2 rounded bg-red-600 px-2 py-1 text-xs font-semibold text-white hover:bg-red-700"
                        onClick={() => deleteImage(n.id)}>Убрать фото</button>
              </div>
            ) : (
              <div className="flex h-24 items-center justify-center bg-navy/5 text-xs text-navy/50">Нет изображения</div>
            )}
            <div className="flex flex-1 flex-col p-4">
              <p className="text-xs text-navy/50">
                {new Date(n.created_at).toLocaleDateString("ru-RU")} · {n.status === "published" ? "опубликована" : "черновик"}
              </p>
              <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-navy/80">{n.text}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <label className="btn-outline cursor-pointer !px-3 !py-1">
                  Загрузить фото
                  <input type="file" accept=".png,.jpg,.jpeg,.webp" className="hidden"
                         onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(n.id, f); e.target.value = ""; }} />
                </label>
                <button className="btn-outline !px-3 !py-1" onClick={() => startEdit(n)}>Изменить</button>
                <button className="btn-outline !px-3 !py-1" onClick={() => remove(n.id)}>Удалить</button>
              </div>
            </div>
          </div>
        ))}
        {!items.length && <p className="text-navy/60">Новостей пока нет.</p>}
      </div>
    </AdminShell>
  );
}