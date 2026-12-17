import type { LandingLeadInput } from "./lead";

export async function submitPublicLead(
  input: LandingLeadInput,
): Promise<{ ok: true; id?: string } | { ok: false; message: string }> {
  try {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.status === 429) {
      return { ok: false, message: "Слишком много заявок. Подождите пару минут." };
    }
    if (!res.ok) {
      return { ok: false, message: "Не удалось отправить заявку." };
    }
    const data = (await res.json()) as { id?: string };
    return { ok: true, id: data.id };
  } catch {
    return { ok: false, message: "Сеть недоступна. Попробуйте ещё раз." };
  }
}
