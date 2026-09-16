export type ProductDoc = { id: number; name: string; url: string };
export type Product = {
  id: number; name: string; slug: string;
  short_description: string; full_description: string;
  price: number | null; documents: ProductDoc[]; images: string[];
  product_type: "own" | "partner"; partner_url: string | null;
  seo_title: string | null; seo_description: string | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function mediaUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith("http")) return url;
  return `${API_URL}${url}`;
}

export async function getProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${API_URL}/api/products`, {
      // В dev-режиме кэш отключён; в проде — обновление раз в 30 секунд
      ...(process.env.NODE_ENV === "development"
        ? { cache: "no-store" }
        : { next: { revalidate: 30 } }),
    });
    return res.ok ? res.json() : [];
  } catch { return []; }
}

export async function getProduct(slug: string): Promise<Product | null> {
  try {
    const res = await fetch(`${API_URL}/api/products/${slug}`, {
      ...(process.env.NODE_ENV === "development"
        ? { cache: "no-store" }
        : { next: { revalidate: 60 } }),
    });
    return res.ok ? res.json() : null;
  } catch { return null; }
}

export function formatPrice(price: number | null): string {
  return price == null ? "Цена рассчитывается индивидуально" : `от ${price.toLocaleString("ru-RU")} ₽`;
}

export type News = { id: number; text: string; image_url: string | null; created_at: string };

export async function getNews(): Promise<News[]> {
  try {
    const res = await fetch(`${API_URL}/api/news`, {
      ...(process.env.NODE_ENV === "development"
        ? { cache: "no-store" }
        : { next: { revalidate: 60 } }),
    });
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}