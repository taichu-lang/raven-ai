"use client";

import { useRouter } from "hero-next/i18n/navigation";
import { MenuItem, Sidebar } from "hero-next/layout";
import { CornerUpLeftIcon, CpuAiIcon } from "lucide-react";

function MenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <p className="text-muted mt-4 mb-2 text-sm">{title}</p>
      {children}
    </>
  );
}

export function SettingsSidebar() {
  const router = useRouter();

  return (
    <Sidebar>
      <Sidebar.Header>
        <div
          onClick={() => router.back()}
          className="text-muted hover:text-foreground flex cursor-pointer items-center gap-2 text-sm"
        >
          <CornerUpLeftIcon className="size-4" />
          back to app
        </div>
      </Sidebar.Header>
      <Sidebar.Body>
        <MenuGroup title="Agent">
          <MenuItem href="/settings/providers" icon={<CpuAiIcon className="size-4" />}>
            Providers
          </MenuItem>
        </MenuGroup>
      </Sidebar.Body>
    </Sidebar>
  );
}
