"use client";

import { MenuItem, Sidebar } from "hero-next/layout";
import { CpuAiIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { OverlayMenuGroup, OverlaySidebarHeader } from "../layout/OverlayPage";

export function SettingsSidebar() {
  const t = useTranslations();

  return (
    <Sidebar>
      <OverlaySidebarHeader />
      <Sidebar.Body>
        <OverlayMenuGroup title={t("settings.agent")}>
          <MenuItem href="/settings/providers" icon={<CpuAiIcon className="size-4" />}>
            {t("settings.providers.title")}
          </MenuItem>
        </OverlayMenuGroup>
      </Sidebar.Body>
    </Sidebar>
  );
}
