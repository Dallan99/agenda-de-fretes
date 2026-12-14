import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  AlertTriangle, ArrowRight, Bell, Building2, CircleCheck, ClipboardList, Contact, Copy, TrendingUp, Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/AppLayout";
import { selectClasse } from "@/components/fase4";
import { useAuth, nomePerfil } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { brl, clientesQuery, dataBR, fretesQueryFor, horaBR, nomeCliente, STATUS_FRETE, TIPOS_VEICULO, type StatusFrete } from "@/lib/fretes";
import { situacaoValidade } from "@/lib/vencimentos";
import { montarDre } from "@/lib/dre";
import {
  atrasada, listar, nomePorId, STATUS_EM_ANDAMENTO, tentarDeNovo, transportadoresOpcoesQuery, vencida, viagensQueryFor,
  type ContaPagar, type ContaReceber, type Despesa, type Viagem,
} from "@/lib/viagens";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  head: () => ({
    meta: [
      { title: "Conex Velo ONE" },
      { property: "og:title", content: "Conex Velo ONE" },
      { name: "twitter:title", content: "Conex Velo ONE" },
      { name: "description", content: "Resumo da operação ConexVelo ONE." },
    ],
  }),
  component: () => <AppLayout><VisaoGeral /></AppLayout>,
});

type Alerta = { nivel: "critico" | "atencao"; texto: string; para: string };
type Meses = 3 | 6 | 12;

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function VisaoGeral() {
  const { nome, perfil, isAdmin, loading: carregandoPerfil } = useAuth();
  const agora = new Date().getHours();
  const saudacao = agora < 12 ? "Bom dia" : agora < 18 ? "Boa tarde" : "Boa noite";
  const verFinanceiro = ["master", "admin", "diretoria", "financeiro"].includes(perfil);
  const verReceber = ["master", "admin", "diretoria", "financeiro", "comercial"].includes(perfil);
  const podeVerReceita = perfil !== "operacional";

  const resumo = useQuery({
    queryKey: ["visao-geral-resumo"],
    queryFn: async () => {
      const [clientes, contatos, roles, profiles] = await Promise.all([
        supabase.from("clientes").select("id", { count: "exact", head: true }).eq("ativo", true),
        supabase.from("contatos").select("id", { count: "exact", head: true }),
        supabase.from("user_roles").select("role,user_id"),
        supabase.from("profiles").select("id"),
      ]);
      const erro = [clientes, contatos, roles, profiles].find((x) => x.error)?.error;
      if (erro) throw erro;
      const ativos = new Set((profiles.data ?? []).map((x) => x.id));
      const porPerfil: Record<string, number> = { master: 0, admin: 0, diretoria: 0, comercial: 0, operacional: 0, financeiro: 0 };
      for (const r of roles.data ?? []) {
        if (!ativos.has(r.user_id)) continue;
        const role = (r.role as string) === "operador" ? "operacional" : (r.role as string);
        if (role in porPerfil) porPerfil[role] = (porPerfil[role] ?? 0) + 1;
      }
      return { clientes: clientes.count ?? 0, contatos: contatos.count ?? 0, porPerfil };
    },
    staleTime: 30_000,
  });
  const fretes = useQuery(fretesQueryFor(perfil));
  const { data: clientes = [] } = useQuery(clientesQuery);
  const transportadores = useQuery(transportadoresOpcoesQuery);
  const motoristas = useQuery({
    queryKey: ["alertas-motoristas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("motoristas").select("id,nome,validade_cnh,status").neq("status", "inativo");
      if (error) throw error;
      return data;
    },
  });
  const documentos = useQuery({
    queryKey: ["alertas-documentos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("documentos").select("id,nome,validade").not("validade", "is", null);
      if (error) throw error;
      return data;
    },
  });
  // Fase 4 (aparece sozinha quando o banco de Viagens e Financeiro estiver ativo).
  const viagens = useQuery(viagensQueryFor(perfil));
  const fase4 = viagens.isSuccess;
  const despesas = useQuery({ queryKey: ["despesas_viagem"], queryFn: () => listar<Despesa>("despesas_viagem", "data"), enabled: fase4 && podeVerReceita, retry: tentarDeNovo });
  const receber = useQuery({ queryKey: ["contas_receber"], queryFn: () => listar<ContaReceber>("contas_receber", "vencimento", true), enabled: fase4 && verReceber, retry: tentarDeNovo });
  const pagar = useQuery({ queryKey: ["contas_pagar"], queryFn: () => listar<ContaPagar>("contas_pagar", "data_prevista", true), enabled: fase4 && verFinanceiro, retry: tentarDeNovo });

  const [meses, setMeses] = useState<Meses>(6);
  const [clienteFiltro, setClienteFiltro] = useState("");

  const listaFretes = fretes.data ?? [];
  const contar = (s: StatusFrete) => listaFretes.filter((f) => f.status === s).length;
  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  // ---- Alertas automáticos (calculados a partir dos dados reais) ----
  const alertas = useMemo<Alerta[]>(() => {
    const lista: Alerta[] = [];
    if (podeVerReceita) {
      const semReceita = listaFretes.filter((f) => f.status !== "cancelado" && !Number(f.valor_cliente)).length;
      if (semReceita) lista.push({ nivel: "atencao", texto: `${semReceita} frete(s) estão sem receita cadastrada.`, para: "/fretes" });
    }
    const agoraMs = Date.now();
    const semTransportador = listaFretes.filter((f) => ["disponivel", "negociacao", "reservado"].includes(f.status) && f.data_carregamento);
    for (const f of semTransportador) {
      const quando = new Date(`${f.data_carregamento}T${f.hora_carregamento ?? "08:00"}`).getTime();
      const horas = (quando - agoraMs) / 3600000;
      if (horas < 0) lista.push({ nivel: "critico", texto: `Frete ${f.codigo} passou da data de carregamento (${dataBR(f.data_carregamento)}) e ainda está ${STATUS_FRETE[f.status as StatusFrete].toLowerCase()}.`, para: "/fretes" });
      else if (horas <= 24) lista.push({ nivel: "atencao", texto: `Frete ${f.codigo} carrega em menos de 24h (${dataBR(f.data_carregamento)}${f.hora_carregamento ? " " + horaBR(f.hora_carregamento) : ""}) sem transportador contratado.`, para: "/fretes" });
    }
    const cnhVencida = (motoristas.data ?? []).filter((m) => situacaoValidade(m.validade_cnh) === "vencido").length;
    const cnhVencendo = (motoristas.data ?? []).filter((m) => situacaoValidade(m.validade_cnh) === "vencendo").length;
    const docVencido = (documentos.data ?? []).filter((d) => situacaoValidade(d.validade) === "vencido").length;
    const docVencendo = (documentos.data ?? []).filter((d) => situacaoValidade(d.validade) === "vencendo").length;
    if (cnhVencida) lista.push({ nivel: "critico", texto: `${cnhVencida} motorista(s) com CNH vencida.`, para: "/documentos" });
    if (docVencido) lista.push({ nivel: "critico", texto: `${docVencido} documento(s) vencido(s).`, para: "/documentos" });
    if (cnhVencendo) lista.push({ nivel: "atencao", texto: `${cnhVencendo} CNH(s) vencem nos próximos 30 dias.`, para: "/documentos" });
    if (docVencendo) lista.push({ nivel: "atencao", texto: `${docVencendo} documento(s) vencem nos próximos 30 dias.`, para: "/documentos" });
    if (fase4) {
      const atrasadas = (viagens.data ?? []).filter(atrasada).length;
      const semContratacao = (viagens.data ?? []).filter((v) => v.status === "aguardando_contratacao").length;
      if (atrasadas) lista.push({ nivel: "critico", texto: `${atrasadas} viagem(ns) atrasada(s).`, para: "/viagens" });
      if (semContratacao) lista.push({ nivel: "atencao", texto: `${semContratacao} viagem(ns) aguardando contratação de transportador.`, para: "/viagens" });
      const pendAprov = (pagar.data ?? []).filter((c) => c.status === "pendente").length;
      if (pendAprov && ["master", "admin", "diretoria"].includes(perfil)) lista.push({ nivel: "atencao", texto: `${pendAprov} pagamento(s) aguardando sua aprovação.`, para: "/financeiro" });
      const hoje = new Date().toISOString().slice(0, 10);
      const pagarHoje = (pagar.data ?? []).filter((c) => c.status === "aprovado" && c.data_prevista <= hoje).length;
      if (pagarHoje && ["master", "admin", "financeiro"].includes(perfil)) lista.push({ nivel: "atencao", texto: `${pagarHoje} pagamento(s) aprovado(s) com data prevista até hoje.`, para: "/financeiro" });
      const recVencidos = (receber.data ?? []).filter((c) => c.status === "aberto" && vencida(c.vencimento)).length;
      if (recVencidos) lista.push({ nivel: "critico", texto: `${recVencidos} recebimento(s) vencido(s).`, para: "/financeiro" });
    }
    return lista.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "critico" ? -1 : 1));
  }, [listaFretes, motoristas.data, documentos.data, fase4, viagens.data, pagar.data, receber.data, perfil, podeVerReceita, verReceber]);

  // ---- Gráficos (fretes não cancelados, com filtro de cliente) ----
  const fretesGrafico = useMemo(
    () => listaFretes.filter((f) => f.status !== "cancelado" && (!clienteFiltro || f.cliente_id === clienteFiltro)),
    [listaFretes, clienteFiltro],
  );
  const porMes = useMemo(() => {
    if (!podeVerReceita) return [];
    const hoje = new Date();
    const base = Array.from({ length: meses }, (_, i) => {
      const d = new Date(hoje.getFullYear(), hoje.getMonth() - (meses - 1 - i), 1);
      return { chave: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, mes: `${MESES_CURTOS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, faturamento: 0, margem: 0, fretes: 0 };
    });
    const idx = new Map(base.map((b, i) => [b.chave, i]));
    for (const f of fretesGrafico) {
      const chave = (f.data_carregamento ?? f.criado_em).slice(0, 7);
      const i = idx.get(chave);
      if (i === undefined) continue;
      base[i]!.faturamento += Number(f.valor_cliente);
      base[i]!.margem += Number(f.margem ?? 0);
      base[i]!.fretes += 1;
    }
    return base;
  }, [fretesGrafico, meses, podeVerReceita]);
  const porStatus = useMemo(
    () => (Object.keys(STATUS_FRETE) as StatusFrete[])
      .filter((s) => s !== "cancelado")
      .map((s) => ({ nome: STATUS_FRETE[s], valor: fretesGrafico.filter((f) => f.status === s).length }))
      .filter((x) => x.valor > 0)
      .sort((a, b) => b.valor - a.valor),
    [fretesGrafico],
  );
  const porVeiculo = useMemo(
    () => TIPOS_VEICULO.map((t) => ({ nome: t, valor: fretesGrafico.filter((f) => f.tipo_veiculo === t).length }))
      .filter((x) => x.valor > 0)
      .sort((a, b) => b.valor - a.valor),
    [fretesGrafico],
  );
  const porRegiao = useMemo(() => {
    const m = new Map<string, number>();
    for (const f of fretesGrafico) {
      const k = f.destino_uf || "Sem UF";
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return [...m.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 8);
  }, [fretesGrafico]);

  const totalPeriodo = porMes.reduce((s, m) => s + m.faturamento, 0);
  const margemPeriodo = porMes.reduce((s, m) => s + m.margem, 0);

  const viagensAndamento = (viagens.data ?? []).filter((v) => STATUS_EM_ANDAMENTO.includes(v.status)).length;
  const aReceber = (receber.data ?? []).filter((c) => c.status === "aberto").reduce((s, c) => s + Number(c.valor), 0);
  const aPagar = (pagar.data ?? []).filter((c) => ["pendente", "aprovado"].includes(c.status)).reduce((s, c) => s + Number(c.valor), 0);
  const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const viagensMes = (viagens.data ?? []).filter((v) => v.status !== "cancelada" && !!v.programado_para && new Date(v.programado_para).getTime() >= inicioMes.getTime() && new Date(v.programado_para).getTime() <= Date.now());
  const idsViagensMes = new Set(viagensMes.map((v) => v.id));
  const resultadoMes = montarDre(viagensMes, (despesas.data ?? []).filter((d) => idsViagensMes.has(d.viagem_id)));

  const cards = [
    { label: "Fretes disponíveis", value: fretes.isLoading ? undefined : contar("disponivel"), icon: ClipboardList, to: "/fretes" },
    { label: "Em negociação", value: fretes.isLoading ? undefined : contar("negociacao"), icon: TrendingUp, to: "/fretes" },
    { label: "Fretes contratados", value: fretes.isLoading ? undefined : contar("contratado"), icon: ClipboardList, to: "/fretes" },
    { label: "Clientes ativos", value: resumo.data?.clientes, icon: Building2, to: "/clientes" },
    { label: "Contatos cadastrados", value: resumo.data?.contatos, icon: Contact, to: "/busca" },
  ];

  async function copiarResumo() {
    const hoje = new Date().toLocaleDateString("pt-BR");
    const hojeIso = new Date().toISOString().slice(0, 10);
    const carregamHoje = listaFretes.filter((f) => f.data_carregamento === hojeIso && f.status !== "cancelado");
    const linhas = [
      `*Resumo da operação — ${hoje}*`,
      `Fretes disponíveis: ${contar("disponivel")} · em negociação: ${contar("negociacao")} · contratados: ${contar("contratado")}`,
      `Em carregamento: ${contar("carregamento")} · em trânsito: ${contar("transito")}`,
      `Carregamentos de hoje: ${carregamHoje.length}`,
      ...carregamHoje.slice(0, 10).map((f) => `• ${f.codigo} ${f.origem}/${f.origem_uf ?? ""} → ${f.destino}/${f.destino_uf ?? ""} (${f.tipo_veiculo})`),
      ...(fase4 ? [`Viagens em andamento: ${viagensAndamento} · atrasadas: ${(viagens.data ?? []).filter(atrasada).length}`] : []),
      ...(alertas.length ? ["", "*Alertas*", ...alertas.slice(0, 10).map((a) => `• ${a.texto}`)] : ["", "Sem alertas no momento."]),
    ];
    try {
      await navigator.clipboard.writeText(linhas.join("\n"));
      toast.success("Resumo do dia copiado. Cole no WhatsApp ou e-mail.");
    } catch {
      toast.error("Não foi possível copiar o resumo.");
    }
  }

  const perfis = [["Master", "master"], ["Administrador", "admin"], ["Diretoria", "diretoria"], ["Comercial", "comercial"], ["Operacional", "operacional"], ["Financeiro", "financeiro"]] as const;

  return (
    <main className="flex-1 space-y-6 bg-background p-4 md:p-7">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-3xl">VISÃO GERAL</h1>
          <p className="mt-1 text-sm text-muted-foreground">{carregandoPerfil ? "\u00a0" : `${saudacao}, ${nome || "equipe"}. Perfil: ${nomePerfil(perfil)}.`}</p>
        </div>
        <div className="flex-1" />
        <Button variant="secondary" onClick={copiarResumo} disabled={fretes.isLoading}><Copy className="h-4 w-4" /> Copiar resumo do dia</Button>
      </div>

      <section className="relative isolate overflow-hidden rounded-2xl bg-sidebar px-6 py-8 text-white shadow-sm md:px-9 md:py-10">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]" style={{ backgroundImage: "repeating-linear-gradient(135deg, transparent 0px, transparent 13px, white 14px, transparent 15px)" }} />
        <div className="pointer-events-none absolute -right-16 -top-20 -z-10 h-[150%] w-1/3 rotate-[18deg] bg-action [clip-path:polygon(24%_0,100%_0,76%_100%,0_100%)]" />
        <div className="relative max-w-2xl">
          <p className="mb-2 text-xs font-bold tracking-[0.2em] text-white/65">CONEXVELO TRANSPORTES E LOGÍSTICA</p>
          <h2 className="text-3xl font-extrabold italic text-white md:text-5xl">BEM-VINDO AO CONEXVELO ONE</h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">Os indicadores aparecem conforme os registros são cadastrados. Nenhum número é estimado: tudo vem dos dados do sistema.</p>
          {isAdmin && <Button asChild className="mt-5 bg-action text-white hover:bg-action/90"><Link to="/usuarios">Gerenciar usuários <ArrowRight className="ml-1 h-4 w-4" /></Link></Button>}
        </div>
      </section>

      {(resumo.isError || fretes.isError) && <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-4 text-sm text-destructive">Não foi possível carregar todos os indicadores. Atualize a página ou tente novamente.</div>}

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">INDICADORES DA OPERAÇÃO</h2>{(resumo.isFetching || fretes.isFetching) && <span className="text-xs text-muted-foreground">Atualizando…</span>}</div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map((c) => (
            <Link key={c.label} to={c.to as "/"} className="rounded-xl border border-border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{c.label}</span><span className="rounded-lg bg-muted p-2"><c.icon className="h-4 w-4 text-brand" /></span></div>
              <p className="mt-4 text-3xl font-bold tabular-nums">{c.value === undefined ? "—" : c.value.toLocaleString("pt-BR")}</p>
            </Link>
          ))}
        </div>
        {fase4 && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MiniCard rotulo="Viagens em andamento" valor={String(viagensAndamento)} para="/viagens" />
            <MiniCard rotulo="Viagens atrasadas" valor={String((viagens.data ?? []).filter(atrasada).length)} para="/viagens" />
            {verReceber && <MiniCard rotulo="A receber em aberto" valor={brl(aReceber)} para="/financeiro" />}
            {podeVerReceita && <Link to="/relatorios" className="rounded-xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Resultado do mês</p>
              <p className="mt-2 text-2xl font-bold tabular-nums">{brl(resultadoMes.resultadoOperacional)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Margem: {resultadoMes.margemPct.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%</p>
            </Link>}
            {verFinanceiro && <MiniCard rotulo="A pagar" valor={brl(aPagar)} para="/financeiro" />}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-3 flex items-center gap-2"><Bell className="h-5 w-5 text-brand" /><h2 className="text-xl">ALERTAS</h2></div>
        {alertas.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><CircleCheck className="h-4 w-4 text-emerald-600" /> Nenhum alerta no momento.</p>
        ) : (
          <ul className="divide-y">
            {alertas.slice(0, 12).map((a, i) => (
              <li key={i} className="flex items-start gap-3 py-2 text-sm">
                <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${a.nivel === "critico" ? "text-destructive" : "text-amber-600"}`} aria-hidden />
                <span className="sr-only">{a.nivel === "critico" ? "Crítico:" : "Atenção:"}</span>
                <span className="flex-1">{a.texto}</span>
                <Link to={a.para as "/"} className="shrink-0 text-xs font-semibold text-brand hover:underline">Ver</Link>
              </li>
            ))}
          </ul>
        )}
        {alertas.length > 12 && <p className="mt-2 text-xs text-muted-foreground">E mais {alertas.length - 12} alerta(s).</p>}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl">FRETES EM NÚMEROS</h2>
          <div className="flex-1" />
          <select aria-label="Filtrar por cliente" className={`${selectClasse} sm:w-56`} value={clienteFiltro} onChange={(e) => setClienteFiltro(e.target.value)}>
            <option value="">Todos os clientes</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
          </select>
          <select aria-label="Período do gráfico" className={`${selectClasse} sm:w-44`} value={meses} onChange={(e) => setMeses(Number(e.target.value) as Meses)}>
            <option value={3}>Últimos 3 meses</option>
            <option value={6}>Últimos 6 meses</option>
            <option value={12}>Últimos 12 meses</option>
          </select>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          {podeVerReceita && <section className="rounded-xl border bg-card p-5 xl:col-span-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base">FATURAMENTO PREVISTO POR MÊS</h3>
              <p className="text-sm text-muted-foreground">
                Total: <b className="text-foreground">{brl(totalPeriodo)}</b> · Margem: <b className="text-foreground">{brl(margemPeriodo)}</b>
              </p>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">Valor cobrado dos clientes nos fretes não cancelados, pelo mês de carregamento.</p>
            {fretes.isLoading ? (
              <div className="grid h-64 place-items-center text-sm text-muted-foreground">Carregando…</div>
            ) : totalPeriodo === 0 ? (
              <div className="grid h-64 place-items-center text-sm text-muted-foreground">Sem fretes com valor no período.</div>
            ) : (
              <div className="h-64" role="img" aria-label={`Faturamento previsto por mês: ${porMes.map((m) => `${m.mes} ${brl(m.faturamento)}`).join(", ")}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={porMes} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                      tickFormatter={(v: number) => v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil` : `R$ ${v}`} />
                    <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<DicaMes />} />
                    <Bar dataKey="faturamento" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>}

          <ListaBarras titulo="FRETES POR STATUS" itens={porStatus} carregando={fretes.isLoading} vazio="Nenhum frete cadastrado." />
          <ListaBarras titulo="FRETES POR TIPO DE VEÍCULO" itens={porVeiculo} carregando={fretes.isLoading} vazio="Nenhum frete cadastrado." />
          <ListaBarras titulo="FRETES POR UF DE DESTINO" itens={porRegiao} carregando={fretes.isLoading} vazio="Nenhum frete cadastrado." />
          {fase4 && (
            <ListaBarras titulo="VIAGENS POR TRANSPORTADOR" carregando={false} vazio="Nenhuma viagem com transportador."
              itens={[...(viagens.data ?? []).filter((v) => v.transportador_id).reduce((m, v) => {
                const k = nomePorId(transportadores.data, v.transportador_id);
                return m.set(k, (m.get(k) ?? 0) + 1);
              }, new Map<string, number>())].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 8)} />
          )}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex items-center gap-2"><Users className="h-5 w-5 text-brand" /><h2 className="text-xl">USUÁRIOS CADASTRADOS POR PERFIL</h2></div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {perfis.map(([label, key]) => (
            <div key={key} className="rounded-lg bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{resumo.isLoading ? "—" : (resumo.data?.porPerfil[key] ?? 0)}</p></div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Contagem de usuários cadastrados por perfil. O status de bloqueio é administrado no módulo de usuários.</p>
      </section>
    </main>
  );
}

function MiniCard({ rotulo, valor, para }: { rotulo: string; valor: string; para: string }) {
  return (
    <Link to={para as "/"} className="rounded-xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="mt-2 text-2xl font-bold tabular-nums">{valor}</p>
    </Link>
  );
}

type DicaProps = { active?: boolean; payload?: { payload: { mes: string; faturamento: number; margem: number; fretes: number } }[] };
function DicaMes({ active, payload }: DicaProps) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground">{p.mes}</p>
      <p className="text-muted-foreground">Faturamento: <span className="text-foreground">{brl(p.faturamento)}</span></p>
      <p className="text-muted-foreground">Margem: <span className="text-foreground">{brl(p.margem)}</span></p>
      <p className="text-muted-foreground">Fretes: <span className="text-foreground">{p.fretes}</span></p>
    </div>
  );
}

/** Barras horizontais ordenadas (uma cor só), com o número ao lado de cada barra. */
function ListaBarras({ titulo, itens, carregando, vazio }: { titulo: string; itens: { nome: string; valor: number }[]; carregando: boolean; vazio: string }) {
  const max = Math.max(1, ...itens.map((i) => i.valor));
  return (
    <section className="rounded-xl border bg-card p-5">
      <h3 className="mb-3 text-base">{titulo}</h3>
      {carregando ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : itens.length === 0 ? (
        <p className="text-sm text-muted-foreground">{vazio}</p>
      ) : (
        <ul className="space-y-2.5">
          {itens.map((i) => (
            <li key={i.nome} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm" title={`${i.nome}: ${i.valor}`}>
              <span className="truncate text-muted-foreground">{i.nome}</span>
              <span className="h-2.5 rounded-r bg-muted">
                <span className="block h-full rounded-r bg-[var(--chart-1)]" style={{ width: `${(i.valor / max) * 100}%` }} />
              </span>
              <span className="w-8 text-right font-semibold tabular-nums">{i.valor.toLocaleString("pt-BR")}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
