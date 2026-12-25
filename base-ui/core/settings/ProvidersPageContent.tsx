"use client";

import { AlertDialog, cn, Dropdown, Label, toast } from "@heroui/react";
import { useFetch } from "base-ui/platform";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { ChevronDownIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, PowerIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { OverlayTitle } from "../layout/OverlayPage";
import {
  deleteProvider,
  getProviders,
  imageProtocols,
  ModelProvider,
  ProviderProtocol,
  textProtocols,
  updateProvider,
} from "./lib";

const protocolName = (protocols: ProviderProtocol[], id: string) =>
  protocols.find((protocol) => protocol.id === id)?.name ?? id;

function ProviderRow({
  provider,
  onUpdated,
  onDeleted,
}: {
  provider: ModelProvider;
  onUpdated: (provider: ModelProvider) => void;
  onDeleted: (id: number) => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const request = useFetch();
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleToggle = async () => {
    setPending(true);
    const result = await updateProvider(request, provider.id, { enabled: !provider.enabled });
    setPending(false);
    if (result.ok) {
      toast.success(provider.enabled ? t("settings.providers.disabled") : t("settings.providers.enabled"));
      onUpdated(result.data);
    }
  };

  const handleDelete = async () => {
    setPending(true);
    const result = await deleteProvider(request, provider.id);
    setPending(false);
    if (result.ok) {
      toast.success(t("settings.providers.deleted"));
      onDeleted(provider.id);
    }
  };

  return (
    <div className="border-border rounded-xl border">
      <div className="flex items-center gap-4 px-4 py-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="flex items-center gap-2 truncate font-medium">
            <span
              className={cn("bg-default size-2 rounded-full", {
                "bg-success": provider.enabled,
              })}
            />
            {provider.name}
          </p>
          <span className="text-muted-foreground truncate text-xs">{provider.base_url}</span>
          {provider.endpoints.text && (
            <span className="text-muted-foreground truncate text-xs">
              {t("settings.providers.text")} · {protocolName(textProtocols, provider.endpoints.text.protocol)}
            </span>
          )}
          {provider.endpoints.image && (
            <span className="text-muted-foreground truncate text-xs">
              {t("settings.providers.image")} · {protocolName(imageProtocols, provider.endpoints.image.protocol)}
            </span>
          )}
        </div>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={expanded ? t("settings.providers.collapseModels") : t("settings.providers.expandModels")}
          aria-expanded={expanded}
          isDisabled={pending}
          onPress={() => setExpanded((value) => !value)}
        >
          <ChevronDownIcon className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </Button>
        <Dropdown>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={t("settings.providers.actions")}
            isDisabled={pending}
          >
            <MoreHorizontalIcon className="size-4" />
          </Button>
          <Dropdown.Popover placement="bottom end">
            <Dropdown.Menu
              onAction={(key) => {
                if (key === "edit") {
                  router.push(`/settings/providers/customize?id=${provider.id}`);
                } else if (key === "toggle") {
                  void handleToggle();
                } else if (key === "delete") {
                  setDeleteOpen(true);
                }
              }}
            >
              <Dropdown.Item id="edit" textValue={t("settings.providers.edit")}>
                <PencilIcon className="text-muted size-4 shrink-0" />
                <Label>{t("settings.providers.edit")}</Label>
              </Dropdown.Item>
              <Dropdown.Item
                id="toggle"
                textValue={provider.enabled ? t("settings.providers.disable") : t("settings.providers.enable")}
              >
                <PowerIcon className="text-muted size-4 shrink-0" />
                <Label>
                  {provider.enabled ? t("settings.providers.disable") : t("settings.providers.enable")}
                </Label>
              </Dropdown.Item>
              <Dropdown.Item id="delete" textValue={t("settings.providers.delete")} variant="danger">
                <Trash2Icon className="text-danger size-4 shrink-0" />
                <Label>{t("settings.providers.delete")}</Label>
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </div>
      {expanded && (
        <div className="border-separator border-t px-4 py-3">
          <div className="flex flex-col gap-2">
            {provider.models.map((model) => (
              <div key={model.id} className="flex items-center justify-between gap-4 text-sm">
                <span className="font-mono">{model.id}</span>
                <span className="text-muted-foreground truncate text-xs">{model.alias || "—"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <AlertDialog.Backdrop isOpen={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-100">
            <AlertDialog.CloseTrigger />
            <AlertDialog.Header>
              <AlertDialog.Icon status="danger" />
              <AlertDialog.Heading>{t("settings.providers.deleteTitle")}</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p>
                {t.rich("settings.providers.deleteConfirm", {
                  name: provider.name,
                  strong: (chunks) => <strong>{chunks}</strong>,
                })}
              </p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button slot="close" variant="tertiary">
                {t("overlay.cancel")}
              </Button>
              <Button slot="close" variant="danger" onPress={() => void handleDelete()}>
                {t("settings.providers.delete")}
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </div>
  );
}

export function ProvidersPageContent() {
  const t = useTranslations();
  const router = useRouter();
  const request = useFetch();
  const [providers, setProviders] = useState<ModelProvider[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const result = await getProviders(request, { signal: controller.signal });
      if (!controller.signal.aborted) {
        setProviders(result.ok ? result.data : []);
      }
    };
    void load();
    return () => controller.abort();
  }, [request]);

  return (
    <>
      <OverlayTitle title={t("settings.providers.title")} subTitle={t("settings.providers.subtitle")} />
      <Button onClick={() => router.push("/settings/providers/customize")}>
        <PlusIcon className="size-4" />
        {t("settings.providers.add")}
      </Button>
      <p className="text-muted-foreground mt-8 mb-3 text-base">{t("settings.providers.connected")}</p>
      {providers === null ? (
        <Loading aria-label={t("overlay.loading")} />
      ) : providers.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("settings.providers.empty")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {providers.map((provider) => (
            <ProviderRow
              key={provider.id}
              provider={provider}
              onUpdated={(updated) =>
                setProviders((prev) => prev?.map((item) => (item.id === updated.id ? updated : item)) ?? prev)
              }
              onDeleted={(id) => setProviders((prev) => prev?.filter((item) => item.id !== id) ?? prev)}
            />
          ))}
        </div>
      )}
    </>
  );
}
