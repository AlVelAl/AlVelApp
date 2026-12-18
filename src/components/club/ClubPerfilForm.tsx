"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import { saveMyClubProfile } from "@/lib/actions/club";
import { PRODUCT_TYPES, type Company, type Municipality } from "@/lib/types";
import { inputCls, labelCls, primaryBtn } from "../ui/fields";

const area = "rounded-xl border-[1.5px] border-linea bg-papel p-3 text-[16px] font-normal";
const MAX = 4;

/** La empresa del Club edita su perfil: logo y fotos, descripción, actividad, municipio, contacto y redes. */
export function ClubPerfilForm({
  company,
  photos,
  municipalities,
  uid,
}: {
  company: Company;
  /** Fotos guardadas (ruta en el almacén y enlace). La primera hace de logo. */
  photos: { path: string; url: string }[];
  municipalities: Municipality[];
  uid: string;
}) {
  const t = useTranslations("club.perfil");
  const tt = useTranslations("empresas.types");
  const te = useTranslations("socios.errors");
  const router = useRouter();
  const [kept, setKept] = useState(photos);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; error?: string } | null>(null);
  const room = MAX - kept.length;
  const redes = company.social_urls ?? [];

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const fd = new FormData(e.currentTarget);
    fd.delete("new_photos");
    try {
      const paths = kept.map((k) => k.path);
      const sb = createClient();
      if (sb) {
        for (const f of files.slice(0, room)) {
          const blob = await compressImage(f);
          const path = `club/${uid}/${crypto.randomUUID()}.webp`;
          const { error } = await sb.storage.from("alvelal-fotos").upload(path, blob, { contentType: "image/webp" });
          if (error) throw error;
          paths.push(path);
        }
      }
      for (const p of paths) fd.append("photos", p);
      for (const p of photos) if (!paths.includes(p.path)) fd.append("removed_photos", p.path);
      const res = await saveMyClubProfile(undefined, fd);
      setMsg(res?.error ? { error: res.error } : { ok: true });
      if (!res?.error) router.refresh();
    } catch {
      setMsg({ error: "saveFailed" });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className={labelCls}>
        {t("summary")}
        <textarea name="summary" required minLength={10} maxLength={300} rows={2} defaultValue={company.summary} className={area} />
      </label>
      <label className={labelCls}>
        {t("description")}
        <textarea name="description" maxLength={3000} rows={4} defaultValue={company.description ?? ""} className={area} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          {t("category")}
          <select name="category" defaultValue={company.product_types[0] ?? ""} className={inputCls}>
            <option value="">—</option>
            {PRODUCT_TYPES.map((p) => (
              <option key={p} value={p}>{tt(p)}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          {t("municipality")}
          <select name="municipality_id" defaultValue={company.municipality_id ?? ""} className={inputCls}>
            <option value="">—</option>
            {municipalities.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          {t("web")}
          <input name="web_url" type="url" maxLength={200} defaultValue={company.web_url ?? ""} placeholder="https://" className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("email")}
          <input name="email" type="email" maxLength={120} defaultValue={company.email ?? ""} className={inputCls} />
        </label>
        <label className={labelCls}>
          {t("phone")}
          <input name="phone" type="tel" inputMode="tel" maxLength={15} defaultValue={company.phone ?? ""} className={inputCls} />
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("social")}</legend>
        {[0, 1, 2].map((i) => (
          <input key={i} name="social_urls" type="url" maxLength={200} defaultValue={redes[i] ?? ""} placeholder="https://instagram.com/…" className={inputCls} aria-label={`${t("social")} ${i + 1}`} />
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("photos", { max: MAX })}</legend>
        {kept.length ? (
          <ul className="flex flex-wrap gap-2">
            {kept.map((p, i) => (
              <li key={p.path} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="h-20 w-28 rounded-lg object-cover" />
                {i === 0 ? <span className="absolute bottom-1 left-1 rounded bg-oliva px-1 text-[11px] font-bold text-crema">{t("logo")}</span> : null}
                <button
                  type="button"
                  onClick={() => setKept(kept.filter((k) => k.path !== p.path))}
                  className="absolute right-1 top-1 rounded-md bg-tinta px-1.5 text-[12px] font-bold text-crema"
                >
                  {t("removePhoto")}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {room > 0 ? (
          <input type="file" name="new_photos" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, room))} className="text-[15px]" />
        ) : null}
        <span className="text-[13px] text-gris">{t("photosHelp")}</span>
      </fieldset>
      {msg?.ok ? <p role="status" className="font-bold text-oliva">{t("saved")}</p> : null}
      {msg?.error ? <p role="alert" className="font-bold text-tierra">{te.has(msg.error) ? te(msg.error) : te("saveFailed")}</p> : null}
      <button className={primaryBtn} disabled={busy}>{busy ? "…" : t("save")}</button>
    </form>
  );
}
