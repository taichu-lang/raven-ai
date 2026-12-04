import { SettingsSidebar } from "base-ui/settings/SettingsSidebar";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen w-full overflow-hidden">
      <SettingsSidebar />
      <div className="flex-1 overflow-y-auto py-4">
        <div className="mx-auto flex h-full w-full max-w-5xl flex-col px-6">{children}</div>
      </div>
    </div>
  );
}
