export const STATUS_RU: Record<string, string> = {
  new: "Новая", invoice_issued: "Счёт выставлен", awaiting_payment: "Ожидает оплаты",
  paid: "Оплачен", in_progress: "В работе", done: "Завершён", cancelled: "Отменён",
};
export const STATUS_STYLE: Record<string, string> = {
  new: "bg-cyan/40 text-navy-dark", invoice_issued: "bg-sky-200 text-sky-900",
  awaiting_payment: "bg-amber-200 text-amber-900", paid: "bg-green-200 text-green-900",
  in_progress: "bg-orange-200 text-orange-900", done: "bg-slate-200 text-slate-700",
  cancelled: "bg-red-200 text-red-900",
};