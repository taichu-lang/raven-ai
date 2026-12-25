"use client";

import {
  Description,
  FieldError,
  Form,
  Header,
  Input,
  InputGroup,
  Label,
  ListBox,
  Select,
  Switch,
  TextField,
  toast,
} from "@heroui/react";
import { useFetch } from "base-ui/platform";
import { groupModelsByLab, labNames, ModelCatalog, modelKind } from "base-ui/types/models";
import { Loading } from "hero-next/effects";
import { useRouter } from "hero-next/i18n/navigation";
import { Button } from "hero-next/ui/Button";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  createProvider,
  getCatalogs,
  getProvider,
  imageProtocols,
  ModelProvider,
  ProviderEndpoints,
  ProviderModel,
  ProviderProtocol,
  textProtocols,
  updateProvider,
} from "./lib";
import { OverlayTitle } from "../layout/OverlayPage";

const emptyModel = (): ProviderModel => ({ id: "", alias: "" });

const rowsOf = (models: ProviderModel[]): ProviderModel[] =>
  models.length > 0 ? models.map(({ id, alias }) => ({ id, alias: alias ?? "" })) : [emptyModel()];

const filledModels = (models: ProviderModel[]): ProviderModel[] =>
  models.filter((model) => model.id !== "").map(({ id, alias }) => ({ id, alias: alias.trim() }));

/** Picks an allowed model; the ones in `taken` are used by the other rows. */
function ModelSelect({
  value,
  catalogs,
  taken,
  onChange,
}: {
  value: string;
  catalogs: ModelCatalog[];
  taken: string[];
  onChange: (id: string) => void;
}) {
  const t = useTranslations();
  const groups = groupModelsByLab(catalogs.filter((model) => !taken.includes(model.id)));
  // Keeps a stored model visible after it left the catalog.
  const unknown = value !== "" && !catalogs.some((model) => model.id === value);

  return (
    <Select
      className="min-w-0 flex-1"
      aria-label={t("settings.providers.form.modelId")}
      placeholder={t("settings.providers.form.modelPlaceholder")}
      value={value || null}
      onChange={(key) => onChange(key ? String(key) : "")}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {unknown && (
            <ListBox.Item id={value} textValue={value}>
              {value}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          )}
          {groups.map(([lab, models]) => (
            <ListBox.Section key={lab}>
              <Header>{labNames[lab] ?? lab}</Header>
              {models.map((model) => (
                <ListBox.Item key={model.id} id={model.id} textValue={model.id}>
                  {model.id}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox.Section>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function Models({
  models,
  catalogs,
  onChange,
}: {
  models: ProviderModel[];
  catalogs: ModelCatalog[];
  onChange: (models: ProviderModel[]) => void;
}) {
  const t = useTranslations();
  const update = (index: number, patch: Partial<ProviderModel>) => {
    onChange(models.map((model, i) => (i === index ? { ...model, ...patch } : model)));
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <Label>{t("settings.providers.form.models")}</Label>
      <div className="flex flex-col gap-3">
        {models.map((model, index) => (
          <div key={index} className="flex w-full items-center gap-4">
            <ModelSelect
              value={model.id}
              catalogs={catalogs}
              taken={models.filter((_, i) => i !== index).map((other) => other.id)}
              onChange={(id) => update(index, { id })}
            />
            <InputGroup className="flex-1">
              <InputGroup.Prefix>
                <p className="text-sm">{t("settings.providers.form.alias")}</p>
              </InputGroup.Prefix>
              <InputGroup.Input
                value={model.alias}
                onChange={(e) => update(index, { alias: e.target.value })}
                placeholder={t("settings.providers.form.aliasPlaceholder")}
              />
            </InputGroup>
            {/* The first row adds a model, the following rows remove themselves. */}
            {index === 0 ? (
              <Button
                isIconOnly
                type="button"
                variant="ghost"
                aria-label={t("settings.providers.form.addModel")}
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
                aria-label={t("settings.providers.form.removeModel")}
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

/**
 * The protocol, the paths and the models of one kind; the content is only rendered while the kind is enabled.
 */
function KindSection({
  title,
  description,
  enabled,
  onEnabledChange,
  children,
}: {
  title: string;
  description: string;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border flex w-full flex-col gap-4 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground text-xs">{description}</p>
        </div>
        <Switch size="sm" aria-label={title} isSelected={enabled} onChange={onEnabledChange}>
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      </div>
      {enabled && children}
    </section>
  );
}

/** Joins the base url and a path the way the server does. */
const joinUrl = (baseUrl: string, path: string) =>
  `${baseUrl.trim().replace(/\/+$/, "")}/${path.trim().replace(/^\/+/, "")}`;

/** A resource path under the base url, with the full address below it. */
function PathField({
  name,
  label,
  defaultValue,
  baseUrl,
}: {
  name: string;
  label: string;
  defaultValue: string;
  baseUrl: string;
}) {
  const t = useTranslations();
  const [path, setPath] = useState(defaultValue);

  return (
    <TextField
      isRequired
      name={name}
      value={path}
      onChange={setPath}
      validate={(value) =>
        value === "" || value.trim().startsWith("/") ? null : t("settings.providers.form.pathInvalid")
      }
    >
      <Label>{label}</Label>
      <Input />
      {baseUrl.trim() && path.trim() && (
        <Description className="break-all">{joinUrl(baseUrl, path)}</Description>
      )}
      <FieldError />
    </TextField>
  );
}

/** The path of a protocol that has a fixed one: only shown, not submitted. */
function FixedPathField({ label, path, baseUrl }: { label: string; path: string; baseUrl: string }) {
  return (
    <TextField isDisabled value={path}>
      <Label>{label}</Label>
      <Input />
      {baseUrl.trim() && <Description className="break-all">{joinUrl(baseUrl, path)}</Description>}
    </TextField>
  );
}

function ProtocolSelect({
  name,
  value,
  protocols,
  onChange,
}: {
  name: string;
  value: string;
  protocols: ProviderProtocol[];
  onChange: (id: string) => void;
}) {
  const t = useTranslations();

  return (
    <Select
      isRequired
      name={name}
      value={value}
      onChange={(key) => key && onChange(String(key))}
      placeholder={t("settings.providers.form.protocolPlaceholder")}
    >
      <Label>{t("settings.providers.form.protocol")}</Label>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {protocols.map((protocol) => (
            <ListBox.Item key={protocol.id} id={protocol.id} textValue={protocol.name}>
              {protocol.name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
      <FieldError />
    </Select>
  );
}

export function ProvidersCustomize({ providerId }: { providerId?: number }) {
  const t = useTranslations();
  const router = useRouter();
  const request = useFetch();
  const [provider, setProvider] = useState<ModelProvider | null>(null);
  const [catalogs, setCatalogs] = useState<ModelCatalog[]>([]);
  const [loading, setLoading] = useState(true);
  const [textEnabled, setTextEnabled] = useState(true);
  const [textProtocol, setTextProtocol] = useState("responses");
  const [imageProtocol, setImageProtocol] = useState("images");
  const [baseUrl, setBaseUrl] = useState("");
  const [imageEnabled, setImageEnabled] = useState(false);
  const [textModels, setTextModels] = useState<ProviderModel[]>([emptyModel()]);
  const [imageModels, setImageModels] = useState<ProviderModel[]>([emptyModel()]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const [catalogsResult, providerResult] = await Promise.all([
        getCatalogs(request, controller.signal),
        providerId != null ? getProvider(request, providerId, controller.signal) : null,
      ]);
      if (controller.signal.aborted) {
        return;
      }

      const catalogs = catalogsResult.ok ? catalogsResult.data : [];
      setCatalogs(catalogs);

      if (providerResult?.ok) {
        const loaded = providerResult.data;
        // The stored list is flat, the kind of a model comes from its catalog entry.
        const imageIds = new Set(
          catalogs.filter((model) => modelKind(model) === "image").map((model) => model.id),
        );
        setProvider(loaded);
        setBaseUrl(loaded.base_url);
        const { text, image } = loaded.endpoints;
        setTextEnabled(text != null);
        setTextProtocol(text?.protocol ?? "responses");
        setImageEnabled(image != null);
        setImageProtocol(image?.protocol ?? "images");
        setTextModels(rowsOf(loaded.models.filter((model) => !imageIds.has(model.id))));
        setImageModels(rowsOf(loaded.models.filter((model) => imageIds.has(model.id))));
      }
      setLoading(false);
    };
    void load();
    return () => controller.abort();
  }, [request, providerId]);

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!textEnabled && !imageEnabled) {
      toast.danger(t("settings.providers.form.kindRequired"));
      return;
    }

    // Rows left blank are ignored, but a kind without any model is useless.
    const text = textEnabled ? filledModels(textModels) : [];
    const image = imageEnabled ? filledModels(imageModels) : [];
    if ((textEnabled && text.length === 0) || (imageEnabled && image.length === 0)) {
      toast.danger(
        textEnabled && text.length === 0
          ? t("settings.providers.form.textModelRequired")
          : t("settings.providers.form.imageModelRequired"),
      );
      return;
    }

    const formData = new FormData(event.currentTarget);
    const field = (name: string) => String(formData.get(name) ?? "").trim();
    const apiKey = field("api_key");
    // A disabled kind is left out, which turns it off. The path fields are not rendered for the protocols with
    // a fixed path.
    const path = (name: string) => field(name) || undefined;
    const endpoints: ProviderEndpoints = {
      ...(textEnabled && { text: { protocol: textProtocol, path: path("text_path") } }),
      ...(imageEnabled && {
        image: {
          protocol: imageProtocol,
          gen_path: path("image_gen_path"),
          edit_path: path("image_edit_path"),
        },
      }),
    };
    const input = {
      name: field("name"),
      base_url: field("base_url"),
      endpoints,
      models: [...text, ...image],
    };

    setPending(true);
    // Editing without a new key keeps the stored one, so only send it when the field was filled.
    const result =
      providerId != null
        ? await updateProvider(request, providerId, { ...input, ...(apiKey ? { api_key: apiKey } : {}) })
        : await createProvider(request, { ...input, api_key: apiKey });
    setPending(false);

    if (result.ok) {
      toast.success(providerId != null ? t("settings.providers.updated") : t("settings.providers.created"));
      router.push("/settings/providers");
    }
  };

  if (loading) {
    return <Loading aria-label={t("overlay.loading")} />;
  }

  // The form's default values must come from the loaded provider, so never render it before the fetch resolves.
  if (providerId != null && !provider) {
    return <p className="text-muted-foreground text-sm">{t("settings.providers.loadFailed")}</p>;
  }

  const textFixedPath = textProtocols.find(({ id }) => id === textProtocol)?.fixedPath;
  const imageFixedPath = imageProtocols.find(({ id }) => id === imageProtocol)?.fixedPath;

  return (
    <>
      <OverlayTitle
        title={
          providerId != null ? t("settings.providers.form.editTitle") : t("settings.providers.form.createTitle")
        }
        subTitle={
          providerId != null
            ? t("settings.providers.form.editSubtitle")
            : t("settings.providers.form.createSubtitle")
        }
      />
      <Form className="flex w-full flex-col gap-4" onSubmit={handleSubmit}>
        <TextField isRequired name="name" defaultValue={provider?.name}>
          <Label>{t("settings.providers.form.name")}</Label>
          <Input placeholder={t("settings.providers.form.namePlaceholder")} />
          <FieldError />
        </TextField>
        <TextField isRequired type="url" name="base_url" value={baseUrl} onChange={setBaseUrl}>
          <Label>{t("settings.providers.form.baseUrl")}</Label>
          <Input placeholder="https://api.openai.com" />
          <FieldError />
        </TextField>
        <TextField isRequired={providerId == null} name="api_key">
          <Label>{t("settings.providers.form.apiKey")}</Label>
          <Input
            placeholder={
              providerId == null
                ? t("settings.providers.form.apiKeyPlaceholder")
                : provider?.api_key_hint
                  ? t("settings.providers.form.apiKeyKeepHint", { hint: provider.api_key_hint })
                  : t("settings.providers.form.apiKeyKeepCurrent")
            }
          />
          <FieldError />
        </TextField>
        <KindSection
          title={t("settings.providers.text")}
          description={t("settings.providers.form.textDescription")}
          enabled={textEnabled}
          onEnabledChange={setTextEnabled}
        >
          <ProtocolSelect
            name="text_protocol"
            value={textProtocol}
            protocols={textProtocols}
            onChange={setTextProtocol}
          />
          {textFixedPath ? (
            <FixedPathField
              label={t("settings.providers.form.textPath")}
              path={textFixedPath}
              baseUrl={baseUrl}
            />
          ) : (
            <PathField
              name="text_path"
              label={t("settings.providers.form.textPath")}
              baseUrl={baseUrl}
              defaultValue={provider?.endpoints.text?.path || "/v1/responses"}
            />
          )}
          <Models
            models={textModels}
            catalogs={catalogs.filter((model) => modelKind(model) === "text")}
            onChange={setTextModels}
          />
        </KindSection>
        <KindSection
          title={t("settings.providers.image")}
          description={t("settings.providers.form.imageDescription")}
          enabled={imageEnabled}
          onEnabledChange={setImageEnabled}
        >
          <ProtocolSelect
            name="image_protocol"
            value={imageProtocol}
            protocols={imageProtocols}
            onChange={setImageProtocol}
          />
          {imageFixedPath ? (
            <FixedPathField
              label={t("settings.providers.form.imagePath")}
              path={imageFixedPath}
              baseUrl={baseUrl}
            />
          ) : (
            <>
              <PathField
                name="image_gen_path"
                label={t("settings.providers.form.imageGenPath")}
                baseUrl={baseUrl}
                defaultValue={provider?.endpoints.image?.gen_path || "/v1/images/generations"}
              />
              <PathField
                name="image_edit_path"
                label={t("settings.providers.form.imageEditPath")}
                baseUrl={baseUrl}
                defaultValue={provider?.endpoints.image?.edit_path || "/v1/images/edits"}
              />
            </>
          )}
          <Models
            models={imageModels}
            catalogs={catalogs.filter((model) => modelKind(model) === "image")}
            onChange={setImageModels}
          />
        </KindSection>
        <div className="mt-4 flex gap-4">
          <Button variant="inverse" className="min-w-32" type="submit" isPending={pending}>
            {t("overlay.save")}
          </Button>
          <Button className="min-w-32" variant="outline" onClick={() => router.back()} isDisabled={pending}>
            {t("overlay.cancel")}
          </Button>
        </div>
      </Form>
    </>
  );
}
