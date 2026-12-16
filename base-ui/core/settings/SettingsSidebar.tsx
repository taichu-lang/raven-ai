"use client";

import { useRouter } from "hero-next/i18n/navigation";
import { MenuItem, Sidebar } from "hero-next/layout";
import { CornerUpLeftIcon, CpuAiIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { getReturnPath } from "./returnPath";

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <p className="text-muted mt-4 mb-2 text-sm">{title}</p>
      {children}
    </>
  );
}

export function SettingsSidebar() {
  const t = useTranslations();
  const router = useRouter();

  return (
    <Sidebar>
      <Sidebar.Header>
        <div
          onClick={() => router.push(getReturnPath())}
          className="text-muted hover:text-foreground flex cursor-pointer items-center gap-2 text-sm"
        >
          <CornerUpLeftIcon className="size-4" />
          {t("settings.backToApp")}
        </div>
      </Sidebar.Header>
      <Sidebar.Body>
        <MenuGroup title={t("settings.agent")}>
          <MenuItem href="/settings/providers" icon={<CpuAiIcon className="size-4" />}>
            {t("settings.providers.title")}
          </MenuItem>
        </MenuGroup>
      </Sidebar.Body>
    </Sidebar>
  );
}
