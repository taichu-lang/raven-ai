"use client";

import { useAuth } from "base-ui/hooks/useAuth";
import { MenuItem, Sidebar } from "hero-next/layout";
import { CpuAiIcon, HammerIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { OverlayMenuGroup, OverlaySidebarHeader } from "../layout/OverlayPage";

export function SettingsSidebar() {
  const t = useTranslations();
  const isAdmin = useAuth((s) => s.user?.role === "admin");

  return (
    <Sidebar>
      <OverlaySidebarHeader />
      <Sidebar.Body>
        <OverlayMenuGroup title={t("settings.agent")}>
          <MenuItem href="/settings/providers" icon={<CpuAiIcon className="size-4" />}>
            {t("settings.providers.title")}
          </MenuItem>
        </OverlayMenuGroup>
        {isAdmin && (
          <OverlayMenuGroup title={t("settings.admin")}>
            <MenuItem href="/settings/skills" icon={<HammerIcon className="size-4" />}>
              {t("skillAdmin.title")}
            </MenuItem>
          </OverlayMenuGroup>
        )}
      </Sidebar.Body>
    </Sidebar>
  );
}
