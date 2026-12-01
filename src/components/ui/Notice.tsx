export function Notice({ title, children, tone = "info" }: { title: string; children: React.ReactNode; tone?: "info" | "warn" }) {
  return (
    <section className={`pixel-box flex flex-col gap-2 p-5 ${tone === "warn" ? "bg-tierra-suave" : "bg-ocre-suave"}`}>
      <h2 className="font-pixel text-lg">{title}</h2>
      <div className="text-[16px] leading-relaxed">{children}</div>
    </section>
  );
}
