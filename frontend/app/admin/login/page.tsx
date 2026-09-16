"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken, ApiError } from "@/lib/adminApi";
import { LogoMark } from "@/components/Logo";


export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<{ u?: boolean; p?: boolean }>({});
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { if (getToken()) router.replace("/admin/orders"); }, [router]);

  const uErr = !username.trim() ? "Введите логин." : "";
  const pErr = !password ? "Введите пароль." : "";
  const show = (k: "u" | "p") => touched[k] || attempted;
  const cls = (err: string, k: "u" | "p") => `input ${show(k) && err ? "!border-red-400 focus:!border-red-400 focus:!ring-red-200" : ""}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttempted(true);
    setError("");
    if (uErr || pErr) {
      if (uErr) document.getElementById("login-username")?.focus();
      else document.getElementById("login-password")?.focus();
      return;
    }
    try {
  const data = await api<{ access_token: string }>("/api/admin/login",
    { method: "POST", body: JSON.stringify({ username: username.trim(), password }) });
  setToken(data.access_token);
  router.replace("/admin/orders");
} catch (e) {
  if (e instanceof ApiError) {
    if (e.status === 429) setError("Слишком много попыток. Подождите 10 минут.");
    else if (e.status === 401) setError("Неверный логин или пароль.");
    else setError(`Ошибка входа (${e.status}).`);
  } else setError("Ошибка соединения с сервером.");
}
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4">
      <form onSubmit={submit} noValidate className="card w-full max-w-sm p-8 text-center">
        <LogoMark className="mx-auto h-12 w-12" />
        <p className="mt-2 text-xl font-bold">RotorSoft</p>
        <h1 className="mt-6 text-lg font-bold">Вход в админ-панель</h1>
        <label className="label mt-4 text-left" htmlFor="login-username">Логин</label>
        <input id="login-username" className={cls(uErr, "u")} value={username} autoComplete="username"
               onChange={(e) => setUsername(e.target.value)}
               onBlur={() => setTouched((t) => ({ ...t, u: true }))} />
        {show("u") && uErr && <p className="field-error text-left">{uErr}</p>}
        <label className="label mt-3 text-left" htmlFor="login-password">Пароль</label>
        <input id="login-password" type="password" className={cls(pErr, "p")} value={password} autoComplete="current-password"
               onChange={(e) => setPassword(e.target.value)}
               onBlur={() => setTouched((t) => ({ ...t, p: true }))} />
        {show("p") && pErr && <p className="field-error text-left">{pErr}</p>}
        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
        <button className="btn-primary mt-5 w-full">Войти</button>
        <p className="mt-3 text-xs text-navy/50">Доступ только для администратора</p>
      </form>
    </div>
  );
}