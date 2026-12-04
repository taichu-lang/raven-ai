import { LoginModal } from "base-ui/auth";
import { AppSidebar } from "base-ui/layout";

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex h-screen w-full overflow-hidden">
        <AppSidebar />
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
      <LoginModal />
    </>
  );
}
