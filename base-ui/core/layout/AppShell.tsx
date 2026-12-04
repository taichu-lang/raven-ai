"use client";

import { Button } from "@heroui/react";
import { useConversationMutations } from "base-ui/hooks/useConversationMutations";
import { useMobile } from "hero-next/hooks/useMobile";
import { useRouter } from "hero-next/i18n/navigation";
import { Sidebar, SidebarProvider } from "hero-next/layout";
import { SquarePenIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Logo } from "../ui/Logo";
import { AppSidebar } from "./AppSidebar";

/**
 * Top bar shown on mobile only. On mobile the sidebar is a Drawer, and this bar holds the only trigger to open
 * it. It also shows the current conversation title (in place of ChatNav, which is hidden on mobile) and a
 * shortcut to start a new task.
 */
function MobileHeader() {
  const t = useTranslations();
  const isMobile = useMobile();
  const router = useRouter();
  const { conversation } = useConversationMutations();
  const title = conversation.title;

  if (!isMobile) {
    return null;
  }

  return (
    <header className="border-default bg-background flex h-12 shrink-0 items-center gap-1 border-b px-1.5">
      <Sidebar.Toggler aria-label={t("sidebar.toggle")} />
      <div className="flex min-w-0 flex-1 justify-center">
        {title ? <p className="truncate text-sm">{title}</p> : <Logo />}
      </div>
      <Button isIconOnly variant="ghost" aria-label={t("sidebar.newTask")} onPress={() => router.push("/")}>
        <SquarePenIcon className="h-4.5 w-4.5" />
      </Button>
    </header>
  );
}

/**
 * The app frame: sidebar + content column.
 *
 * Uses the dynamic viewport height, so the frame tracks mobile browser toolbars and the on-screen keyboard
 * instead of overflowing behind them like `100vh` does. The top and horizontal safe area insets are applied
 * here, on the content column; the bottom inset is left to the pages, so content can scroll under the home
 * indicator while fixed bottom controls (ex: the composer) pad themselves above it.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex h-dvh w-full overflow-hidden">
        <AppSidebar />
        <div className="pt-safe ps-safe pe-safe flex min-w-0 flex-1 flex-col md:ps-0">
          <MobileHeader />
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      </div>
    </SidebarProvider>
  );
}
