"use client";

import { useAuth } from "base-ui/hooks/useAuth";
import { Loading } from "hero-next/effects";
import { Button } from "hero-next/ui/Button";
import { useTranslations } from "next-intl";
import { ReactNode } from "react";

/** Asks to sign in before showing the skills, as they are installed on the account. */
export function SkillsGate({ children }: { children: ReactNode }) {
  const t = useTranslations();
  const status = useAuth((s) => s.status);

  if (status === "unknown") {
    return <Loading aria-label={t("overlay.loading")} />;
  }

  if (status === "anonymous") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted text-sm">{t("skills.signIn")}</p>
        <Button onPress={() => useAuth.getState().toggleAuthModal(true)}>{t("auth.login")}</Button>
      </div>
    );
  }

  return children;
}
