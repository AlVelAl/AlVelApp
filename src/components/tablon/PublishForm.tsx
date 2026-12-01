"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { loc } from "@/lib/format";
import type { Category, ListingType, Municipality } from "@/lib/types";
import { TYPE_STYLE } from "./style";

const MAX_PHOTOS = 3;
const PRACTICES = ["ecologico", "regenerativo", "variedad-local"] as const;
const input = "h-12 w-full border-[3px] border-tinta bg-papel px-3 text-[16px] text-tinta";
const label = "flex flex-col gap-1.5 text-[15px] font-bold";

export function PublishForm({
  categories,
  municipalities,
  defaultMunicipality,
  userId,
}: {
  categories: Category[];
  municipalities: Municipality[];
  defaultMunicipality: string | null;
  userId: string;
}) {
  const t = useTranslations("tablon.publish");
  const tt = useTranslations("tablon");
  const locale = useLocale();
  const router = useRouter();
  const [type, setType] = useState<ListingType>("ofrezco");
  const [cat, setCat] = useState(categories[0]?.id ?? "");
  const [practices, setPractices] = useState<string[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subs = categories.find((c) => c.id === cat)?.subcategories ?? [];

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const sb = createClient();
    if (!sb) return;
    setBusy(true);
    try {
      const paths: string[] = [];
      for (const f of photos.slice(0, MAX_PHOTOS)) {
        const blob = await compressImage(f);
        const path = `${userId}/${crypto.randomUUID()}.webp`;
        const { error: upErr } = await sb.storage.from("listing-photos").upload(path, blob, { contentType: "image/webp" });
        if (upErr) throw upErr;
        paths.push(path);
      }
      const days = Number(fd.get("days") ?? 60);
      const str = (k: string) => {
        const v = String(fd.get(k) ?? "").trim();
        return v || null;
      };
      const { data, error: insErr } = await sb
        .from("listings")
        .insert({
          author_id: userId,
          type,
          category_id: cat,
          subcategory_id: str("subcategory_id"),
          title: String(fd.get("title")).trim(),
          description: String(fd.get("description")).trim(),
          municipality_id: String(fd.get("municipality_id")),
          price_text: str("price_text"),
          quantity_text: str("quantity_text"),
          whatsapp: str("whatsapp"),
          practices,
          photos: paths,
          expires_at: new Date(Date.now() + days * 86_400_000).toISOString(),
        })
        .select("id")
        .single();
      if (insErr) throw insErr;
      router.push(`/tablon/${data.id}`);
      router.refresh();
    } catch (err) {
      console.error(err);
      setError(t("error"));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[15px] font-bold">{t("whatDoYouWant")}</legend>
        <div className="grid grid-cols-2 gap-3">
          {(["ofrezco", "busco"] as const).map((v) => {
            const sel = type === v;
            const s = TYPE_STYLE[v];
            return (
              <button
                key={v}
                type="button"
                aria-pressed={sel}
                onClick={() => setType(v)}
                className="pixel-box flex h-20 flex-col items-start justify-center px-4 text-left"
                style={{ background: sel ? s.solid : "#FFFFFF", color: sel ? "#F7F2E8" : "#26261F" }}
              >
                <span className="font-pixel text-lg">{tt(`type.${v}`)}</span>
                <span className="text-[13px] opacity-90">{t(`hint.${v}`)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>
          {t("category")}
          <select className={input} value={cat} onChange={(e) => setCat(e.target.value)} required>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{loc(c.name, locale)}</option>
            ))}
          </select>
        </label>
        <label className={label}>
          {t("subcategory")}
          <select className={input} name="subcategory_id" disabled={!subs.length} key={cat}>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>{loc(s.name, locale)}</option>
            ))}
          </select>
        </label>
      </div>

      <label className={label}>
        {t("title")}
        <input className={input} name="title" required minLength={4} maxLength={90} placeholder={t("titlePlaceholder")} />
      </label>

      <label className={label}>
        {t("description")}
        <textarea
          name="description"
          required
          minLength={10}
          maxLength={2000}
          rows={5}
          className="w-full border-[3px] border-tinta bg-papel p-3 text-[16px] font-normal"
          placeholder={t("descriptionPlaceholder")}
        />
      </label>

      <label className={label}>
        {t("municipality")}
        <select className={input} name="municipality_id" defaultValue={defaultMunicipality ?? ""} required>
          <option value="" disabled>{t("pickMunicipality")}</option>
          {municipalities.map((m) => (
            <option key={m.id} value={m.id}>{m.name} ({m.comarca})</option>
          ))}
        </select>
      </label>

      <details className="border-[3px] border-dashed border-tinta bg-papel p-4">
        <summary className="cursor-pointer font-pixel text-[15px]">{t("optional")}</summary>
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={label}>
              {t("price")}
              <input className={input} name="price_text" maxLength={40} placeholder={t("pricePlaceholder")} />
            </label>
            <label className={label}>
              {t("quantity")}
              <input className={input} name="quantity_text" maxLength={40} placeholder={t("quantityPlaceholder")} />
            </label>
          </div>
          <fieldset>
            <legend className="mb-2 text-[15px] font-bold">{t("practices")}</legend>
            <div className="flex flex-wrap gap-2">
              {PRACTICES.map((p) => {
                const sel = practices.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => setPractices((cur) => (sel ? cur.filter((x) => x !== p) : [...cur, p]))}
                    className={`pixel-box-sm h-10 px-3 text-[14px] font-bold ${sel ? "bg-oliva-suave text-oliva" : "bg-papel"}`}
                  >
                    {tt(`practices.${p}`)}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className={label}>
            {t("whatsapp")}
            <input className={input} name="whatsapp" inputMode="tel" pattern="[0-9 ]{9,12}" placeholder="600 000 000" />
            <span className="text-[13px] font-normal text-gris">{t("whatsappHelp")}</span>
          </label>
        </div>
      </details>

      <div className="flex flex-col gap-2">
        <span className="text-[15px] font-bold">{t("photos", { max: MAX_PHOTOS })}</span>
        <label className="flex h-24 cursor-pointer flex-col items-center justify-center gap-1 border-[3px] border-dashed border-tinta bg-papel text-center text-[15px]">
          <span className="font-bold text-oliva">{t("addPhotos")}</span>
          <span className="text-[13px] text-gris">{t("photosHelp")}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS))}
          />
        </label>
        {photos.length ? (
          <ul className="flex gap-2">
            {photos.map((p) => (
              <li key={p.name} className="h-20 w-20 overflow-hidden border-[3px] border-tinta">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={URL.createObjectURL(p)} alt="" className="h-full w-full object-cover" />
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <label className={label}>
        {t("duration")}
        <select className={input} name="days" defaultValue="60">
          {[30, 60, 90].map((d) => (
            <option key={d} value={d}>{t("days", { n: d })}</option>
          ))}
        </select>
      </label>

      {error ? <p role="alert" className="border-[3px] border-tierra bg-tierra-suave p-3 text-[15px] font-bold text-tierra">{error}</p> : null}

      <button
        type="submit"
        disabled={busy}
        className="pixel-box h-14 font-pixel text-[17px] text-crema disabled:opacity-60"
        style={{ background: TYPE_STYLE[type].solid }}
      >
        {busy ? t("sending") : t(`submit.${type}`)}
      </button>
    </form>
  );
}
