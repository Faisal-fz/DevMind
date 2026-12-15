import type { ReactNode } from "react";
import TopBar from "@/components/layout/TopBar";
import Sidebar from "@/components/layout/Sidebar";
import SidebarContent from "@/components/layout/SidebarContent";
import { SidebarProvider } from "@/components/layout/SidebarProvider";
import { AiAccessProvider } from "@/components/ai/AiAccessContext";
import { ItemDrawerProvider } from "@/components/items/ItemDrawerProvider";
import { EditorPreferencesProvider } from "@/components/shared/EditorPreferencesContext";
import { getAiAccess } from "@/lib/ai/access";

interface AppShellProps {
  children: ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  return (
    <SidebarProvider>
      <EditorPreferencesProvider>
        {/* Not awaited, so the check doesn't hold up the page */}
        <AiAccessProvider access={getAiAccess()}>
          {/* Wraps the top bar too, so the command palette can open items in the drawer */}
          <ItemDrawerProvider>
            <div className="flex h-dvh overflow-hidden">
              <Sidebar>
                <SidebarContent />
              </Sidebar>
              <div className="flex min-w-0 flex-1 flex-col">
                <TopBar />
                <main className="flex-1 overflow-y-auto p-6">{children}</main>
              </div>
            </div>
          </ItemDrawerProvider>
        </AiAccessProvider>
      </EditorPreferencesProvider>
    </SidebarProvider>
  );
}
