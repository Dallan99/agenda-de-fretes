import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Building2, ClipboardList, Contact, Users, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/AppLayout";
import { useAuth, nomePerfil } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
 ssr:false,
 beforeLoad:async()=>{const {data}=await supabase.auth.getUser();if(!data.user)throw redirect({to:"/auth"});},
 head:()=>({meta:[{title:"Visão Geral – ConexVelo ONE"},{name:"description",content:"Resumo da operação ConexVelo ONE."}]}),
 component:()=> <AppLayout><VisaoGeral/></AppLayout>,
});
function VisaoGeral(){
 const {nome,perfil,isAdmin}=useAuth();
 const agora=new Date().getHours();const saudacao=agora<12?"Bom dia":agora<18?"Boa tarde":"Boa noite";
 const resumo=useQuery({queryKey:["visao-geral-resumo"],queryFn:async()=>{
  const [disponivel,negociacao,contratado,clientes,contatos,roles,profiles]=await Promise.all([
   supabase.from("fretes").select("id",{count:"exact",head:true}).eq("status","disponivel"),
   supabase.from("fretes").select("id",{count:"exact",head:true}).eq("status","negociacao"),
   supabase.from("fretes").select("id",{count:"exact",head:true}).eq("status","contratado"),
   supabase.from("clientes").select("id",{count:"exact",head:true}).eq("ativo",true),
   supabase.from("contatos").select("id",{count:"exact",head:true}),
   supabase.from("user_roles").select("role,user_id"),
   supabase.from("profiles").select("id"),
  ]);
  const erro=[disponivel,negociacao,contratado,clientes,contatos,roles,profiles].find(x=>x.error)?.error;if(erro)throw erro;
  const ativos=new Set((profiles.data??[]).map(x=>x.id));
  const porPerfil:Record<string,number>={admin:0,diretoria:0,comercial:0,operacional:0,financeiro:0};
  for(const r of roles.data??[]){if(!ativos.has((r as {user_id:string}).user_id))continue;const role=(r as {role:string}).role==="operador"?"operacional":(r as {role:string}).role;if(role in porPerfil)porPerfil[role]=(porPerfil[role]??0)+1;}
  return {disponivel:disponivel.count??0,negociacao:negociacao.count??0,contratado:contratado.count??0,clientes:clientes.count??0,contatos:contatos.count??0,porPerfil};
 },staleTime:30000});
 const cards=[{label:"Fretes disponíveis",value:resumo.data?.disponivel,icon:ClipboardList,to:"/fretes"},{label:"Em negociação",value:resumo.data?.negociacao,icon:TrendingUp,to:"/fretes"},{label:"Fretes contratados",value:resumo.data?.contratado,icon:ClipboardList,to:"/fretes"},{label:"Clientes ativos",value:resumo.data?.clientes,icon:Building2,to:"/clientes"},{label:"Contatos cadastrados",value:resumo.data?.contatos,icon:Contact,to:"/busca"}];
 const perfis=[["Administrador","admin"],["Diretoria","diretoria"],["Comercial","comercial"],["Operacional","operacional"],["Financeiro","financeiro"]] as const;
 return <main className="flex-1 space-y-6 bg-background p-4 md:p-7">
  <div><h1 className="text-3xl">VISÃO GERAL</h1><p className="mt-1 text-sm text-muted-foreground">{saudacao}, {nome||"equipe"}. Perfil: {nomePerfil(perfil)}.</p></div>
  <section className="relative isolate overflow-hidden rounded-2xl bg-sidebar px-6 py-8 text-white shadow-sm md:px-9 md:py-10">
   <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]" style={{backgroundImage:"repeating-linear-gradient(135deg, transparent 0px, transparent 13px, white 14px, transparent 15px)"}}/>
   <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-[150%] w-1/3 rotate-[18deg] bg-action [clip-path:polygon(24%_0,100%_0,76%_100%,0_100%)]"/>
   <div className="relative max-w-2xl"><p className="mb-2 text-xs font-bold tracking-[0.2em] text-white/65">CONEXVELO TRANSPORTES E LOGÍSTICA</p><h2 className="text-3xl font-extrabold italic text-white md:text-5xl">BEM-VINDO AO CONEXVELO ONE</h2><p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">Os indicadores aparecem conforme os registros são cadastrados. Nenhum número é estimado: tudo vem dos dados do sistema.</p>{isAdmin&&<Button asChild className="mt-5 bg-action text-white hover:bg-action/90"><Link to="/usuarios">Gerenciar usuários <ArrowRight className="ml-1 h-4 w-4"/></Link></Button>}</div>
  </section>
  {resumo.isError&&<div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">Não foi possível carregar todos os indicadores. Atualize a página ou tente novamente.</div>}
  <section><div className="mb-3 flex items-center justify-between"><h2 className="text-xl">INDICADORES DA OPERAÇÃO</h2>{resumo.isFetching&&<span className="text-xs text-muted-foreground">Atualizando…</span>}</div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{cards.map(c=><Link key={c.label} to={c.to as any} className="rounded-xl border border-border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</span><span className="rounded-lg bg-muted p-2"><c.icon className="h-4 w-4 text-brand"/></span></div><p className="mt-4 text-3xl font-bold tabular-nums">{resumo.isLoading?"—":(c.value??0).toLocaleString("pt-BR")}</p></Link>)}</div></section>
  <section className="rounded-xl border bg-card p-5"><div className="mb-4 flex items-center gap-2"><Users className="h-5 w-5 text-brand"/><h2 className="text-xl">USUÁRIOS CADASTRADOS POR PERFIL</h2></div><div className="grid gap-3 grid-cols-2 md:grid-cols-5">{perfis.map(([label,key])=><div key={key} className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{resumo.isLoading?"—":(resumo.data?.porPerfil[key]??0)}</p></div>)}</div><p className="mt-3 text-xs text-muted-foreground">Contagem de usuários cadastrados por perfil. O status de bloqueio é administrado no módulo de usuários.</p></section>
 </main>;
}
