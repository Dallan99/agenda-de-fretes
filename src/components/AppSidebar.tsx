import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Activity, BarChart3, BookOpen, Building2, CarFront, ChevronRight, CircleDollarSign, ClipboardList, Contact, FileText, LayoutDashboard, LogOut, MapPinned, Settings, Truck, Upload, UserCog, Users, type LucideIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { Logo } from "@/components/Logo";
import { useAuth, nomePerfil, type Perfil } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
type Item={label:string;icon:LucideIcon;to?:string;modulo?:string;allowed:Perfil[]};
const ALL:Perfil[]=["admin","diretoria","comercial","operacional","financeiro"];const ADMIN:Perfil[]=["admin"];
const groups:{title?:string;items:Item[]}[]=[
 {items:[{label:"Visão Geral",icon:LayoutDashboard,to:"/",allowed:ALL}]},
 {title:"COMERCIAL",items:[{label:"Fretes",icon:ClipboardList,to:"/fretes",allowed:ALL},{label:"Mural de Fretes",icon:Activity,modulo:"mural-de-fretes",allowed:["admin","diretoria","comercial","operacional"]},{label:"Clientes",icon:Building2,to:"/clientes",allowed:["admin","diretoria","comercial","financeiro"]}]},
 {title:"OPERAÇÃO",items:[{label:"Transportadores",icon:Truck,modulo:"transportadores",allowed:["admin","diretoria","operacional"]},{label:"Motoristas",icon:Users,modulo:"motoristas",allowed:["admin","diretoria","operacional"]},{label:"Veículos",icon:CarFront,modulo:"veiculos",allowed:["admin","diretoria","operacional"]},{label:"Viagens",icon:MapPinned,modulo:"viagens",allowed:["admin","diretoria","operacional"]}]},
 {title:"CONTATOS",items:[{label:"Contatos",icon:Contact,to:"/busca",allowed:ALL},{label:"Painel de contatos",icon:BarChart3,to:"/painel",allowed:ALL},{label:"Importar",icon:Upload,to:"/importar",allowed:ADMIN}]},
 {title:"GESTÃO",items:[{label:"Financeiro",icon:CircleDollarSign,modulo:"financeiro",allowed:["admin","diretoria","financeiro"]},{label:"Documentos",icon:FileText,modulo:"documentos",allowed:["admin","diretoria","financeiro","operacional"]},{label:"Relatórios",icon:BookOpen,modulo:"relatorios",allowed:["admin","diretoria","comercial","financeiro"]}]},
 {title:"CONFIGURAÇÕES",items:[{label:"Usuários",icon:UserCog,to:"/usuarios",allowed:ADMIN},{label:"Configurações",icon:Settings,modulo:"configuracoes",allowed:ADMIN}]},
];
export function AppSidebar(){
 const{perfil,nome}=useAuth();const{state,setOpenMobile}=useSidebar();const path=useRouterState({select:r=>r.location.pathname});const navigate=useNavigate();const qc=useQueryClient();
 const iniciais=nome.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join("").toUpperCase()||"CV";
 async function sair(){await qc.cancelQueries();qc.clear();await supabase.auth.signOut();navigate({to:"/auth",replace:true});}
 return <Sidebar collapsible="icon" className="border-sidebar-border"><SidebarHeader className="border-b border-sidebar-border px-3 py-4"><Link to="/" onClick={()=>setOpenMobile(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-white px-2 py-1.5">{state==="collapsed"?<Logo compact/>:<Logo/>}</Link></SidebarHeader>
 <SidebarContent className="gap-1 px-2 py-2">{groups.map(g=><SidebarGroup key={g.title??"inicio"} className="px-1 py-1">{g.title&&<SidebarGroupLabel className="h-7 px-3 text-[10px] font-bold tracking-[0.16em] text-white/55">{g.title}</SidebarGroupLabel>}<SidebarGroupContent><SidebarMenu>{g.items.filter(i=>i.allowed.includes(perfil)).map(i=>{const dest=i.to;const active=dest?path===dest:path.includes("/disponivel/"+i.modulo);return <SidebarMenuItem key={i.label}><SidebarMenuButton asChild isActive={active} tooltip={i.label} className="h-10 rounded-lg px-3 text-white/80 hover:bg-white/10 hover:text-white data-[active=true]:bg-action data-[active=true]:font-semibold data-[active=true]:text-white data-[active=true]:shadow-sm"><Link to={(dest??"/disponivel/$modulo") as any} params={dest?undefined:{modulo:i.modulo??"modulo"}} onClick={()=>setOpenMobile(false)}><i.icon/><span>{i.label}</span></Link></SidebarMenuButton></SidebarMenuItem>;})}</SidebarMenu></SidebarGroupContent></SidebarGroup>)}</SidebarContent>
 <SidebarFooter className="border-t border-sidebar-border p-3"><div className="flex items-center gap-2.5 group-data-[collapsible=icon]:justify-center"><Avatar className="h-9 w-9 border border-white/20"><AvatarFallback className="bg-white/15 text-xs font-semibold text-white">{iniciais}</AvatarFallback></Avatar><div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden"><p className="truncate text-sm font-semibold text-white">{nome||"Usuário"}</p><p className="truncate text-xs text-white/60">{nomePerfil(perfil)}</p></div><button onClick={sair} title="Sair" aria-label="Sair" className="rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white group-data-[collapsible=icon]:hidden"><LogOut className="h-4 w-4"/></button></div></SidebarFooter></Sidebar>;
}
