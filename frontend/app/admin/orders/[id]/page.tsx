"use client";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { api, apiForm, download, ApiError, type AdminOrder } from "@/lib/adminApi";
import { STATUS_RU } from "@/lib/statuses";
import { isEmail, isPhone, isInn, isKpp, isPosInt, isUrl } from "@/lib/validate";

const FIELDS: [string, string][] = [
  ["email", "Email"], ["phone", "Телефон"], ["company", "Компания"],
  ["inn", "ИНН"], ["kpp", "КПП"], ["legal_address", "Юридический адрес"],
  ["contact_person", "Контактное лицо"], ["comment", "Комментарий"],
];
const DRAFT_ORDER = ["email", "phone", "company", "inn", "kpp", "legal_address", "contact_person", "comment", "amount"];

function vDraft(key: string, d: Record<string, string>): string {
  const v = (d[key] ?? "").trim();
  switch (key) {
    case "email": if (!v) return "Укажите email."; if (!isEmail(v)) return "Некорректный email."; return "";
    case "phone": if (v && !isPhone(v)) return "Телефон: минимум 10 цифр, допустимы + ( ) -."; return "";
    case "company": if (!v) return "Укажите компанию."; if (v.length > 300) return "Длиннее 300 символов."; return "";
    case "inn": if (!v) return "Укажите ИНН."; if (!isInn(v)) return "ИНН — 10 или 12 цифр."; return "";
    case "kpp": if (!v) return "Укажите КПП."; if (!isKpp(v)) return "КПП — 9 цифр."; return "";
    case "legal_address": if (!v) return "Укажите юридический адрес."; if (v.length > 500) return "Длиннее 500 символов."; return "";
    case "contact_person": if (!v) return "Укажите контактное лицо."; if (v.length > 200) return "Длиннее 200 символов."; return "";
    case "comment": if (v.length > 1000) return "Длиннее 1000 символов."; return "";
    case "amount": if (v && !isPosInt(v)) return "Сумма — целое положительное число."; return "";
    default: return "";
  }
}

export default function AdminOrderPage({ params }: { params: { id: string } }) {
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [edit, setEdit] = useState(false);
  const [draft, setDraftState] = useState<Record<string, string>>({});
  const [dTouched, setDTouched] = useState<Record<string, boolean>>({});
  const [dAttempted, setDAttempted] = useState(false);
  const [dServer, setDServer] = useState<Record<string, string>>({});
  const [newStatus, setNewStatus] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invErr, setInvErr] = useState("");
  const [resultLink, setResultLink] = useState("");
  const [resLinkErr, setResLinkErr] = useState("");
  const [resultComment, setResultComment] = useState("");
  const [resCommentErr, setResCommentErr] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(() =>
    api<AdminOrder>(`/api/admin/orders/${params.id}`).then((o) => { setOrder(o); setNewStatus(o.status); }),
    [params.id]);
  useEffect(() => { load(); }, [load]);

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 5000); };
  const run = async (fn: () => Promise<unknown>, ok: string, onErr?: (e: unknown) => void) => {
    try { await fn(); flash(ok); load(); }
    catch (e) {
      if (onErr) onErr(e);
      else flash(e instanceof ApiError
        ? `Ошибка ${e.status}: ${Object.values(e.fields)[0] ?? "проверьте данные."}`
        : `Ошибка: ${(e as Error).message}`);
    }
  };
  if (!order) return <AdminShell><p className="text-navy/60">Загрузка…</p></AdminShell>;

  const dErrText = (k: string) => vDraft(k, draft) || dServer[k] || "";
  const dShown = (k: string) => (dTouched[k] || dAttempted) && !!dErrText(k);
  const dValid = (k: string) => (dTouched[k] || dAttempted) && !vDraft(k, draft) && (draft[k] ?? "").trim() !== "";
  const dClass = (k: string) =>
    `input ${dShown(k) ? "!border-red-400 focus:!border-red-400 focus:!ring-red-200" : dValid(k) ? "!border-green-500" : ""}`;

  const setDraft = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDraftState({ ...draft, [k]: e.target.value });
    setDServer(({ [k]: _drop, ...rest }) => rest);
  };

  const startEdit = () => {
    setDraftState({ ...Object.fromEntries(FIELDS.map(([k]) => [k, (order as any)[k] ?? ""])), amount: order.amount?.toString() ?? "" });
    setDTouched({}); setDAttempted(false); setDServer({}); setEdit(true);
  };
  const saveEdit = async () => {
    setDAttempted(true);
    const firstBad = DRAFT_ORDER.find((k) => vDraft(k, draft) || dServer[k]);
    if (firstBad) { document.getElementById(`od-${firstBad}`)?.focus(); return; }
    const { amount, ...rest } = draft;
    await run(() => api(`/api/admin/orders/${order.id}`,
      { method: "PUT", body: JSON.stringify({ ...rest, amount: amount ? Number(amount) : null }) }),
      "Данные заказа сохранены",
      (e) => { if (e instanceof ApiError) setDServer(e.fields); });
    setEdit(false);
  };

  const genInvoice = () => {
    if (invoiceAmount && !isPosInt(invoiceAmount)) { setInvErr("Сумма — целое положительное число."); return; }
    setInvErr("");
    run(() => api(`/api/admin/orders/${order.id}/invoice`,
      { method: "POST", body: JSON.stringify({ amount: invoiceAmount ? Number(invoiceAmount) : null }) }),
      "Счёт сформирован");
  };

  const attachResult = async () => {
    let bad = false;
    if (resultLink && !isUrl(resultLink)) { setResLinkErr("Ссылка должна начинаться с http:// или https://"); bad = true; } else setResLinkErr("");
    if (resultComment.length > 1000) { setResCommentErr("Длиннее 1000 символов."); bad = true; } else setResCommentErr("");
    if (bad) return;
    const fd = new FormData();
    if (file) {
      if (file.size > 10 * 1024 * 1024) { flash("Файл больше 10 МБ — укажите ссылку на внешнее облако"); return; }
      fd.append("file", file);
    }
    fd.append("result_link", resultLink);
    fd.append("result_comment", resultComment);
    await run(() => apiForm(`/api/admin/orders/${order.id}/result`, fd), "Результат прикреплён");
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="text-3xl font-extrabold">Заказ #{order.number}</h1>
        <StatusBadge status={order.status} />
        <div className="ml-auto flex gap-2">
          <select className="input w-44" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
            {Object.entries(STATUS_RU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn-primary" onClick={() => run(() =>
            api(`/api/admin/orders/${order.id}/status`, { method: "POST", body: JSON.stringify({ status: newStatus }) }),
            "Статус обновлён")}>Сменить статус</button>
        </div>
      </div>
      {msg && <p className="mt-3 inline-block rounded-lg bg-cyan/25 px-4 py-2 text-sm font-medium">{msg}</p>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <section className="card h-fit min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Данные клиента</h2>
            {edit
              ? <button className="btn-primary !px-4 !py-1.5" onClick={saveEdit}>Сохранить</button>
              : <button className="btn-outline !px-4 !py-1.5" onClick={startEdit}>Редактировать</button>}
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            {FIELDS.map(([k, label]) => (
              <div key={k} className="grid grid-cols-[170px_minmax(0,1fr)] gap-3 border-b border-navy/5 pb-2">
                <dt className="text-navy/60">{label}</dt>
                <dd className="min-w-0">
                  {edit ? (
                    <>
                      {k === "comment"
                        ? <textarea id={`od-${k}`} className={dClass(k)} rows={2} value={draft[k] ?? ""}
                            onChange={setDraft(k)} onBlur={() => setDTouched((t) => ({ ...t, [k]: true }))} />
                        : <input id={`od-${k}`} className={dClass(k)} value={draft[k] ?? ""}
                            onChange={setDraft(k)} onBlur={() => setDTouched((t) => ({ ...t, [k]: true }))} />}
                      {dShown(k) && <p className="field-error">{dErrText(k)}</p>}
                    </>
                  ) : <span className="font-medium break-words">{(order as any)[k] || "—"}</span>}
                </dd>
              </div>
            ))}
            <div className="grid grid-cols-[170px_minmax(0,1fr)] gap-3">
              <dt className="text-navy/60">Сумма, ₽</dt>
              <dd className="min-w-0">
                {edit ? (
                  <>
                    <input id="od-amount" className={dClass("amount")} value={draft.amount ?? ""}
                           onChange={setDraft("amount")} onBlur={() => setDTouched((t) => ({ ...t, amount: true }))} />
                    {dShown("amount") && <p className="field-error">{dErrText("amount")}</p>}
                  </>
                ) : <span className="font-medium break-words">{order.amount?.toLocaleString("ru-RU") ?? "—"}</span>}
              </dd>
            </div>
          </dl>
        </section>

        <div className="min-w-0 space-y-6">
          <section className="card">
            <h2 className="text-lg font-bold">Счёт</h2>
            <p className="mt-2 text-sm">Номер счёта: <b>{order.invoice_number ?? "—"}</b> · Сумма: <b>{order.amount ? `${order.amount.toLocaleString("ru-RU")} ₽` : "—"}</b></p>
            <div className="mt-3 flex gap-2">
              <div className="flex-1">
                <input className={`input ${invErr ? "!border-red-400" : ""}`} placeholder="Сумма счёта, ₽" value={invoiceAmount}
                       onChange={(e) => { setInvoiceAmount(e.target.value); setInvErr(""); }} />
                {invErr && <p className="field-error">{invErr}</p>}
              </div>
              <button className="btn-primary whitespace-nowrap" onClick={genInvoice}>Сформировать PDF-счёт</button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-outline" onClick={() =>
                download(`/api/admin/orders/${order.id}/invoice`, `invoice_${order.invoice_number ?? order.number}.pdf`)}>Скачать счёт</button>
              <button className="btn-outline" onClick={() => run(() =>
                api(`/api/admin/orders/${order.id}/invoice/send`, { method: "POST" }), "Счёт отправлен на email")}>Отправить счёт на email</button>
            </div>
          </section>

          <section className="card">
            <h2 className="text-lg font-bold">Результат</h2>
            <label className="label mt-3">Файл (до 10 МБ)</label>
            <input type="file" className="input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {order.result_file && <p className="mt-1 break-words text-xs text-navy/60">Прикреплён: {order.result_file}</p>}
            <label className="label mt-3">Или ссылка на результат</label>
            <input className={`input ${resLinkErr ? "!border-red-400" : ""}`} placeholder="https://cloud.example/…"
                   value={resultLink} onChange={(e) => { setResultLink(e.target.value); setResLinkErr(""); }} />
            {resLinkErr && <p className="field-error">{resLinkErr}</p>}
            <label className="label mt-3">Комментарий к результату</label>
            <textarea className={`input ${resCommentErr ? "!border-red-400" : ""}`} rows={2} value={resultComment}
                      onChange={(e) => { setResultComment(e.target.value); setResCommentErr(""); }} />
            {resCommentErr && <p className="field-error">{resCommentErr}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-outline" onClick={attachResult}>Прикрепить</button>
              <button className="btn-primary" onClick={() => run(() =>
                api(`/api/admin/orders/${order.id}/result/send`, { method: "POST" }),
                "Результат отправлен, заказ завершён")}>Отправить результат</button>
            </div>
          </section>

          <section className="card">
            <h2 className="text-lg font-bold">Файлы клиента</h2>
            {order.attachments.length === 0 && <p className="mt-2 text-sm text-navy/60">Файлы не приложены.</p>}
            <ul className="mt-3 space-y-3 text-sm">
              {order.attachments.map((a) => (
                <li key={a.id} className="rounded-lg border border-navy/10 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium break-words">📎 {a.original_name}</span>
                    <span className="text-xs text-navy/50">{(a.size / 1024).toFixed(0)} КБ</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      a.vt_status === "clean" ? "bg-green-200 text-green-900"
                      : a.vt_status === "malicious" ? "bg-red-200 text-red-900"
                      : a.vt_status === "error" ? "bg-amber-200 text-amber-900"
                      : "bg-slate-200 text-slate-700"}`}>
                      {a.vt_status === "clean" ? "чисто" : a.vt_status === "malicious" ? "ОПАСНО" : a.vt_status === "error" ? "ошибка проверки" : "не проверен"}
                    </span>
                    <div className="ml-auto flex gap-2">
                      <button className="btn-outline !px-3 !py-1"
                              onClick={() => download(`/api/admin/orders/${order.id}/attachments/${a.id}`, a.original_name)}>Скачать</button>
                      <button className="btn-outline !px-3 !py-1"
                              onClick={() => run(() => api(`/api/admin/orders/${order.id}/attachments/${a.id}/vt-scan`, { method: "POST" }), "Проверка VirusTotal завершена")}>
                        Проверить на VirusTotal
                      </button>
                    </div>
                  </div>
                  {a.vt_report && <p className="mt-1 break-words text-xs text-navy/60">{a.vt_report}</p>}
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="text-lg font-bold">Логи</h2>
            <ul className="mt-3 space-y-2 text-xs text-navy/70">
              {order.logs.map((l) => (
                <li key={l.id} className="break-words"><b>{new Date(l.created_at).toLocaleString("ru-RU")}</b> — {l.action}: {l.detail}</li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}