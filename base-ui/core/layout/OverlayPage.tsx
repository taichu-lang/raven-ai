"use client";

import { useRouter } from "hero-next/i18n/navigation";
import { Sidebar } from "hero-next/layout";
import { CornerUpLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";

// The overlay pages (settings, profile) cover the whole app like a full-screen modal: they have their own
// sidebar instead of the one of the app shell, and closing them leads back to the page they were opened from.

const RETURN_PATH_KEY = "raven-overlay-return-path";

/**
 * Remembers the page an overlay page is opened from, so that "back to app" closes it no matter how many of its
 * pages were visited in between. Kept in sessionStorage to survive a reload and to stay separate per tab.
 *
 * `path` has no locale prefix, as it is passed to the locale-aware router.
 */
export function saveReturnPath(path: string) {
  sessionStorage.setItem(RETURN_PATH_KEY, path);
}

/** Falls back to the home page when the overlay page was opened directly by its URL. */
function getReturnPath(): string {
  return sessionStorage.getItem(RETURN_PATH_KEY) ?? "/";
}

/** The sidebar header of an overlay page, which closes it. */
export function OverlaySidebarHeader() {
  const t = useTranslations();
  const router = useRouter();

  return (
    <Sidebar.Header>
      <div
        onClick={() => router.push(getReturnPath())}
        className="text-muted hover:text-foreground flex cursor-pointer items-center gap-2 text-sm"
      >
        <CornerUpLeftIcon className="size-4" />
        {t("overlay.backToApp")}
      </div>
    </Sidebar.Header>
  );
}

/** A titled group of menu items in the sidebar of an overlay page. */
export function OverlayMenuGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <p className="text-muted mt-4 mb-2 text-sm">{title}</p>
      {children}
    </>
  );
}

/** The title on top of the content of an overlay page. */
export function OverlayTitle({ title, subTitle }: { title: string; subTitle: string }) {
  return (
    <div className="mb-8 flex flex-col">
      <h1 className="text-2xl font-medium">{title}</h1>
      <p className="text-muted-foreground text-sm">{subTitle}</p>
    </div>
  );
}
