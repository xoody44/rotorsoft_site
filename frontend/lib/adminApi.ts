const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem("rs_token"));
export const setToken = (t: string) => localStorage.setItem("rs_token", t);
export const clearToken = () => localStorage.removeItem("rs_token");

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

async function parse422(res: Response): Promise<Record<string, string>> {
  const data = await res.json().catch(() => null);
  const map: Record<string, string> = {};
  for (const d of data?.detail ?? []) {
    const key = Array.isArray(d?.loc) ? String(d.loc[d.loc.length - 1]) : "";
    if (key) map[key] = typeof d.msg === "string" ? d.msg : "Проверьте это поле.";
  }
  return map;
}

async function base(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (res.status === 401 && typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/admin/login")) {
    clearToken();
    window.location.href = "/admin/login";
  }
  return res;
}

export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  const res = await base(path, { ...init, headers });
  if (!res.ok) {
    const fields = res.status === 422 ? await parse422(res) : {};
    throw new ApiError(res.status, `API error ${res.status}`, fields);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function apiForm<T = any>(path: string, fd: FormData): Promise<T> {
  const res = await base(path, { method: "POST", body: fd });
  if (!res.ok) {
    const fields = res.status === 422 ? await parse422(res) : {};
    throw new ApiError(res.status, `API error ${res.status}`, fields);
  }
  return (await res.json()) as T;
}

export async function download(path: string, filename: string) {
  const res = await base(path);
  if (!res.ok) throw new ApiError(res.status, `API error ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export type AdminOrder = {
  id: number; number: number; product_id: number | null; product_name: string | null;
  email: string; phone: string; company: string; inn: string; kpp: string;
  legal_address: string; contact_person: string; comment: string; status: string;
  amount: number | null; invoice_number: string | null; invoice_file: string | null;
  result_file: string | null; result_link: string; result_comment: string;
  created_at: string; logs: { id: number; action: string; detail: string; created_at: string }[];
  attachments: { id: number; original_name: string; size: number; vt_status: string; vt_report: string }[];
};
export type AdminProduct = {
  id: number; name: string; slug: string; short_description: string; full_description: string;
  price: number | null; status: string; product_type: string; partner_url: string | null;
  seo_title: string | null; seo_description: string | null; images: { id: number; url: string }[];
  documents: { id: number; name: string; url: string }[];
};