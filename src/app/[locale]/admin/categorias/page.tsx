import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { getCategories } from "@/lib/data";
import { addSubcategory, updateSubcategory } from "@/lib/actions/admin";
import { loc } from "@/lib/format";

const input = "h-10 min-w-0 flex-1 border-2 border-tinta bg-papel px-2 text-[15px]";

export default async function AdminCategories({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, cats, lang] = await Promise.all([getTranslations("admin.categories"), getCategories({ includeInactive: true }), getLocale()]);
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("help")}</p>
      {cats.map((c) => (
        <div key={c.id} className="pixel-box flex flex-col gap-3 bg-papel p-3">
          <h2 className="font-pixel text-lg">{loc(c.name, lang)}</h2>
          <ul className="flex flex-col gap-2">
            {c.subcategories.map((s) => (
              <li key={s.id}>
                <form action={updateSubcategory} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={s.id} />
                  <input name="name_es" defaultValue={s.name.es} aria-label={t("nameEs")} className={input} />
                  <input name="name_en" defaultValue={s.name.en} aria-label={t("nameEn")} className={input} />
                  <label className="flex items-center gap-1 text-[14px]">
                    <input type="checkbox" name="active" defaultChecked={s.active} className="h-5 w-5 accent-oliva" />
                    {t("active")}
                  </label>
                  <button className="h-10 bg-tinta px-3 text-[14px] font-bold text-crema">{t("save")}</button>
                </form>
              </li>
            ))}
          </ul>
          <form action={addSubcategory} className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-borde pt-3">
            <input type="hidden" name="category_id" value={c.id} />
            <input name="name_es" required placeholder={t("newEs")} aria-label={t("newEs")} className={input} />
            <input name="name_en" placeholder={t("newEn")} aria-label={t("newEn")} className={input} />
            <button className="h-10 bg-oliva px-3 text-[14px] font-bold text-crema">{t("add")}</button>
          </form>
        </div>
      ))}
    </section>
  );
}
