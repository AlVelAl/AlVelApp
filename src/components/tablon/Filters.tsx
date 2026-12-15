"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useOptimistic, useState } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Category, Municipality } from "@/lib/types";
import { loc } from "@/lib/format";
import { PixelIcon } from "../pixel/PixelIcon";
import { useFilterTransition } from "./FilterTransition";

const field = "h-12 w-full rounded-xl border-[1.5px] border-linea bg-papel px-3 text-[16px] text-tinta";

export function Filters({ categories, municipalities }: { categories: Category[]; municipalities: Municipality[] }) {
  const t = useTranslations("tablon.filters");
  const tt = useTranslations("tablon.type");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useFilterTransition();
  // Lo pulsado se ve marcado al momento, aunque la lista tarde un poco en llegar.
  const [shown, setShown] = useOptimistic(params.toString());
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(Boolean(params.get("sub") || params.get("muni") || params.get("comarca")));

  const current = new URLSearchParams(shown);
  const get = (k: string) => current.get(k) ?? "";
  function set(next: Record<string, string>) {
    const p = new URLSearchParams(shown);
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    const qs = p.toString();
    start(() => {
      setShown(qs);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  }

  const tipo = get("tipo");
  const cat = get("cat");
  const subs = categories.find((c) => c.id === cat)?.subcategories ?? [];
  const comarcas = Array.from(new Set(municipalities.map((m) => m.comarca)));
  const activeCount = ["tipo", "cat", "sub", "muni", "comarca", "q", "verif"].filter((k) => get(k)).length;

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: q.trim() });
        }}
        className="pixel-box flex h-12 items-center gap-2 bg-papel px-3"
      >
        <PixelIcon name="search" px={2} color="#26261F" />
        <label className="sr-only" htmlFor="q">{t("search")}</label>
        <input
          id="q"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none"
        />
        <button type="submit" className="h-9 rounded-lg bg-tinta px-3 font-bold text-[13px] text-crema transition-[background-color,transform] duration-150 hover:bg-oliva active:scale-95">
          {t("go")}
        </button>
      </form>

      <div role="group" aria-label={t("type")} className="pixel-box grid grid-cols-3 overflow-hidden bg-papel">
        {(["", "ofrezco", "busco"] as const).map((v) => {
          const sel = tipo === v;
          const bg = sel ? (v === "busco" ? "#9A4124" : v === "ofrezco" ? "#3E5C2F" : "#26261F") : "transparent";
          return (
            <button
              key={v || "all"}
              type="button"
              aria-pressed={sel}
              onClick={() => set({ tipo: v })}
              className={`h-11 text-[15px] font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.97] ${sel ? "" : "hover:bg-ocre-suave"}`}
              style={{ background: sel ? bg : undefined, color: sel ? "#F7F2E8" : "#26261F" }}
            >
              {v ? tt(v) : t("all")}
            </button>
          );
        })}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[{ id: "", name: { es: t("allCategories"), en: t("allCategories") } }, ...categories].map((c) => {
          const sel = cat === c.id;
          return (
            <button
              key={c.id || "all"}
              type="button"
              aria-pressed={sel}
              onClick={() => set({ cat: c.id, sub: "" })}
              className={`pixel-box-sm h-10 shrink-0 px-3 text-[14px] font-bold transition-[background-color,transform] duration-150 active:scale-95 ${sel ? "bg-ocre" : "bg-papel hover:bg-ocre-suave"}`}
            >
              {loc(c.name, locale)}
            </button>
          );
        })}
      </div>

      <label className="flex min-h-11 items-center gap-3 text-[15px] font-bold">
        <input
          type="checkbox"
          checked={get("verif") === "1"}
          onChange={(e) => set({ verif: e.target.checked ? "1" : "" })}
          className="h-6 w-6 shrink-0 accent-oliva"
        />
        {t("verifiedOnly")}
      </label>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="h-10 text-[15px] font-bold text-oliva underline underline-offset-4"
        >
          {open ? t("lessFilters") : t("moreFilters")}
        </button>
        {activeCount ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              start(() => {
                setShown("");
                router.replace(pathname, { scroll: false });
              });
            }}
            className="h-10 text-[15px] text-gris underline underline-offset-4"
          >
            {t("clear")}
          </button>
        ) : null}
      </div>

      {open ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-[14px] font-bold">
            {t("subcategory")}
            <select
              className={field}
              value={get("sub")}
              disabled={!subs.length}
              onChange={(e) => set({ sub: e.target.value })}
            >
              <option value="">{cat ? t("all") : t("pickCategoryFirst")}</option>
              {subs.map((s) => (
                <option key={s.id} value={s.id}>{loc(s.name, locale)}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-bold">
            {t("comarca")}
            <select className={field} value={get("comarca")} onChange={(e) => set({ comarca: e.target.value, muni: "" })}>
              <option value="">{t("all")}</option>
              {comarcas.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-bold">
            {t("municipality")}
            <select className={field} value={get("muni")} onChange={(e) => set({ muni: e.target.value })}>
              <option value="">{t("all")}</option>
              {municipalities
                .filter((m) => !get("comarca") || m.comarca === get("comarca"))
                .map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
