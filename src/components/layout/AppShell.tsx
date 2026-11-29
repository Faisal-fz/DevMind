import type { ReactNode } from "react";
import TopBar from "@/components/layout/TopBar";
import Sidebar from "@/components/layout/Sidebar";
import SidebarContent from "@/components/layout/SidebarContent";
import { SidebarProvider } from "@/components/layout/SidebarProvider";
import { ItemDrawerProvider } from "@/components/items/ItemDrawerProvider";

interface AppShellProps {
  children: ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  return (
    <SidebarProvider>
      <div className="flex h-dvh overflow-hidden">
        <Sidebar>
          <SidebarContent />
        </Sidebar>
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="flex-1 overflow-y-auto p-6">
            <ItemDrawerProvider>{children}</ItemDrawerProvider>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
