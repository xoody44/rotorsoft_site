"use client";
import { useMemo, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const initial = {
  email: "", phone: "", company: "", inn: "", kpp: "",
  legal_address: "", contact_person: "", comment: "", website: "",
};
type FormState = typeof initial;

const FIELD_IDS: Record<string, string> = {
  email: "of-email", phone: "of-phone", company: "of-company",
  inn: "of-inn", kpp: "of-kpp", legal_address: "of-address",
  contact_person: "of-contact", comment: "of-comment", consent: "of-consent", files: "of-files",
};
const FIELD_ORDER = ["email", "phone", "company", "inn", "kpp",
  "legal_address", "contact_person", "comment", "files", "consent"];

const ATTACH_EXT = [".pdf", ".doc", ".docx", ".xls", ".xlsx", ".zip", ".rar", ".png", ".jpg", ".jpeg", ".txt"];
const MAX_FILES = 5;
const MAX_FILE_MB = 10;
const MAX_TOTAL_MB = 30;

function validateField(key: string, value: string): string {
  const v = value.trim();
  switch (key) {
    case "email":
      if (!v) return "Укажите email — это обязательное поле.";
      if (!/^\S+@\S+\.\S+$/.test(v)) return "Похоже, в email опечатка. Пример: ivan@kompaniya.ru";
      return "";
    case "phone":
      if (v && !/^[+0-9\s()-]+$/.test(v)) return "В телефоне допустимы только цифры и символы + ( ) -";
      if (v && (v.match(/\d/g) || []).length < 10) return "В номере телефона должно быть не меньше 10 цифр.";
      return "";
    case "company":
      if (!v) return "Укажите название компании — это обязательное поле.";
      if (v.length > 300) return "Название компании длиннее 300 символов.";
      return "";
    case "inn":
      if (!v) return "Укажите ИНН — это обязательное поле.";
      if (!/^\d{10,12}$/.test(v)) return "ИНН — это 10 или 12 цифр, без пробелов и букв.";
      return "";
    case "kpp":
      if (!v) return "Укажите КПП — это обязательное поле.";
      if (!/^\d{9}$/.test(v)) return "КПП — это ровно 9 цифр.";
      return "";
    case "legal_address":
      if (!v) return "Укажите юридический адрес — это обязательное поле.";
      if (v.length > 500) return "Адрес длиннее 500 символов.";
      return "";
    case "contact_person":
      if (!v) return "Укажите контактное лицо — это обязательное поле.";
      if (v.length > 200) return "Имя контактного лица длиннее 200 символов.";
      return "";
    case "comment":
      if (v.length > 1000) return "Комментарий длиннее 1000 символов — сократите, пожалуйста.";
      return "";
    default:
      return "";
  }
}

export function OrderForm({ productId }: { productId?: number }) {
  const [form, setForm] = useState<FormState>(initial);
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<File[]>([]);
  const [filesErr, setFilesErr] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "ok" | "error">("idle");

  const clientErrors = useMemo(() => {
    const e: Record<string, string> = {};
    for (const k of Object.keys(initial)) {
      const msg = validateField(k, form[k as keyof FormState]);
      if (msg) e[k] = msg;
    }
    if (filesErr) e.files = filesErr;
    if (!consent) e.consent = "Без согласия на обработку данных мы не можем принять заявку.";
    return e;
  }, [form, consent, filesErr]);

  const shown = (k: string) => (touched[k] || submitAttempted) && !!errorText(k);
  const errorText = (k: string) => clientErrors[k] || serverErrors[k] || "";
  const valid = (k: string) =>
    (touched[k] || submitAttempted) && !clientErrors[k] && form[k as keyof FormState].trim() !== "";

  const inputClass = (k: string) =>
    `input ${shown(k) ? "!border-red-400 focus:!border-red-400 focus:!ring-red-200"
      : valid(k) ? "!border-green-500" : ""}`;

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [k]: e.target.value });
    setServerErrors(({ [k]: _drop, ...rest }) => rest);
    if (state === "ok") setState("idle");
  };
  const blur = (k: string) => () => setTouched((t) => ({ ...t, [k]: true }));

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setFilesErr("");
    const next = [...selected];
    for (const f of Array.from(list)) {
      const ext = "." + (f.name.split(".").pop() ?? "").toLowerCase();
      if (!ATTACH_EXT.includes(ext)) { setFilesErr(`Недопустимый тип файла: ${f.name}. Допустимы: PDF, DOC/DOCX, XLS/XLSX, ZIP, RAR, PNG, JPG, TXT.`); continue; }
      if (f.size === 0) { setFilesErr(`Файл ${f.name} пустой.`); continue; }
      if (f.size > MAX_FILE_MB * 1024 * 1024) { setFilesErr(`Файл ${f.name} больше ${MAX_FILE_MB} МБ.`); continue; }
      if (next.length >= MAX_FILES) { setFilesErr(`Не более ${MAX_FILES} файлов.`); break; }
      next.push(f);
    }
    if (next.reduce((s, f) => s + f.size, 0) > MAX_TOTAL_MB * 1024 * 1024) {
      setFilesErr(`Суммарный объём файлов больше ${MAX_TOTAL_MB} МБ.`);
      return;
    }
    setSelected(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched(Object.fromEntries(FIELD_ORDER.map((k) => [k, true])));
    const firstBad = FIELD_ORDER.find((k) => clientErrors[k]);
    if (firstBad) { document.getElementById(FIELD_IDS[firstBad])?.focus(); return; }

    setState("sending"); setServerErrors({});
    try {
      const fd = new FormData();
      (Object.keys(initial) as (keyof FormState)[]).forEach((k) => fd.append(k, form[k]));
      fd.append("consent", String(consent));
      if (productId != null) fd.append("product_id", String(productId));
      selected.forEach((f) => fd.append("files", f));
      const res = await fetch(`${API_URL}/api/orders`, { method: "POST", body: fd });
      if (res.status === 422) {
        const data = await res.json().catch(() => null);
        const map: Record<string, string> = {};
        for (const d of data?.detail ?? []) {
          const key = Array.isArray(d?.loc) ? String(d.loc[d.loc.length - 1]) : "";
          if (key && key !== "website") map[key] = d.msg ?? "Проверьте это поле.";
        }
        setServerErrors(map); setState("error"); return;
      }
      if (!res.ok) throw new Error();
      setState("ok");
      setForm(initial); setConsent(false); setTouched({}); setSubmitAttempted(false); setSelected([]); setFilesErr("");
    } catch { setState("error"); }
  };

  const err = (k: string) => shown(k) && <p className="field-error">{errorText(k)}</p>;
  const fmtSize = (b: number) => b < 1024 ? `${b} Б` : b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} КБ` : `${(b / 1024 / 1024).toFixed(1)} МБ`;

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {/* honeypot: скрытая ловушка от спама */}
      <input type="text" name="website" value={form.website} onChange={set("website")}
             className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div>
        <label className="label" htmlFor="of-email">Email *</label>
        <input id="of-email" type="email" className={inputClass("email")} value={form.email}
               onChange={set("email")} onBlur={blur("email")} placeholder="ivan@kompaniya.ru" />
        {err("email")}
      </div>
      <div>
        <label className="label" htmlFor="of-phone">Телефон (необязательно)</label>
        <input id="of-phone" type="tel" className={inputClass("phone")} value={form.phone}
               onChange={set("phone")} onBlur={blur("phone")} placeholder="+7 (900) 000-00-00" />
        {err("phone")}
      </div>
      <div>
        <label className="label" htmlFor="of-company">Название компании *</label>
        <input id="of-company" className={inputClass("company")} maxLength={300} value={form.company}
               onChange={set("company")} onBlur={blur("company")} placeholder="ООО «Компания»" />
        {err("company")}
      </div>
      <div>
        <label className="label" htmlFor="of-inn">ИНН *</label>
        <input id="of-inn" className={inputClass("inn")} value={form.inn} maxLength={12}
               onChange={set("inn")} onBlur={blur("inn")} placeholder="10 или 12 цифр" />
        {err("inn")}
      </div>
      <div>
        <label className="label" htmlFor="of-kpp">КПП *</label>
        <input id="of-kpp" className={inputClass("kpp")} value={form.kpp} maxLength={9}
               onChange={set("kpp")} onBlur={blur("kpp")} placeholder="9 цифр" />
        {err("kpp")}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="of-address">Юридический адрес *</label>
        <input id="of-address" className={inputClass("legal_address")} maxLength={500} value={form.legal_address}
               onChange={set("legal_address")} onBlur={blur("legal_address")} />
        {err("legal_address")}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="of-contact">Контактное лицо *</label>
        <input id="of-contact" className={inputClass("contact_person")} maxLength={200} value={form.contact_person}
               onChange={set("contact_person")} onBlur={blur("contact_person")} placeholder="Иванов Иван, директор" />
        {err("contact_person")}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="of-comment">Комментарий (необязательно)</label>
        <textarea id="of-comment" className={inputClass("comment")} rows={3} maxLength={1000} value={form.comment}
                  onChange={set("comment")} onBlur={blur("comment")} />
        <p className="mt-1 text-right text-xs text-navy/40">{form.comment.length}/1000</p>
        {err("comment")}
      </div>

      <div className="sm:col-span-2">
        <label className="label" htmlFor="of-files">
          Файлы (необязательно, до {MAX_FILES} шт., до {MAX_FILE_MB} МБ каждый, суммарно до {MAX_TOTAL_MB} МБ)
        </label>
        <input id="of-files" type="file" multiple className="input"
               accept=".pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.png,.jpg,.jpeg,.txt"
               onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
               onBlur={blur("files")} />
        {selected.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-navy/70">
            {selected.map((f, i) => (
              <li key={i} className="flex items-center gap-2">
                📎 {f.name} <span className="text-navy/40">({fmtSize(f.size)})</span>
                <button type="button" className="ml-auto text-red-600 hover:underline"
                        onClick={() => { setSelected(selected.filter((_, j) => j !== i)); setFilesErr(""); }}>
                  удалить
                </button>
              </li>
            ))}
          </ul>
        )}
        {err("files")}
      </div>

      <div className="sm:col-span-2">
        <label className="flex items-start gap-2 text-sm" htmlFor="of-consent">
          <input id="of-consent" type="checkbox" checked={consent}
                 onChange={(e) => { setConsent(e.target.checked); setTouched((t) => ({ ...t, consent: true })); }}
                 className="mt-0.5 h-4 w-4 accent-cyan-dark" />
          <span>Согласен на обработку персональных данных *</span>
        </label>
        {err("consent")}
      </div>

      <div className="sm:col-span-2">
        <button type="submit" disabled={state === "sending"} className="btn-primary w-full disabled:opacity-60">
          {state === "sending" ? "Отправка…" : "Отправить заявку"}
        </button>
        {state === "ok" && (
          <p className="mt-3 text-sm font-medium text-green-700">Заявка отправлена! Мы свяжемся с вами по email.</p>
        )}
        {state === "error" && Object.keys(serverErrors).length === 0 && (
          <p className="mt-3 text-sm text-red-600">Не удалось отправить заявку. Попробуйте позже или напишите на info@rotorsoft.ru.</p>
        )}
      </div>
    </form>
  );
}