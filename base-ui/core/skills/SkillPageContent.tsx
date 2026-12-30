"use client";

import { Alert, Breadcrumbs, Chip, Link } from "@heroui/react";
import { useFetch, useRavenPlatform } from "base-ui/platform";
import { HubSkillDetail, InstalledSkill } from "base-ui/types/skills";
import { EXEC_TOOL } from "hero-next/chat";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { Markdown } from "hero-next/ui/Markdown";
import { ArrowUpRightIcon, ChevronRightIcon, StarIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ReactNode, useEffect, useState } from "react";
import {
  formatSize,
  getHubSkill,
  getInstalledSkills,
  getSkillName,
  getUnavailableKey,
  resolveSkillURL,
} from "./lib";
import { SkillsGate } from "./SkillsGate";
import { useSkillActions } from "./useSkillActions";

function SkillBreadcrumbs({ name, repository }: { name: string; repository?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [owner, repo] = repository?.split("/") ?? [];

  return (
    <Breadcrumbs>
      {/* Not an href: it would reload the app, as HeroUI does not know the router. */}
      <Breadcrumbs.Item onPress={() => router.push("/extensions")}>{t("skills.title")}</Breadcrumbs.Item>
      {[owner, repo].map(
        (part, index) =>
          part && (
            <Breadcrumbs.Item key={index} className="text-muted text-sm">
              {() => (
                <>
                  {part}
                  <ChevronRightIcon aria-hidden className="breadcrumbs__separator" />
                </>
              )}
            </Breadcrumbs.Item>
          ),
      )}
      <Breadcrumbs.Item>{name}</Breadcrumbs.Item>
    </Breadcrumbs>
  );
}

function BriefItem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <dt className="text-muted text-xs">{title}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function BriefList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <BriefItem title={title}>
      <span className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Chip key={item} size="sm" variant="soft">
            <Chip.Label>{item}</Chip.Label>
          </Chip>
        ))}
      </span>
    </BriefItem>
  );
}

function SkillBrief({ detail }: { detail: HubSkillDetail }) {
  const t = useTranslations();
  const locale = useLocale();
  const count = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <dl className="grid grid-cols-2 gap-6 lg:grid-cols-1">
      <BriefItem title={t("skills.installs")}>
        <span className="text-2xl font-semibold">{count.format(detail.installs)}</span>
      </BriefItem>
      {detail.repository && (
        <BriefItem title={t("skills.repository")}>
          <Link
            className="group flex max-w-full items-center gap-1 text-sm wrap-anywhere"
            href={detail.repository_url}
            rel="noopener noreferrer"
            target="_blank"
          >
            {detail.repository}
            <ArrowUpRightIcon className="text-muted size-3.5 opacity-0 group-hover:opacity-100" />
          </Link>
        </BriefItem>
      )}
      {detail.stars !== undefined && (
        <BriefItem title={t("skills.stars")}>
          <span className="flex items-center gap-1.5">
            <StarIcon className="size-4" />
            {count.format(detail.stars)}
          </span>
        </BriefItem>
      )}
      <BriefItem title={t("skills.version")}>
        {detail.version} · {formatSize(detail.package_size)}
      </BriefItem>
      <BriefItem title={t("skills.updatedAt")}>{date.format(detail.created_at * 1000)}</BriefItem>
      <BriefItem title={t("skills.publishedAt")}>{date.format(detail.published_at * 1000)}</BriefItem>
      <BriefList
        title={t("skills.dependencies")}
        items={detail.dependencies.map(({ name, version }) => `${name} ${version}`)}
      />
      <BriefList title={t("skills.tools")} items={detail.tools} />
      <BriefList title={t("skills.permissions")} items={detail.permissions} />
      <BriefList title={t("skills.runtimes")} items={detail.runtimes} />
    </dl>
  );
}

function SkillPage({ name }: { name: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const request = useFetch();
  const { device } = useRavenPlatform();
  // Null once the skill is known not to be there, ex: the url has no name.
  const [detail, setDetail] = useState<HubSkillDetail | null | undefined>(name ? undefined : null);
  const [skills, setSkills] = useState<InstalledSkill[]>([]);
  const [revision, setRevision] = useState(0);
  const reload = () => setRevision((value) => value + 1);
  const { pending, install, uninstall } = useSkillActions((changed) => {
    setSkills(changed);
    // The number of installs changed too.
    reload();
  });

  useEffect(() => {
    if (!name) return;
    const controller = new AbortController();
    const load = async () => {
      const [skill, mine] = await Promise.all([
        getHubSkill(request, name, controller.signal),
        getInstalledSkills(request, controller.signal),
      ]);
      if (controller.signal.aborted) return;
      setDetail(skill.ok ? skill.data : null);
      if (mine.ok) {
        setSkills(mine.data);
      }
    };
    void load();
    return () => controller.abort();
  }, [request, name, revision]);

  if (!detail) {
    return (
      <div className="flex flex-col gap-6">
        <SkillBreadcrumbs name={name} />
        {detail === null ? (
          <p className="text-muted text-sm">{t("skills.notFound")}</p>
        ) : (
          <Loading aria-label={t("overlay.loading")} />
        )}
      </div>
    );
  }

  const installed = skills.find((skill) => skill.name === name);
  const unavailableKey = getUnavailableKey(detail.app_types, device);
  // A skill that is there as a dependency can be installed by the user as well, which keeps it.
  const canInstall =
    !installed || installed.install_reason === "dependency" || !!installed.update || installed.withdrawn;
  const updates = !!installed && (!!installed.update || installed.withdrawn);

  return (
    <div className="flex flex-col gap-6">
      <SkillBreadcrumbs name={getSkillName(detail, locale)} repository={detail.repository} />
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="min-w-0 text-3xl font-semibold wrap-anywhere">{getSkillName(detail, locale)}</h1>
          <div className="ms-auto flex items-center gap-2">
            {installed?.install_reason === "manual" && (
              <Button isDisabled={pending} variant="tertiary" onPress={() => void uninstall(name)}>
                {t("skills.uninstall")}
              </Button>
            )}
            {canInstall && (
              <Button
                isDisabled={!!unavailableKey || pending}
                onPress={() => void install(detail, updates, reload)}
              >
                {updates ? t("skills.update") : t("skills.install")}
              </Button>
            )}
          </div>
        </div>
        {unavailableKey && (
          <Chip size="sm" variant="secondary">
            <Chip.Label>{t(unavailableKey)}</Chip.Label>
          </Chip>
        )}
        <p className="text-muted text-sm">{detail.description}</p>
      </header>
      {detail.tools.includes(EXEC_TOOL) && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{t("skills.toolRequired")}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}
      {/* On a small screen the brief goes first: SKILL.md is often long. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:gap-12">
        <aside className="lg:sticky lg:top-6 lg:order-last lg:self-start">
          <SkillBrief detail={detail} />
        </aside>
        <article className="min-w-0">
          <h2 className="border-separator mb-4 border-b pb-3 font-mono text-sm">SKILL.md</h2>
          <Markdown mode="static" urlTransform={(url, key) => resolveSkillURL(url, key, detail.repository_url)}>
            {detail.instructions}
          </Markdown>
        </article>
      </div>
    </div>
  );
}

/** The page of a skill of the hub: what it does, what it needs, and the button that installs it. */
export function SkillPageContent({ name }: { name: string }) {
  return (
    <div className="pb-safe mx-auto w-full max-w-6xl p-3 md:p-6">
      <SkillsGate>
        <SkillPage key={name} name={name} />
      </SkillsGate>
    </div>
  );
}
