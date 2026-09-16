import Link from "next/link";
import { LogoMark } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="container-site flex flex-col items-center py-24 text-center">
      <LogoMark className="h-14 w-14" />
      <p className="mt-8 text-[8rem] font-extrabold leading-none md:text-[10rem]">4<span className="text-cyan">0</span>4</p>
      <h1 className="mt-4 text-3xl font-bold">Страница не найдена</h1>
      <p className="mt-3 text-navy/70">Возможно, страница была перемещена или удалена.</p>
      <Link href="/" className="btn-primary mt-8">На главную</Link>
    </div>
  );
}