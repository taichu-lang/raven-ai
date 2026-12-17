import { redirect } from "hero-next/i18n/navigation";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;

  redirect({ href: "/profile/account", locale });
}
