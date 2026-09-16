"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-site flex flex-col items-center py-24 text-center">
      <p className="text-[8rem] font-extrabold leading-none md:text-[10rem]">5<span className="text-cyan">0</span>0</p>
      <h1 className="mt-4 text-3xl font-bold">Серверная ошибка</h1>
      <p className="mt-3 text-navy/70">Мы уже исправляем проблему. Пожалуйста, обновите страницу позже.</p>
      <button onClick={reset} className="btn-primary mt-8">Попробовать снова</button>
    </div>
  );
}