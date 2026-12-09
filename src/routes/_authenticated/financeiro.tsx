import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Download, Plus, Receipt, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AguardandoAtivacao, CabecalhoPagina, EstadoVazio, Indicador, selectClasse } from "@/components/fase4";
import {
  abrirArquivo, AjustarDataContaDialog, NovaContaPagarDialog, NovaContaReceberDialog, RegistrarPagamentoDialog, RegistrarRecebimentoDialog,
} from "@/components/ContasDialogs";
import { useAuth } from "@/lib/auth";
import { brl, clientesQuery, dataBR, nomeCliente } from "@/lib/fretes";
import {
  agruparResultado, calcularResultado, db, despesasQuery, exportarExcel, faltaTabela, listar, mensagemErro, nomePorId,
  rota, STATUS_PAGAR, STATUS_RECEBER, tentarDeNovo, transportadoresOpcoesQuery, vencida, viagensQuery,
  type ContaPagar, type ContaReceber, type Viagem,
} from "@/lib/viagens";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro – ConexVelo ONE" }, { name: "description", content: "Contas a receber, contas a pagar e resultado operacional." }] }),
  component: Financeiro,
});

const classeReceber = { aberto: "bg-sky-500/10 text-sky-700 dark:text-sky-300", recebido: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", cancelado: "bg-muted text-muted-foreground" };
const classePagar = { pendente: "bg-amber-500/15 text-amber-700 dark:text-amber-300", aprovado: "bg-sky-500/10 text-sky-700 dark:text-sky-300", pago: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", cancelado: "bg-muted text-muted-foreground" };

type Periodo = "mes" | "mes_anterior" | "90" | "tudo";

function noPeriodo(iso: string | null | undefined, periodo: Periodo) {
  if (periodo === "tudo") return true;
  if (!iso) return false;
  const d = new Date(iso);
  const hoje = new Date();
  if (periodo === "90") return hoje.getTime() - d.getTime() <= 90 * 86400000;
  const alvo = periodo === "mes" ? hoje : new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  return d.getFullYear() === alvo.getFullYear() && d.getMonth() === alvo.getMonth();
}

function Financeiro() {
  const { perfil, loading } = useAuth();
  const qc = useQueryClient();
  const lancar = perfil !== null && ["master", "admin", "financeiro"].includes(perfil);
  const aprovar = perfil !== null && ["master", "admin", "diretoria"].includes(perfil);
  const podeVerReceber = perfil !== null && ["master", "admin", "diretoria", "financeiro", "comercial"].includes(perfil);
  const podeVerPagar = perfil !== null && ["master", "admin", "diretoria", "financeiro"].includes(perfil);

  const receber = useQuery({ queryKey: ["contas_receber"], queryFn: () => listar<ContaReceber>("contas_receber", "vencimento", true), enabled: podeVerReceber && !loading, retry: tentarDeNovo });
  const pagar = useQuery({ queryKey: ["contas_pagar"], queryFn: () => listar<ContaPagar>("contas_pagar", "data_prevista", true), enabled: podeVerPagar && !loading, retry: tentarDeNovo });
  const viagens = useQuery(viagensQuery);
  const despesas = useQuery(despesasQuery);
  const { data: clientes = [] } = useQuery(clientesQuery);
  const transportadores = useQuery(transportadoresOpcoesQuery);

  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [clienteFiltro, setClienteFiltro] = useState("");
  const [transportadorFiltro, setTransportadorFiltro] = useState("");
  const [statusFiltro, setStatusFiltro] = useState("");
  const [gerar, setGerar] = useState<{ tipo: "receber" | "pagar"; viagem: Viagem } | null>(null);
  const [pagando, setPagando] = useState<ContaPagar | null>(null);
  const [recebendo, setRecebendo] = useState<ContaReceber | null>(null);
  const [ajustandoData, setAjustandoData] = useState<{ tipo: "receber" | "pagar"; id: string; data: string } | null>(null);

  const viagensPorId = useMemo(() => new Map((viagens.data ?? []).map((v) => [v.id, v])), [viagens.data]);
  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const despesasPorViagem = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of despesas.data ?? []) m.set(d.viagem_id, (m.get(d.viagem_id) ?? 0) + Number(d.valor));
    return m;
  }, [despesas.data]);

  const erro = [receber, pagar, viagens].find((q) => q.isError)?.error;
  if (!loading && perfil === null)
    return <main className="space-y-4 p-4 md:p-6"><CabecalhoPagina titulo="Financeiro" subtitulo="Acesso não validado." /><p className="text-sm text-muted-foreground">Não foi possível confirmar suas permissões. Aguarde a nova tentativa ou entre novamente no sistema.</p></main>;
  if (!loading && perfil !== null && !["master", "admin", "diretoria", "financeiro", "comercial"].includes(perfil))
    return <main className="space-y-4 p-4 md:p-6"><CabecalhoPagina titulo="Financeiro" subtitulo="Acesso restrito." /><p className="text-sm text-muted-foreground">Seu perfil não tem acesso ao módulo Financeiro.</p></main>;
  if (erro && faltaTabela(erro)) return <main className="space-y-4 p-4 md:p-6"><CabecalhoPagina titulo="Financeiro" subtitulo="Contas a receber, a pagar e resultado." /><AguardandoAtivacao /></main>;

  const carregando = receber.isLoading || pagar.isLoading || viagens.isLoading;
  const contasReceber = (receber.data ?? []).filter((c) => (!clienteFiltro || c.cliente_id === clienteFiltro) && (!statusFiltro || c.status === statusFiltro));
  const contasPagar = (pagar.data ?? []).filter((c) => (!clienteFiltro || viagensPorId.get(c.viagem_id)?.cliente_id === clienteFiltro) && (!transportadorFiltro || c.transportador_id === transportadorFiltro) && (!statusFiltro || c.status === statusFiltro));
  const viagensFiltradas = (viagens.data ?? []).filter((v) => (!clienteFiltro || v.cliente_id === clienteFiltro) && (!transportadorFiltro || v.transportador_id === transportadorFiltro));
  const rotuloViagem = (id: string) => {
    const v = viagensPorId.get(id);
    return v ? `${v.numero} · ${rota(v)}` : "—";
  };
  const nomeClienteId = (id: string | null) => nomeCliente(id ? clientesPorId.get(id) : undefined);

  const aReceber = contasReceber.filter((c) => c.status === "aberto");
  const totalAReceber = aReceber.reduce((s, c) => s + Number(c.valor), 0);
  const totalVencido = aReceber.filter((c) => vencida(c.vencimento)).reduce((s, c) => s + Number(c.valor), 0);
  const aguardandoAprovacao = contasPagar.filter((c) => c.status === "pendente");
  const aPagar = contasPagar.filter((c) => c.status === "aprovado");
  const totalAPagar = [...aguardandoAprovacao, ...aPagar].reduce((s, c) => s + Number(c.valor), 0);
  const totalPagarVencido = [...aguardandoAprovacao, ...aPagar].filter((c) => vencida(c.data_prevista)).reduce((s, c) => s + Number(c.valor), 0);
  const totalCompromissosFuturos = [...aguardandoAprovacao, ...aPagar].filter((c) => c.data_prevista >= new Date().toISOString().slice(0, 10)).reduce((s, c) => s + Number(c.valor), 0);

  // Viagens já entregues ainda sem cobrança ou sem pagamento lançado.
  const comCobranca = new Set(contasReceber.filter((c) => c.status !== "cancelado").map((c) => c.viagem_id));
  const comPagamento = new Set(contasPagar.filter((c) => c.status !== "cancelado").map((c) => c.viagem_id));
  const entregues = viagensFiltradas.filter((v) => ["entregue", "finalizada"].includes(v.status));
  const semCobranca = entregues.filter((v) => !comCobranca.has(v.id));
  const semPagamento = entregues.filter((v) => !comPagamento.has(v.id) && v.transportador_id);

  // Resultado: viagens não canceladas, pelo período da entrega (ou da programação, se ainda não entregue).
  const viagensResultado = viagensFiltradas.filter((v) => v.status !== "cancelada" && noPeriodo(v.entrega_em ?? v.programado_para ?? v.criado_em, periodo));
  const total = calcularResultado(
    viagensResultado.reduce((s, v) => s + Number(v.valor_cliente), 0),
    viagensResultado.reduce((s, v) => s + Number(v.valor_transportador), 0),
    viagensResultado.reduce((s, v) => s + (despesasPorViagem.get(v.id) ?? 0), 0),
  );
  const porRota = agruparResultado(viagensResultado, despesasPorViagem, (v) => rota(v));
  const porCliente = agruparResultado(viagensResultado, despesasPorViagem, (v) => nomeClienteId(v.cliente_id));
  const porTransportador = agruparResultado(viagensResultado, despesasPorViagem, (v) => (v.transportador_id ? nomePorId(transportadores.data, v.transportador_id) : "A contratar"));

  async function aprovarConta(c: ContaPagar) {
    const { data, error } = await db.from("contas_pagar").update({ status: "aprovado" }).eq("id", c.id).eq("status", "pendente").select("id");
    if (error) return toast.error(mensagemErro(error));
    if (!data?.length) return toast.error("Este pagamento já foi analisado. Atualize a página.");
    toast.success("Pagamento aprovado.");
    qc.invalidateQueries({ queryKey: ["contas_pagar"] });
  }

  async function cancelar(tabela: "contas_pagar" | "contas_receber", id: string) {
    if (!window.confirm("Cancelar este lançamento? Ele continuará no histórico.")) return;
    const { error } = await db.from(tabela).update({ status: "cancelado" }).eq("id", id);
    if (error) return toast.error(mensagemErro(error));
    toast.success("Lançamento cancelado.");
    qc.invalidateQueries({ queryKey: [tabela] });
  }

  function exportarResultado() {
    exportarExcel(
      viagensResultado.map((v) => {
        const r = calcularResultado(Number(v.valor_cliente), Number(v.valor_transportador), despesasPorViagem.get(v.id) ?? 0);
        return {
          Viagem: v.numero, Cliente: nomeClienteId(v.cliente_id),
          Transportador: v.transportador_id ? nomePorId(transportadores.data, v.transportador_id) : "A contratar",
          Rota: rota(v), Receita: r.receita, "Pago ao transportador": r.custo, Despesas: r.despesas,
          Resultado: r.resultado, "Margem %": r.margemPct,
        };
      }),
      "resultado-por-viagem",
      "Resultado",
    );
  }

  return (
    <main className="space-y-4 p-4 md:p-6">
      <CabecalhoPagina titulo="Financeiro" subtitulo="Contas a receber, contas a pagar e resultado operacional.">
        <select aria-label="Filtrar por cliente" className={`${selectClasse} sm:w-56`} value={clienteFiltro} onChange={(e) => setClienteFiltro(e.target.value)}>
          <option value="">Todos os clientes</option>{clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
        </select>
        {podeVerPagar && <select aria-label="Filtrar por transportador" className={`${selectClasse} sm:w-56`} value={transportadorFiltro} onChange={(e) => setTransportadorFiltro(e.target.value)}><option value="">Todos os transportadores</option>{(transportadores.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>}
        <select aria-label="Filtrar por status" className={`${selectClasse} sm:w-44`} value={statusFiltro} onChange={(e) => setStatusFiltro(e.target.value)}><option value="">Todos os status</option><option value="aberto">Em aberto</option><option value="recebido">Recebido</option><option value="pendente">Pendente</option><option value="aprovado">Aprovado</option><option value="pago">Pago</option><option value="cancelado">Cancelado</option></select>
      </CabecalhoPagina>

      {!!erro && <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">Não foi possível carregar todos os dados. {mensagemErro(erro)}</div>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <Indicador rotulo="A receber em aberto" valor={carregando ? "—" : brl(totalAReceber)} />
        <Indicador rotulo="Recebíveis vencidos" valor={carregando ? "—" : brl(totalVencido)} destaque={totalVencido ? "negativo" : undefined} />
        {podeVerPagar && <Indicador rotulo="A pagar (pendente + aprovado)" valor={carregando ? "—" : brl(totalAPagar)} />}
        {podeVerPagar && <Indicador rotulo="Aguardando aprovação" valor={carregando ? "—" : String(aguardandoAprovacao.length)} destaque={aguardandoAprovacao.length ? "alerta" : undefined} />}
        {podeVerPagar && <Indicador rotulo="Pagamentos vencidos" valor={carregando ? "—" : brl(totalPagarVencido)} destaque={totalPagarVencido ? "negativo" : undefined} />}
        {podeVerPagar && <Indicador rotulo="Compromissos futuros" valor={carregando ? "—" : brl(totalCompromissosFuturos)} /> }
      </section>

      <Tabs defaultValue="receber">
        <TabsList>
          <TabsTrigger value="receber">A receber</TabsTrigger>
          {podeVerPagar && <TabsTrigger value="pagar">A pagar{aguardandoAprovacao.length ? ` (${aguardandoAprovacao.length})` : ""}</TabsTrigger>}
          <TabsTrigger value="resultado">Resultado</TabsTrigger>
        </TabsList>

        {/* ---------------- A RECEBER ---------------- */}
        <TabsContent value="receber" className="space-y-4">
          {lancar && semCobranca.length > 0 && (
            <Pendencias titulo="Viagens entregues sem cobrança" viagens={semCobranca} rotulo={(v) => `${v.numero} · ${nomeClienteId(v.cliente_id)} · ${brl(v.valor_cliente)}`}
              acao={(v) => <Button size="sm" variant="outline" onClick={() => setGerar({ tipo: "receber", viagem: v })}><Receipt className="h-4 w-4" /> Gerar cobrança</Button>} />
          )}
          {carregando ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando…</div>
          ) : contasReceber.length === 0 ? (
            <EstadoVazio icone={<Receipt className="h-7 w-7" />} titulo="Nenhuma conta a receber" texto="As cobranças são geradas a partir das viagens entregues." />
          ) : (
            <Tabela cabecalho={["Vencimento", "Cliente", "Viagem", "Valor", "Status", ""]}>
              {contasReceber.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3">{dataBR(c.vencimento)}{c.status === "aberto" && vencida(c.vencimento) && <span className="ml-2 text-xs font-semibold text-destructive">Vencida</span>}</td>
                  <td className="px-3 py-3">{nomeClienteId(c.cliente_id)}</td>
                  <td className="px-3 py-3"><Link className="hover:underline" to="/viagens/$id" params={{ id: c.viagem_id }}>{rotuloViagem(c.viagem_id)}</Link></td>
                  <td className="px-3 py-3 tabular-nums">{brl(c.valor)}</td>
                  <td className="px-3 py-3"><Badge className={classeReceber[c.status]}>{STATUS_RECEBER[c.status]}</Badge>{c.recebido_em && <span className="ml-2 text-xs text-muted-foreground">{dataBR(c.recebido_em)}</span>}</td>
                  <td className="px-3 py-3 text-right">
                    {lancar && c.status === "aberto" && (
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => setAjustandoData({ tipo: "receber", id: c.id, data: c.vencimento })}>Ajustar data</Button>
                        <Button size="sm" variant="action" onClick={() => setRecebendo(c)}>Recebido</Button>
                        <Button size="sm" variant="ghost" onClick={() => cancelar("contas_receber", c.id)}>Cancelar</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Tabela>
          )}
        </TabsContent>

        {/* ---------------- A PAGAR ---------------- */}
        {podeVerPagar && <TabsContent value="pagar" className="space-y-4">
          {lancar && semPagamento.length > 0 && (
            <Pendencias titulo="Viagens entregues sem pagamento lançado" viagens={semPagamento}
              rotulo={(v) => `${v.numero} · ${nomePorId(transportadores.data, v.transportador_id)} · ${brl(v.valor_transportador)}`}
              acao={(v) => <Button size="sm" variant="outline" onClick={() => setGerar({ tipo: "pagar", viagem: v })}><Plus className="h-4 w-4" /> Lançar pagamento</Button>} />
          )}
          <p className="text-xs text-muted-foreground">
            Fluxo: o Financeiro lança → a Diretoria aprova → o Financeiro registra o pagamento com comprovante. Cada viagem só pode ter um pagamento ativo.
          </p>
          {carregando ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando…</div>
          ) : contasPagar.length === 0 ? (
            <EstadoVazio icone={<Wallet className="h-7 w-7" />} titulo="Nenhuma conta a pagar" texto="Os pagamentos aos transportadores são lançados a partir das viagens." />
          ) : (
            <Tabela cabecalho={["Previsto", "Transportador", "Viagem", "Valor", "Status", ""]}>
              {contasPagar.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-3">{dataBR(c.data_prevista)}{["pendente", "aprovado"].includes(c.status) && vencida(c.data_prevista) && <span className="ml-2 text-xs font-semibold text-destructive">Vencido</span>}</td>
                  <td className="px-3 py-3">{nomePorId(transportadores.data, c.transportador_id)}</td>
                  <td className="px-3 py-3"><Link className="hover:underline" to="/viagens/$id" params={{ id: c.viagem_id }}>{rotuloViagem(c.viagem_id)}</Link></td>
                  <td className="px-3 py-3 tabular-nums">{brl(c.valor)}</td>
                  <td className="px-3 py-3"><Badge className={classePagar[c.status]}>{STATUS_PAGAR[c.status]}</Badge>{c.pago_em && <span className="ml-2 text-xs text-muted-foreground">{dataBR(c.pago_em)} · {c.forma_pagamento}</span>}</td>
                  <td className="px-3 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      {(lancar || aprovar) && ["pendente", "aprovado"].includes(c.status) && <Button size="sm" variant="outline" onClick={() => setAjustandoData({ tipo: "pagar", id: c.id, data: c.data_prevista })}>Ajustar data</Button>}
                      {aprovar && c.status === "pendente" && <Button size="sm" variant="action" onClick={() => aprovarConta(c)}><CheckCircle2 className="h-4 w-4" /> Aprovar</Button>}
                      {lancar && c.status === "aprovado" && <Button size="sm" variant="action" onClick={() => setPagando(c)}>Registrar pagamento</Button>}
                      {c.comprovante_path && <Button size="sm" variant="ghost" onClick={() => abrirArquivo(c.comprovante_path!)}>Comprovante</Button>}
                      {lancar && ["pendente", "aprovado"].includes(c.status) && <Button size="sm" variant="ghost" onClick={() => cancelar("contas_pagar", c.id)}>Cancelar</Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </Tabela>
          )}
        </TabsContent>}

        {/* ---------------- RESULTADO ---------------- */}
        <TabsContent value="resultado" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Período" className={`${selectClasse} sm:w-56`} value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)}>
              <option value="mes">Este mês</option>
              <option value="mes_anterior">Mês anterior</option>
              <option value="90">Últimos 90 dias</option>
              <option value="tudo">Todo o período</option>
            </select>
            <div className="flex-1" />
            <Button variant="secondary" onClick={exportarResultado} disabled={!viagensResultado.length}><Download className="h-4 w-4" /> Exportar Excel</Button>
          </div>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Indicador rotulo="Receita" valor={brl(total.receita)} />
            <Indicador rotulo="Pago a transportadores" valor={brl(total.custo)} />
            <Indicador rotulo="Despesas adicionais" valor={brl(total.despesas)} />
            <Indicador rotulo="Resultado operacional" valor={brl(total.resultado)} destaque={total.resultado < 0 ? "negativo" : "positivo"} />
            <Indicador rotulo="Margem" valor={`${total.margemPct}%`} destaque={total.resultado < 0 ? "negativo" : undefined} />
          </section>
          <p className="text-xs text-muted-foreground">Resultado = receita do frete − pagamento ao transportador − despesas adicionais. Considera viagens não canceladas, pela data de entrega (ou programação).</p>
          {carregando ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando…</div>
          ) : viagensResultado.length === 0 ? (
            <EstadoVazio icone={<Wallet className="h-7 w-7" />} titulo="Sem viagens no período" texto="Escolha outro período ou cadastre viagens para ver o resultado." />
          ) : (
            <div className="grid gap-4 xl:grid-cols-3">
              <Ranking titulo="Por rota" linhas={porRota} />
              <Ranking titulo="Por cliente" linhas={porCliente} />
              <Ranking titulo="Por transportador" linhas={porTransportador} />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {gerar?.tipo === "receber" && (
        <NovaContaReceberDialog viagem={gerar.viagem} prazoDias={gerar.viagem.prazo_recebimento_dias_snapshot ?? ((gerar.viagem.cliente_id && clientesPorId.get(gerar.viagem.cliente_id)?.prazo_pagamento_dias) || 30)} onFechar={() => setGerar(null)} />
      )}
      {gerar?.tipo === "pagar" && <NovaContaPagarDialog viagem={gerar.viagem} prazoDias={gerar.viagem.prazo_pagamento_dias_snapshot ?? transportadores.data?.find((t) => t.id === gerar.viagem.transportador_id)?.prazo_pagamento_dias ?? 30} onFechar={() => setGerar(null)} />}
      {pagando && <RegistrarPagamentoDialog conta={pagando} rotulo={rotuloViagem(pagando.viagem_id)} onFechar={() => setPagando(null)} />}
      {recebendo && <RegistrarRecebimentoDialog conta={recebendo} rotulo={rotuloViagem(recebendo.viagem_id)} onFechar={() => setRecebendo(null)} />}
      {ajustandoData && <AjustarDataContaDialog tipo={ajustandoData.tipo} id={ajustandoData.id} dataInicial={ajustandoData.data} onFechar={() => setAjustandoData(null)} />}
    </main>
  );
}

function Tabela({ cabecalho, children }: { cabecalho: string[]; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
            <tr>{cabecalho.map((h, i) => <th key={i} className="px-3 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y">{children}</tbody>
        </table>
      </div>
    </section>
  );
}

function Pendencias({ titulo, viagens, rotulo, acao }: { titulo: string; viagens: Viagem[]; rotulo: (v: Viagem) => string; acao: (v: Viagem) => ReactNode }) {
  return (
    <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
      <h2 className="text-base">{titulo} ({viagens.length})</h2>
      <ul className="mt-2 divide-y text-sm">
        {viagens.slice(0, 10).map((v) => (
          <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <Link className="hover:underline" to="/viagens/$id" params={{ id: v.id }}>{rotulo(v)}</Link>
            {acao(v)}
          </li>
        ))}
      </ul>
      {viagens.length > 10 && <p className="mt-1 text-xs text-muted-foreground">E mais {viagens.length - 10}.</p>}
    </section>
  );
}

function Ranking({ titulo, linhas }: { titulo: string; linhas: ReturnType<typeof agruparResultado> }) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="mb-2 text-base">{titulo}</h2>
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase text-muted-foreground">
          <tr><th className="py-1">Nome</th><th className="py-1 text-right">Viagens</th><th className="py-1 text-right">Resultado</th><th className="py-1 text-right">Margem</th></tr>
        </thead>
        <tbody className="divide-y">
          {linhas.slice(0, 10).map((l) => (
            <tr key={l.nome}>
              <td className="max-w-[180px] truncate py-2" title={l.nome}>{l.nome}</td>
              <td className="py-2 text-right tabular-nums">{l.viagens}</td>
              <td className={`py-2 text-right tabular-nums ${l.resultado < 0 ? "text-destructive" : ""}`}>{brl(l.resultado)}</td>
              <td className="py-2 text-right tabular-nums">{l.margemPct}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
