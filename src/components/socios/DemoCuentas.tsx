import { getTranslations } from "next-intl/server";
import { setDemoAccount } from "@/lib/actions/auth";
import { DEMO_ACCOUNTS, getSessionUser } from "@/lib/data";
import { inputCls, primaryBtn } from "../ui/fields";

/** Solo en la versión de prueba (sin base de datos): ver la app con una cuenta de ejemplo. */
export async function DemoCuentas({ next = "/mi-espacio" }: { next?: string }) {
  const [t, user] = await Promise.all([getTranslations("socios.demo"), getSessionUser()]);
  const actual = user?.id.replace("demo-", "") ?? "";
  return (
    <form action={setDemoAccount} className="pixel-box flex flex-col gap-3 bg-ocre-suave p-4">
      <p className="font-pixel text-[17px]">{t("title")}</p>
      <p className="text-[15px]">{t("text")}</p>
      <input type="hidden" name="next" value={next} />
      <select name="cuenta" defaultValue={actual} className={inputCls} aria-label={t("title")}>
        <option value="">{t("visitante")}</option>
        {DEMO_ACCOUNTS.map((a) => (
          <option key={a} value={a}>{t(`cuentas.${a}`)}</option>
        ))}
      </select>
      <button className={primaryBtn}>{t("go")}</button>
    </form>
  );
}
