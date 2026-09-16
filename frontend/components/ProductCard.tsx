import Link from "next/link";
import { formatPrice, mediaUrl, type Product } from "@/lib/api";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="card card-hover flex flex-col">
      {product.images.length > 0 && (
        <div className="mb-4 overflow-hidden rounded-lg">
          <img src={mediaUrl(product.images[0])} alt={product.name} className="h-48 w-full object-cover" />
        </div>
      )}
      <h3 className="text-lg font-bold">{product.name}</h3>
      <p className="mt-2 flex-1 text-sm text-navy/70 break-words">{product.short_description}</p>
      <p className="mt-4 font-semibold">{formatPrice(product.price)}</p>
      {product.product_type === "partner" && product.partner_url ? (
        <div className="mt-4 flex gap-2">
          <a href={product.partner_url} target="_blank" rel="sponsored nofollow noopener"
             className="btn-primary flex-1">Купить</a>
          <Link href={`/products/${product.slug}`} className="btn-outline">Подробнее</Link>
        </div>
      ) : (
        <Link href={`/products/${product.slug}`} className="btn-outline mt-4 w-full">Подробнее</Link>
      )}
    </article>
  );
}