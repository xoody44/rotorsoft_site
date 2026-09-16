import { mediaUrl, type News } from "@/lib/api";

export function NewsCard({ news }: { news: News }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      {news.image_url && (
        <img src={mediaUrl(news.image_url)} alt="Новость" className="h-48 w-full object-cover" />
      )}
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-navy/50">{new Date(news.created_at).toLocaleDateString("ru-RU")}</p>
        <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-navy/80">{news.text}</p>
      </div>
    </article>
  );
}