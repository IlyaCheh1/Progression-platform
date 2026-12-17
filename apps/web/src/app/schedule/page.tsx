"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SCHEDULE_LEAD_SOURCE, validateLandingLeadInput, type LandingLeadFieldErrors } from "@/lib/landing/lead";
import { submitPublicLead } from "@/lib/landing/submit-lead";
import { bookTrial, fetchPublicSchedule, joinWaitlist, type SessionRow } from "@/lib/school-api";
import { loadSession } from "@/lib/session";

export default function SchedulePage() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [telegram, setTelegram] = useState("");
  const [maxLogin, setMaxLogin] = useState("");
  const [fieldErrors, setFieldErrors] = useState<LandingLeadFieldErrors>({});

  useEffect(() => {
    fetchPublicSchedule()
      .then(setSessions)
      .catch(() => setError("Расписание недоступно."));
  }, []);

  async function onBook(sessionId: string) {
    const user = loadSession();
    setMessage("");
    setError("");
    const session = sessions.find((item) => item.id === sessionId);
    const signupName = name.trim() || user?.name.trim() || "";
    const parsed = validateLandingLeadInput({
      name: signupName,
      phone,
      telegram,
      max: maxLogin,
      source: SCHEDULE_LEAD_SOURCE,
      comment: session ? `Пробное: ${session.title}` : "Пробное занятие",
    });
    if (!parsed.ok) {
      setFieldErrors(parsed.errors);
      setError(parsed.errors.contact ?? parsed.errors.name ?? "Укажите имя и телефон, Telegram или МАХ.");
      return;
    }
    setFieldErrors({});
    const lead = await submitPublicLead(parsed.value);
    if (!lead.ok) {
      setError(lead.message);
      return;
    }
    if (!user) {
      setMessage("Заявка сохранена в CRM. Чтобы занять место в группе, войдите как ученик.");
      return;
    }
    try {
      const b = await bookTrial(user, sessionId);
      setMessage(`Запись подтверждена: ${b.id}. Заявка в CRM.`);
    } catch {
      try {
        const w = await joinWaitlist(user, sessionId);
        setMessage(`Группа заполнена — вы в waitlist, позиция ${w.position}. Заявка в CRM.`);
      } catch {
        setError("Заявка сохранена в CRM. Запись на занятие не подтверждена.");
      }
    }
  }

  return (
    <main className="min-h-screen bg-mos-bg px-4 py-10 text-mos-text">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm text-mos-accent underline">
          ← На главную
        </Link>
        <h1 className="mt-4 font-cinzel text-3xl">Расписание групп</h1>
        <form className="mt-6 grid gap-3" onSubmit={(event) => event.preventDefault()}>
          <p className="text-sm text-mos-muted">Для записи нужны имя и телефон, логин Telegram или логин в МАХ.</p>
          <label className="block text-sm">
            Имя
            <input className="mt-1 w-full rounded border border-mos-border bg-transparent px-3 py-2" value={name} onChange={(event) => setName(event.target.value)} />
            {fieldErrors.name ? <span className="mt-1 block text-red-400">{fieldErrors.name}</span> : null}
          </label>
          <label className="block text-sm">
            Телефон
            <input className="mt-1 w-full rounded border border-mos-border bg-transparent px-3 py-2" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+7" />
            {fieldErrors.phone ? <span className="mt-1 block text-red-400">{fieldErrors.phone}</span> : null}
          </label>
          <label className="block text-sm">
            Telegram
            <input className="mt-1 w-full rounded border border-mos-border bg-transparent px-3 py-2" value={telegram} onChange={(event) => setTelegram(event.target.value)} placeholder="@username" />
            {fieldErrors.telegram ? <span className="mt-1 block text-red-400">{fieldErrors.telegram}</span> : null}
          </label>
          <label className="block text-sm">
            МАХ
            <input className="mt-1 w-full rounded border border-mos-border bg-transparent px-3 py-2" value={maxLogin} onChange={(event) => setMaxLogin(event.target.value)} placeholder="логин" />
            {fieldErrors.max ? <span className="mt-1 block text-red-400">{fieldErrors.max}</span> : null}
          </label>
          {fieldErrors.contact ? <p className="text-sm text-red-400">{fieldErrors.contact}</p> : null}
        </form>
        {message && <p className="mt-4 text-green-400">{message}</p>}
        {error && <p className="mt-4 text-red-400">{error}</p>}
        <ul className="mt-6 space-y-4">
          {sessions.map((s) => (
            <li key={s.id} className="rounded border border-mos-border p-4">
              <h2 className="font-golos font-semibold">{s.title}</h2>
              <p className="text-sm opacity-70">
                {new Date(s.startsAt).toLocaleString("ru-RU")} · мест {s.enrolled}/{s.capacity}
              </p>
              <button
                type="button"
                onClick={() => void onBook(s.id)}
                className="mt-3 rounded bg-mos-accent px-4 py-2 text-sm font-medium text-black"
              >
                Записаться на пробное
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
