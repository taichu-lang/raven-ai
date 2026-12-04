import { LoginModal } from "base-ui/auth";
import { AppShell } from "base-ui/layout";

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppShell>{children}</AppShell>
      <LoginModal />
    </>
  );
}
