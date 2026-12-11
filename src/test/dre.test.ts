import { describe, expect, it } from "vitest";
import { montarDre } from "@/lib/dre";
import type { Despesa } from "@/lib/viagens";

describe("montarDre", () => {
  it("considera a comissão confirmada e o valor editado", () => {
    const viagens = [{
      id: "viagem-1",
      valor_cliente: 6500,
      valor_transportador: 5000,
      destino_uf: "BA",
      status: "entregue",
      aliquota_imposto_pct: 0,
      valor_impostos: 0,
      comissao_status: "com_comissao" as const,
      comissao_mesa: 75,
    }];
    const despesas: Despesa[] = [{
      id: "despesa-1",
      viagem_id: "viagem-1",
      categoria: "pedagio",
      descricao: "Pedágio",
      valor: 250,
      data: "2026-12-01",
    }];

    expect(montarDre(viagens, despesas)).toEqual({
      receitaBruta: 6500,
      impostos: 0,
      aliquotaImpostoPct: 0,
      receitaLiquida: 6500,
      custoTransportador: 5000,
      despesasTotal: 250,
      despesasPorTipo: [{ tipo: "Pedágio", valor: 250 }],
      margemContribuicao: 1250,
      comissoes: 75,
      resultadoOperacional: 1175,
      margemPct: 18.08,
      qtdViagens: 1,
      viagensComissaoPendente: 0,
    });
  });

  it("não contabiliza comissão pendente nem valor legado sem confirmação", () => {
    const viagens = [
      { id: "ativa", valor_cliente: 1000, valor_transportador: 600, destino_uf: "XX", status: "entregue", comissao_status: "pendente" as const, comissao_mesa: 50, aliquota_imposto_pct: 0, valor_impostos: 0 },
      { id: "cancelada", valor_cliente: 900, valor_transportador: 700, destino_uf: "BA", status: "cancelada", comissao_status: "com_comissao" as const, comissao_mesa: 50, aliquota_imposto_pct: 0, valor_impostos: 0 },
    ];
    const despesas: Despesa[] = [
      { id: "d1", viagem_id: "ativa", categoria: "outros", descricao: "[Ajuda de custo] apoio", valor: 50, data: "2026-12-01" },
      { id: "d2", viagem_id: "cancelada", categoria: "pedagio", descricao: "Pedágio", valor: 200, data: "2026-12-01" },
    ];

    const resultado = montarDre(viagens, despesas);
    expect(resultado.receitaBruta).toBe(1000);
    expect(resultado.impostos).toBe(0);
    expect(resultado.comissoes).toBe(0);
    expect(resultado.despesasTotal).toBe(50);
    expect(resultado.despesasPorTipo).toEqual([{ tipo: "Ajuda de custo", valor: 50 }]);
    expect(resultado.qtdViagens).toBe(1);
    expect(resultado.viagensComissaoPendente).toBe(1);
    expect(resultado.resultadoOperacional).toBe(350);
  });

  it("não considera comissão quando a viagem foi classificada sem comissão", () => {
    const viagem = {
      id: "sem-comissao",
      valor_cliente: 1000,
      valor_transportador: 600,
      destino_uf: null,
      status: "finalizada",
      comissao_status: "sem_comissao" as const,
      comissao_mesa: 0,
      aliquota_imposto_pct: 0,
      valor_impostos: 0,
    };
    expect(montarDre([viagem], []).comissoes).toBe(0);
    expect(montarDre([viagem], []).viagensComissaoPendente).toBe(0);
  });

  it("retorna margem zero quando não há receita", () => {
    expect(montarDre([], []).margemPct).toBe(0);
  });
});
