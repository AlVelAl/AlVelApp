import { getTranslations } from "next-intl/server";
import { deleteDiscount, setDiscountPaused } from "@/lib/actions/club";
import type { Discount } from "@/lib/types";
import { DescuentoForm } from "./DescuentoForm";

const STYLE = { pendiente: "border-[#9A6A12] text-[#9A6A12]", publicado: "border-oliva text-oliva", rechazado: "border-tierra text-tierra" } as const;
const small = "flex h-9 items-center rounded-lg border-[1.5px] border-linea bg-papel px-3 text-[14px] font-bold";

/** Los descuentos de la empresa del Club: crear, editar, pausar y retirar. */
export async function MisDescuentos({ discounts }: { discounts: Discount[] }) {
  const t = await getTranslations("club.mine");
  const tk = await getTranslations("club.kinds");
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-pixel text-[17px]">{t("discounts")}</h3>
      {discounts.length ? (
        <ul className="flex flex-col gap-2">
          {discounts.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-linea p-3">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-bold">{d.title}</span>
                <span className={`rounded-md border-[1.5px] px-1.5 text-[12px] font-bold ${STYLE[d.status]}`}>{t(`status.${d.status}`)}</span>
                {d.paused ? <span className="rounded-md border-[1.5px] border-gris px-1.5 text-[12px] font-bold text-gris">{t("paused")}</span> : null}
                {d.example ? <span className="text-[12px] text-gris">{t("example")}</span> : null}
              </span>
              <span className="text-[14px] text-gris">{tk(d.kind)}{d.value ? ` · ${d.value}` : ""}</span>
              {d.status === "rechazado" && d.review_note ? <p className="rounded-lg bg-tierra-suave p-2 text-[14px]">{t("note", { note: d.review_note })}</p> : null}
              {d.example ? null : (
                <div className="flex flex-wrap gap-2">
                  <form action={setDiscountPaused}>
                    <input type="hidden" name="id" value={d.id} />
                    <input type="hidden" name="paused" value={d.paused ? "0" : "1"} />
                    <button className={small}>{t(d.paused ? "resume" : "pause")}</button>
                  </form>
                  <form action={deleteDiscount}>
                    <input type="hidden" name="id" value={d.id} />
                    <button className="h-9 rounded-lg border-2 border-tierra px-3 text-[14px] font-bold text-tierra">{t("remove")}</button>
                  </form>
                </div>
              )}
              {d.example ? null : (
                <details>
                  <summary className="cursor-pointer text-[14px] font-bold text-oliva">{t("edit")}</summary>
                  <div className="pt-2">
                    <DescuentoForm d={d} />
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-gris">{t("noDiscounts")}</p>
      )}
      <details className="rounded-xl border-[1.5px] border-dashed border-linea p-3">
        <summary className="cursor-pointer font-bold text-oliva">{t("new")}</summary>
        <div className="pt-3">
          <DescuentoForm />
        </div>
      </details>
    </div>
  );
}
