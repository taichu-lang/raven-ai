"use client";

import {
  Alert,
  AlertDialog,
  Chip,
  Description,
  Input,
  Label,
  Link,
  Modal,
  TextField,
  toast,
} from "@heroui/react";
import { useAuth } from "base-ui/hooks/useAuth";
import { useFetch } from "base-ui/platform";
import {
  PublishedSkill,
  RepositoryContent,
  RepositorySkill,
  RepositorySkillState,
  SkillRepository,
  SkillRequirements,
  SkillVersion,
} from "base-ui/types/skills";
import { Loading } from "hero-next/effects";
import { Button } from "hero-next/ui/Button";
import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { OverlayTitle } from "../layout/OverlayPage";
import {
  addSkillRepository,
  formatSize,
  getRepositorySkills,
  getSkillRepositories,
  publishSkill,
  withdrawSkill,
} from "./lib";

/** The message of the server as it is, for the administrators only: it tells what to fix in the repository. */
function ServerError({ message }: { message: string }) {
  return (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Description className="wrap-break-word">{message}</Alert.Description>
      </Alert.Content>
    </Alert>
  );
}

const splitNames = (value: string) =>
  value
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

type NameList = "tools" | "permissions" | "runtimes";

const NAME_LISTS: { id: NameList; label: string }[] = [
  { id: "tools", label: "skills.tools" },
  { id: "permissions", label: "skills.permissions" },
  { id: "runtimes", label: "skills.runtimes" },
];

/** Shows what would be published, lets the administrator correct it, then publishes it. */
function PublishModal({
  repositoryID,
  commit,
  skill,
  onPublished,
  onClose,
}: {
  repositoryID: number;
  commit: string;
  skill: RepositorySkill;
  onPublished: () => void;
  onClose: () => void;
}) {
  const t = useTranslations();
  const request = useFetch();
  const [preview, setPreview] = useState<PublishedSkill | null>(null);
  const [version, setVersion] = useState("");
  // As typed, so that a trailing comma stays while the next name is written.
  const [names, setNames] = useState<Record<NameList, string>>({ tools: "", permissions: "", runtimes: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { path } = skill;

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const body = { path, commit, preview: true };
      const result = await publishSkill(request, repositoryID, body, controller.signal);
      if (controller.signal.aborted) return;
      if (result.ok) {
        const { tools, permissions, runtimes } = result.data.requirements;
        setPreview(result.data);
        setVersion(result.data.version);
        setNames({
          tools: tools.join(", "),
          permissions: permissions.join(", "),
          runtimes: runtimes.join(", "),
        });
      } else {
        setError(result.error.message);
      }
    };
    void load();
    return () => controller.abort();
  }, [request, repositoryID, path, commit]);

  const handlePublish = async () => {
    if (!preview) return;
    const requirements: SkillRequirements = {
      tools: splitNames(names.tools),
      permissions: splitNames(names.permissions),
      runtimes: splitNames(names.runtimes),
      skills: preview.requirements.skills,
    };
    setPending(true);
    setError(null);
    const body = { path, commit, version: version.trim(), requirements };
    const result = await publishSkill(request, repositoryID, body);
    setPending(false);
    if (result.ok) {
      toast.success(t("skillAdmin.published", { name: result.data.name, version: result.data.version }));
      onPublished();
      onClose();
    } else {
      setError(result.error.message);
    }
  };

  return (
    <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal.Container placement="center" scroll="inside" className="px-safe sm:px-10">
        <Modal.Dialog className="sm:max-w-2xl">
          <Modal.CloseTrigger />
          <Modal.Header>
            <Modal.Heading>{t("skillAdmin.reviewTitle", { name: skill.name })}</Modal.Heading>
            <p className="text-muted font-mono text-xs break-all">{commit}</p>
          </Modal.Header>
          <Modal.Body className="flex flex-col gap-4">
            <div className="flex gap-4 text-sm">
              <Link href={skill.url} rel="noopener noreferrer" target="_blank">
                {t("skillAdmin.viewFiles")}
                <Link.Icon />
              </Link>
              {skill.compare_url && (
                <Link href={skill.compare_url} rel="noopener noreferrer" target="_blank">
                  {t("skillAdmin.viewChanges")}
                  <Link.Icon />
                </Link>
              )}
            </div>
            {!preview && !error && <Loading aria-label={t("overlay.loading")} />}
            {preview && (
              <>
                <p className="text-muted text-sm">{preview.description}</p>
                {preview.has_hooks && (
                  <Alert status="warning">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{t("skillAdmin.hooksIgnored")}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}
                <TextField value={version} onChange={setVersion}>
                  <Label>{t("skillAdmin.version")}</Label>
                  <Input placeholder="1.0.0" />
                  <Description>
                    {preview.declared_version
                      ? t("skillAdmin.versionDeclared", { version: preview.declared_version })
                      : t("skillAdmin.versionMissing")}
                  </Description>
                </TextField>
                <p className="text-muted text-sm">{t("skillAdmin.requirementsHint")}</p>
                {NAME_LISTS.map(({ id: list, label }) => (
                  <TextField
                    key={list}
                    value={names[list]}
                    onChange={(value) => setNames((prev) => ({ ...prev, [list]: value }))}
                  >
                    <Label>{t(label)}</Label>
                    <Input />
                  </TextField>
                ))}
                {preview.requirements.skills.length > 0 && (
                  <p className="text-sm">
                    {t("skills.dependencies")}:{" "}
                    {preview.requirements.skills
                      .map(({ name, min_version: min }) => (min ? `${name} ≥ ${min}` : name))
                      .join(", ")}
                  </p>
                )}
                <div className="flex flex-col gap-1.5">
                  <p className="text-muted text-xs">
                    {t("skillAdmin.files", { count: preview.files.length })} ·{" "}
                    {formatSize(preview.package_size)}
                  </p>
                  <pre className="bg-default max-h-48 overflow-y-auto rounded-xl p-3 font-mono text-xs">
                    {preview.files.join("\n")}
                  </pre>
                </div>
              </>
            )}
            {error && <ServerError message={error} />}
          </Modal.Body>
          <Modal.Footer>
            <Button slot="close" variant="tertiary">
              {t("overlay.cancel")}
            </Button>
            <Button isDisabled={!preview || !version.trim() || pending} onPress={() => void handlePublish()}>
              {t("skillAdmin.approve")}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

function VersionRow({
  name,
  version,
  onWithdrawn,
}: {
  name: string;
  version: SkillVersion;
  onWithdrawn: () => void;
}) {
  const t = useTranslations();
  const request = useFetch();
  const [withdrawing, setWithdrawing] = useState(false);
  const [pending, setPending] = useState(false);

  const handleWithdraw = async () => {
    setPending(true);
    const result = await withdrawSkill(request, name, version.version);
    setPending(false);
    if (result.ok) {
      toast.success(t("skillAdmin.withdrawn"));
      onWithdrawn();
    }
  };

  return (
    <div className="flex min-h-8 items-center gap-3 text-sm">
      <span className="font-mono">{version.version}</span>
      <Link
        className="text-muted font-mono text-xs"
        href={version.url}
        rel="noopener noreferrer"
        target="_blank"
      >
        {version.commit.slice(0, 7)}
      </Link>
      <div className="ms-auto">
        {version.withdrawn ? (
          <span className="text-muted text-xs">{t("skillAdmin.stateWithdrawn")}</span>
        ) : (
          <Button isDisabled={pending} size="sm" variant="tertiary" onPress={() => setWithdrawing(true)}>
            {t("skillAdmin.withdraw")}
          </Button>
        )}
      </div>
      <AlertDialog.Backdrop isOpen={withdrawing} onOpenChange={setWithdrawing}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-100">
            <AlertDialog.CloseTrigger />
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>{t("skillAdmin.withdrawTitle")}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p>{t("skillAdmin.withdrawConfirm", { name, version: version.version })}</p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button slot="close" variant="tertiary">
                {t("overlay.cancel")}
              </Button>
              <Button slot="close" variant="danger" onPress={() => void handleWithdraw()}>
                {t("skillAdmin.withdraw")}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </div>
  );
}

const STATE_CHIPS: Record<
  RepositorySkillState,
  { label: string; color: "accent" | "success" | "warning" | "default" }
> = {
  new: { label: "skillAdmin.stateNew", color: "accent" },
  published: { label: "skillAdmin.statePublished", color: "success" },
  changed: { label: "skillAdmin.stateChanged", color: "warning" },
  removed: { label: "skillAdmin.stateRemoved", color: "default" },
};

function SkillRow({
  repositoryID,
  commit,
  skill,
  onChanged,
}: {
  repositoryID: number;
  commit: string;
  skill: RepositorySkill;
  onChanged: () => void;
}) {
  const t = useTranslations();
  const [reviewing, setReviewing] = useState(false);
  const closeReview = useCallback(() => setReviewing(false), []);
  const chip = STATE_CHIPS[skill.state];
  const canReview = !skill.problem && (skill.state === "new" || skill.state === "changed");

  return (
    <div className="flex flex-col gap-1 py-3">
      <div className="flex items-center gap-3">
        <p className="truncate font-medium">{skill.name}</p>
        <Chip color={chip.color} size="sm" variant="soft">
          <Chip.Label>{t(chip.label)}</Chip.Label>
        </Chip>
        {canReview && (
          <Button className="ms-auto" size="sm" variant="outline" onPress={() => setReviewing(true)}>
            {t("skillAdmin.review")}
          </Button>
        )}
      </div>
      <Link className="text-muted w-fit text-xs" href={skill.url} rel="noopener noreferrer" target="_blank">
        {skill.path || "/"}
      </Link>
      <p className="text-muted line-clamp-2 text-sm">{skill.description}</p>
      {skill.problem && (
        <p className="text-danger text-sm wrap-break-word">
          {t("skillAdmin.problem")} {skill.problem}
        </p>
      )}
      {skill.published.map((version) => (
        <VersionRow key={version.version} name={skill.name} version={version} onWithdrawn={onChanged} />
      ))}
      {reviewing && (
        <PublishModal
          repositoryID={repositoryID}
          commit={commit}
          skill={skill}
          onPublished={onChanged}
          onClose={closeReview}
        />
      )}
    </div>
  );
}

/** The skills of a repository, read from GitHub when it is mounted. */
function SkillList({ repositoryID }: { repositoryID: number }) {
  const t = useTranslations();
  const request = useFetch();
  const [content, setContent] = useState<RepositoryContent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const result = await getRepositorySkills(request, repositoryID, controller.signal);
      if (controller.signal.aborted) return;
      if (result.ok) {
        setContent(result.data);
        setError(null);
      } else {
        setError(result.error.message);
      }
    };
    void load();
    return () => controller.abort();
  }, [request, repositoryID, revision]);

  if (error) {
    return <ServerError message={error} />;
  }

  if (content === null) {
    return <Loading aria-label={t("overlay.loading")} />;
  }

  if (content.skills.length === 0) {
    return <p className="text-muted text-sm">{t("skillAdmin.noSkills")}</p>;
  }

  return (
    <div className="divide-separator flex flex-col divide-y">
      {content.skills.map((skill) => (
        <SkillRow
          // A path may be listed twice: the skill that was removed from it, and the one there now. The state is
          // left out, as publishing changes it while the dialog of the row closes.
          key={`${skill.path} ${skill.name} ${skill.state === "removed"}`}
          repositoryID={repositoryID}
          commit={content.commit}
          skill={skill}
          onChanged={() => setRevision((value) => value + 1)}
        />
      ))}
    </div>
  );
}

function RepositoryRow({ repository }: { repository: SkillRepository }) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-border rounded-xl border">
      <div className="flex items-center gap-4 px-4 py-3">
        <Link
          className="min-w-0 flex-1 truncate font-medium"
          href={repository.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          {repository.owner}/{repository.repo}
        </Link>
        <Button
          aria-expanded={expanded}
          size="sm"
          variant="ghost"
          onPress={() => setExpanded((value) => !value)}
        >
          {t("skillAdmin.skills")}
          <ChevronDownIcon className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </Button>
      </div>
      {expanded && (
        <div className="border-separator border-t px-4 py-1">
          <SkillList repositoryID={repository.id} />
        </div>
      )}
    </div>
  );
}

function RepositoryList() {
  const t = useTranslations();
  const request = useFetch();
  const [repositories, setRepositories] = useState<SkillRepository[] | null>(null);
  const [url, setURL] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const result = await getSkillRepositories(request, controller.signal);
      if (!controller.signal.aborted) {
        setRepositories(result.ok ? result.data : []);
      }
    };
    void load();
    return () => controller.abort();
  }, [request]);

  const handleAdd = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await addSkillRepository(request, url);
    setPending(false);
    if (result.ok) {
      setURL("");
      setRepositories((prev) => [result.data, ...(prev ?? [])]);
    } else {
      setError(result.error.message);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <form className="flex flex-col gap-3" onSubmit={(event) => void handleAdd(event)}>
        <div className="flex items-end gap-3">
          <TextField className="flex-1" value={url} onChange={setURL}>
            <Label>{t("skillAdmin.repository")}</Label>
            <Input placeholder="https://github.com/owner/repo" />
          </TextField>
          <Button isDisabled={!url.trim() || pending} type="submit">
            {t("skillAdmin.add")}
          </Button>
        </div>
        {error && <ServerError message={error} />}
      </form>
      {repositories === null ? (
        <Loading aria-label={t("overlay.loading")} />
      ) : repositories.length === 0 ? (
        <p className="text-muted text-sm">{t("skillAdmin.empty")}</p>
      ) : (
        <div className="flex flex-col gap-3 pb-4">
          {repositories.map((repository) => (
            <RepositoryRow key={repository.id} repository={repository} />
          ))}
        </div>
      )}
    </div>
  );
}

/** The repositories the skills are published from. The server refuses everything here to the other users. */
export function SkillAdminPageContent() {
  const t = useTranslations();
  const isAdmin = useAuth((s) => s.user?.role === "admin");

  if (!isAdmin) {
    return null;
  }

  return (
    <>
      <OverlayTitle title={t("skillAdmin.title")} subTitle={t("skillAdmin.subtitle")} />
      <RepositoryList />
    </>
  );
}
