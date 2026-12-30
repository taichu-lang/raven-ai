"use client";

import { toast } from "@heroui/react";
import { useErrorToast } from "base-ui/hooks/useErrorToast";
import { useFetch } from "base-ui/platform";
import { ApiCodeConflict } from "base-ui/types/api";
import { HubSkill, InstalledSkill } from "base-ui/types/skills";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { installSkill, uninstallSkill } from "./lib";

/** Installs and uninstalls skills, and tells the user the outcome. `onChanged` gets the installed skills. */
export function useSkillActions(onChanged: (skills: InstalledSkill[]) => void) {
  const t = useTranslations();
  const request = useFetch();
  const toastError = useErrorToast();
  const [pending, setPending] = useState(false);

  /** `onOutdated` is called when another version was published since `skill` was shown. */
  const install = async (
    skill: Pick<HubSkill, "name" | "version">,
    update: boolean,
    onOutdated: () => void,
  ) => {
    setPending(true);
    const result = await installSkill(request, skill.name, skill.version);
    setPending(false);
    if (result.ok) {
      toast.success(update ? t("skills.updated") : t("skills.installed"));
      onChanged(result.data);
    } else if (result.error.code === ApiCodeConflict) {
      // It may need more than what is shown: the user has to see it first.
      toast.warning(t("skills.outdated"));
      onOutdated();
    } else {
      toastError(result.error, t("skills.installFailed"));
    }
  };

  const uninstall = async (name: string) => {
    setPending(true);
    const result = await uninstallSkill(request, name);
    setPending(false);
    if (!result.ok) return;

    const kept = result.data.find((skill) => skill.name === name);
    if (kept) {
      toast.info(t("skills.keptFor", { names: kept.required_by.join(", ") }));
    } else {
      toast.success(t("skills.uninstalled"));
    }
    onChanged(result.data);
  };

  return { pending, install, uninstall };
}
