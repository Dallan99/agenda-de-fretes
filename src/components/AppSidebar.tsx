import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3, Building2, ClipboardList, LayoutDashboard, Megaphone, Search, Upload, UserCog,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";

type Item = { to: "/visao-geral" | "/fretes" | "/mural" | "/clientes" | "/busca" | "/painel" | "/importar" | "/usuarios"; label: string; icon: typeof Search };

export function AppSidebar() {
  const { isAdmin } = useAuth();
  const { state, setOpenMobile } = useSidebar();
  const path = useRouterState({ select: (r) => r.location.pathname });

  const grupos: { titulo: string; itens: Item[] }[] = [
    { titulo: "Gestão", itens: [{ to: "/visao-geral", label: "Visão Geral", icon: LayoutDashboard }] },
    {
      titulo: "Comercial",
      itens: [
        { to: "/fretes", label: "Fretes", icon: ClipboardList },
        { to: "/mural", label: "Mural de Fretes", icon: Megaphone },
        { to: "/clientes", label: "Clientes", icon: Building2 },
      ],
    },
    {
      titulo: "Agenda de contatos",
      itens: [
        { to: "/busca", label: "Contatos", icon: Search },
        { to: "/painel", label: "Painel de contatos", icon: BarChart3 },
        ...(isAdmin ? [{ to: "/importar" as const, label: "Importar", icon: Upload }] : []),
      ],
    },
    ...(isAdmin ? [{ titulo: "Configurações", itens: [{ to: "/usuarios" as const, label: "Usuários", icon: UserCog }] }] : []),
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b">
        <Link to="/visao-geral" className="flex h-12 items-center px-1">
          {state === "collapsed" ? <Logo compact /> : <Logo />}
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {grupos.map((g) => (
          <SidebarGroup key={g.titulo}>
            <SidebarGroupLabel>{g.titulo}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.itens.map((i) => (
                  <SidebarMenuItem key={i.to}>
                    <SidebarMenuButton asChild isActive={path === i.to} tooltip={i.label}>
                      <Link to={i.to} onClick={() => setOpenMobile(false)}>
                        <i.icon className="h-4 w-4" />
                        <span>{i.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
