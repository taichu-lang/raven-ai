"use client";

import { SkillPageContent } from "base-ui/skills/SkillPageContent";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

// Static export cannot read searchParams on the server, so the name is read on the client.
export default function SkillPage() {
  return (
    <Suspense>
      <Skill />
    </Suspense>
  );
}

function Skill() {
  return <SkillPageContent name={useSearchParams().get("name") ?? ""} />;
}
