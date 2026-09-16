import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProduct, mediaUrl } from "@/lib/api";
import { OrderForm } from "@/components/OrderForm";

type Props = { params: { slug: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct(params.slug);
  if (!p) return {};
  return {
    title: p.seo_title ?? p.name,
    description: p.seo_description ?? p.short_description,
    openGraph: { title: p.seo_title ?? p.name, description: p.seo_description ?? p.short_description },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct(params.slug);
  if (!p) notFound();
  return (
    <div className="container-site grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_420px]">
      <div className="min-w-0">
        <nav className="text-sm text-navy/60">
          <a href="/" className="hover:text-cyan-dark">Главная</a> /{" "}
          <a href="/products" className="hover:text-cyan-dark">Продукты</a> / <span className="break-words">{p.name}</span>
        </nav>
        <h1 className="mt-3 break-words text-4xl font-extrabold">{p.name}</h1>

        {p.images.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {p.images.map((img, idx) => (
              <img key={idx} src={mediaUrl(img)} alt={`${p.name} ${idx + 1}`}
                   className="h-64 w-full rounded-lg object-cover sm:h-72" />
            ))}
          </div>
        )}

        <p className="mt-6 whitespace-pre-line break-words leading-7 text-navy/80">{p.full_description}</p>

        {p.documents.length > 0 && (
          <div className="card mt-8">
            <h2 className="text-lg font-bold">Документы</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {p.documents.map((d) => (
                <li key={d.id}>
                  <a href={mediaUrl(d.url)} target="_blank" rel="noopener"
                     className="font-medium break-words text-cyan-dark hover:underline">📄 {d.name}</a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <aside className="card h-fit min-w-0">
        {p.product_type === "partner" && p.partner_url ? (
          <>
            <h2 className="mb-3 text-lg font-bold">Покупка у партнёра</h2>
            <p className="mb-4 text-sm text-navy/70">
              Этот продукт продаётся на сайте нашего партнёра. Оплата и оформление — на его стороне.
            </p>
            <a href={p.partner_url} target="_blank" rel="sponsored nofollow noopener" className="btn-primary w-full">
              Купить у партнёра
            </a>
          </>
        ) : (
          <>
            <h2 className="mb-4 text-lg font-bold">Оставить заявку</h2>
            <OrderForm productId={p.id} />
          </>
        )}
      </aside>
    </div>
  );
}