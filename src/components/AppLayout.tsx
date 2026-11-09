import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
export function AppLayout({children}:{children:ReactNode}){return <SidebarProvider><div className="flex min-h-screen w-full"><AppSidebar/><div className="flex min-w-0 flex-1 flex-col"><AppHeader/>{children}</div></div></SidebarProvider>;}
