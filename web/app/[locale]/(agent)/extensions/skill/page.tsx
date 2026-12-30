import { SkillPageContent } from "base-ui/skills/SkillPageContent";

export default async function SkillPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string | string[] }>;
}) {
  const { name } = await searchParams;

  return <SkillPageContent name={(Array.isArray(name) ? name[0] : name) ?? ""} />;
}
