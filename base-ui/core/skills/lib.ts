import type { ApiFetch, DeviceType } from "base-ui/platform";
import { EmptyPayload } from "base-ui/types/api";
import {
  HubSkill,
  HubSkillDetail,
  InstalledSkill,
  PublishedSkill,
  RepositoryContent,
  SkillRepository,
  SkillRequirements,
} from "base-ui/types/skills";

export const HUB_PAGE_SIZE = 30;

const json = (body: unknown): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const skillPath = (name: string) => `/api/v1/skills/${encodeURIComponent(name)}`;
const installedPath = (name: string) => `/api/v1/skills/installed/${encodeURIComponent(name)}`;

/** The page of a skill. The name is in the query, as the static export of the desktop has no dynamic routes. */
export const skillHref = (name: string) => `/extensions/skill?name=${encodeURIComponent(name)}`;

export function getSkillName({ name, display }: Pick<HubSkill, "name" | "display">, locale: string) {
  return display?.[locale] || name;
}

export function formatSize(bytes: number) {
  const megabytes = bytes / (1 << 20);
  return megabytes >= 1 ? `${megabytes.toFixed(megabytes < 10 ? 1 : 0)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

/** The message key telling why a skill cannot run here, null when it can. */
export function getUnavailableKey(appTypes: DeviceType[], device: DeviceType): string | null {
  if (appTypes.includes(device)) {
    return null;
  }
  if (appTypes.length === 0) {
    return "skills.unavailable";
  }
  // The web and the mobile application both run the agent of the server, so a skill runs on both or none.
  return appTypes.includes("desktop") ? "skills.desktopOnly" : "skills.notOnDesktop";
}

/**
 * Leads the relative links of SKILL.md, which are written for its directory, to the files of the same commit on
 * GitHub. `key` is the attribute of the url: "src" for an image, which needs the file itself and not its page.
 */
export function resolveSkillURL(url: string, key: string, repositoryURL: string) {
  if (!repositoryURL || /^(#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(url)) {
    return url;
  }

  const base = repositoryURL.replace(/\/tree\/(?=[0-9a-f]{40})/, key === "src" ? "/raw/" : "/blob/");
  try {
    return new URL(url, `${base}/`).href;
  } catch {
    return url;
  }
}

// The requests below show their own error, the caller only checks `ok`; see `useFetch`.

/** One page of the hub; `from` is the id of the last skill of the previous page, 0 for the first one. */
export function getHubSkills(request: ApiFetch, from: number, signal?: AbortSignal) {
  return request<HubSkill[]>(`/api/v1/skills?from=${from}&limit=${HUB_PAGE_SIZE}`, {
    errorKey: "skills.listFailed",
    signal,
  });
}

export function getHubSkill(request: ApiFetch, name: string, signal?: AbortSignal) {
  return request<HubSkillDetail>(skillPath(name), { errorKey: "skills.loadFailed", signal });
}

export function getInstalledSkills(request: ApiFetch, signal?: AbortSignal) {
  return request<InstalledSkill[]>("/api/v1/skills/installed", { errorKey: "skills.listFailed", signal });
}

/**
 * Installs a skill or updates it, and returns the installed skills. `version` is the one the user was shown. It
 * shows no error: the caller tells a conflict, which means another version was published since.
 */
export function installSkill(request: ApiFetch, name: string, version: string) {
  return request<InstalledSkill[]>(installedPath(name), { method: "PUT", silent: true, ...json({ version }) });
}

/** Returns the skills still installed: the skill is one of them when others need it. */
export function uninstallSkill(request: ApiFetch, name: string) {
  return request<InstalledSkill[]>(installedPath(name), {
    method: "DELETE",
    errorKey: "skills.uninstallFailed",
  });
}

// The requests of the administrators. Those acting on a repository are silent, as the caller shows the message
// of the server: it tells what to fix in the repository, which no code can.

export function getSkillRepositories(request: ApiFetch, signal?: AbortSignal) {
  return request<SkillRepository[]>("/api/v1/skill-repositories", {
    errorKey: "skillAdmin.listFailed",
    signal,
  });
}

export function addSkillRepository(request: ApiFetch, url: string) {
  return request<SkillRepository>("/api/v1/skill-repositories", {
    method: "POST",
    silent: true,
    ...json({ url }),
  });
}

export function getRepositorySkills(request: ApiFetch, repositoryID: number, signal?: AbortSignal) {
  return request<RepositoryContent>(`/api/v1/skill-repositories/${repositoryID}/skills`, {
    silent: true,
    signal,
  });
}

/**
 * Approves the skill in the directory at the commit. With `preview` it only tells what would be published, and
 * suggests a version when there is none.
 */
export function publishSkill(
  request: ApiFetch,
  repositoryID: number,
  body: { path: string; commit: string; version?: string; requirements?: SkillRequirements; preview?: boolean },
  signal?: AbortSignal,
) {
  return request<PublishedSkill>(`/api/v1/skill-repositories/${repositoryID}/skills`, {
    method: "POST",
    silent: true,
    signal,
    ...json(body),
  });
}

export function withdrawSkill(request: ApiFetch, name: string, version: string) {
  return request<EmptyPayload>(`${skillPath(name)}/versions/${encodeURIComponent(version)}/withdraw`, {
    method: "POST",
    errorKey: "skillAdmin.withdrawFailed",
  });
}
