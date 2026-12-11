import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, FileText, Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CabecalhoPagina, selectClasse } from "@/components/fase4";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { clientesQuery, dataBR, fretesQueryFor, nomeCliente, STATUS_FRETE, type Frete, type StatusFrete } from "@/lib/fretes";
import { baixarExcelRelatorio, baixarPDFRelatorio, type Relatorio } from "@/lib/relatorios";
import { montarDre } from "@/lib/dre";
import {
  atrasada, calcularResultado, dataHoraBR, faltaTabela, listar, nomePorId, rota, STATUS_PAGAR, STATUS_RECEBER,
  STATUS_VIAGEM, tentarDeNovo, transportadoresOpcoesQuery, vencida, viagensQueryFor,
  type ContaPagar, type ContaReceber, type Despesa, type Viagem, type ViagemEvento,
} from "@/lib/viagens";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios – ConexVelo ONE" }, { name: "description", content: "Relatórios gerenciais exportáveis em Excel e PDF." }] }),
  component: Relatorios,
});

type Periodo = "hoje" | "ontem" | "semana" | "quinzena" | "mes" | "mes_anterior" | "90" | "ano" | "tudo" | "personalizado";
const PERIODOS: Record<Periodo, string> = {
  hoje: "Hoje", ontem: "Ontem", semana: "Últimos 7 dias", quinzena: "Últimos 15 dias", mes: "Este mês", mes_anterior: "Mês anterior", "90": "Últimos 90 dias", ano: "Este ano", tudo: "Todo o período", personalizado: "Período personalizado",
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Intervalo [início, fim] em datas ISO (inclusivo) ou null para "tudo". */
function intervalo(p: Periodo, inicio?: string, fim?: string): [string, string] | null {
  const hoje = new Date();
  if (p === "tudo") return null;
  if (p === "personalizado") return inicio && fim && inicio <= fim ? [inicio, fim] : null;
  if (p === "hoje") return [iso(hoje), iso(hoje)];
  if (p === "ontem") { const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1); return [iso(ontem), iso(ontem)]; }
  if (p === "semana") return [iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 6)), iso(hoje)];
  if (p === "quinzena") return [iso(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 14)), iso(hoje)];
  if (p === "mes") return [iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), iso(hoje)];
  if (p === "mes_anterior") return [iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0))];
  if (p === "ano") return [iso(new Date(hoje.getFullYear(), 0, 1)), iso(hoje)];
  return [iso(new Date(hoje.getTime() - 90 * 86400000)), iso(hoje)];
}
function dentro(data: string | null | undefined, faixa: [string, string] | null) {
  if (!faixa) return true;
  if (!data) return false;
  const d = data.slice(0, 10);
  return d >= faixa[0] && d <= faixa[1];
}

const local = (cidade: string, uf: string | null) => (uf ? `${cidade}/${uf}` : cidade);
const rotaFrete = (f: Frete) => `${local(f.origem, f.origem_uf)} → ${local(f.destino, f.destino_uf)}`;
const dataFrete = (f: Frete) => f.data_carregamento ?? f.criado_em;
const pct = (parte: number, todo: number) => (todo > 0 ? Math.round((parte / todo) * 1000) / 10 : 0);

function somarPor<T>(itens: T[], chave: (x: T) => string, valores: (x: T) => number[]) {
  const m = new Map<string, number[]>();
  for (const x of itens) {
    const k = chave(x);
    const v = valores(x);
    const atual = m.get(k) ?? v.map(() => 0);
    m.set(k, atual.map((a, i) => a + (v[i] ?? 0)));
  }
  return [...m.entries()];
}

type Def = {
  id: string;
  grupo: "Comercial" | "Cadastros" | "Operação e Financeiro";
  titulo: string;
  descricao: string;
  usaPeriodo: boolean;
  fase4?: boolean;
  perfis?: string[];
  montar: () => Relatorio;
};

function Relatorios() {
  const { perfil } = useAuth();
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [clienteFiltro, setClienteFiltro] = useState("");
  const faixa = intervalo(periodo);
  const rotuloPeriodo = PERIODOS[periodo];

  const fretes = useQuery(fretesQueryFor(perfil));
  const { data: clientes = [] } = useQuery(clientesQuery);
  const transportadores = useQuery({
    queryKey: ["relatorio-transportadores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transportadores").select("*").order("razao_social");
      if (error) throw error;
      return data;
    },
  });
  const transpOpcoes = useQuery(transportadoresOpcoesQuery);
  const motoristas = useQuery({
    queryKey: ["relatorio-motoristas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("motoristas").select("*").order("nome");
      if (error) throw error;
      return data;
    },
  });
  const documentos = useQuery({
    queryKey: ["relatorio-documentos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("documentos").select("*").not("validade", "is", null).order("validade");
      if (error) throw error;
      return data;
    },
  });
  const perfis = useQuery({
    queryKey: ["relatorio-perfis"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id,nome");
      if (error) throw error;
      return data;
    },
  });

  // Fase 4: só existe depois que o banco for ativado.
  const viagens = useQuery(viagensQueryFor(perfil));
  const fase4Ativa = viagens.isSuccess;
  const despesas = useQuery({ queryKey: ["despesas_viagem"], queryFn: () => listar<Despesa>("despesas_viagem", "data"), enabled: fase4Ativa, retry: tentarDeNovo });
  const eventos = useQuery({ queryKey: ["relatorio-eventos"], queryFn: () => listar<ViagemEvento>("viagem_eventos", "ocorrido_em"), enabled: fase4Ativa, retry: tentarDeNovo });
  const verReceber = ["master", "admin", "diretoria", "financeiro", "comercial"].includes(perfil);
  const verFinanceiro = ["master", "admin", "diretoria", "financeiro"].includes(perfil);
  const receber = useQuery({ queryKey: ["contas_receber"], queryFn: () => listar<ContaReceber>("contas_receber", "vencimento", true), enabled: fase4Ativa && verReceber, retry: tentarDeNovo });
  const pagar = useQuery({ queryKey: ["contas_pagar"], queryFn: () => listar<ContaPagar>("contas_pagar", "data_prevista", true), enabled: fase4Ativa && verFinanceiro, retry: tentarDeNovo });

  const [gerando, setGerando] = useState<string | null>(null);

  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const nomeTransp = (id: string | null) => (id ? nomePorId(transpOpcoes.data, id) : "A contratar");

  const defs = useMemo<Def[]>(() => {
    const listaFretes = (fretes.data ?? []).filter((f) => !clienteFiltro || f.cliente_id === clienteFiltro);
    const naoCancelados = listaFretes.filter((f) => f.status !== "cancelado" && dentro(dataFrete(f), faixa));
    const clienteDe = (f: Frete) => nomeCliente(f.cliente_id ? clientesPorId.get(f.cliente_id) : undefined);
    const linhaFrete = (f: Frete): (string | number)[] => [
      f.codigo, dataBR(f.data_carregamento) || "—", clienteDe(f), rotaFrete(f), f.tipo_veiculo,
      STATUS_FRETE[f.status as StatusFrete] ?? f.status, Number(f.valor_cliente), Number(f.valor_transportador), Number(f.margem ?? 0),
    ];
    const colFretes = [
      { titulo: "Código", largura: 20 }, { titulo: "Carregamento", largura: 24 }, { titulo: "Cliente" }, { titulo: "Rota" },
      { titulo: "Veículo", largura: 18 }, { titulo: "Status", largura: 26 },
      { titulo: "Cliente R$", alinhar: "right" as const, largura: 26 }, { titulo: "Transportador R$", alinhar: "right" as const, largura: 28 },
      { titulo: "Margem R$", alinhar: "right" as const, largura: 24 },
    ];
    const totalFretes = (fs: Frete[]): (string | number)[] => [
      "Total", "", "", "", "", "", fs.reduce((s, f) => s + Number(f.valor_cliente), 0),
      fs.reduce((s, f) => s + Number(f.valor_transportador), 0), fs.reduce((s, f) => s + Number(f.margem ?? 0), 0),
    ];
    const agrupado = (chave: (f: Frete) => string) =>
      somarPor(naoCancelados, chave, (f) => [1, Number(f.valor_cliente), Number(f.valor_transportador), Number(f.margem ?? 0)])
        .map(([nome, [qtd = 0, cli = 0, tr = 0, mg = 0]]) => [nome, qtd, cli, tr, mg, pct(mg, cli)] as (string | number)[])
        .sort((a, b) => Number(b[4]) - Number(a[4]));
    const colAgrupado = (primeira: string) => [
      { titulo: primeira }, { titulo: "Fretes", alinhar: "right" as const, largura: 18 },
      { titulo: "Faturamento R$", alinhar: "right" as const, largura: 32 }, { titulo: "Transportador R$", alinhar: "right" as const, largura: 32 },
      { titulo: "Margem R$", alinhar: "right" as const, largura: 30 }, { titulo: "Margem %", alinhar: "right" as const, largura: 22 },
    ];
    const totalAgrupado = (): (string | number)[] => {
      const cli = naoCancelados.reduce((s, f) => s + Number(f.valor_cliente), 0);
      const mg = naoCancelados.reduce((s, f) => s + Number(f.margem ?? 0), 0);
      return ["Total", naoCancelados.length, cli, naoCancelados.reduce((s, f) => s + Number(f.valor_transportador), 0), mg, pct(mg, cli)];
    };

    // ---- Fase 4 ----
    const clientePorViagem = new Map((viagens.data ?? []).map((v) => [v.id, v.cliente_id]));
    const receberFiltrado = (receber.data ?? []).filter((c) => !clienteFiltro || c.cliente_id === clienteFiltro);
    const pagarFiltrado = (pagar.data ?? []).filter((c) => !clienteFiltro || clientePorViagem.get(c.viagem_id) === clienteFiltro);
    const listaViagens = (viagens.data ?? []).filter((v) => (!clienteFiltro || v.cliente_id === clienteFiltro) && dentro(v.entrega_em ?? v.programado_para ?? v.criado_em, faixa));
    const idsViagensFiltradas = new Set(listaViagens.map((v) => v.id));
    const despesasPorViagem = new Map<string, number>();
    for (const d of despesas.data ?? []) despesasPorViagem.set(d.viagem_id, (despesasPorViagem.get(d.viagem_id) ?? 0) + Number(d.valor));
    const viagemPorId = new Map((viagens.data ?? []).map((v) => [v.id, v]));
    const rotuloViagem = (id: string) => { const v = viagemPorId.get(id); return v ? `${v.numero} · ${rota(v)}` : "—"; };

    return [
      {
        id: "fretes-realizados", grupo: "Comercial", titulo: "Fretes realizados", usaPeriodo: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Fretes concluídos no período, com valores e margem.",
        montar: () => {
          const fs = listaFretes.filter((f) => f.status === "concluido" && dentro(dataFrete(f), faixa));
          return { titulo: "Fretes realizados", subtitulo: rotuloPeriodo, colunas: colFretes, linhas: fs.map(linhaFrete), total: totalFretes(fs) };
        },
      },
      {
        id: "fretes-disponiveis", grupo: "Comercial", titulo: "Fretes disponíveis", usaPeriodo: false,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Oportunidades disponíveis ou em negociação agora.",
        montar: () => {
          const fs = listaFretes.filter((f) => ["disponivel", "negociacao"].includes(f.status));
          return { titulo: "Fretes disponíveis", subtitulo: "Situação atual", colunas: colFretes, linhas: fs.map(linhaFrete), total: totalFretes(fs) };
        },
      },
      {
        id: "faturamento", grupo: "Comercial", titulo: "Faturamento por mês", usaPeriodo: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Valores dos fretes não cancelados, agrupados pelo mês de carregamento.",
        montar: () => ({
          titulo: "Faturamento por mês", subtitulo: `${rotuloPeriodo} · base: fretes`, orientacao: "portrait",
          colunas: colAgrupado("Mês"),
          linhas: agrupado((f) => (dataFrete(f) ?? "").slice(0, 7).split("-").reverse().join("/")).sort((a, b) =>
            String(a[0]).split("/").reverse().join("").localeCompare(String(b[0]).split("/").reverse().join(""))),
          total: totalAgrupado(),
        }),
      },
      {
        id: "margem-rota", grupo: "Comercial", titulo: "Margem por rota", usaPeriodo: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Quais rotas dão mais resultado.",
        montar: () => ({ titulo: "Margem por rota", subtitulo: rotuloPeriodo, colunas: colAgrupado("Rota"), linhas: agrupado(rotaFrete), total: totalAgrupado() }),
      },
      {
        id: "rentabilidade-cliente", grupo: "Comercial", titulo: "Rentabilidade por cliente", usaPeriodo: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Faturamento e margem por cliente.",
        montar: () => ({ titulo: "Rentabilidade por cliente", subtitulo: rotuloPeriodo, colunas: colAgrupado("Cliente"), linhas: agrupado(clienteDe), total: totalAgrupado() }),
      },
      {
        id: "produtividade", grupo: "Comercial", titulo: "Produtividade comercial", usaPeriodo: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Fretes lançados por responsável comercial.",
        montar: () => {
          const nomes = new Map((perfis.data ?? []).map((p) => [p.id, p.nome]));
          return { titulo: "Produtividade comercial", subtitulo: rotuloPeriodo, colunas: colAgrupado("Responsável"),
            linhas: agrupado((f) => (f.responsavel_id && nomes.get(f.responsavel_id)) || "Não identificado"), total: totalAgrupado() };
        },
      },
      {
        id: "transportadores", grupo: "Cadastros", titulo: "Transportadores", usaPeriodo: false,
        descricao: "Cadastro completo de transportadores ativos e inativos.",
        montar: () => ({
          titulo: "Transportadores", subtitulo: "Cadastro atual",
          colunas: [{ titulo: "Razão social / nome" }, { titulo: "Nome fantasia" }, { titulo: "CPF/CNPJ", largura: 34 }, { titulo: "Telefone", largura: 30 }, { titulo: "Cidade/UF", largura: 36 }, { titulo: "Situação", largura: 20 }],
          linhas: (transportadores.data ?? []).map((t) => [t.razao_social, t.nome_fantasia ?? "", t.documento, t.telefone ?? "", local(t.cidade ?? "", t.uf), t.ativo ? "Ativo" : "Inativo"]),
        }),
      },
      {
        id: "motoristas", grupo: "Cadastros", titulo: "Motoristas e CNH", usaPeriodo: false,
        descricao: "Motoristas com categoria e validade da CNH.",
        montar: () => ({
          titulo: "Motoristas e CNH", subtitulo: "Cadastro atual",
          colunas: [{ titulo: "Nome" }, { titulo: "CPF", largura: 30 }, { titulo: "CNH", largura: 30 }, { titulo: "Categoria", largura: 20 }, { titulo: "Validade", largura: 24 }, { titulo: "Situação da CNH", largura: 30 }, { titulo: "Transportador" }],
          linhas: (motoristas.data ?? []).map((m) => [m.nome, m.cpf, m.cnh, m.categoria_cnh, dataBR(m.validade_cnh),
            vencida(m.validade_cnh) ? "Vencida" : m.validade_cnh <= iso(new Date(Date.now() + 30 * 86400000)) ? "Vence em 30 dias" : "Em dia",
            nomeTransp(m.transportador_id)]),
        }),
      },
      {
        id: "documentos-vencimento", grupo: "Cadastros", titulo: "Documentos a vencer", usaPeriodo: false,
        descricao: "Documentos vencidos ou que vencem nos próximos 60 dias.",
        montar: () => {
          const limite = iso(new Date(Date.now() + 60 * 86400000));
          const docs = (documentos.data ?? []).filter((d) => d.validade && d.validade <= limite);
          const tipos: Record<string, string> = { transportador: "Transportador", motorista: "Motorista", veiculo: "Veículo", viagem: "Viagem" };
          return {
            titulo: "Documentos a vencer", subtitulo: "Vencidos e próximos 60 dias", orientacao: "portrait",
            colunas: [{ titulo: "Documento" }, { titulo: "Tipo", largura: 28 }, { titulo: "Validade", largura: 24 }, { titulo: "Situação", largura: 24 }],
            linhas: docs.map((d) => [d.nome, tipos[d.entidade_tipo] ?? d.entidade_tipo, dataBR(d.validade), vencida(d.validade) ? "Vencido" : "A vencer"]),
          };
        },
      },
      {
        id: "resultado-viagem", grupo: "Operação e Financeiro", titulo: "Resultado operacional", usaPeriodo: true, fase4: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Receita − transportador − despesas, viagem a viagem.",
        montar: () => {
          const vs = listaViagens.filter((v) => v.status !== "cancelada");
          const linhas = vs.map((v) => {
            const r = calcularResultado(Number(v.valor_cliente), Number(v.valor_transportador), despesasPorViagem.get(v.id) ?? 0);
            return [v.numero, nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined), nomeTransp(v.transportador_id), rota(v), r.receita, r.custo, r.despesas, r.resultado, r.margemPct];
          });
          const t = calcularResultado(vs.reduce((s, v) => s + Number(v.valor_cliente), 0), vs.reduce((s, v) => s + Number(v.valor_transportador), 0), vs.reduce((s, v) => s + (despesasPorViagem.get(v.id) ?? 0), 0));
          return {
            titulo: "Resultado operacional", subtitulo: rotuloPeriodo,
            colunas: [{ titulo: "Viagem", largura: 20 }, { titulo: "Cliente" }, { titulo: "Transportador" }, { titulo: "Rota" },
              { titulo: "Receita R$", alinhar: "right" }, { titulo: "Transportador R$", alinhar: "right" }, { titulo: "Despesas R$", alinhar: "right" },
              { titulo: "Resultado R$", alinhar: "right" }, { titulo: "Margem %", alinhar: "right", largura: 18 }],
            linhas, total: ["Total", "", "", "", t.receita, t.custo, t.despesas, t.resultado, t.margemPct],
          };
        },
      },
      {
        id: "dre", grupo: "Operação e Financeiro", titulo: "DRE", usaPeriodo: true, fase4: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Receita, ICMS, custos, despesas por tipo e resultado do período.",
        montar: () => {
          const ids = new Set(listaViagens.map((v) => v.id));
          const vs = listaViagens.filter((v) => v.status !== "cancelada");
          const ds = (despesas.data ?? []).filter((d) => ids.has(d.viagem_id));
          const dre = montarDre(vs, ds);
          const linhas: (string | number)[][] = [
            ["Receita bruta dos fretes", dre.receitaBruta],
            ["(−) Impostos provisionados", dre.impostos],
            ["= Receita líquida", dre.receitaLiquida],
            ["(−) Custo do terceiro", dre.custoTransportador],
            ...dre.despesasPorTipo.map((d) => [`(−) Despesas – ${d.tipo}`, d.valor] as (string | number)[]),
            ["= Margem antes da comissão", dre.margemContribuicao],
            ["(−) Comissão da mesa de frete", dre.comissoes],
            ["= Resultado líquido operacional", dre.resultadoOperacional],
            ["Margem líquida %", dre.margemPct],
            ["Viagens no período", dre.qtdViagens],
            ["Viagens com comissão pendente de classificação", dre.viagensComissaoPendente],
          ];
          return {
            titulo: "DRE", subtitulo: rotuloPeriodo,
            colunas: [{ titulo: "Linha" }, { titulo: "R$", alinhar: "right" as const }],
            linhas,
          };
        },
      },
      {
        id: "diario", grupo: "Operação e Financeiro", titulo: "Relatório diário", usaPeriodo: true, fase4: true,
        perfis: ["master", "admin", "diretoria", "comercial", "financeiro"],
        descricao: "Viagens do dia, custos, despesas, resultado e ocorrências (use o período Hoje ou Ontem).",
        montar: () => {
          const viagensDoPeriodo = (viagens.data ?? []).filter((v) =>
            ["entregue", "finalizada"].includes(v.status) &&
            (!clienteFiltro || v.cliente_id === clienteFiltro) &&
            dentro(v.entrega_em, faixa),
          );
          const ids = new Set(viagensDoPeriodo.map((v) => v.id));
          const despesasPeriodo = (despesas.data ?? []).filter((d) => ids.has(d.viagem_id) && dentro(d.data, faixa));
          const ocorrenciasPeriodo = (eventos.data ?? []).filter((e) =>
            e.tipo === "ocorrencia" && ids.has(e.viagem_id) && dentro(e.ocorrido_em, faixa),
          );
          const despesasPorViagemPeriodo = new Map<string, number>();
          for (const d of despesasPeriodo) despesasPorViagemPeriodo.set(d.viagem_id, (despesasPorViagemPeriodo.get(d.viagem_id) ?? 0) + Number(d.valor));
          const ocorrenciasPorViagem = new Map<string, number>();
          for (const e of ocorrenciasPeriodo) ocorrenciasPorViagem.set(e.viagem_id, (ocorrenciasPorViagem.get(e.viagem_id) ?? 0) + 1);
          const linhas = viagensDoPeriodo.map((v) => {
            const receita = Number(v.valor_cliente) || 0;
            const impostos = Number(v.valor_impostos ?? Math.round(receita * 0.02 * 100) / 100);
            const comissao = v.comissao_status === "com_comissao" ? Number(v.comissao_mesa) || 0 : 0;
            const transportador = Number(v.valor_transportador) || 0;
            const despesasViagem = despesasPorViagemPeriodo.get(v.id) ?? 0;
            return [v.numero, nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined), rota(v),
              STATUS_VIAGEM[v.status], receita, impostos, comissao, transportador, despesasViagem,
              receita - impostos - comissao - transportador - despesasViagem, ocorrenciasPorViagem.get(v.id) ?? 0] as (string | number)[];
          });
          const total = ["Total", "", "", "", ...[4, 5, 6, 7, 8, 9, 10].map((coluna) =>
            linhas.reduce((soma, linha) => soma + Number(linha[coluna] ?? 0), 0),
          )] as (string | number)[];
          return {
            titulo: "Relatório diário", subtitulo: rotuloPeriodo,
            colunas: [
              { titulo: "Viagem" }, { titulo: "Cliente" }, { titulo: "Rota" }, { titulo: "Status" },
              { titulo: "Receita R$", alinhar: "right" as const }, { titulo: "Impostos estimados/provisionados R$", alinhar: "right" as const }, { titulo: "Comissão confirmada R$", alinhar: "right" as const },
              { titulo: "Terceiro R$", alinhar: "right" as const }, { titulo: "Despesas no período R$", alinhar: "right" as const },
              { titulo: "Resultado R$", alinhar: "right" as const }, { titulo: "Ocorrências", alinhar: "right" as const },
            ],
            linhas, total,
          };
        },
      },
      {
        id: "pagamentos-pendentes", grupo: "Operação e Financeiro", titulo: "Pagamentos pendentes", usaPeriodo: false, fase4: true,
        perfis: ["master", "admin", "diretoria", "financeiro"],
        descricao: "Pagamentos a transportadores aguardando aprovação ou pagamento.",
        montar: () => {
          const cs = pagarFiltrado.filter((c) => ["pendente", "aprovado"].includes(c.status));
          return {
            titulo: "Pagamentos pendentes", subtitulo: "Situação atual", orientacao: "portrait",
            colunas: [{ titulo: "Previsto", largura: 22 }, { titulo: "Transportador" }, { titulo: "Viagem" }, { titulo: "Valor R$", alinhar: "right", largura: 28 }, { titulo: "Status", largura: 34 }],
            linhas: cs.map((c) => [dataBR(c.data_prevista), nomeTransp(c.transportador_id), rotuloViagem(c.viagem_id), Number(c.valor), STATUS_PAGAR[c.status]]),
            total: ["Total", "", "", cs.reduce((s, c) => s + Number(c.valor), 0), ""],
          };
        },
      },
      {
        id: "recebimentos-pendentes", grupo: "Operação e Financeiro", titulo: "Recebimentos pendentes", usaPeriodo: false, fase4: true,
        perfis: ["master", "admin", "diretoria", "financeiro", "comercial"],
        descricao: "Cobranças em aberto, com destaque para as vencidas.",
        montar: () => {
          const cs = receberFiltrado.filter((c) => c.status === "aberto");
          return {
            titulo: "Recebimentos pendentes", subtitulo: "Situação atual", orientacao: "portrait",
            colunas: [{ titulo: "Vencimento", largura: 24 }, { titulo: "Cliente" }, { titulo: "Viagem" }, { titulo: "Valor R$", alinhar: "right", largura: 28 }, { titulo: "Situação", largura: 22 }],
            linhas: cs.map((c) => [dataBR(c.vencimento), nomeCliente(c.cliente_id ? clientesPorId.get(c.cliente_id) : undefined), rotuloViagem(c.viagem_id), Number(c.valor), vencida(c.vencimento) ? "Vencida" : STATUS_RECEBER[c.status]]),
            total: ["Total", "", "", cs.reduce((s, c) => s + Number(c.valor), 0), ""],
          };
        },
      },
      {
        id: "performance-transportadores", grupo: "Operação e Financeiro", titulo: "Performance dos transportadores", usaPeriodo: true, fase4: true,
        descricao: "Viagens, entregas no prazo, ocorrências e cancelamentos.",
        montar: () => {
          const ocorrenciasPorViagem = new Map<string, number>();
          for (const e of eventos.data ?? []) if (e.tipo === "ocorrencia") ocorrenciasPorViagem.set(e.viagem_id, (ocorrenciasPorViagem.get(e.viagem_id) ?? 0) + 1);
          const linhas = somarPor(listaViagens.filter((v) => v.transportador_id), (v) => nomeTransp(v.transportador_id), (v) => {
            const entregue = ["entregue", "finalizada"].includes(v.status);
            const noPrazo = entregue && (!v.previsao_chegada || !v.entrega_em || v.entrega_em <= v.previsao_chegada);
            return [1, entregue ? 1 : 0, noPrazo ? 1 : 0, ocorrenciasPorViagem.get(v.id) ?? 0, v.status === "cancelada" ? 1 : 0, atrasada(v) ? 1 : 0, Number(v.valor_transportador)];
          }).map(([nome, [qtd = 0, ent = 0, prazo = 0, oc = 0, canc = 0, atr = 0, valor = 0]]) => [nome, qtd, ent, pct(prazo, ent), oc, canc, atr, valor] as (string | number)[])
            .sort((a, b) => Number(b[1]) - Number(a[1]));
          return {
            titulo: "Performance dos transportadores", subtitulo: rotuloPeriodo,
            colunas: [{ titulo: "Transportador" }, { titulo: "Viagens", alinhar: "right", largura: 18 }, { titulo: "Entregues", alinhar: "right", largura: 20 },
              { titulo: "No prazo %", alinhar: "right", largura: 22 }, { titulo: "Ocorrências", alinhar: "right", largura: 22 }, { titulo: "Canceladas", alinhar: "right", largura: 22 },
              { titulo: "Atrasadas agora", alinhar: "right", largura: 26 }, { titulo: "Pago R$", alinhar: "right", largura: 30 }],
            linhas,
          };
        },
      },
      {
        id: "ocorrencias", grupo: "Operação e Financeiro", titulo: "Ocorrências operacionais", usaPeriodo: true, fase4: true,
        descricao: "Ocorrências registradas nas viagens, abertas e resolvidas.",
        montar: () => {
          const gravidade = { baixa: "Baixa", media: "Média", alta: "Alta" } as const;
          const oc = (eventos.data ?? []).filter((e) => e.tipo === "ocorrencia" && (!clienteFiltro || idsViagensFiltradas.has(e.viagem_id)) && dentro(e.ocorrido_em, faixa));
          return {
            titulo: "Ocorrências operacionais", subtitulo: rotuloPeriodo,
            colunas: [{ titulo: "Data", largura: 30 }, { titulo: "Viagem" }, { titulo: "Ocorrência" }, { titulo: "Gravidade", largura: 20 }, { titulo: "Situação", largura: 22 }, { titulo: "Detalhes" }],
            linhas: oc.map((e) => [dataHoraBR(e.ocorrido_em), rotuloViagem(e.viagem_id), e.titulo, e.gravidade ? gravidade[e.gravidade] : "—", e.resolvida ? "Resolvida" : "Em aberto", e.descricao ?? ""]),
          };
        },
      },
      {
        id: "viagens", grupo: "Operação e Financeiro", titulo: "Viagens", usaPeriodo: true, fase4: true,
        descricao: "Todas as viagens do período com status e horários.",
        montar: () => ({
          titulo: "Viagens", subtitulo: rotuloPeriodo,
          colunas: [{ titulo: "Viagem", largura: 20 }, { titulo: "Status", largura: 30 }, { titulo: "Cliente" }, { titulo: "Transportador" }, { titulo: "Rota" }, { titulo: "Programado", largura: 30 }, { titulo: "Entrega", largura: 30 }],
          linhas: listaViagens.map((v) => [v.numero, STATUS_VIAGEM[v.status], nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined), nomeTransp(v.transportador_id), rota(v), dataHoraBR(v.programado_para), dataHoraBR(v.entrega_em)]),
        }),
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fretes.data, clientesPorId, transportadores.data, transpOpcoes.data, motoristas.data, documentos.data, perfis.data,
    viagens.data, despesas.data, eventos.data, receber.data, pagar.data, periodo, clienteFiltro]);

  const visiveis = perfil === "operacional" ? [] : defs.filter((d) => !d.perfis || d.perfis.includes(perfil));
  const grupos = ["Comercial", "Cadastros", "Operação e Financeiro"] as const;
  const fase4Pendente = viagens.isError && faltaTabela(viagens.error);

  async function gerar(d: Def, formato: "xlsx" | "pdf") {
    try {
      setGerando(d.id + formato);
      const r = d.montar();
      if (!r.linhas.length) {
        toast.info("Não há registros para este relatório no período escolhido.");
        return;
      }
      if (formato === "xlsx") await baixarExcelRelatorio(r);
      else await baixarPDFRelatorio(r);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o relatório.");
    } finally {
      setGerando(null);
    }
  }

  return (
    <main className="space-y-5 p-4 md:p-6">
      {perfil === "operacional" ? <><CabecalhoPagina titulo="Relatórios" subtitulo="Acesso não disponível para o perfil Operacional." /><p className="text-sm text-muted-foreground">Os relatórios que contêm dados financeiros são restritos a outros perfis.</p></> : <>
      <CabecalhoPagina titulo="Relatórios" subtitulo="Relatórios gerenciais com dados reais, em Excel ou PDF.">
        <select aria-label="Filtrar por cliente" className={`${selectClasse} sm:w-56`} value={clienteFiltro} onChange={(e) => setClienteFiltro(e.target.value)}>
          <option value="">Todos os clientes</option>{clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
        </select>
        <select aria-label="Período" className={`${selectClasse} sm:w-48`} value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)}>
          {Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {periodo === "personalizado" && <div className="flex flex-wrap gap-2">
          <input aria-label="Data inicial" className={selectClasse} type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
          <input aria-label="Data final" className={selectClasse} type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
        </div>}
      </CabecalhoPagina>

      {grupos.map((g) => {
        const itens = visiveis.filter((d) => d.grupo === g);
        if (!itens.length) return null;
        return (
          <section key={g} className="space-y-3">
            <h2 className="text-lg">{g}</h2>
            {g === "Operação e Financeiro" && fase4Pendente && (
              <p className="text-sm text-muted-foreground">Estes relatórios ficam disponíveis quando o banco de Viagens e Financeiro for ativado.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {itens.map((d) => {
                const bloqueado = d.fase4 && !fase4Ativa;
                return (
                  <article key={d.id} className={`flex flex-col rounded-xl border bg-card p-4 shadow-sm ${bloqueado ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base not-italic normal-case tracking-normal font-sans font-semibold text-foreground">{d.titulo}</h3>
                      {bloqueado && <Lock className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Aguardando ativação" />}
                    </div>
                    <p className="mt-1 flex-1 text-sm text-muted-foreground">{d.descricao}</p>
                    <p className="mt-2 text-xs text-muted-foreground">{d.usaPeriodo ? `Período: ${rotuloPeriodo}` : "Situação atual"}</p>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="outline" disabled={bloqueado || !!gerando} onClick={() => gerar(d, "xlsx")}>
                        <FileSpreadsheet className="h-4 w-4" /> {gerando === d.id + "xlsx" ? "Gerando…" : "Excel"}
                      </Button>
                      <Button size="sm" variant="outline" disabled={bloqueado || !!gerando} onClick={() => gerar(d, "pdf")}>
                        <FileText className="h-4 w-4" /> {gerando === d.id + "pdf" ? "Gerando…" : "PDF"}
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      </>}
    </main>
  );
}
