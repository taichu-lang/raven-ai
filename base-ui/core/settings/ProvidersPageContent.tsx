"use client";

import { AlertDialog, cn, Dropdown, Label, toast } from "@heroui/react";
import { useRavenPlatform } from "base-ui/platform";
import { ApiCodeOK } from "base-ui/types/api";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { ChevronDownIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, PowerIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import { deleteProvider, getProviders, ModelProvider, updateProvider } from "./lib";
import { Title } from "./Title";

function ProviderRow({
  provider,
  onUpdated,
  onDeleted,
}: {
  provider: ModelProvider;
  onUpdated: (provider: ModelProvider) => void;
  onDeleted: (id: number) => void;
}) {
  const router = useRouter();
  const { baseUrl } = useRavenPlatform();
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleToggle = async () => {
    setPending(true);
    try {
      const response = await updateProvider(baseUrl, provider.id, { enabled: !provider.enabled });
      if (!response) {
        toast.danger("Network issue");
        return;
      }
      if (response.code !== ApiCodeOK) {
        toast.danger(response.message ?? "Failed to update provider");
        return;
      }

      toast.success(provider.enabled ? "Provider disabled" : "Provider enabled");
      onUpdated(response.data);
    } finally {
      setPending(false);
    }
  };

  const handleDelete = async () => {
    setPending(true);
    try {
      const response = await deleteProvider(baseUrl, provider.id);
      if (!response) {
        toast.danger("Network issue");
        return;
      }
      if (response.code !== ApiCodeOK) {
        toast.danger(response.message ?? "Failed to delete provider");
        return;
      }

      toast.success("Provider deleted");
      onDeleted(provider.id);
    } finally {
      setPending(false);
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
        </div>
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label={expanded ? "Collapse models" : "Expand models"}
          aria-expanded={expanded}
          isDisabled={pending}
          onPress={() => setExpanded((value) => !value)}
        >
          <ChevronDownIcon className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        </Button>
        <Dropdown>
          <Button isIconOnly size="sm" variant="ghost" aria-label="Provider actions" isDisabled={pending}>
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
              <Dropdown.Item id="edit" textValue="Edit">
                <PencilIcon className="text-muted size-4 shrink-0" />
                <Label>Edit</Label>
              </Dropdown.Item>
              <Dropdown.Item id="toggle" textValue={provider.enabled ? "Disable" : "Enable"}>
                <PowerIcon className="text-muted size-4 shrink-0" />
                <Label>{provider.enabled ? "Disable" : "Enable"}</Label>
              </Dropdown.Item>
              <Dropdown.Item id="delete" textValue="Delete" variant="danger">
                <Trash2Icon className="text-danger size-4 shrink-0" />
                <Label>Delete</Label>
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
              <AlertDialog.Heading>Delete provider?</AlertDialog.Heading>
            </AlertDialog.Header>
            <AlertDialog.Body>
              <p>
                This will permanently delete <strong>{provider.name}</strong> and its models. This action cannot
                be undone.
              </p>
            </AlertDialog.Body>
            <AlertDialog.Footer>
              <Button slot="close" variant="tertiary">
                Cancel
              </Button>
              <Button slot="close" variant="danger" onPress={() => void handleDelete()}>
                Delete
              </Button>
            </AlertDialog.Footer>
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </div>
  );
}

export function ProvidersPageContent() {
  const router = useRouter();
  const { baseUrl, tokenStore } = useRavenPlatform();
  const [providers, setProviders] = useState<ModelProvider[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const token = await tokenStore.get();
      const response = await getProviders(baseUrl, token, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      if (!response) {
        toast.danger("Network issue");
        setProviders([]);
        return;
      }
      if (response.code !== ApiCodeOK) {
        toast.danger(response.message ?? "Failed to load providers");
        setProviders([]);
        return;
      }
      setProviders(response.data);
    };
    void load();
    return () => controller.abort();
  }, [baseUrl, tokenStore]);

  return (
    <>
      <Title title="Providers" subTitle="Customize your providers" />
      <Button onClick={() => router.push("/settings/providers/customize")}>
        <PlusIcon className="size-4" />
        Add Provider
      </Button>
      <p className="text-muted-foreground mt-8 mb-3 text-base">Connected providers</p>
      {providers === null ? (
        <Loading />
      ) : providers.length === 0 ? (
        <p className="text-muted-foreground text-sm">No providers added yet.</p>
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
