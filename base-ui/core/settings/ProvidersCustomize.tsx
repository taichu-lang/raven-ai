"use client";

import { FieldError, Form, Input, InputGroup, Label, ListBox, Select, TextField, toast } from "@heroui/react";
import { useRavenPlatform } from "base-ui/platform";
import { ApiCodeOK } from "base-ui/types/api";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createProvider, getProvider, ModelProvider, ProviderModel, updateProvider } from "./lib";
import { Title } from "./Title";

const emptyModel = (): ProviderModel => ({ id: "", alias: "" });

function Models({
  models,
  onChange,
}: {
  models: ProviderModel[];
  onChange: (models: ProviderModel[]) => void;
}) {
  const update = (index: number, patch: Partial<ProviderModel>) => {
    onChange(models.map((model, i) => (i === index ? { ...model, ...patch } : model)));
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Label>Models</Label>
      <div className="flex flex-col gap-3">
        {models.map((model, index) => (
          <div key={index} className="flex w-full items-center gap-4">
            <InputGroup className="flex-1">
              <InputGroup.Prefix>
                <p className="text-sm">ID</p>
              </InputGroup.Prefix>
              <InputGroup.Input
                value={model.id}
                onChange={(e) => update(index, { id: e.target.value })}
                placeholder="deepseek-v4.1-flash"
              />
            </InputGroup>
            <InputGroup className="flex-1">
              <InputGroup.Prefix>
                <p className="text-sm">Alias</p>
              </InputGroup.Prefix>
              <InputGroup.Input
                value={model.alias}
                onChange={(e) => update(index, { alias: e.target.value })}
                placeholder="model id in provider"
              />
            </InputGroup>
            {/* The first row adds a model, the following rows remove themselves. */}
            {index === 0 ? (
              <Button
                isIconOnly
                type="button"
                variant="ghost"
                aria-label="Add model"
                onPress={() => onChange([...models, emptyModel()])}
                size="sm"
              >
                <PlusIcon className="size-4" />
              </Button>
            ) : (
              <Button
                isIconOnly
                type="button"
                variant="ghost"
                aria-label="Remove model"
                onPress={() => onChange(models.filter((_, i) => i !== index))}
                size="sm"
              >
                <MinusIcon className="size-4" />
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProvidersCustomize({ providerId }: { providerId?: number }) {
  const router = useRouter();
  const { baseUrl, tokenStore } = useRavenPlatform();
  const [provider, setProvider] = useState<ModelProvider | null>(null);
  const [loading, setLoading] = useState(providerId != null);
  const [models, setModels] = useState<ProviderModel[]>([emptyModel()]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (providerId == null) {
      return;
    }

    const controller = new AbortController();
    const load = async () => {
      const token = await tokenStore.get();
      const response = await getProvider(baseUrl, providerId, token, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      if (!response || response.code !== ApiCodeOK) {
        toast.danger(response?.message ?? "Failed to load provider");
        setLoading(false);
        return;
      }

      setProvider(response.data);
      setModels(
        response.data.models.length > 0
          ? response.data.models.map((model) => ({ id: model.id, alias: model.alias ?? "" }))
          : [emptyModel()],
      );
      setLoading(false);
    };
    void load();
    return () => controller.abort();
  }, [baseUrl, providerId, tokenStore]);

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Rows left blank are ignored, but a provider without any model is useless.
    const filled = models.filter((model) => model.id.trim() !== "");
    if (filled.length === 0) {
      toast.danger("Add at least one model");
      return;
    }

    const formData = new FormData(event.currentTarget);
    const apiKey = String(formData.get("api_key") ?? "").trim();
    const input = {
      name: String(formData.get("name") ?? "").trim(),
      protocol: String(formData.get("protocol") ?? ""),
      base_url: String(formData.get("base_url") ?? "").trim(),
      models: filled.map((model) => ({
        id: model.id.trim(),
        alias: model.alias.trim(),
      })),
    };

    setPending(true);
    try {
      // Editing without a new key keeps the stored one, so only send it when the field was filled.
      const response =
        providerId != null
          ? await updateProvider(baseUrl, providerId, { ...input, ...(apiKey ? { api_key: apiKey } : {}) })
          : await createProvider(baseUrl, { ...input, api_key: apiKey });

      if (!response) {
        toast.danger("Network issue");
        return;
      }
      if (response.code !== ApiCodeOK) {
        toast.danger(
          response.message ?? (providerId != null ? "Failed to update provider" : "Failed to create provider"),
        );
        return;
      }

      toast.success(providerId != null ? "Provider updated" : "Provider created");
      router.push("/settings/providers");
    } finally {
      setPending(false);
    }
  };

  if (providerId != null && loading) {
    return <Loading />;
  }

  // The form's default values must come from the loaded provider, so never render it before the fetch resolves.
  if (providerId != null && !provider) {
    return <p className="text-muted-foreground text-sm">Failed to load provider.</p>;
  }

  return (
    <>
      <Title
        title={providerId != null ? "Edit Provider" : "Customize Provider"}
        subTitle={providerId != null ? "Update your provider and models" : "Add your provider and pick models"}
      />
      <Form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
        <TextField isRequired name="name" defaultValue={provider?.name}>
          <Label>Name</Label>
          <Input placeholder="provider id" />
          <FieldError />
        </TextField>
        <Select
          isRequired
          name="protocol"
          defaultValue={provider?.protocol ?? "responses"}
          placeholder="api protocol"
        >
          <Label>Protocol</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id="responses" textValue="OpenAI Responses API">
                OpenAI Responses API
                <ListBox.ItemIndicator />
              </ListBox.Item>
              <ListBox.Item id="completion" textValue="OpenAI Completions API">
                OpenAI Completions API
                <ListBox.ItemIndicator />
              </ListBox.Item>
              <ListBox.Item id="claude" textValue="Claude Messages API">
                Claude Messages API
                <ListBox.ItemIndicator />
              </ListBox.Item>
            </ListBox>
          </Select.Popover>
          <FieldError />
        </Select>
        <TextField isRequired={providerId == null} name="api_key">
          <Label>API Key</Label>
          <Input
            placeholder={
              providerId != null
                ? `leave blank to keep ${provider?.api_key_hint ?? "the current key"}`
                : "api key"
            }
          />
          <FieldError />
        </TextField>
        <TextField isRequired name="base_url" defaultValue={provider?.base_url}>
          <Label>Base URL</Label>
          <Input placeholder="https://api.deepseek.com/v1/responses" />
          <FieldError />
        </TextField>
        <Models models={models} onChange={setModels} />
        <div className="mt-4 flex gap-4">
          <Button variant="inverse" className="min-w-32" type="submit" isPending={pending}>
            Save
          </Button>
          <Button className="min-w-32" variant="outline" onClick={() => router.back()} isDisabled={pending}>
            Cancel
          </Button>
        </div>
      </Form>
    </>
  );
}
