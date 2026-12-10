"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image";
import type { SaveResult } from "@/lib/actions/fase3";
import { primaryBtn } from "../ui/fields";

/**
 * Formulario del panel con fotos (proyectos y empresas): primero sube las fotos
 * nuevas al almacén y luego guarda la ficha. Los campos llegan como children.
 */
export function StaffPhotoForm({
  action,
  folder,
  maxPhotos,
  initialPhotos,
  backHref,
  children,
}: {
  action: (fd: FormData) => Promise<SaveResult>;
  folder: "proyectos" | "empresas";
  maxPhotos: number;
  initialPhotos: { path: string; url: string }[];
  backHref: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("panel3");
  const router = useRouter();
  const [kept, setKept] = useState(initialPhotos);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const room = maxPhotos - kept.length;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    fd.delete("new_photos");
    try {
      const paths = kept.map((k) => k.path);
      const sb = createClient();
      if (sb && files.length) {
        for (const f of files.slice(0, room)) {
          const blob = await compressImage(f);
          const path = `${folder}/${crypto.randomUUID()}.webp`;
          const { error: upErr } = await sb.storage.from("alvelal-fotos").upload(path, blob, { contentType: "image/webp" });
          if (upErr) throw upErr;
          paths.push(path);
        }
      }
      for (const p of paths) fd.append("photos", p);
      for (const p of initialPhotos) if (!paths.includes(p.path)) fd.append("removed_photos", p.path);
      const res = await action(fd);
      if (res?.error) {
        setError(res.error);
        setBusy(false);
        return;
      }
      router.push(backHref);
      router.refresh();
    } catch {
      setError("uploadFailed");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="pixel-box flex flex-col gap-4 bg-papel p-4">
      {children}
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-1.5 text-[15px] font-bold">{t("photos", { max: maxPhotos })}</legend>
        {kept.length ? (
          <ul className="flex flex-wrap gap-2">
            {kept.map((p) => (
              <li key={p.path} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt="" className="h-20 w-28 rounded-lg object-cover" />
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
          <input
            type="file"
            name="new_photos"
            accept="image/*"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, room))}
            className="text-[15px]"
          />
        ) : null}
        <span className="text-[13px] text-gris">{t("photosHelp")}</span>
      </fieldset>
      {error ? <p role="alert" className="font-bold text-tierra">{t(`errors.${error}`)}</p> : null}
      <button className={primaryBtn} disabled={busy}>{busy ? t("saving") : t("save")}</button>
    </form>
  );
}
