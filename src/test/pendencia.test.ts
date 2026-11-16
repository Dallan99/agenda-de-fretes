import { describe, expect, it } from "vitest";
import { gerarOcorrencias, lerData, lerValor, type FreteP, type Fechamento } from "@/lib/pendencia";

const base = { id: "a", codigo: "LT1", status: "disponivel", tipo_veiculo: "Carreta", hora_carregamento: "12:00:00", dias_semana: [0,1,2,3,4,5,6], data_fim: null, data_carregamento: "2026-11-13", tipo_frete: "spot", origem: "A", destino: "B", valor_transportador: 1350 } as unknown as FreteP;

describe("pendência de contratação", () => {
  it("spot aparece só na sua data", () => {
    expect(gerarOcorrencias([base], [], "2026-11-13", "2026-11-15").map((o) => o.data)).toEqual(["2026-11-13"]);
  });
  it("diário aparece em todos os dias do período", () => {
    const d = { ...base, tipo_frete: "diario" } as FreteP;
    expect(gerarOcorrencias([d], [], "2026-11-13", "2026-11-15")).toHaveLength(3);
  });
  it("diário respeita dias da semana e data de término", () => {
    const d = { ...base, tipo_frete: "diario", dias_semana: [1,2,3,4,5,6], data_fim: "2026-11-16" } as FreteP;
    expect(gerarOcorrencias([d], [], "2026-11-13", "2026-11-20").map((o) => o.data)).toEqual(["2026-11-13", "2026-11-14", "2026-11-16"]);
  });
  it("fechar o dia 13 não fecha o dia 14", () => {
    const d = { ...base, tipo_frete: "diario" } as FreteP;
    const f = { frete_id: "a", data: "2026-11-13" } as Fechamento;
    const ocs = gerarOcorrencias([d], [f], "2026-11-13", "2026-11-14");
    expect(ocs.map((o) => !!o.fechamento)).toEqual([true, false]);
  });
  it("lê data e valor brasileiros", () => {
    expect(lerData("13/11/2026")).toBe("2026-11-13");
    expect(lerValor("R$ 1.577,17")).toBe(1577.17);
  });
});
