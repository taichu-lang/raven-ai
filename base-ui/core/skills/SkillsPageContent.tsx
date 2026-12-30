"use client";

import { Card, Chip } from "@heroui/react";
import { type DeviceType, useFetch, useRavenPlatform } from "base-ui/platform";
import { HubSkill, InstalledSkill } from "base-ui/types/skills";
import { Loading } from "hero-next/effects";
import { Link, useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { HammerIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ReactNode, useEffect, useState } from "react";
import {
  getHubSkill,
  getHubSkills,
  getInstalledSkills,
  getSkillName,
  getUnavailableKey,
  HUB_PAGE_SIZE,
  skillHref,
} from "./lib";
import { SkillsGate } from "./SkillsGate";
import { useSkillActions } from "./useSkillActions";

function SkillCard({
  skill,
  note,
  chips,
  actions,
}: {
  skill: Pick<HubSkill, "name" | "display" | "icon" | "version" | "description">;
  note?: string;
  chips?: ReactNode;
  actions: ReactNode;
}) {
  const locale = useLocale();

  return (
    <Card className="w-full">
      <Card.Header className="flex-row items-center gap-3">
        {skill.icon ? (
          // The host of the icon is not known in advance, so next/image cannot serve it.
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="size-8 shrink-0 rounded-lg" src={skill.icon} />
        ) : (
          <span className="bg-default flex size-8 shrink-0 items-center justify-center rounded-lg">
            <HammerIcon className="text-muted size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <Card.Title className="truncate text-base">
            <Link className="hover:underline" href={skillHref(skill.name)}>
              {getSkillName(skill, locale)}
            </Link>
          </Card.Title>
          <p className="text-muted truncate text-xs">{skill.version}</p>
        </div>
      </Card.Header>
      <Card.Content className="flex-1">
        <p className="text-muted line-clamp-3 text-sm">{skill.description}</p>
      </Card.Content>
      <Card.Footer className="flex-wrap items-center gap-2">
        {chips}
        {note && <span className="text-muted text-xs">{note}</span>}
        <div className="ms-auto flex gap-2">{actions}</div>
      </Card.Footer>
    </Card>
  );
}

function InstalledCard({
  skill,
  device,
  pending,
  uninstall,
}: {
  skill: InstalledSkill;
  device: DeviceType;
  pending: boolean;
  uninstall: (name: string) => Promise<void>;
}) {
  const t = useTranslations();
  const router = useRouter();
  const unavailableKey = getUnavailableKey(skill.app_types, device);

  return (
    <SkillCard
      skill={skill}
      note={
        skill.install_reason === "dependency"
          ? t("skills.requiredBy", { names: skill.required_by.join(", ") })
          : undefined
      }
      chips={
        skill.withdrawn ? (
          <Chip color="danger" size="sm" variant="soft">
            <Chip.Label>{t("skills.withdrawn")}</Chip.Label>
          </Chip>
        ) : (
          unavailableKey && (
            <Chip size="sm" variant="soft">
              <Chip.Label>{t(unavailableKey)}</Chip.Label>
            </Chip>
          )
        )
      }
      actions={
        <>
          {skill.install_reason === "manual" && (
            <Button
              isDisabled={pending}
              size="sm"
              variant="tertiary"
              onPress={() => void uninstall(skill.name)}
            >
              {t("skills.uninstall")}
            </Button>
          )}
          {skill.update && (
            <Button isDisabled={pending} size="sm" onPress={() => router.push(skillHref(skill.name))}>
              {t("skills.update")}
            </Button>
          )}
        </>
      }
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-muted text-sm">{title}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-6 xl:grid-cols-3">{children}</div>
    </section>
  );
}

function SkillHub() {
  const t = useTranslations();
  const request = useFetch();
  const { device } = useRavenPlatform();
  const [hub, setHub] = useState<HubSkill[] | null>(null);
  const [installed, setInstalled] = useState<InstalledSkill[]>([]);
  const { pending, install, uninstall } = useSkillActions(setInstalled);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const [skills, mine] = await Promise.all([
        getHubSkills(request, 0, controller.signal),
        getInstalledSkills(request, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setHub(skills.ok ? skills.data : []);
      setHasMore(skills.ok && skills.data.length === HUB_PAGE_SIZE);
      setInstalled(mine.ok ? mine.data : []);
    };
    void load();
    return () => controller.abort();
  }, [request]);

  if (hub === null) {
    return <Loading aria-label={t("overlay.loading")} />;
  }

  const handleMore = async () => {
    setLoadingMore(true);
    const result = await getHubSkills(request, hub.at(-1)?.id ?? 0);
    setLoadingMore(false);
    if (result.ok) {
      setHub((current) => [...(current ?? []), ...result.data]);
      setHasMore(result.data.length === HUB_PAGE_SIZE);
    }
  };

  const refreshSkill = async (name: string) => {
    const result = await getHubSkill(request, name);
    if (result.ok) {
      setHub((current) => current?.map((item) => (item.name === name ? result.data : item)) ?? null);
    }
  };

  const available = hub.filter(({ name }) => !installed.some((skill) => skill.name === name));

  return (
    <div className="flex flex-col gap-8">
      {installed.length > 0 && (
        <Section title={t("skills.installedTitle")}>
          {installed.map((skill) => (
            <InstalledCard
              key={skill.name}
              skill={skill}
              device={device}
              pending={pending}
              uninstall={uninstall}
            />
          ))}
        </Section>
      )}
      {available.length > 0 && (
        <Section title={t("skills.discover")}>
          {available.map((skill) => {
            const unavailableKey = getUnavailableKey(skill.app_types, device);
            return (
              <SkillCard
                key={skill.name}
                skill={skill}
                chips={
                  unavailableKey && (
                    <Chip size="sm" variant="soft">
                      <Chip.Label>{t(unavailableKey)}</Chip.Label>
                    </Chip>
                  )
                }
                actions={
                  !unavailableKey && (
                    <Button
                      size="sm"
                      variant="outline"
                      isDisabled={pending}
                      onPress={() => void install(skill, false, () => void refreshSkill(skill.name))}
                    >
                      {t("skills.install")}
                    </Button>
                  )
                }
              />
            );
          })}
        </Section>
      )}
      {hub.length === 0 && installed.length === 0 && <p className="text-muted text-sm">{t("skills.empty")}</p>}
      {hasMore && (
        <Button
          className="self-center"
          isDisabled={loadingMore}
          variant="tertiary"
          onPress={() => void handleMore()}
        >
          {t("skills.more")}
        </Button>
      )}
    </div>
  );
}

export function SkillsPageContent() {
  return (
    <SkillsGate>
      <SkillHub />
    </SkillsGate>
  );
}
