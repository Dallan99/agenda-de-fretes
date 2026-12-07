import { createFileRoute, redirect } from "@tanstack/react-router";
import { obterRolesUsuarioAtual } from "@/lib/usuarios.functions";
import { perfilEhAdmin, resolverPerfil } from "@/lib/auth";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, MessageSquareText, Pencil, Phone, Save, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { CabecalhoPagina } from "@/components/fase4";
import { supabase } from "@/integrations/supabase/client";
import { lerPreferencias, salvarPreferencias, type Preferencias } from "@/lib/preferencias";
import { faltaTabela, listar, tentarDeNovo } from "@/lib/viagens";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  beforeLoad: async () => {
    const roles = await obterRolesUsuarioAtual();
    if (!perfilEhAdmin(resolverPerfil(roles))) throw redirect({ to: "/" });
  },
  head: () => ({ meta: [{ title: "Configurações – ConexVelo ONE" }] }),
  component: Configuracoes,
});

type Acesso = "Completo" | "Consulta" | "Aprova pagamentos" | "—";
const C: Acesso = "Completo", V: Acesso = "Consulta", N: Acesso = "—";
// Ordem: Administrador, Diretoria, Comercial, Operacional, Financeiro.
const MATRIZ: { modulo: string; acesso: Acesso[] }[] = [
  { modulo: "Visão Geral", acesso: [C, C, C, C, C] },
  { modulo: "Clientes", acesso: [C, V, C, N, V] },
  { modulo: "Fretes", acesso: [C, V, C, C, V] },
  { modulo: "Mural de Fretes", acesso: [C, V, C, C, N] },
  { modulo: "Transportadores, Motoristas e Veículos", acesso: [C, V, N, C, N] },
  { modulo: "Viagens", acesso: [C, V, N, C, V] },
  { modulo: "Financeiro", acesso: [C, "Aprova pagamentos", N, N, C] },
  { modulo: "Documentos", acesso: [C, V, N, C, V] },
  { modulo: "Relatórios", acesso: [C, C, C, N, C] },
  { modulo: "Usuários e Configurações", acesso: [C, N, N, N, N] },
];
const PERFIS = [["admin", "Administrador"], ["diretoria", "Diretoria"], ["comercial", "Comercial"], ["operacional", "Operacional"], ["financeiro", "Financeiro"]] as const;

function Configuracoes() {
  const viagens = useQuery({ queryKey: ["viagens"], queryFn: () => listar("viagens"), retry: tentarDeNovo });
  const fase4Banco = viagens.isSuccess ? "ok" : viagens.isError && faltaTabela(viagens.error) ? "pendente" : "verificando";

  const fases: { nome: string; itens: string; status: "ok" | "pendente" | "verificando" }[] = [
    { nome: "Fase 1 – Fundação", itens: "Identidade visual, login, perfis e permissões", status: "ok" },
    { nome: "Fase 2 – Comercial", itens: "Clientes, fretes e mural", status: "ok" },
    { nome: "Fase 3 – Operação", itens: "Transportadores, motoristas, veículos e documentos", status: "ok" },
    { nome: "Fase 4 – Viagens e Financeiro", itens: fase4Banco === "pendente" ? "Telas prontas · banco aguardando ativação no Lovable" : "Viagens, contas a pagar/receber e resultado", status: fase4Banco },
    { nome: "Fase 5 – Inteligência", itens: "Dashboard, alertas, relatórios e central de documentos", status: "ok" },
  ];

  return (
    <main className="space-y-5 p-4 md:p-6">
      <CabecalhoPagina titulo="Configurações" subtitulo="Padrões do sistema, modelos de mensagem e permissões." />
      <div className="grid gap-4 xl:grid-cols-2">
        <PadroesMural />
        <ModelosMensagem />
      </div>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-3 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /><h2 className="text-lg">Quem acessa cada módulo</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase text-muted-foreground">
              <tr><th className="py-2 pr-3">Módulo</th>{PERFIS.map(([k, l]) => <th key={k} className="px-2 py-2">{l}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {MATRIZ.map((m) => (
                <tr key={m.modulo}>
                  <td className="py-2 pr-3 font-medium">{m.modulo}</td>
                  {m.acesso.map((a, i) => (
                    <td key={i} className={`px-2 py-2 ${a === "—" ? "text-muted-foreground" : a === "Completo" ? "font-semibold" : ""}`}>{a}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Resumo do que cada perfil acessa. Viagens, Financeiro e os cadastros operacionais também são protegidos no banco de dados. Para mudar o perfil de alguém, use Usuários.</p>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-3 text-lg">Implantação do sistema</h2>
        <ul className="space-y-2">
          {fases.map((f) => (
            <li key={f.nome} className="flex items-start gap-3 rounded-lg border p-3">
              {f.status === "ok" ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-action" /> : <Clock className="mt-0.5 h-5 w-5 text-muted-foreground" />}
              <div className="flex-1"><p className="font-semibold">{f.nome}</p><p className="text-sm text-muted-foreground">{f.itens}</p></div>
              <Badge className={f.status === "ok" ? "bg-action/10 text-action" : "bg-muted text-muted-foreground"}>{f.status === "ok" ? "Concluída" : f.status === "pendente" ? "Pendente" : "Verificando"}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function PadroesMural() {
  const [p, setP] = useState<Preferencias>(() => lerPreferencias());
  function salvar() {
    if (salvarPreferencias(p)) toast.success("Padrões salvos neste navegador.");
    else toast.error("Não foi possível salvar neste navegador.");
  }
  return (
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2"><Phone className="h-5 w-5 text-brand" /><h2 className="text-lg">Padrões do Mural de Fretes</h2></div>
      <div className="space-y-1"><Label>Telefone/WhatsApp de contato nos anúncios</Label>
        <Input placeholder="(11) 90000-0000" value={p.telefoneMural} onChange={(e) => setP({ ...p, telefoneMural: e.target.value })} />
      </div>
      <div className="space-y-1"><Label>Condições de pagamento padrão para novos fretes</Label>
        <Input placeholder="Ex.: 70% adiantamento, saldo na entrega" value={p.condicoesPagamentoPadrao} onChange={(e) => setP({ ...p, condicoesPagamentoPadrao: e.target.value })} />
      </div>
      <p className="text-xs text-muted-foreground">Esses padrões ficam salvos neste navegador e já vêm preenchidos no Mural e no cadastro de fretes.</p>
      <Button variant="action" onClick={salvar}><Save className="h-4 w-4" /> Salvar padrões</Button>
    </section>
  );
}

type Modelo = { id: string; nome: string; texto: string };

function ModelosMensagem() {
  const qc = useQueryClient();
  const { data: modelos = [], isLoading } = useQuery({
    queryKey: ["modelos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("modelos_mensagem").select("id,nome,texto").order("nome");
      if (error) throw error;
      return data as Modelo[];
    },
  });
  const [editando, setEditando] = useState<Modelo | null>(null);
  const [nome, setNome] = useState("");
  const [texto, setTexto] = useState("");
  const [salvando, setSalvando] = useState(false);

  function editar(m: Modelo | null) {
    setEditando(m);
    setNome(m?.nome ?? "");
    setTexto(m?.texto ?? "");
  }

  async function salvar() {
    if (!nome.trim() || !texto.trim()) return toast.error("Dê um nome e escreva a mensagem.");
    setSalvando(true);
    const { error } = editando
      ? await supabase.from("modelos_mensagem").update({ nome: nome.trim(), texto }).eq("id", editando.id)
      : await supabase.from("modelos_mensagem").insert({ nome: nome.trim(), texto });
    setSalvando(false);
    if (error) return toast.error(error.message);
    toast.success("Modelo salvo.");
    editar(null);
    qc.invalidateQueries({ queryKey: ["modelos"] });
  }

  async function excluir(m: Modelo) {
    if (!window.confirm(`Excluir o modelo "${m.nome}"?`)) return;
    const { error } = await supabase.from("modelos_mensagem").delete().eq("id", m.id);
    if (error) return toast.error(error.message);
    if (editando?.id === m.id) editar(null);
    qc.invalidateQueries({ queryKey: ["modelos"] });
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <div className="flex items-center gap-2"><MessageSquareText className="h-5 w-5 text-brand" /><h2 className="text-lg">Modelos de mensagem (WhatsApp)</h2></div>
      {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : modelos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum modelo salvo ainda.</p>
      ) : (
        <ul className="divide-y text-sm">
          {modelos.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 py-2">
              <div className="min-w-0"><p className="font-medium">{m.nome}</p><p className="truncate text-xs text-muted-foreground">{m.texto}</p></div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" aria-label={`Editar ${m.nome}`} onClick={() => editar(m)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label={`Excluir ${m.nome}`} onClick={() => excluir(m)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="space-y-2 border-t pt-3">
        <Label>{editando ? `Editando "${editando.nome}"` : "Novo modelo"}</Label>
        <Input placeholder="Nome do modelo" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Textarea rows={4} placeholder="Texto da mensagem" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="flex gap-2">
          <Button variant="action" size="sm" onClick={salvar} disabled={salvando}><Save className="h-4 w-4" /> {editando ? "Salvar alterações" : "Salvar modelo"}</Button>
          {editando && <Button variant="outline" size="sm" onClick={() => editar(null)}>Cancelar</Button>}
        </div>
        <p className="text-xs text-muted-foreground">Os modelos são pessoais e aparecem na tela de Contatos, na caixa de mensagem.</p>
      </div>
    </section>
  );
}
