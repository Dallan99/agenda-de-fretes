import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, CheckCircle2, Circle, FileUp, MessageSquare, Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ViagemDialog } from "@/components/ViagemDialog";
import { AguardandoAtivacao, Indicador, selectClasse } from "@/components/fase4";
import { abrirArquivo, NovaContaPagarDialog, NovaContaReceberDialog } from "@/components/ContasDialogs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { brl, clientesQuery, dataBR, fretesQueryFor, nomeCliente } from "@/lib/fretes";
import {
  atrasada, TIPOS_DESPESA, tipoDaDespesa, dataHoraBR, db, faltaTabela, hojeISO, mensagemErro,
  motoristasOpcoesQuery, nomePorId, PROXIMOS_STATUS, rota, STATUS_PAGAR, STATUS_RECEBER, STATUS_VIAGEM,
  STATUS_VIAGEM_CLASSE, tentarDeNovo, transportadoresOpcoesQuery, veiculosOpcoesQuery,
  type ContaPagar, type ContaReceber, type Despesa, type StatusViagem, type Viagem, type ViagemEvento,
} from "@/lib/viagens";

export const Route = createFileRoute("/_authenticated/viagens/$id")({
  head: () => ({ meta: [{ title: "Viagem – ConexVelo ONE" }] }),
  component: DetalheViagem,
});

type Documento = { id: string; nome: string; storage_path: string; criado_em: string };

function DetalheViagem() {
  const { id } = Route.useParams();
  const { perfil } = useAuth();
  const podeVerReceita = perfil !== "operacional";
  const qc = useQueryClient();
  const operar = ["master", "admin", "operacional"].includes(perfil);
  const financeiro = ["master", "admin", "financeiro"].includes(perfil);
  const verReceber = ["master", "admin", "diretoria", "financeiro", "comercial"].includes(perfil);
  const verPagar = ["master", "admin", "diretoria", "financeiro"].includes(perfil);
  const lancarDespesa = ["master", "admin", "operacional", "financeiro"].includes(perfil);

  const viagem = useQuery({
    queryKey: ["viagem", id, perfil],
    queryFn: async () => {
      const fonte = perfil === "operacional" ? "viagens_operacional" : "viagens_financeiro";
      const { data, error } = await db.from(fonte).select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Viagem | null;
    },
    retry: tentarDeNovo,
  });
  const eventos = useQuery({
    queryKey: ["viagem", id, "eventos"],
    queryFn: async () => {
      const { data, error } = await db.from("viagem_eventos").select("*").eq("viagem_id", id).order("ocorrido_em", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ViagemEvento[];
    },
  });
  const despesas = useQuery({
    queryKey: ["viagem", id, "despesas"],
    queryFn: async () => {
      const { data, error } = await db.from("despesas_viagem").select("*").eq("viagem_id", id).order("data");
      if (error) throw error;
      return (data ?? []) as Despesa[];
    },
  });
  const documentos = useQuery({
    queryKey: ["viagem", id, "documentos"],
    queryFn: async () => {
      const { data, error } = await db.from("documentos").select("id,nome,storage_path,criado_em").eq("entidade_tipo", "viagem").eq("entidade_id", id).order("criado_em", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Documento[];
    },
  });
  const receber = useQuery({
    queryKey: ["viagem", id, "receber"],
    enabled: verReceber,
    queryFn: async () => {
      const { data, error } = await db.from("contas_receber").select("*").eq("viagem_id", id).neq("status", "cancelado");
      if (error) throw error;
      return (data ?? []) as ContaReceber[];
    },
  });
  const pagar = useQuery({
    queryKey: ["viagem", id, "pagar"],
    enabled: verPagar,
    queryFn: async () => {
      const { data, error } = await db.from("contas_pagar").select("*").eq("viagem_id", id).neq("status", "cancelado");
      if (error) throw error;
      return (data ?? []) as ContaPagar[];
    },
  });
  const { data: clientes = [] } = useQuery(clientesQuery);
  const fretes = useQuery(fretesQueryFor(perfil));
  const transportadores = useQuery(transportadoresOpcoesQuery);
  const motoristas = useQuery(motoristasOpcoesQuery);
  const veiculos = useQuery(veiculosOpcoesQuery);

  const [editando, setEditando] = useState(false);
  const [mudando, setMudando] = useState(false);
  const [dialogoConta, setDialogoConta] = useState<"receber" | "pagar" | null>(null);

  const v = viagem.data;
  const totalDespesas = useMemo(() => (despesas.data ?? []).reduce((s, d) => s + Number(d.valor), 0), [despesas.data]);

  if (viagem.isError && faltaTabela(viagem.error)) return <main className="p-4 md:p-6"><AguardandoAtivacao /></main>;
  if (viagem.isLoading) return <main className="p-8 text-center text-sm text-muted-foreground">Carregando viagem…</main>;
  if (viagem.isError) return <main className="p-6 text-sm text-destructive">Não foi possível carregar a viagem. {mensagemErro(viagem.error)}</main>;
  if (!v) return (
    <main className="space-y-3 p-6">
      <p>Viagem não encontrada.</p>
      <Button variant="outline" asChild><Link to="/viagens"><ArrowLeft className="h-4 w-4" /> Voltar</Link></Button>
    </main>
  );

  const cliente = v.cliente_id ? clientes.find((c) => c.id === v.cliente_id) : undefined;
  const frete = fretes.data?.find((f) => f.id === v.frete_id);
  const receita = Number(v.valor_cliente) || 0;
  const impostos = Number(v.valor_impostos ?? Math.round(receita * 0.02 * 100) / 100);
  const statusComissao = v.comissao_status ?? "pendente";
  const comissaoMesa = statusComissao === "com_comissao" ? Number(v.comissao_mesa) || 0 : 0;
  const custoTerceiro = Number(v.valor_transportador) || 0;
  const resultadoLiquido = receita - impostos - comissaoMesa - custoTerceiro - totalDespesas;
  const margemLiquidaPct = receita > 0 ? Math.round((resultadoLiquido / receita) * 1000) / 10 : 0;
  const proximos = PROXIMOS_STATUS[v.status] ?? [];

  async function mudarStatus(novo: StatusViagem) {
    if (novo === "cancelada" && !window.confirm("Cancelar esta viagem? Essa ação não pode ser desfeita pela operação.")) return;
    setMudando(true);
    const { error } = await db.from("viagens").update({ status: novo }).eq("id", v!.id);
    setMudando(false);
    if (error) return toast.error(mensagemErro(error));
    toast.success(`Status alterado para ${STATUS_VIAGEM[novo]}.`);
    qc.invalidateQueries({ queryKey: ["viagem", id] });
    qc.invalidateQueries({ queryKey: ["viagens"] });
    qc.invalidateQueries({ queryKey: ["fretes"] });
  }

  return (
    <main className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" asChild aria-label="Voltar para viagens"><Link to="/viagens"><ArrowLeft className="h-5 w-5" /></Link></Button>
        <div>
          <h1 className="text-2xl">Viagem {v.numero}</h1>
          <p className="text-sm text-muted-foreground">{rota(v)} · {nomeCliente(cliente)}</p>
        </div>
        <Badge className={STATUS_VIAGEM_CLASSE[v.status]}>{STATUS_VIAGEM[v.status]}</Badge>
        {podeVerReceita && !Number(v.valor_cliente) && <Badge variant="destructive">Este frete está sem receita</Badge>}
        {atrasada(v) && <Badge className="bg-destructive/10 text-destructive"><AlertTriangle className="mr-1 h-3 w-3" /> Atrasada</Badge>}
        <div className="flex-1" />
        {operar && !["finalizada", "cancelada"].includes(v.status) && (
          <Button variant="outline" onClick={() => setEditando(true)}><Pencil className="h-4 w-4" /> Editar</Button>
        )}
      </div>

      {operar && proximos.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
          <span className="text-sm font-medium">Avançar para:</span>
          {proximos.map((s) => (
            <Button key={s} size="sm" disabled={mudando}
              variant={s === "cancelada" ? "outline" : s === "ocorrencia" ? "secondary" : "action"}
              className={s === "cancelada" ? "text-destructive" : undefined}
              onClick={() => mudarStatus(s)}>
              {STATUS_VIAGEM[s]}
            </Button>
          ))}
          {v.status === "aguardando_contratacao" && !v.transportador_id && (
            <span className="text-xs text-muted-foreground">Defina o transportador em “Editar” antes de seguir.</span>
          )}
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 rounded-xl border bg-card p-4 text-sm sm:grid-cols-2">
            <Campo rotulo="Frete" valor={frete ? `${frete.codigo} · ${frete.tipo_veiculo}` : "—"} />
            <Campo rotulo="Cliente" valor={nomeCliente(cliente)} />
            <Campo rotulo="Transportador" valor={v.transportador_id ? nomePorId(transportadores.data, v.transportador_id) : "A contratar"} />
            <Campo rotulo="Motorista" valor={nomePorId(motoristas.data, v.motorista_id)} />
            <Campo rotulo="Veículo" valor={nomePorId(veiculos.data, v.veiculo_id)} />
            <Campo rotulo="Carregamento programado" valor={dataHoraBR(v.programado_para)} />
            <Campo rotulo="Carregamento real" valor={dataHoraBR(v.carregamento_em)} />
            <Campo rotulo="Saída" valor={dataHoraBR(v.saida_em)} />
            <Campo rotulo="Previsão de chegada" valor={dataHoraBR(v.previsao_chegada)} />
            <Campo rotulo="Entrega efetiva" valor={dataHoraBR(v.entrega_em)} />
            {v.observacoes && <div className="sm:col-span-2"><Campo rotulo="Observações" valor={v.observacoes} /></div>}
          </div>

          <LinhaDoTempo viagemId={v.id} eventos={eventos.data ?? []} carregando={eventos.isLoading} podeRegistrar={operar} />
        </section>

        <aside className="space-y-4">
          {podeVerReceita && <section className="space-y-3 rounded-xl border bg-card p-4">
            <h2 className="text-lg">Composição financeira da viagem</h2>
            <div className="grid grid-cols-2 gap-2">
              <Indicador rotulo="Receita bruta" valor={brl(receita)} />
              <Indicador rotulo="Impostos provisionados (2%)" valor={brl(impostos)} />
              <Indicador rotulo="Comissão da mesa" valor={brl(comissaoMesa)} />
              <Indicador rotulo="Custo do terceiro" valor={brl(custoTerceiro)} />
              <Indicador rotulo="Outras despesas" valor={brl(totalDespesas)} />
              <Indicador rotulo="Resultado líquido" valor={brl(resultadoLiquido)} destaque={resultadoLiquido < 0 ? "negativo" : "positivo"} />
            </div>
            <p className="text-sm text-muted-foreground">Margem líquida: <b className={resultadoLiquido < 0 ? "text-destructive" : ""}>{margemLiquidaPct}%</b></p>
            {statusComissao === "pendente" && <p className="text-xs text-amber-700 dark:text-amber-300">Comissão pendente de classificação. Nenhum valor foi lançado no resultado.</p>}
            {statusComissao === "sem_comissao" && <p className="text-xs text-muted-foreground">Viagem classificada sem comissão.</p>}
            {v.valor_impostos == null && <p className="text-xs text-muted-foreground">Impostos apresentados como provisão estimada até a composição tributária ser registrada.</p>}
          </section>}

          <Despesas viagemId={v.id} despesas={despesas.data ?? []} podeLancar={lancarDespesa} podeApagar={financeiro} />

          <Anexos viagemId={v.id} documentos={documentos.data ?? []} podeAnexar={operar} />

          {verReceber && (
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-lg">Financeiro</h2>
              {receber.isError || (verPagar && pagar.isError) ? (
                <p className="text-sm text-muted-foreground">Não foi possível carregar o financeiro desta viagem.</p>
              ) : (
                <>
                  <LinhaConta rotulo="A receber do cliente" conta={receber.data?.[0]} status={receber.data?.[0] ? STATUS_RECEBER[receber.data[0].status] : undefined}
                    acao={financeiro && !receber.data?.length ? <Button size="sm" variant="outline" onClick={() => setDialogoConta("receber")}><Receipt className="h-4 w-4" /> Gerar cobrança</Button> : null} />
                  {verPagar && <LinhaConta rotulo="A pagar ao transportador" conta={pagar.data?.[0]} status={pagar.data?.[0] ? STATUS_PAGAR[pagar.data[0].status] : undefined}
                    acao={financeiro && !pagar.data?.length ? <Button size="sm" variant="outline" onClick={() => setDialogoConta("pagar")}><Plus className="h-4 w-4" /> Lançar pagamento</Button> : null} />}
                  {verPagar && pagar.data?.[0]?.comprovante_path && (
                    <Button size="sm" variant="ghost" onClick={() => abrirArquivo(pagar.data![0]!.comprovante_path!)}>Ver comprovante</Button>
                  )}
                  <Button size="sm" variant="link" asChild className="px-0"><Link to="/financeiro">Abrir módulo Financeiro →</Link></Button>
                </>
              )}
            </section>
          )}
        </aside>
      </div>

      {editando && <ViagemDialog viagem={v} onFechar={() => setEditando(false)} />}
      {dialogoConta === "receber" && <NovaContaReceberDialog viagem={v} prazoDias={cliente?.prazo_pagamento_dias ?? 30} onFechar={() => setDialogoConta(null)} />}
      {dialogoConta === "pagar" && <NovaContaPagarDialog viagem={v} prazoDias={v.prazo_pagamento_dias_snapshot ?? transportadores.data?.find((t) => t.id === v.transportador_id)?.prazo_pagamento_dias ?? 30} onFechar={() => setDialogoConta(null)} />}
    </main>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{rotulo}</p>
      <p className="font-medium">{valor}</p>
    </div>
  );
}

function LinhaConta({ rotulo, conta, status, acao }: { rotulo: string; conta?: { valor: number }; status?: string; acao: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 p-3 text-sm">
      <div>
        <p className="text-xs text-muted-foreground">{rotulo}</p>
        {conta ? <p className="font-semibold">{brl(conta.valor)} · {status}</p> : <p className="text-muted-foreground">Não lançado</p>}
      </div>
      {acao}
    </div>
  );
}

const corGravidade = { baixa: "text-sky-600", media: "text-amber-600", alta: "text-destructive" } as const;

function LinhaDoTempo({ viagemId, eventos, carregando, podeRegistrar }: { viagemId: string; eventos: ViagemEvento[]; carregando: boolean; podeRegistrar: boolean }) {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<"ocorrencia" | "nota">("ocorrencia");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [gravidade, setGravidade] = useState<"baixa" | "media" | "alta">("media");
  const [salvando, setSalvando] = useState(false);

  async function registrar() {
    if (!titulo.trim()) return toast.error("Descreva o que aconteceu.");
    setSalvando(true);
    const { error } = await db.from("viagem_eventos").insert({
      viagem_id: viagemId, tipo, titulo: titulo.trim(), descricao: descricao.trim() || null,
      gravidade: tipo === "ocorrencia" ? gravidade : null,
    });
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    toast.success(tipo === "ocorrencia" ? "Ocorrência registrada." : "Anotação registrada.");
    setTitulo(""); setDescricao("");
    qc.invalidateQueries({ queryKey: ["viagem", viagemId, "eventos"] });
  }

  async function resolver(e: ViagemEvento) {
    const { error } = await db.from("viagem_eventos").update({ resolvida: true }).eq("id", e.id);
    if (error) return toast.error(mensagemErro(error));
    toast.success("Ocorrência marcada como resolvida.");
    qc.invalidateQueries({ queryKey: ["viagem", viagemId, "eventos"] });
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="text-lg">Linha do tempo</h2>
      {podeRegistrar && (
        <div className="space-y-2 rounded-lg border p-3">
          <div className="grid gap-2 sm:grid-cols-4">
            <select aria-label="Tipo de registro" className={selectClasse} value={tipo} onChange={(e) => setTipo(e.target.value as "ocorrencia" | "nota")}>
              <option value="ocorrencia">Ocorrência</option>
              <option value="nota">Anotação</option>
            </select>
            {tipo === "ocorrencia" && (
              <select aria-label="Gravidade" className={selectClasse} value={gravidade} onChange={(e) => setGravidade(e.target.value as "baixa" | "media" | "alta")}>
                <option value="baixa">Gravidade baixa</option>
                <option value="media">Gravidade média</option>
                <option value="alta">Gravidade alta</option>
              </select>
            )}
            <Input className={tipo === "ocorrencia" ? "sm:col-span-2" : "sm:col-span-3"} placeholder={tipo === "ocorrencia" ? "Ex.: Atraso no carregamento" : "Ex.: Motorista confirmou saída"} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <Textarea placeholder="Detalhes (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          <Button size="sm" variant="action" onClick={registrar} disabled={salvando}><MessageSquare className="h-4 w-4" /> Registrar</Button>
        </div>
      )}
      {carregando ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : eventos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum evento registrado.</p>
      ) : (
        <ol className="relative space-y-4 border-l pl-5">
          {eventos.map((e) => (
            <li key={e.id} className="relative">
              <span className="absolute -left-[27px] top-0.5 rounded-full bg-card">
                {e.tipo === "ocorrencia"
                  ? <AlertTriangle className={`h-4 w-4 ${e.resolvida ? "text-muted-foreground" : corGravidade[e.gravidade ?? "media"]}`} />
                  : e.tipo === "status" ? <CheckCircle2 className="h-4 w-4 text-action" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">
                  {e.tipo === "status" && e.status ? STATUS_VIAGEM[e.status as StatusViagem] ?? e.titulo : e.titulo}
                </p>
                {e.tipo === "ocorrencia" && (
                  e.resolvida
                    ? <Badge className="bg-muted text-muted-foreground">Resolvida</Badge>
                    : <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">Em aberto</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">{dataHoraBR(e.ocorrido_em)}</p>
              {e.descricao && <p className="mt-1 text-sm">{e.descricao}</p>}
              {podeRegistrar && e.tipo === "ocorrencia" && !e.resolvida && (
                <Button size="sm" variant="link" className="h-auto px-0" onClick={() => resolver(e)}>Marcar como resolvida</Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Despesas({ viagemId, despesas, podeLancar, podeApagar }: { viagemId: string; despesas: Despesa[]; podeLancar: boolean; podeApagar: boolean }) {
  const qc = useQueryClient();
  const [tipoSelecionado, setTipoSelecionado] = useState<(typeof TIPOS_DESPESA)[number]["nome"]>("Pedágio");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hojeISO());
  const [salvando, setSalvando] = useState(false);
  const totaisPorTipo = useMemo(() => {
    const totais = new Map<string, number>();
    for (const despesa of despesas) {
      const tipo = tipoDaDespesa(despesa);
      totais.set(tipo, (totais.get(tipo) ?? 0) + Number(despesa.valor));
    }
    return [...totais.entries()].sort((a, b) => a[0].localeCompare(b[0], "pt-BR"));
  }, [despesas]);
  const atualizar = () => {
    qc.invalidateQueries({ queryKey: ["viagem", viagemId, "despesas"] });
    qc.invalidateQueries({ queryKey: ["despesas_viagem"] });
  };

  async function lancar() {
    if (!(Number(valor) > 0)) return toast.error("Informe um valor maior que zero.");
    setSalvando(true);
    const { error } = await db.from("despesas_viagem").insert({
      viagem_id: viagemId,
      categoria: TIPOS_DESPESA.find((tipo) => tipo.nome === tipoSelecionado)!.categoria,
      descricao: TIPOS_DESPESA.find((tipo) => tipo.nome === tipoSelecionado)!.categoria === "outros"
        ? `[${tipoSelecionado}]${descricao.trim() ? ` ${descricao.trim()}` : ""}`
        : descricao.trim() || tipoSelecionado,
      valor: Number(valor), data,
    });
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    setDescricao(""); setValor("");
    toast.success("Despesa lançada.");
    atualizar();
  }

  async function apagar(d: Despesa) {
    if (!window.confirm(`Excluir a despesa "${d.descricao}"?`)) return;
    const { error } = await db.from("despesas_viagem").delete().eq("id", d.id);
    if (error) return toast.error(mensagemErro(error));
    atualizar();
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="text-lg">Despesas adicionais</h2>
      {despesas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma despesa lançada.</p>
      ) : (
        <>
        <div className="grid gap-2 sm:grid-cols-2">
          {totaisPorTipo.map(([tipo, total]) => (
            <div key={tipo} className="flex items-center justify-between rounded-md bg-muted/40 px-3 py-2 text-sm">
              <span>{tipo}</span>
              <strong className="tabular-nums">{brl(total)}</strong>
            </div>
          ))}
        </div>
        <ul className="divide-y text-sm">
          {despesas.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2 py-2">
              <div>
                <p className="font-medium">{tipoDaDespesa(d)}</p>
                <p className="text-xs text-muted-foreground">{d.descricao.replace(/^\[[^\]]+\]\s*/, "") || "Sem observação"} · {dataBR(d.data)}</p>
              </div>
              <div className="flex items-center gap-1">
                <span className="tabular-nums">{brl(d.valor)}</span>
                {podeApagar && <Button size="icon" variant="ghost" aria-label="Excluir despesa" onClick={() => apagar(d)}><Trash2 className="h-4 w-4" /></Button>}
              </div>
            </li>
          ))}
        </ul>
        </>
      )}
      {podeLancar && (
        <div className="grid gap-2 border-t pt-3 sm:grid-cols-2">
          <select aria-label="Tipo de despesa" className={selectClasse} value={tipoSelecionado} onChange={(e) => setTipoSelecionado(e.target.value as (typeof TIPOS_DESPESA)[number]["nome"])}>
            {TIPOS_DESPESA.map((tipo) => <option key={tipo.nome} value={tipo.nome}>{tipo.nome}</option>)}
          </select>
          <Input type="number" min={0} step="0.01" placeholder="Valor" value={valor} onChange={(e) => setValor(e.target.value)} />
          <Input placeholder="Descrição (opcional)" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          <Input type="date" aria-label="Data da despesa" value={data} onChange={(e) => setData(e.target.value)} />
          <Button size="sm" variant="outline" className="sm:col-span-2" onClick={lancar} disabled={salvando}><Plus className="h-4 w-4" /> Lançar despesa</Button>
        </div>
      )}
    </section>
  );
}

function Anexos({ viagemId, documentos, podeAnexar }: { viagemId: string; documentos: Documento[]; podeAnexar: boolean }) {
  const qc = useQueryClient();
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (!arquivo) return;
    setEnviando(true);
    const caminho = `viagens/${viagemId}/${Date.now()}-${arquivo.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("conexvelo-documentos").upload(caminho, arquivo);
    if (up.error) { setEnviando(false); return toast.error(up.error.message); }
    const { error } = await db.from("documentos").insert({ entidade_tipo: "viagem", entidade_id: viagemId, nome: arquivo.name, storage_path: caminho });
    setEnviando(false);
    if (error) return toast.error(mensagemErro(error));
    setArquivo(null);
    toast.success("Arquivo anexado.");
    qc.invalidateQueries({ queryKey: ["viagem", viagemId, "documentos"] });
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="text-lg">Canhotos e comprovantes</h2>
      {documentos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum arquivo anexado.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {documentos.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-2">
              <span className="truncate">{d.nome}</span>
              <Button size="sm" variant="ghost" onClick={() => abrirArquivo(d.storage_path)}>Abrir</Button>
            </li>
          ))}
        </ul>
      )}
      {podeAnexar && (
        <div className="space-y-2 border-t pt-3">
          <Label className="text-xs">Canhoto, foto ou documento (PDF ou imagem)</Label>
          <Input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <Button size="sm" variant="outline" disabled={!arquivo || enviando} onClick={enviar}><FileUp className="h-4 w-4" /> {enviando ? "Enviando…" : "Anexar"}</Button>
        </div>
      )}
    </section>
  );
}
