"use client";

import { ProvidersCustomize } from "base-ui/settings/ProvidersCustomize";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function parseProviderId(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }

  const id = Number(raw);

  return Number.isInteger(id) && id > 0 ? id : undefined;
}

// Static export cannot read searchParams on the server, so the id is parsed on the client.
export default function CustomizePage() {
  return (
    <Suspense>
      <Customize />
    </Suspense>
  );
}

function Customize() {
  const id = useSearchParams().get("id");

  return <ProvidersCustomize key={id ?? "new"} providerId={parseProviderId(id)} />;
}
