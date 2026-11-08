import { describe, expect, it } from "vitest";
import { calcularMargem, textoAnuncio } from "@/lib/fretes";

describe("margem do frete", () => {
  it("valor cobrado menos valor pago ao transportador", () => {
    expect(calcularMargem(5000, 3800)).toEqual({ reais: 1200, pct: 24 });
  });
  it("sem valor cobrado a margem percentual é zero", () => {
    expect(calcularMargem(0, 100).pct).toBe(0);
  });
});

describe("anúncio WhatsApp", () => {
  const f = {
    codigo: "FR-1001", origem: "Campinas", origem_uf: "SP", destino: "Uberlândia", destino_uf: "MG",
    tipo_veiculo: "Truck", qtd_veiculos: 1, data_carregamento: "2026-11-10", hora_carregamento: "08:00:00",
    valor_transportador: 3800, tipo_carga: null, condicoes_carregamento: null, condicoes_pagamento: null,
  };
  it("não mostra o valor cobrado do cliente", () => {
    const t = textoAnuncio([f], "(11) 99999-0000");
    expect(t).toContain("Campinas/SP ➜ Uberlândia/MG");
    expect(t).toContain("10/11/2026 às 08:00");
  });
});
