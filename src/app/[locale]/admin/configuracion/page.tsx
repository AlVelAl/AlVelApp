import { setRequestLocale } from "next-intl/server";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { TestEmailForm } from "@/components/admin/TestEmailForm";
import { getSettings } from "@/lib/data";

export default async function AdminSettings({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return (
    <>
      <SettingsForm settings={await getSettings()} />
      <TestEmailForm />
    </>
  );
}
