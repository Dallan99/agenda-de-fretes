import { supabase } from "@/integrations/supabase/client";

/**
 * Fase 4 — Viagens e Financeiro.
 *
 * As tabelas desta fase são criadas pelo Lovable a partir de
 * docs/fase4/fase4_viagens_financeiro.sql. Até os tipos gerados
 * (src/integrations/supabase/types.ts) incluírem essas tabelas, usamos um
 * cliente sem tipagem de schema e os tipos locais abaixo.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db: any = supabase;

export const STATUS_VIAGEM = {
  aguardando_contratacao: "Aguardando contratação",
  aguardando_carregamento: "Aguardando carregamento",
  carregando: "Carregando",
  transito: "Em trânsito",
  entregue: "Entregue",
  ocorrencia: "Com ocorrência",
  finalizada: "Finalizada",
  cancelada: "Cancelada",
} as const;
export type StatusViagem = keyof typeof STATUS_VIAGEM;

export type StatusComissao = "com_comissao" | "sem_comissao" | "pendente";
export const STATUS_COMISSAO_LABEL: Record<StatusComissao, string> = {
  com_comissao: "Com comissão",
  sem_comissao: "Sem comissão",
  pendente: "Pendente de classificação",
};
export const STATUS_COMISSAO_CLASSE: Record<StatusComissao, string> = {
  com_comissao: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  sem_comissao: "bg-muted text-muted-foreground",
  pendente: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};

export const STATUS_VIAGEM_CLASSE: Record<StatusViagem, string> = {
  aguardando_contratacao: "bg-muted text-muted-foreground",
  aguardando_carregamento: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  carregando: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  transito: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  entregue: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  ocorrencia: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  finalizada: "bg-brand/10 text-brand",
  cancelada: "bg-destructive/10 text-destructive",
};

/** Próximos status permitidos a partir do atual (fluxo operacional). */
export const PROXIMOS_STATUS: Record<StatusViagem, StatusViagem[]> = {
  aguardando_contratacao: ["aguardando_carregamento", "cancelada"],
  aguardando_carregamento: ["carregando", "ocorrencia", "cancelada"],
  carregando: ["transito", "ocorrencia", "cancelada"],
  transito: ["entregue", "ocorrencia"],
  ocorrencia: ["aguardando_carregamento", "carregando", "transito", "entregue", "cancelada"],
  entregue: ["finalizada", "ocorrencia"],
  finalizada: [],
  cancelada: [],
};

export const STATUS_EM_ANDAMENTO: StatusViagem[] = [
  "aguardando_contratacao",
  "aguardando_carregamento",
  "carregando",
  "transito",
  "ocorrencia",
];

export type Viagem = {
  id: string;
  numero: string;
  frete_id: string;
  cliente_id: string | null;
  transportador_id: string | null;
  motorista_id: string | null;
  veiculo_id: string | null;
  origem: string;
  origem_uf: string | null;
  destino: string;
  destino_uf: string | null;
  programado_para: string | null;
  carregamento_em: string | null;
  saida_em: string | null;
  previsao_chegada: string | null;
  entrega_em: string | null;
  valor_cliente: number;
  valor_transportador: number;
  status: StatusViagem;
  observacoes: string | null;
  criado_em: string;
  atualizado_em: string;
  prazo_recebimento_dias_snapshot?: number | null;
  prazo_pagamento_dias_snapshot?: number | null;
  condicoes_cliente_snapshot?: string | null;
  condicoes_transportador_snapshot?: string | null;
  aliquota_imposto_pct?: number | null;
  valor_impostos?: number | null;
  comissao_mesa?: number | null;
  comissao_status?: StatusComissao | null;
};

export type ViagemEvento = {
  id: string;
  viagem_id: string;
  tipo: "status" | "ocorrencia" | "nota";
  status: string | null;
  titulo: string;
  descricao: string | null;
  gravidade: "baixa" | "media" | "alta" | null;
  resolvida: boolean;
  ocorrido_em: string;
  criado_por: string | null;
};

export const CATEGORIAS_DESPESA = {
  pedagio: "Pedágio",
  chapa: "Chapa",
  estadia: "Estadia",
  descarga: "Descarga",
  seguro: "Seguro",
  outros: "Outros",
} as const;

export const TIPOS_DESPESA = [
  { nome: "Pedágio", categoria: "pedagio" },
  { nome: "Combustível extra", categoria: "outros" },
  { nome: "Diária – motorista dormir carregado", categoria: "outros" },
  { nome: "Diária extra", categoria: "outros" },
  { nome: "Estadia", categoria: "estadia" },
  { nome: "Ajuda de custo", categoria: "outros" },
  { nome: "Ajudante extra", categoria: "outros" },
  { nome: "Chapa", categoria: "chapa" },
  { nome: "Descarga", categoria: "descarga" },
  { nome: "Seguro", categoria: "seguro" },
  { nome: "Impostos", categoria: "outros" },
  { nome: "Outros", categoria: "outros" },
] as const;

export function tipoDaDespesa(despesa: Pick<Despesa, "categoria" | "descricao">): string {
  if (despesa.categoria === "outros") {
    const prefixo = despesa.descricao.match(/^\[([^\]]+)\]/);
    if (prefixo) return prefixo[1]!;
  }
  return CATEGORIAS_DESPESA[despesa.categoria] ?? despesa.categoria;
}

export type Despesa = {
  id: string;
  viagem_id: string;
  categoria: keyof typeof CATEGORIAS_DESPESA;
  descricao: string;
  valor: number;
  data: string;
};

export type ContaReceber = {
  id: string;
  viagem_id: string;
  cliente_id: string | null;
  valor: number;
  faturado_em: string | null;
  vencimento: string;
  recebido_em: string | null;
  forma_recebimento: string | null;
  status: "aberto" | "recebido" | "cancelado";
  observacoes: string | null;
  prazo_recebimento_dias_snapshot?: number | null;
  vencimento_manual?: boolean;
};

export type ContaPagar = {
  id: string;
  viagem_id: string;
  transportador_id: string | null;
  valor: number;
  data_prevista: string;
  status: "pendente" | "aprovado" | "pago" | "cancelado";
  aprovado_por: string | null;
  aprovado_em: string | null;
  pago_em: string | null;
  forma_pagamento: string | null;
  comprovante_path: string | null;
  observacoes: string | null;
  prazo_pagamento_dias_snapshot?: number | null;
  data_prevista_manual?: boolean;
};

export const STATUS_RECEBER = { aberto: "Em aberto", recebido: "Recebido", cancelado: "Cancelado" } as const;
export const STATUS_PAGAR = {
  pendente: "Aguardando aprovação",
  aprovado: "Aprovado — a pagar",
  pago: "Pago",
  cancelado: "Cancelado",
} as const;
export const FORMAS_PAGAMENTO = ["PIX", "TED", "Boleto", "Dinheiro", "Outro"] as const;

/** Erro de tabela inexistente: a migration da Fase 4 ainda não foi aplicada. */
export function faltaTabela(e: unknown) {
  const err = e as { code?: string; message?: string } | null;
  return err?.code === "42P01" || err?.code === "PGRST205" ||
    /does not exist|schema cache|could not find the table/i.test(String(err?.message ?? ""));
}

/** Mensagem amigável a partir de um erro do Supabase (inclui as regras do banco). */
export function mensagemErro(e: unknown) {
  const err = e as { code?: string; message?: string } | null;
  if (err?.code === "23505") return "Já existe um registro ativo para esta viagem.";
  if (err?.code === "42501") return "Seu perfil não tem permissão para esta ação.";
  return err?.message ?? "Não foi possível concluir a operação.";
}

// ---------- Datas ----------
const fmtDataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});
export function dataHoraBR(v: string | null | undefined) {
  return v ? fmtDataHora.format(new Date(v)) : "—";
}
/** timestamptz → valor de <input type="datetime-local"> no fuso do navegador. */
export function paraInputDataHora(v: string | null | undefined) {
  if (!v) return "";
  const d = new Date(v);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Valor de <input type="datetime-local"> → ISO (ou null). */
export function deInputDataHora(v: string) {
  return v ? new Date(v).toISOString() : null;
}
export function hojeISO() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function somarDias(iso: string, dias: number) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + dias);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function vencida(iso: string | null | undefined) {
  return !!iso && iso < hojeISO();
}

/** Viagem atrasada: em andamento e já passou da previsão de chegada. */
export function atrasada(v: Pick<Viagem, "status" | "previsao_chegada">) {
  return (
    !!v.previsao_chegada &&
    ["aguardando_carregamento", "carregando", "transito", "ocorrencia"].includes(v.status) &&
    new Date(v.previsao_chegada).getTime() < Date.now()
  );
}

// ---------- Resultado ----------
export type Resultado = { receita: number; custo: number; despesas: number; resultado: number; margemPct: number };

export function calcularResultado(receita: number, custo: number, despesas: number): Resultado {
  const resultado = Math.round((receita - custo - despesas) * 100) / 100;
  const margemPct = receita > 0 ? Math.round((resultado / receita) * 1000) / 10 : 0;
  return { receita, custo, despesas, resultado, margemPct };
}

/** Agrupa viagens por uma chave e soma receita, custo e despesas. */
export function agruparResultado<T extends Pick<Viagem, "id" | "valor_cliente" | "valor_transportador">>(
  viagens: T[],
  despesasPorViagem: Map<string, number>,
  chave: (v: T) => string,
) {
  const grupos = new Map<string, { viagens: number; receita: number; custo: number; despesas: number }>();
  for (const v of viagens) {
    const k = chave(v);
    const g = grupos.get(k) ?? { viagens: 0, receita: 0, custo: 0, despesas: 0 };
    g.viagens += 1;
    g.receita += Number(v.valor_cliente) || 0;
    g.custo += Number(v.valor_transportador) || 0;
    g.despesas += despesasPorViagem.get(v.id) ?? 0;
    grupos.set(k, g);
  }
  return [...grupos.entries()]
    .map(([nome, g]) => ({ nome, viagens: g.viagens, ...calcularResultado(g.receita, g.custo, g.despesas) }))
    .sort((a, b) => b.resultado - a.resultado);
}

export const rota = (v: Pick<Viagem, "origem" | "origem_uf" | "destino" | "destino_uf">) =>
  `${v.origem}${v.origem_uf ? "/" + v.origem_uf : ""} → ${v.destino}${v.destino_uf ? "/" + v.destino_uf : ""}`;

// ---------- Consultas ----------
/** Não insiste quando a tabela ainda não existe; nos demais erros tenta de novo até 2 vezes. */
export const tentarDeNovo = (falhas: number, erro: unknown) => !faltaTabela(erro) && falhas < 2;

export async function listar<T>(tabela: string, ordem = "criado_em", asc = false): Promise<T[]> {
  const { data, error } = await db.from(tabela).select("*").order(ordem, { ascending: asc }).limit(5000);
  if (error) throw error;
  return (data ?? []) as T[];
}

export function viagensQueryFor(perfil: string) {
  const fonte = perfil === "operacional" ? "viagens_operacional" : "viagens_financeiro";
  return {
    queryKey: ["viagens", perfil],
    queryFn: () => listar<Viagem>(fonte),
    staleTime: 15_000,
    retry: tentarDeNovo,
  };
}

export const viagensQuery = viagensQueryFor("admin");

export const despesasQuery = {
  queryKey: ["despesas_viagem"],
  queryFn: () => listar<Despesa>("despesas_viagem", "data"),
  staleTime: 15_000,
  retry: tentarDeNovo,
};

/** " · apto Mercado Livre, Shopee" para mostrar nas listas de escolha. */
function rotuloOperacoes(ops: string[] | null | undefined) {
  const lista = (ops ?? []).map((o) => String(o).trim()).filter(Boolean);
  return lista.length ? ` · apto ${lista.join(", ")}` : "";
}

export type Opcao = { id: string; nome: string; transportador_id?: string | null; prazo_pagamento_dias?: number | null };

export const transportadoresOpcoesQuery = {
  queryKey: ["opcoes-transportadores"],
  queryFn: async (): Promise<Opcao[]> => {
    const { data, error } = await db.from("transportadores").select("id,razao_social,nome_fantasia,prazo_pagamento_dias").eq("ativo", true).order("razao_social");
    if (error) throw error;
    return (data ?? []).map((t: { id: string; razao_social: string; nome_fantasia: string | null; prazo_pagamento_dias?: number | null }) => ({
      id: t.id, nome: t.nome_fantasia || t.razao_social, prazo_pagamento_dias: t.prazo_pagamento_dias ?? 30,
    }));
  },
  staleTime: 60_000,
};

export const motoristasOpcoesQuery = {
  queryKey: ["opcoes-motoristas"],
  queryFn: async (): Promise<Opcao[]> => {
    // select("*") para incluir operacoes_aptas quando a coluna existir, sem quebrar antes disso.
    const { data, error } = await db.from("motoristas").select("*").neq("status", "inativo").order("nome");
    if (error) throw error;
    return (data ?? []).map((m: { id: string; nome: string; transportador_id: string | null; operacoes_aptas?: string[] | null }) => ({
      id: m.id, nome: m.nome + rotuloOperacoes(m.operacoes_aptas), transportador_id: m.transportador_id,
    }));
  },
  staleTime: 60_000,
};

export const veiculosOpcoesQuery = {
  queryKey: ["opcoes-veiculos"],
  queryFn: async (): Promise<Opcao[]> => {
    const { data, error } = await db.from("veiculos").select("*").neq("status", "inativo").order("placa");
    if (error) throw error;
    return (data ?? []).map((v: { id: string; placa: string; modelo: string; tipo_veiculo: string; transportador_id: string | null; operacoes_aptas?: string[] | null }) => ({
      id: v.id, nome: `${v.placa} · ${v.tipo_veiculo} ${v.modelo}` + rotuloOperacoes(v.operacoes_aptas), transportador_id: v.transportador_id,
    }));
  },
  staleTime: 60_000,
};

export function nomePorId(lista: Opcao[] | undefined, id: string | null | undefined) {
  if (!id) return "—";
  return lista?.find((o) => o.id === id)?.nome ?? "—";
}

/** Gera um arquivo .xlsx a partir de linhas simples. */
export async function exportarExcel(linhas: Record<string, unknown>[], nome: string, aba: string) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(linhas);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, aba.slice(0, 31));
  XLSX.writeFile(wb, `${nome}.xlsx`);
}
