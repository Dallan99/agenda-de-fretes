import { describe, expect, it } from "vitest";
import { montarDre } from "@/lib/dre";
import type { Despesa } from "@/lib/viagens";

describe("montarDre", () => {
  it("calcula receita, ICMS, despesas e resultado para uma viagem da BA", () => {
    const viagens = [{
      id: "viagem-1",
      valor_cliente: 6500,
      valor_transportador: 5000,
      destino_uf: "BA",
      status: "entregue",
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
      receitaBruta: 6989.25,
      icms: 489.25,
      receitaLiquida: 6500,
      custoTransportador: 5000,
      despesasTotal: 250,
      despesasPorTipo: [{ tipo: "Pedágio", valor: 250 }],
      margemContribuicao: 1250,
      comissoes: 0,
      resultadoOperacional: 1250,
      margemPct: 19.23,
      qtdViagens: 1,
      viagensSemUf: 0,
    });
  });

  it("ignora viagens canceladas e suas despesas, e usa receita sem ICMS para UF sem alíquota", () => {
    const viagens = [
      { id: "ativa", valor_cliente: 1000, valor_transportador: 600, destino_uf: "XX", status: "entregue" },
      { id: "cancelada", valor_cliente: 900, valor_transportador: 700, destino_uf: "BA", status: "cancelada" },
    ];
    const despesas: Despesa[] = [
      { id: "d1", viagem_id: "ativa", categoria: "outros", descricao: "[Ajuda de custo] apoio", valor: 50, data: "2026-12-01" },
      { id: "d2", viagem_id: "cancelada", categoria: "pedagio", descricao: "Pedágio", valor: 200, data: "2026-12-01" },
    ];

    const resultado = montarDre(viagens, despesas);
    expect(resultado.receitaBruta).toBe(1000);
    expect(resultado.icms).toBe(0);
    expect(resultado.despesasTotal).toBe(50);
    expect(resultado.despesasPorTipo).toEqual([{ tipo: "Ajuda de custo", valor: 50 }]);
    expect(resultado.qtdViagens).toBe(1);
    expect(resultado.viagensSemUf).toBe(1);
    expect(resultado.resultadoOperacional).toBe(350);
  });

  it("retorna margem zero quando não há receita", () => {
    expect(montarDre([], []).margemPct).toBe(0);
  });
});
