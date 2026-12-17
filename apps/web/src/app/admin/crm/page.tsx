"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ADULT_COURSE_SLIDES } from "@/lib/landing/adult-directions";
import type { LandingLeadRequest } from "@/lib/landing/lead";
import { fetchLeads } from "@/lib/school-api";
import { authHeaders, isAdminPrincipal, loadSession } from "@/lib/session";
import { routes } from "@/lib/routes";

type SchoolLead = {
  id: string;
  name: string;
  stage: string;
  phone?: string;
  email?: string;
  direction?: string;
  source?: string;
  utm?: string;
  createdAt?: string;
};

type Row = {
  id: string;
  name: string;
  phone?: string;
  telegram?: string;
  max?: string;
  email?: string;
  direction?: string;
  source?: string;
  stage?: string;
  comment?: string;
  createdAt?: string;
};

const SOURCE_LABEL: Record<string, string> = {
  "landing-join": "Главная",
  "course-enroll": "Курс",
  "tariff-purchase": "Записаться",
  "schedule-trial": "Расписание",
};

function directionLabel(value?: string): string {
  if (!value) return "—";
  const slide = ADULT_COURSE_SLIDES.find((item) => item.courseSlug === value || item.key === value);
  return slide?.title ?? value;
}

function personKey(name: string, phone?: string): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  return `${name.trim().toLowerCase()}|${digits}`;
}

export default function AdminCrmPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const user = loadSession();
    if (!user || !isAdminPrincipal(user.roles)) {
      router.replace(routes.login);
      return;
    }

    let cancelled = false;
    void (async () => {
      const [localRes, schoolRows] = await Promise.all([
        fetch("/api/leads", { headers: authHeaders(user) })
          .then(async (res) => {
            if (!res.ok) return { status: res.status, items: [] as LandingLeadRequest[] };
            const data = (await res.json()) as { items?: LandingLeadRequest[] };
            return { status: 200, items: data.items ?? [] };
          })
          .catch(() => ({ status: 0, items: [] as LandingLeadRequest[] })),
        fetchLeads(user)
          .then((items) => items as SchoolLead[])
          .catch(() => [] as SchoolLead[]),
      ]);
      if (cancelled) return;
      if (localRes.status === 401 || localRes.status === 403) {
        setError("Нужна роль администратора школы.");
      } else if (localRes.status !== 200 && schoolRows.length === 0) {
        setError("Не удалось загрузить заявки. Проверьте school-api.");
      }

      const localKeys = new Set(
        localRes.items.map((item) => personKey(item.name, item.phone)).filter(Boolean),
      );
      const fromSite: Row[] = localRes.items.map((item) => ({
        id: item.id,
        name: item.name,
        phone: item.phone,
        telegram: item.telegram,
        max: item.max,
        email: item.email,
        direction: item.direction,
        source: item.source,
        comment: item.comment,
        createdAt: item.createdAt,
        stage: "inquiry",
      }));
      const fromSchool: Row[] = schoolRows
        .filter((lead) => {
          const key = personKey(lead.name, lead.phone);
          return !key || !localKeys.has(key);
        })
        .map((lead) => ({
          id: lead.id,
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          direction: lead.direction,
          source: lead.source,
          comment: lead.utm,
          stage: lead.stage,
          createdAt: lead.createdAt,
        }));
      setRows([...fromSite, ...fromSchool]);
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <main className="min-h-screen bg-mos-bg px-4 py-8 text-mos-text">
      <div className="mx-auto max-w-3xl">
        <Link href={routes.admin} className="text-sm underline">
          ← Админ
        </Link>
        <h1 className="mt-4 font-cinzel text-2xl">CRM — заявки</h1>
        <p className="mt-2 text-sm text-mos-muted">
          Сюда попадают заявки с кнопок «Записаться»: пробное занятие, направление курса и запись на пробное в расписании.
        </p>
        {error ? <p className="mt-4 text-sm text-red-400">{error}</p> : null}
        <ul className="mt-6 space-y-2">
          {rows.map((lead) => (
            <li key={lead.id} className="rounded border border-mos-border p-3 text-sm">
              <strong>{lead.name}</strong>
              {lead.phone ? ` · ${lead.phone}` : ""}
              {lead.telegram ? ` · Telegram @${lead.telegram.replace(/^@+/, "")}` : ""}
              {lead.max ? ` · МАХ ${lead.max}` : ""}
              {lead.email ? ` · ${lead.email}` : ""}
              <p className="mt-1 text-mos-muted">
                {SOURCE_LABEL[lead.source ?? ""] ?? lead.source ?? "CRM"} · {directionLabel(lead.direction)} ·{" "}
                {lead.stage ?? "inquiry"}
              </p>
              {lead.comment ? <p className="mt-2 whitespace-pre-wrap text-mos-text/80">{lead.comment}</p> : null}
              {lead.createdAt ? (
                <p className="mt-2 text-xs text-mos-muted">{new Date(lead.createdAt).toLocaleString("ru-RU")}</p>
              ) : null}
            </li>
          ))}
          {rows.length === 0 && !error ? <li className="opacity-60">Заявок пока нет</li> : null}
        </ul>
      </div>
    </main>
  );
}
