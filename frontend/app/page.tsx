import type { Metadata } from "next";
import Link from "next/link";
import { getProducts, getNews } from "@/lib/api";
import { ProductCard } from "@/components/ProductCard";
import { NewsCard } from "@/components/NewsCard";

export const metadata: Metadata = {
  title: "Главная",
  description:
    "RotorSoft — инженерное ПО и VR/AR-решения: CAD-система для проектирования роторных механизмов, VR-тренажёры для профориентации, AR-экскурсии для музеев, иммерсивная реклама. Работаем с юрлицами по всей России.",
};

export default async function HomePage() {
  const products = await getProducts();
  const news = await getNews();
  return (
    <>
      <section className="container-site py-20 text-center">
        <h1 className="anim-fade-up mx-auto max-w-3xl text-4xl font-extrabold md:text-5xl">
          Цифровые решения для промышленности, образования и маркетинга
        </h1>
        <p className="anim-fade-up anim-delay-1 mx-auto mt-4 max-w-2xl text-lg text-navy/70">
          Проект реализован при поддержке Фонда содействия инновациям в рамках программы "Студенческий стартап" Платформы университетского технологического предпринимательства федерального проекта "Технологии", входящего в состав национального проекта "Эффективная и конкурентная экономика"
        </p>
        <div className="anim-fade-up anim-delay-2 mt-8 flex flex-wrap justify-center gap-4">
          <Link href="/products" className="btn-primary">Смотреть продукты</Link>
          <Link href="/#contacts" className="btn-outline">Связаться с нами</Link>
        </div>
      </section>

      <section className="container-site py-10">
        <h2 className="text-2xl font-bold">О компании</h2>
        <div className="mt-3 max-w-3xl space-y-4 leading-7 text-navy/80">
          <p>
            RotorSoft — новаторская IT-компания из Кургана. Мы работаем на стыке двух компетенций — автоматизации сложных и трудоемких инженерных расчетов и современных VR/AR-технологий. Это позволяет решать задачи, где нужны и
            математическая строгость, и наглядность: составлять технические документации, обучать специалистов
            в виртуальной среде и оживлять музейные экспозиции дополненной реальностью.
          </p>
          <p>
            Берём на себя весь цикл — от консультации и расчёта до внедрения и сопровождения. Каждый продукт —
            законченное решение для своей отрасли, а не «коробочный инструмент»: клиент получает готовый к работе
            инструмент.
          </p>
        </div>
        <h3 className="mt-8 text-lg font-bold">С кем мы работаем</h3>
        <ul className="mt-3 max-w-3xl list-disc space-y-2 pl-6 leading-6 text-navy/80">
          <li>Конструкторские бюро и производственные предприятия — автоматизированное проектирование технических документаций для некруглых планетарно‑роторных механизмов;</li>
          <li>Колледжи и университеты — VR-тренажёры для осознанного выбора профессии и снижения отсева;</li>
          <li>Музеи и объекты культурного наследия — цифровые экспозиции с элементами дополненной реальности;</li>
          <li>Производители сложной техники — интерактивные VR/AR-презентации вместо буклетов и слайдов;</li>
          <li>Учебные центры и службы спасения — симуляторы безопасного поведения в критических ситуациях.</li>
        </ul>
      </section>

      {news.length > 0 && (
        <section className="container-site py-10">
          <h2 className="text-2xl font-bold">Новости</h2>
          <div className="news-scroll mt-6 max-h-[560px] overflow-y-auto pr-2">
            <div className="grid gap-6 sm:grid-cols-2">
              {news.map((n) => <NewsCard key={n.id} news={n} />)}
            </div>
          </div>
        </section>
      )}

      <section id="products" className="container-site py-10">
        <h2 className="text-2xl font-bold">Наши продукты</h2>
        {products.length ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <p className="mt-6 text-navy/60">Список продуктов будет опубликован в ближайшее время.</p>
        )}
      </section>
    </>
  );
}