import { tipoDaDespesa, type Despesa } from "@/lib/viagens";

export type ViagemDre = {
  id: string;
  valor_cliente: number;
  valor_transportador: number;
  destino_uf: string | null;
  status: string;
  aliquota_imposto_pct?: number | null;
  valor_impostos?: number | null;
  comissao_mesa?: number | null;
  comissao_status?: "com_comissao" | "sem_comissao" | "pendente" | null;
};

export type DespesaPorTipo = { tipo: string; valor: number };

export type ResultadoDre = {
  receitaBruta: number;
  impostos: number;
  aliquotaImpostoPct: number;
  receitaLiquida: number;
  custoTransportador: number;
  despesasTotal: number;
  despesasPorTipo: DespesaPorTipo[];
  margemContribuicao: number;
  comissoes: number;
  resultadoOperacional: number;
  margemPct: number;
  qtdViagens: number;
  viagensComissaoPendente: number;
};

const arredondar = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100;
const numero = (valor: number) => Number(valor) || 0;

export function montarDre(viagens: ViagemDre[], despesas: Despesa[]): ResultadoDre {
  const validas = viagens.filter((viagem) => ["entregue", "finalizada"].includes(viagem.status));
  const ids = new Set(validas.map((viagem) => viagem.id));
  const porTipo = new Map<string, number>();
  let receitaBruta = 0;
  let impostos = 0;
  let custoTransportador = 0;
  let comissoes = 0;
  let viagensComissaoPendente = 0;

  for (const viagem of validas) {
    const receita = numero(viagem.valor_cliente);
    const aliquota = viagem.aliquota_imposto_pct == null ? 2 : numero(viagem.aliquota_imposto_pct);
    const imposto = viagem.valor_impostos == null
      ? arredondar(receita * aliquota / 100)
      : numero(viagem.valor_impostos);
    const comissaoStatus = viagem.comissao_status ?? "pendente";
    const comissao = comissaoStatus === "com_comissao" ? numero(viagem.comissao_mesa) : 0;
    receitaBruta += receita;
    impostos += imposto;
    custoTransportador += numero(viagem.valor_transportador);
    comissoes += comissao;
    if (comissaoStatus === "pendente") viagensComissaoPendente += 1;
  }

  for (const despesa of despesas) {
    if (!ids.has(despesa.viagem_id)) continue;
    const tipo = tipoDaDespesa(despesa);
    porTipo.set(tipo, (porTipo.get(tipo) ?? 0) + numero(despesa.valor));
  }

  const despesasPorTipo = [...porTipo.entries()]
    .map(([tipo, valor]) => ({ tipo, valor: arredondar(valor) }))
    .sort((a, b) => a.tipo.localeCompare(b.tipo, "pt-BR"));
  const despesasTotal = arredondar(despesasPorTipo.reduce((total, item) => total + item.valor, 0));
  receitaBruta = arredondar(receitaBruta);
  impostos = arredondar(impostos);
  custoTransportador = arredondar(custoTransportador);
  comissoes = arredondar(comissoes);
  const receitaLiquida = arredondar(receitaBruta - impostos);
  const margemContribuicao = arredondar(receitaLiquida - custoTransportador - despesasTotal);
  const resultadoOperacional = arredondar(margemContribuicao - comissoes);
  const margemPct = receitaBruta > 0 ? arredondar((resultadoOperacional / receitaBruta) * 100) : 0;
  const aliquotaImpostoPct = receitaBruta > 0 ? arredondar((impostos / receitaBruta) * 100) : 0;

  return {
    receitaBruta, impostos, aliquotaImpostoPct, receitaLiquida, custoTransportador, despesasTotal,
    despesasPorTipo, margemContribuicao, comissoes, resultadoOperacional, margemPct,
    qtdViagens: validas.length, viagensComissaoPendente,
  };
}
