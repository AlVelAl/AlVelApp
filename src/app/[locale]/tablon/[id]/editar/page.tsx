import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { SectionHeader } from "@/components/SectionHeader";
import { PublishForm, type EditInitial } from "@/components/tablon/PublishForm";
import { Notice } from "@/components/ui/Notice";
import { getCategories, getListing, getListingPhone, getMunicipalities, getSessionUser } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default async function EditListingPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tablon.publish");

  if (!isSupabaseConfigured) {
    return (
      <>
        <SectionHeader bubble="tablon" title={t("editHeading")} />
        <main className="mx-auto max-w-3xl px-4 pt-6">
          <Notice title={t("demoTitle")}>{t("demoText")}</Notice>
        </main>
      </>
    );
  }

  const user = await getSessionUser();
  if (!user) redirect({ href: `/entrar?next=/tablon/${id}/editar`, locale });
  const listing = await getListing(id);
  if (!listing) notFound();
  const role = user!.profile?.role;
  const isStaff = role === "equipo" || role === "admin";
  if (listing.author_id !== user!.id && !isStaff) notFound();

  const [categories, municipalities, phone] = await Promise.all([
    getCategories(),
    getMunicipalities(),
    getListingPhone(id),
  ]);
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listing-photos/`;
  const initial: EditInitial = {
    id: listing.id,
    type: listing.type,
    category_id: listing.category_id,
    subcategory_id: listing.subcategory_id,
    title: listing.title,
    description: listing.description,
    municipality_id: listing.municipality_id,
    price_text: listing.price_text,
    quantity_text: listing.quantity_text,
    practices: listing.practices,
    photoUrls: listing.photos,
    photoPaths: listing.photos.map((u) => (u.startsWith(base) ? u.slice(base.length) : u)),
    phone: phone?.phone ?? null,
    phone_whatsapp: phone?.whatsapp ?? false,
  };

  return (
    <>
      <SectionHeader bubble="tablon" title={t("editHeading")} subtitle={listing.title} />
      <main className="mx-auto max-w-3xl px-4 pt-6">
        <PublishForm
          categories={categories}
          municipalities={municipalities}
          defaultMunicipality={listing.municipality_id}
          userId={user!.id}
          initial={initial}
        />
      </main>
    </>
  );
}
