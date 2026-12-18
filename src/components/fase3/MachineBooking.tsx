"use client";
import { useActionState, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { createServiceRequest } from "@/lib/actions/fase3";
import type { Machine, MachineBusy, Municipality } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const MAX_MONTHS_AHEAD = 5;

/** Fecha local AAAA-MM-DD (sin pasar por UTC, para que no cambie de día). */
function key(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addDays(k: string, n: number) {
  const [y, m, d] = k.split("-").map(Number);
  return key(new Date(y, m - 1, d + n));
}
function daysBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}

type DayState = "libre" | "pedida" | "reservada" | "pasado";

/**
 * Banco de maquinaria: se elige una máquina, se ven en un calendario los días
 * libres, pedidos y reservados, y se marcan los días que se quieren.
 */
export function MachineBooking({
  machines,
  busy,
  loggedIn,
  blocked,
  municipalities,
  defaultMunicipality,
  defaultPhone,
  lock,
}: {
  machines: Machine[];
  busy: MachineBusy[];
  loggedIn: boolean;
  blocked: boolean;
  municipalities: Municipality[];
  defaultMunicipality: string | null;
  defaultPhone: string | null;
  /** Si no puede reservar (no es socio particular o empresa): el candado en lugar del calendario. */
  lock?: ReactNode;
}) {
  const t = useTranslations("solicitudes.calendar");
  const tf = useTranslations("solicitudes.form");
  const locale = useLocale();
  const [state, action, pending] = useActionState(createServiceRequest, undefined);
  const [machineId, setMachineId] = useState<number | null>(machines.find((m) => m.available)?.id ?? null);
  const today = key(new Date());
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const machine = machines.find((m) => m.id === machineId) ?? null;

  // Estado de cada día ocupado de la máquina elegida.
  const busyDays = useMemo(() => {
    const map = new Map<string, DayState>();
    for (const b of busy) {
      if (b.machine_id !== machineId) continue;
      for (let k = b.start_date; k <= b.end_date; k = addDays(k, 1)) {
        if (map.get(k) !== "reservada") map.set(k, b.status === "en_marcha" ? "reservada" : "pedida");
      }
    }
    return map;
  }, [busy, machineId]);

  const stateOf = (k: string): DayState => (k < today ? "pasado" : busyDays.get(k) ?? "libre");

  function pickMachine(id: number) {
    setMachineId(id);
    setStart(null);
    setEnd(null);
    setWarning(null);
  }

  function pickDay(k: string) {
    setWarning(null);
    if (stateOf(k) !== "libre") return;
    if (!start || end || k < start) {
      setStart(k);
      setEnd(null);
      return;
    }
    // Segundo clic: fin del periodo. Todos los días de en medio tienen que estar libres.
    for (let d = start; d <= k; d = addDays(d, 1)) {
      if (stateOf(d) !== "libre") {
        setWarning(t("rangeBusy"));
        setStart(k);
        setEnd(null);
        return;
      }
    }
    if (daysBetween(start, k) > 60) {
      setWarning(t("tooLong"));
      return;
    }
    setEnd(k);
  }

  // Cuadrícula del mes: semanas que empiezan en lunes.
  const first = new Date(month.y, month.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => key(new Date(month.y, month.m, i + 1))),
  ];
  const now = new Date();
  const monthIndex = (month.y - now.getFullYear()) * 12 + month.m - now.getMonth();
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(first);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(2024, 0, 1 + i)),
  );
  const fmt = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    return new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long" }).format(new Date(y, m - 1, d));
  };
  const last = end ?? start;
  const nDays = start && last ? daysBetween(start, last) + 1 : 0;

  const STYLE: Record<DayState, string> = {
    libre: "bg-[#DCEBC9] text-tinta hover:bg-[#C4DDA6]",
    pedida: "bg-[#F3DDA8] text-[#7A5410] cursor-not-allowed",
    reservada: "bg-[#E8B9A8] text-[#7E2E14] line-through cursor-not-allowed",
    pasado: "bg-transparent text-gris/50 cursor-not-allowed",
  };

  if (state?.ok) {
    return (
      <div role="status" className="pixel-box flex flex-col gap-2 bg-papel p-4">
        <p className="font-pixel text-[19px] text-oliva">{tf("sentTitle")}</p>
        <p className="text-[16px]">{t("sentText")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Elegir máquina */}
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-2 font-pixel text-[18px]">{t("step1")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {machines.map((m) => {
            const on = m.id === machineId;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!m.available}
                onClick={() => pickMachine(m.id)}
                aria-pressed={on}
                className={`flex flex-col items-start gap-0.5 rounded-xl border-[2px] p-3 text-left ${on ? "border-oliva bg-oliva text-crema" : "border-linea bg-papel"} disabled:opacity-50`}
              >
                <span className="font-bold">{m.name}</span>
                {m.description ? <span className={`text-[14px] ${on ? "text-crema/90" : "text-gris"}`}>{m.description}</span> : null}
                {!m.available ? <span className="text-[13px] font-bold text-tierra">{t("unavailable")}</span> : null}
              </button>
            );
          })}
        </div>
        {!machines.length ? <p className="text-gris">{t("noMachines")}</p> : null}
      </fieldset>

      {/* 2. Calendario (o el candado si no puede reservar) */}
      {lock ? lock : machine ? (
        <section className="pixel-box flex flex-col gap-3 bg-papel p-3" aria-labelledby="cal-title">
          <h3 className="font-pixel text-[18px]">{t("step2", { name: machine.name })}</h3>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonth(({ y, m }) => (m === 0 ? { y: y - 1, m: 11 } : { y, m: m - 1 }))}
              disabled={monthIndex <= 0}
              aria-label={t("prev")}
              className="h-10 w-10 rounded-lg border-[1.5px] border-linea bg-crema font-bold disabled:opacity-30"
            >
              ‹
            </button>
            <p id="cal-title" className="font-bold first-letter:uppercase" aria-live="polite">{monthLabel}</p>
            <button
              type="button"
              onClick={() => setMonth(({ y, m }) => (m === 11 ? { y: y + 1, m: 0 } : { y, m: m + 1 }))}
              disabled={monthIndex >= MAX_MONTHS_AHEAD}
              aria-label={t("next")}
              className="h-10 w-10 rounded-lg border-[1.5px] border-linea bg-crema font-bold disabled:opacity-30"
            >
              ›
            </button>
          </div>
          <div role="grid" className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((w, i) => (
              <span key={i} className="text-[13px] font-bold uppercase text-gris">{w}</span>
            ))}
            {cells.map((k, i) => {
              if (!k) return <span key={`x${i}`} />;
              const st = stateOf(k);
              const inRange = start && last && k >= start && k <= last;
              const edge = k === start || k === last;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => pickDay(k)}
                  disabled={st !== "libre"}
                  aria-pressed={Boolean(inRange)}
                  aria-label={`${fmt(k)}: ${t(`state.${st}`)}`}
                  className={`flex h-10 items-center justify-center rounded-lg text-[15px] font-bold ${inRange ? (edge ? "bg-oliva text-crema" : "bg-[#7FA563] text-crema") : STYLE[st]} ${k === today ? "ring-2 ring-tinta" : ""}`}
                >
                  {Number(k.slice(8))}
                </button>
              );
            })}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
            {(["libre", "pedida", "reservada"] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span aria-hidden className={`inline-block h-4 w-4 rounded ${STYLE[s].split(" ")[0]}`} />
                {t(`legend.${s}`)}
              </li>
            ))}
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-4 w-4 rounded bg-oliva" />
              {t("legend.tuya")}
            </li>
          </ul>
          <p className="text-[14px] text-gris">{t("howTo")}</p>
          {warning ? <p role="alert" className="font-bold text-tierra">{warning}</p> : null}
          {start ? (
            <p className="rounded-lg bg-ocre-suave p-2 text-[15px]" aria-live="polite">
              <b>{t("selected")}</b>{" "}
              {start === last ? fmt(start) : t("range", { from: fmt(start), to: fmt(last!) })} · {t("days", { count: nDays })}
              {!end ? <span className="block text-[13px] text-gris">{t("pickEnd")}</span> : null}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* 3. Datos de la reserva */}
      {machine && !lock ? (
        !loggedIn ? (
          <div className="flex flex-col gap-2">
            <p className="text-[16px]">{t("guest")}</p>
            <Link href="/entrar?next=/servicios/maquinaria" className="self-start rounded-xl bg-oliva px-4 py-2.5 font-bold text-crema">{t("signIn")}</Link>
          </div>
        ) : blocked ? null : (
          <form action={action} className="pixel-box flex flex-col gap-4 bg-papel p-4">
            <h3 className="font-pixel text-[18px]">{t("step3")}</h3>
            <input type="hidden" name="service" value="maquinaria" />
            <input type="hidden" name="machine_id" value={machine.id} />
            <input type="hidden" name="start_date" value={start ?? ""} />
            <input type="hidden" name="end_date" value={last ?? ""} />
            <label className={labelCls}>
              {tf("message.maquinaria")}
              <textarea
                name="message"
                required
                minLength={10}
                maxLength={1000}
                rows={3}
                placeholder={tf("placeholder.maquinaria")}
                className="rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelCls}>
                {tf("municipality")}
                <select name="municipality_id" className={inputCls} defaultValue={defaultMunicipality ?? ""}>
                  <option value="">—</option>
                  {municipalities.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </label>
              <label className={labelCls}>
                {tf("place")}
                <input name="place" maxLength={80} className={inputCls} placeholder={tf("placePlaceholder")} />
              </label>
            </div>
            <label className={labelCls}>
              {tf("phone")}
              <input name="phone" type="tel" inputMode="tel" maxLength={15} defaultValue={defaultPhone ?? ""} className={inputCls} placeholder="600 000 000" />
              <span className="text-[13px] font-normal text-gris">{tf("phoneHelp")}</span>
            </label>
            {state?.error ? <p role="alert" className="font-bold text-tierra">{tf(`errors.${state.error}`)}</p> : null}
            <button className={primaryBtn} disabled={pending || !start}>
              {pending ? tf("sending") : start ? t("send", { count: nDays }) : t("pickFirst")}
            </button>
          </form>
        )
      ) : null}
    </div>
  );
}
