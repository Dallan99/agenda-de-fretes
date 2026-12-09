import { describe, expect, it } from "vitest";
import { detectarModais, interpretarModais, normalizarModais } from "@/lib/telefone";

describe("modalidades de contatos", () => {
  it("mantém Truck e Carreta selecionados no mesmo contato", () => {
    expect(normalizarModais(["Truck", "Carreta"])).toEqual(["Truck", "Carreta"]);
  });

  it("reconhece HR como modalidade própria", () => {
    expect(interpretarModais("HR")).toContain("HR");
    expect(detectarModais("Hyundai HR")).toContain("HR");
  });

  it("edita modalidades sem perder as anteriores ao normalizar texto legado", () => {
    expect(normalizarModais("Truck, Carreta; HR")).toEqual(["Carreta", "Truck", "HR"]);
    expect(normalizarModais(["Truck", "Carreta", "HR"])).toEqual(["Truck", "Carreta", "HR"]);
  });

  it("permite filtrar por qualquer modalidade do mesmo contato", () => {
    const contato = { modais: normalizarModais(["Truck", "Carreta"]) };
    expect(contato.modais.some((modal) => ["Carreta"].includes(modal))).toBe(true);
    expect(contato.modais.some((modal) => ["Truck"].includes(modal))).toBe(true);
  });
});
