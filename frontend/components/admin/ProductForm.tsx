"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, apiForm, ApiError, type AdminProduct } from "@/lib/adminApi";
import { isPosInt, isSlug, isUrl } from "@/lib/validate";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const MAP: Record<string, string> = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"c",ч:"ch",ш:"sh",щ:"sch",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
const slugify = (s: string) => s.toLowerCase().split("").map((ch) => MAP[ch] ?? ch).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const blank = { name: "", slug: "", short_description: "", full_description: "", price: "", status: "draft", product_type: "own", partner_url: "", seo_title: "", seo_description: "" };
type FormState = typeof blank;

const IDS: Record<string, string> = {
  name: "pf-name", slug: "pf-slug", price: "pf-price", partner_url: "pf-partner",
  short_description: "pf-short", full_description: "pf-full", seo_title: "pf-seot", seo_description: "pf-seod",
};
const ORDER = ["name", "slug", "price", "partner_url", "short_description", "full_description", "seo_title", "seo_description"];

function mediaUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("http")) return url;
  return `${API_URL}${url}`;
}

function vField(key: string, f: FormState): string {
  const v = f[key as keyof FormState].trim();
  switch (key) {
    case "name":
      if (!v) return "Укажите название продукта.";
      if (v.length < 2) return "Слишком короткое название.";
      if (v.length > 200) return "Название длиннее 200 символов.";
      return "";
    case "slug":
      if (!v) return "Укажите slug (адрес страницы).";
      if (!isSlug(v)) return "Slug: только латиница в нижнем регистре, цифры и дефисы.";
      return "";
    case "price":
      if (v && !isPosInt(v)) return "Цена — целое положительное число, либо оставьте пустым.";
      return "";
    case "partner_url":
      if (f.product_type === "partner") {
        if (!v) return "Для партнёрского продукта нужна ссылка на сайт партнёра.";
        if (!isUrl(v)) return "Ссылка должна начинаться с http:// или https://";
      }
      return "";
    case "short_description":
      if (v.length > 500) return "Краткое описание длиннее 500 символов.";
      return "";
    case "full_description":
      if (v.length > 10000) return "Полное описание длиннее 10 000 символов.";
      return "";
    case "seo_title":
      if (v.length > 300) return "SEO Title длиннее 300 символов.";
      return "";
    case "seo_description":
      if (v.length > 500) return "SEO Description длиннее 500 символов.";
      return "";
    default: return "";
  }
}

export function ProductForm({ id }: { id?: string }) {
  const router = useRouter();
  const [f, setF] = useState<FormState>({ ...blank });
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attempted, setAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [docName, setDocName] = useState("");
  const [msg, setMsg] = useState("");

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setF({ ...f, [k]: e.target.value });
    setServerErrors(({ [k]: _drop, ...rest }) => rest);
  };
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const clientErrors = useMemo(() => {
    const e: Record<string, string> = {};
    for (const k of ORDER) { const m = vField(k, f); if (m) e[k] = m; }
    return e;
  }, [f]);

  const errText = (k: string) => clientErrors[k] || serverErrors[k] || "";
  const shown = (k: string) => (touched[k] || attempted) && !!errText(k);
  const valid = (k: string) => (touched[k] || attempted) && !clientErrors[k] && f[k as keyof FormState].trim() !== "";
  const inputClass = (k: string) =>
    `input ${shown(k) ? "!border-red-400 focus:!border-red-400 focus:!ring-red-200" : valid(k) ? "!border-green-500" : ""}`;
  const err = (k: string) => shown(k) && <p className="field-error">{errText(k)}</p>;

  const load = () => api<AdminProduct[]>("/api/admin/products").then((list) => {
    const p = list.find((x) => x.id === Number(id));
    if (p) {
      setProduct(p);
      setF({ name: p.name, slug: p.slug, short_description: p.short_description, full_description: p.full_description,
             price: p.price?.toString() ?? "", status: p.status, product_type: p.product_type,
             partner_url: p.partner_url ?? "", seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "" });
    }
  }).catch(() => setMsg("Не удалось загрузить продукт."));
  useEffect(() => { if (id) load(); }, [id]);

  const save = async () => {
    setAttempted(true);
    const firstBad = ORDER.find((k) => clientErrors[k]);
    if (firstBad) { document.getElementById(IDS[firstBad])?.focus(); return; }
    const body = { ...f, price: f.price ? Number(f.price) : null };
    try {
      if (product) {
        await api(`/api/admin/products/${product.id}`, { method: "PUT", body: JSON.stringify(body) });
        setMsg("Сохранено"); load();
      } else {
        const r = await api<{ id: number }>("/api/admin/products", { method: "POST", body: JSON.stringify(body) });
        router.replace(`/admin/products/${r.id}`);
      }
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 409) {
          setServerErrors({ slug: "Такой slug уже занят — измените название или slug продукта." });
          setMsg("Проверьте поле slug.");
          document.getElementById("pf-slug")?.focus();
        } else {
          setServerErrors(e.fields);
          setMsg(e.status === 422 ? "Проверьте выделенные поля." : `Ошибка сохранения (${e.status}).`);
        }
      } else setMsg("Ошибка сохранения.");
    }
  };

  const uploadImage = async (file: File) => {
    const fd = new FormData(); fd.append("file", file);
    try { await apiForm(`/api/admin/products/${product!.id}/images`, fd); setMsg("Изображение загружено"); load(); }
    catch (e) { setMsg(e instanceof ApiError ? `Ошибка загрузки изображения (${e.status}).` : "Ошибка загрузки изображения."); }
  };
  const uploadDoc = async (file: File) => {
    const fd = new FormData(); fd.append("name", docName || file.name); fd.append("file", file);
    try { await apiForm(`/api/admin/products/${product!.id}/documents`, fd); setDocName(""); setMsg("Документ загружен"); load(); }
    catch (e) { setMsg(e instanceof ApiError ? `Ошибка загрузки документа (${e.status}).` : "Ошибка загрузки документа."); }
  };
  const deleteImage = async (iid: number) => {
    if (!confirm("Удалить изображение?")) return;
    try { await api(`/api/admin/products/${product!.id}/images/${iid}`, { method: "DELETE" }); setMsg("Изображение удалено"); load(); }
    catch (e) { setMsg(e instanceof ApiError ? `Ошибка удаления (${e.status}).` : "Ошибка удаления."); }
  };
  const deleteDoc = async (did: number) => {
    if (!confirm("Удалить документ?")) return;
    try { await api(`/api/admin/products/${product!.id}/documents/${did}`, { method: "DELETE" }); setMsg("Документ удалён"); load(); }
    catch (e) { setMsg(e instanceof ApiError ? `Ошибка удаления (${e.status}).` : "Ошибка удаления."); }
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-3xl font-extrabold">{product ? "Редактировать продукт" : "Новый продукт"}</h1>
      <div className="card mt-6 grid gap-4 sm:grid-cols-2">
        <div><label className="label">Название *</label>
          <input id="pf-name" className={inputClass("name")} maxLength={200} value={f.name}
                 onChange={(e) => setF({ ...f, name: e.target.value, slug: f.slug || slugify(e.target.value) })}
                 onBlur={blur("name")} />
          {err("name")}</div>
        <div><label className="label">Slug *</label>
          <input id="pf-slug" className={inputClass("slug")} maxLength={200} value={f.slug} onChange={set("slug")} onBlur={blur("slug")} />
          {err("slug")}</div>
        <div><label className="label">Цена «от», ₽ (пусто — индивидуально)</label>
          <input id="pf-price" className={inputClass("price")} value={f.price} onChange={set("price")} onBlur={blur("price")} />
          {err("price")}</div>
        <div><label className="label">Статус</label>
          <select className="input" value={f.status} onChange={set("status")}>
            <option value="draft">черновик</option><option value="published">опубликован</option><option value="archived">архив</option>
          </select></div>
        <div><label className="label">Тип продукта</label>
          <select className="input" value={f.product_type} onChange={set("product_type")}>
            <option value="own">Наш продукт (заявка через сайт)</option>
            <option value="partner">Партнёрский (покупка на сайте партнёра)</option>
          </select></div>
        {f.product_type === "partner" && (
          <div><label className="label">Ссылка на сайт партнёра *</label>
            <input id="pf-partner" className={inputClass("partner_url")} maxLength={500}
                   placeholder="https://partner.ru/product" value={f.partner_url} onChange={set("partner_url")} onBlur={blur("partner_url")} />
            {err("partner_url")}
            <p className="mt-1 text-xs text-navy/60">Кнопка «Купить» на сайте будет вести на этот адрес.</p></div>
        )}
        <div className="sm:col-span-2"><label className="label">Краткое описание</label>
          <textarea id="pf-short" className={inputClass("short_description")} rows={2} value={f.short_description}
                    onChange={set("short_description")} onBlur={blur("short_description")} />
          {err("short_description")}</div>
        <div className="sm:col-span-2"><label className="label">Полное описание</label>
          <textarea id="pf-full" className={inputClass("full_description")} rows={6} value={f.full_description}
                    onChange={set("full_description")} onBlur={blur("full_description")} />
          {err("full_description")}</div>
        <div><label className="label">SEO Title</label>
          <input id="pf-seot" className={inputClass("seo_title")} maxLength={300} value={f.seo_title} onChange={set("seo_title")} onBlur={blur("seo_title")} />
          {err("seo_title")}</div>
        <div><label className="label">SEO Description</label>
          <input id="pf-seod" className={inputClass("seo_description")} maxLength={500} value={f.seo_description} onChange={set("seo_description")} onBlur={blur("seo_description")} />
          {err("seo_description")}</div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button className="btn-primary" onClick={save}>Сохранить</button>
          {msg && <span className="text-sm font-medium text-navy/70">{msg}</span>}
        </div>
      </div>

      {product && (
        <div className="card mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="font-bold">Изображения</h2>
            {product.images.length > 0 && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {product.images.map((img) => (
                  <div key={img.id} className="relative group">
                    <img src={mediaUrl(img.url)} alt="Изображение" className="w-full h-32 object-cover rounded-lg" />
                    <button
                      onClick={() => deleteImage(img.id)}
                      className="absolute top-1 right-1 bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-700"
                      title="Удалить"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input type="file" className="input mt-3" accept=".png,.jpg,.jpeg,.webp"
                   onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadImage(file); e.target.value = ""; }} />
          </div>
          <div>
            <h2 className="font-bold">Документы</h2>
            {product.documents.length > 0 && (
              <ul className="mt-2 space-y-2 text-xs text-navy/60">
                {product.documents.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <a href={mediaUrl(d.url)} target="_blank" rel="noopener" className="hover:underline">{d.name}</a>
                    <button
                      onClick={() => deleteDoc(d.id)}
                      className="text-red-600 hover:underline"
                    >
                      Удалить
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <input className="input mt-3" placeholder="Название документа" maxLength={200} value={docName} onChange={(e) => setDocName(e.target.value)} />
            <input type="file" className="input mt-2" accept=".pdf,.doc,.docx"
                   onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadDoc(file); e.target.value = ""; }} />
          </div>
        </div>
      )}
    </div>
  );
}