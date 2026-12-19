"use client";

import { OverlayMenuGroup, OverlaySidebarHeader } from "base-ui/layout";
import { MenuItem, Sidebar, SidebarProvider } from "hero-next/layout";
import { CreditCardMinusIcon, UserRoundIcon } from "lucide-react";
import { useTranslations } from "next-intl";

function ProfileSidebar() {
  const t = useTranslations();

  return (
    <Sidebar>
      <OverlaySidebarHeader />
      <Sidebar.Body>
        <OverlayMenuGroup title={t("profile.title")}>
          <MenuItem href="/profile/account" icon={<UserRoundIcon className="size-4" />}>
            {t("profile.account.title")}
          </MenuItem>
          <MenuItem href="/profile/credits" icon={<CreditCardMinusIcon className="size-4" />}>
            {t("profile.credits.title")}
          </MenuItem>
        </OverlayMenuGroup>
      </Sidebar.Body>
    </Sidebar>
  );
}

/** Unlike settings, profile is reachable on mobile, where the header holds the only trigger of the sidebar. */
export function ProfileLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations();

  return (
    <SidebarProvider>
      <div className="flex h-dvh w-full overflow-hidden">
        <ProfileSidebar />
        <div className="pt-safe ps-safe pe-safe flex min-w-0 flex-1 flex-col md:ps-0">
          <header className="border-default flex h-12 shrink-0 items-center gap-1 border-b px-1.5 md:hidden">
            <Sidebar.Toggler aria-label={t("sidebar.toggle")} />
            <p className="truncate text-sm">{t("profile.title")}</p>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto py-4">
            {/* `min-h-full` lets a page fill the height left, ex: the credits table scrolls inside itself. */}
            <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col px-4 md:px-6">{children}</div>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
}
