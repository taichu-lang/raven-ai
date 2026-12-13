import { ProvidersCustomize } from "base-ui/settings/ProvidersCustomize";

function parseProviderId(value: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(value) ? value[0] : value;

  if (!raw) {
    return undefined;
  }

  const id = Number(raw);

  return Number.isInteger(id) && id > 0 ? id : undefined;
}

export default async function CustomizePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { id } = await searchParams;

  return <ProvidersCustomize providerId={parseProviderId(id)} />;
}
