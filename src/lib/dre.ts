import { calcularIcms, aliquotaIcms } from "@/lib/icms";
import { tipoDaDespesa, type Despesa } from "@/lib/viagens";

export type ViagemDre = {
  id: string;
  valor_cliente: number;
  valor_transportador: number;
  destino_uf: string | null;
  status: string;
};

export type DespesaPorTipo = { tipo: string; valor: number };

export type ResultadoDre = {
  receitaBruta: number;
  icms: number;
  receitaLiquida: number;
  custoTransportador: number;
  despesasTotal: number;
  despesasPorTipo: DespesaPorTipo[];
  margemContribuicao: number;
  comissoes: number;
  resultadoOperacional: number;
  margemPct: number;
  qtdViagens: number;
  viagensSemUf: number;
};

const arredondar = (valor: number) => Math.round((valor + Number.EPSILON) * 100) / 100;
const numero = (valor: number) => Number(valor) || 0;

export function montarDre(viagens: ViagemDre[], despesas: Despesa[]): ResultadoDre {
  const validas = viagens.filter((viagem) => viagem.status !== "cancelada");
  const ids = new Set(validas.map((viagem) => viagem.id));
  const porTipo = new Map<string, number>();
  let receitaBruta = 0;
  let icms = 0;
  let receitaLiquida = 0;
  let custoTransportador = 0;
  let viagensSemUf = 0;

  for (const viagem of validas) {
    const receita = numero(viagem.valor_cliente);
    const calculo = calcularIcms(receita, viagem.destino_uf);
    const temAliquota = aliquotaIcms(viagem.destino_uf) !== null;
    receitaLiquida += receita;
    receitaBruta += temAliquota ? calculo.totalComIcms : receita;
    icms += temAliquota ? calculo.icms : 0;
    custoTransportador += numero(viagem.valor_transportador);
    if (!viagem.destino_uf || !temAliquota) viagensSemUf += 1;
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
  icms = arredondar(icms);
  receitaLiquida = arredondar(receitaLiquida);
  custoTransportador = arredondar(custoTransportador);
  const margemContribuicao = arredondar(receitaLiquida - custoTransportador - despesasTotal);
  const comissoes = 0;
  const resultadoOperacional = arredondar(margemContribuicao - comissoes);
  const margemPct = receitaLiquida > 0 ? arredondar((resultadoOperacional / receitaLiquida) * 100) : 0;

  return {
    receitaBruta, icms, receitaLiquida, custoTransportador, despesasTotal, despesasPorTipo,
    margemContribuicao, comissoes, resultadoOperacional, margemPct,
    qtdViagens: validas.length, viagensSemUf,
  };
}
