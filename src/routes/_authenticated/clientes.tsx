import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Building2, Download, Pencil, Plus } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { brl, clientesQuery, fretesQueryFor, type Cliente } from "@/lib/fretes";
import { semAcento, UFS } from "@/lib/telefone";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes – ConexVelo ONE" },
      { name: "description", content: "Cadastro de clientes e embarcadores com faturamento e margem." },
      { property: "og:title", content: "Clientes – ConexVelo ONE" },
      { property: "og:description", content: "Cadastro de clientes e embarcadores com faturamento e margem." },
    ],
  }),
  component: Clientes,
});

function Clientes() {
  const { perfil } = useAuth();
  const podeVerReceita = perfil !== "operacional";
  const { data: clientes = [] } = useQuery(clientesQuery);
  const { data: fretes = [] } = useQuery(fretesQueryFor(perfil));
  const [q, setQ] = useState("");
  const [situacao, setSituacao] = useState<"todos" | "ativos" | "inativos">("ativos");
  const [ordem, setOrdem] = useState<"az" | "za" | "recentes">("az");
  const [limite, setLimite] = useState(25);
  const [editando, setEditando] = useState<Partial<Cliente> | null>(null);

  const stats = useMemo(() => {
    const m: Record<string, { n: number; fat: number; margem: number }> = {};
    for (const f of fretes) {
      if (!f.cliente_id || f.status === "cancelado") continue;
      const s = (m[f.cliente_id] ??= { n: 0, fat: 0, margem: 0 });
      s.n++;
      if (podeVerReceita && ["contratado", "carregamento", "transito", "concluido"].includes(f.status)) {
        s.fat += Number(f.valor_cliente) * f.qtd_veiculos;
        s.margem += Number(f.margem ?? 0) * f.qtd_veiculos;
      }
    }
    return m;
  }, [fretes, podeVerReceita]);

  const lista = useMemo(() => {
    const filtrados = clientes.filter((c) =>
      semAcento([c.razao_social, c.nome_fantasia, c.cnpj, c.cidade].join(" ")).includes(semAcento(q)) &&
      (situacao === "todos" || (situacao === "ativos" ? c.ativo : !c.ativo)),
    );
    return filtrados.sort((a,b) => ordem === "recentes"
      ? new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()
      : ordem === "za"
        ? (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social,"pt-BR") * -1
        : (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social,"pt-BR"));
  }, [clientes,q,situacao,ordem]);
  const exibidos = lista.slice(0,limite);
  function exportar(){const rows=lista.map(c=>({Cliente:c.nome_fantasia||c.razao_social,"Razão social":c.razao_social,CNPJ:c.cnpj??"",Cidade:[c.cidade,c.uf].filter(Boolean).join("/"),Fretes:stats[c.id]?.n??0,...(podeVerReceita?{Faturamento:stats[c.id]?.fat??0,Margem:stats[c.id]?.margem??0}:{}),Status:c.ativo?"Ativo":"Inativo"}));const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Clientes");XLSX.writeFile(wb,"conexvelo-clientes.xlsx");}


  return (
    <main className="flex-1 space-y-5 bg-background p-4 md:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div><h1 className="text-3xl">CLIENTES</h1><p className="mt-1 text-sm text-muted-foreground">Embarcadores, condições comerciais e contatos.</p></div>
        <div className="flex-1"/>
        <Button variant="outline" onClick={exportar}><Download className="h-4 w-4"/> Exportar Excel</Button>
        <Button variant="action" onClick={() => setEditando({ prazo_pagamento_dias: 30, ativo: true })}><Plus className="h-4 w-4"/> Novo cliente</Button>
      </div>
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 md:flex-row">
        <Input aria-label="Buscar clientes" placeholder="Buscar por nome, CNPJ ou cidade" value={q} onChange={e=>{setQ(e.target.value);setLimite(25);}} className="min-w-0 flex-1"/>
        <select aria-label="Situação do cliente" className="h-10 rounded-md border bg-background px-3 text-sm md:w-44" value={situacao} onChange={e=>{setSituacao(e.target.value as typeof situacao);setLimite(25);}}><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select>
        <select aria-label="Ordenação" className="h-10 rounded-md border bg-background px-3 text-sm md:w-48" value={ordem} onChange={e=>setOrdem(e.target.value as typeof ordem)}><option value="az">Nome (A–Z)</option><option value="za">Nome (Z–A)</option><option value="recentes">Mais recentes</option></select>
      </section>
      {lista.length===0 ? <section className="flex flex-col items-center rounded-xl border border-dashed bg-card px-5 py-14 text-center"><div className="mb-4 rounded-xl bg-muted p-4"><Building2 className="h-8 w-8 text-muted-foreground"/></div><h2 className="text-xl">{q || situacao !== "ativos" ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}</h2><p className="mt-1 max-w-md text-sm text-muted-foreground">{q || situacao !== "ativos" ? "Altere a busca ou os filtros para visualizar outros clientes." : "Cadastre o primeiro embarcador para começar a lançar fretes."}</p>{!q && situacao === "ativos" && <Button className="mt-4" variant="action" onClick={()=>setEditando({prazo_pagamento_dias:30,ativo:true})}><Plus className="h-4 w-4"/> Novo cliente</Button>}</section> : <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-medium">{lista.length.toLocaleString("pt-BR")} clientes</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground"><tr><th className="px-3 py-3">Cliente</th><th className="px-3 py-3">CNPJ</th><th className="px-3 py-3">Cidade</th><th className="px-3 py-3 text-right">Fretes</th>{podeVerReceita && <><th className="px-3 py-3 text-right">Faturamento</th><th className="px-3 py-3 text-right">Margem</th></>}<th className="px-3 py-3">Status</th><th className="px-3 py-3"/></tr></thead>
          <tbody className="divide-y">{exibidos.map(c=>{const s=stats[c.id];return <tr key={c.id} className="hover:bg-muted/30"><td className="px-3 py-3"><div className="font-medium">{c.nome_fantasia||c.razao_social}</div>{c.nome_fantasia&&<div className="text-xs text-muted-foreground">{c.razao_social}</div>}</td><td className="px-3 py-3">{c.cnpj||"—"}</td><td className="px-3 py-3">{[c.cidade,c.uf].filter(Boolean).join("/")||"—"}</td><td className="px-3 py-3 text-right tabular-nums">{s?.n??0}</td>{podeVerReceita && <><td className="px-3 py-3 text-right tabular-nums">{brl(s?.fat??0)}</td><td className="px-3 py-3 text-right tabular-nums">{brl(s?.margem??0)}</td></>}<td className="px-3 py-3"><span className={c.ativo?"text-emerald-700 dark:text-emerald-300":"text-muted-foreground"}>{c.ativo?"Ativo":"Inativo"}</span></td><td className="px-3 py-3 text-right"><Button size="icon" variant="ghost" onClick={()=>setEditando(c)} aria-label="Editar cliente"><Pencil className="h-4 w-4"/></Button></td></tr>;})}</tbody>
        </table></div>
        {exibidos.length<lista.length&&<div className="border-t p-3 text-center"><Button variant="outline" onClick={()=>setLimite(n=>n+25)}>Carregar mais</Button></div>}
      </section>}
            {editando && <ClienteDialog cliente={editando} onFechar={() => setEditando(null)} />}
    </main>
  );
}

function ClienteDialog({ cliente, onFechar }: { cliente: Partial<Cliente>; onFechar: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Partial<Cliente>>(cliente);
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Cliente, v: string | number | null) => setF((p) => ({ ...p, [k]: v }));

  async function salvar(): Promise<any> {
    if (!f.razao_social?.trim()) return toast.error("Informe a razão social.");
    const cnpj = f.cnpj?.replace(/\D/g, "") || null;
    if (cnpj && cnpj.length !== 14 && cnpj.length !== 11) return toast.error("CNPJ/CPF inválido.");
    setSalvando(true);
    const dados = {
      razao_social: f.razao_social.trim(), nome_fantasia: f.nome_fantasia || null, cnpj,
      contato_nome: f.contato_nome || null, telefone: f.telefone || null, email: f.email || null,
      endereco: f.endereco || null, cidade: f.cidade || null, uf: f.uf || null,
      condicoes_comerciais: f.condicoes_comerciais || null, prazo_pagamento_dias: Number(f.prazo_pagamento_dias) || 0,
    };
    const { error } = f.id
      ? await supabase.from("clientes").update(dados).eq("id", f.id)
      : await supabase.from("clientes").insert(dados);
    setSalvando(false);
    if (error) return toast.error(error.code === "23505" ? "Já existe um cliente com este CNPJ." : error.message);
    toast.success("Cliente salvo.");
    qc.invalidateQueries({ queryKey: ["clientes"] });
    onFechar();
  }

  const campo = (k: keyof Cliente, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input value={(f[k] as string | number | null) ?? ""} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{f.id ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("razao_social", "Razão social *")}
          {campo("nome_fantasia", "Nome fantasia")}
          {campo("cnpj", "CNPJ")}
          {campo("contato_nome", "Contato")}
          {campo("telefone", "Telefone")}
          {campo("email", "E-mail", { type: "email" })}
          <div className="sm:col-span-2">{campo("endereco", "Endereço")}</div>
          {campo("cidade", "Cidade")}
          <div className="space-y-1">
            <Label>UF</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={f.uf ?? ""} onChange={(e) => set("uf", e.target.value || null)}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          {campo("prazo_pagamento_dias", "Prazo de pagamento (dias)", { type: "number", min: 0 })}
          <div className="space-y-1 sm:col-span-2">
            <Label>Condições comerciais</Label>
            <Textarea value={f.condicoes_comerciais ?? ""} onChange={(e) => set("condicoes_comerciais", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
