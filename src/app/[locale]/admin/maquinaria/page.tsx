import { getTranslations, setRequestLocale } from "next-intl/server";
import { getMunicipalities } from "@/lib/data";
import { getMachines } from "@/lib/data-fase3";
import { deleteMachine, saveMachine } from "@/lib/actions/fase3";
import type { Machine, Municipality } from "@/lib/types";

const input = "h-10 w-full rounded-lg border-[1.5px] border-linea bg-crema px-2 text-[15px]";

async function MachineForm({ m, municipalities }: { m?: Machine; municipalities: Municipality[] }) {
  const t = await getTranslations("solicitudes.machinesAdmin");
  return (
    <form action={saveMachine} className="flex flex-col gap-2">
      {m ? <input type="hidden" name="id" value={m.id} /> : null}
      <label className="flex flex-col gap-1 text-[14px] font-bold">
        {t("name")}
        <input name="name" required minLength={2} maxLength={80} defaultValue={m?.name} className={input} />
      </label>
      <label className="flex flex-col gap-1 text-[14px] font-bold">
        {t("description")}
        <textarea name="description" maxLength={500} rows={2} defaultValue={m?.description ?? ""} className="rounded-lg border-[1.5px] border-linea bg-crema p-2 text-[15px] font-normal" />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-[14px] font-bold">
          {t("where")}
          <select name="municipality_id" defaultValue={m?.municipality_id ?? ""} className={input}>
            <option value="">—</option>
            {municipalities.map((x) => (
              <option key={x.id} value={x.id}>{x.name}</option>
            ))}
          </select>
        </label>
        <label className="flex h-10 items-center gap-2 text-[15px] font-bold">
          <input type="checkbox" name="available" defaultChecked={m ? m.available : true} className="h-5 w-5 accent-[#3E5C2F]" />
          {t("available")}
        </label>
        <button className="h-10 rounded-lg bg-oliva px-4 text-[14px] font-bold text-crema">{m ? t("save") : t("add")}</button>
      </div>
    </form>
  );
}

/** Lista de máquinas del banco de maquinaria (la que ven los socios al pedir una). */
export default async function AdminMachines({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  const [t, machines, municipalities] = await Promise.all([
    getTranslations("solicitudes.machinesAdmin"),
    getMachines(),
    getMunicipalities(),
  ]);
  return (
    <section className="flex flex-col gap-4">
      <p className="text-[15px] text-gris">{t("intro")}</p>
      <div className="pixel-box flex flex-col gap-2 bg-papel p-4">
        <h2 className="font-pixel text-lg">{t("newTitle")}</h2>
        <MachineForm municipalities={municipalities} />
      </div>
      <h2 className="font-pixel text-lg">{t("listTitle", { count: machines.length })}</h2>
      <ul className="flex flex-col gap-3">
        {machines.map((m) => (
          <li key={m.id} className="flex flex-col gap-2 rounded-xl border-[1.5px] border-linea bg-papel p-3">
            <MachineForm m={m} municipalities={municipalities} />
            <form action={deleteMachine} className="self-end">
              <input type="hidden" name="id" value={m.id} />
              <button className="text-[14px] font-bold text-tierra underline underline-offset-4">{t("delete")}</button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
