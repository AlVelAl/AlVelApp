"use client";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

export function AdminTabs({ isAdmin, pendingReports }: { isAdmin: boolean; pendingReports: number }) {
  const t = useTranslations("admin.tabs");
  const pathname = usePathname();
  const tabs: { href: string; key: string; count?: number }[] = [
    { href: "/admin", key: "users" },
    { href: "/admin/anuncios", key: "listings" },
    { href: "/admin/denuncias", key: "reports", count: pendingReports },
    { href: "/admin/avisos", key: "announcements" },
    ...(isAdmin ? [{ href: "/admin/configuracion", key: "settings" }, { href: "/admin/categorias", key: "categories" }] : []),
    { href: "/admin/actividad", key: "activity" },
  ];
  return (
    <nav aria-label={t("label")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`pixel-box-sm flex h-10 shrink-0 items-center px-3 text-[14px] font-bold ${active ? "bg-tinta text-crema" : "bg-papel"}`}
          >
            {t(tab.key)}
            {tab.count ? (
              <span className="ml-2 bg-tierra px-1.5 text-[12px] text-crema" aria-label={t("pending", { count: tab.count })}>{tab.count}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
