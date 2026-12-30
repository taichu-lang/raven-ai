import type { DeviceType } from "base-ui/platform";

// Human readable names by locale.
type SkillDisplay = Record<string, string> | null;

/** The last version of a skill of the hub. */
export interface HubSkill {
  id: number;
  name: string;
  provider: string;
  icon: string;
  display: SkillDisplay;
  version: string;
  description: string;
  source: string;
  package_size: number;
  created_at: number;
  // The clients it runs on with its dependencies; empty when it runs on none, ex: a dependency was withdrawn.
  app_types: DeviceType[];
}

export interface HubSkillDetail extends HubSkill {
  instructions: string;
  repository_url: string;
  // The name on GitHub, ex: "org/skills".
  repository: string;
  // Left out when GitHub does not tell.
  stars?: number;
  // How many accounts have the skill.
  installs: number;
  // Unix timestamp in seconds of the first version; `created_at` is the one of this version.
  published_at: number;
  // Everything that is installed along, those of the dependencies included.
  dependencies: { name: string; version: string; description: string }[];
  // Those of the skill and of its dependencies.
  tools: string[];
  permissions: string[];
  runtimes: string[];
}

export interface SkillRequirements {
  tools: string[];
  permissions: string[];
  runtimes: string[];
  skills: { name: string; min_version?: string }[];
}

/** A skill on the account of the user. */
export interface InstalledSkill {
  name: string;
  version: string;
  description: string;
  source: string;
  icon: string;
  display: SkillDisplay;
  install_reason: "manual" | "dependency";
  required_by: string[];
  requirements: SkillRequirements;
  withdrawn: boolean;
  // Only desktop reports the state of the local package.
  local_status?: "ready" | "downloading" | "failed";
  app_types: DeviceType[];
  // The version an update installs, left out when there is none.
  update?: string;
}

/** A GitHub repository the administrators publish skills from. */
export interface SkillRepository {
  id: number;
  owner: string;
  repo: string;
  url: string;
  created_at: number;
}

// Compares the files of the repository with the last published version. "removed" is a published skill the
// repository does not hold anymore; its versions still work.
export type RepositorySkillState = "new" | "published" | "changed" | "removed";

export interface SkillVersion {
  version: string;
  commit: string;
  url: string;
  withdrawn: boolean;
  created_at: number;
}

/** A directory of a repository holding a skill. */
export interface RepositorySkill {
  // Empty for the root of the repository.
  path: string;
  name: string;
  description: string;
  state: RepositorySkillState;
  // Why it cannot be published, left out when nothing is known to prevent it.
  problem?: string;
  files: number;
  size: number;
  url: string;
  compare_url?: string;
  // The highest version first.
  published: SkillVersion[];
}

/** The skills of a repository at the last commit of its default branch. */
export interface RepositoryContent {
  commit: string;
  skills: RepositorySkill[];
}

/** A version that was published, or would be for a preview. */
export interface PublishedSkill {
  name: string;
  version: string;
  // The one of SKILL.md, empty when it declares none.
  declared_version: string;
  description: string;
  requirements: SkillRequirements;
  app_types: DeviceType[];
  files: string[];
  package_size: number;
  commit: string;
  // The skill declares hooks, which the agent ignores.
  has_hooks: boolean;
}
