import { describe, expect, it } from "vitest";
import { agruparResultado, atrasada, calcularResultado, PROXIMOS_STATUS, somarDias } from "@/lib/viagens";

describe("resultado da viagem", () => {
  it("desconta transportador e despesas da receita", () => {
    expect(calcularResultado(1000, 700, 50)).toEqual({ receita: 1000, custo: 700, despesas: 50, resultado: 250, margemPct: 25 });
  });

  it("margem é zero quando não há receita", () => {
    expect(calcularResultado(0, 100, 0).margemPct).toBe(0);
  });

  it("agrupa por chave e ordena pelo maior resultado", () => {
    const viagens = [
      { id: "a", valor_cliente: 1000, valor_transportador: 800, rota: "SP→RJ" },
      { id: "b", valor_cliente: 500, valor_transportador: 300, rota: "SP→RJ" },
      { id: "c", valor_cliente: 2000, valor_transportador: 1000, rota: "SP→MG" },
    ];
    const despesas = new Map([["a", 100]]);
    const grupos = agruparResultado(viagens, despesas, (v) => v.rota);
    expect(grupos.map((g) => g.nome)).toEqual(["SP→MG", "SP→RJ"]);
    expect(grupos[1]).toMatchObject({ viagens: 2, receita: 1500, custo: 1100, despesas: 100, resultado: 300 });
  });
});

describe("regras de viagem", () => {
  it("viagem finalizada ou cancelada não muda mais de status", () => {
    expect(PROXIMOS_STATUS.finalizada).toEqual([]);
    expect(PROXIMOS_STATUS.cancelada).toEqual([]);
  });

  it("só fica atrasada se estiver em andamento e passou da previsão", () => {
    const ontem = new Date(Date.now() - 86400000).toISOString();
    expect(atrasada({ status: "transito", previsao_chegada: ontem })).toBe(true);
    expect(atrasada({ status: "entregue", previsao_chegada: ontem })).toBe(false);
    expect(atrasada({ status: "transito", previsao_chegada: null })).toBe(false);
  });

  it("soma dias para calcular vencimento", () => {
    expect(somarDias("2026-01-30", 30)).toBe("2026-03-01");
  });
});

import { normalizarOperacoes } from "@/components/OperacoesAptas";

describe("operações aptas", () => {
  it("remove vazios e repetidos, mantendo a primeira grafia", () => {
    expect(normalizarOperacoes(["Mercado Livre", " shopee ", "", "Shopee", "Amazon"])).toEqual(["Mercado Livre", "shopee", "Amazon"]);
    expect(normalizarOperacoes(null)).toEqual([]);
  });
});

import { personalizar } from "@/components/EnvioEmLote";

describe("mensagem em lote", () => {
  it("troca {nome} pelo primeiro nome", () => {
    expect(personalizar("Olá {nome}, temos frete!", "ANTONIO POLETE")).toBe("Olá Antonio, temos frete!");
    expect(personalizar("Sem nome", "Ali")).toBe("Sem nome");
  });
});
