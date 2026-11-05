import { describe, expect, it } from "vitest";
import { detectarModais, formatarTelefone, interpretarModais, normalizarTelefone, ufDoTelefone } from "@/lib/telefone";

describe("telefone", () => {
  it("remove código de operadora", () => {
    expect(normalizarTelefone("021 (11) 98765-4321")).toBe("5511987654321");
  });
  it("aceita com e sem +55", () => {
    expect(normalizarTelefone("+55 11 98101-1299")).toBe("5511981011299");
    expect(normalizarTelefone("(11) 98101-1299")).toBe("5511981011299");
  });
  it("operadora com +55 e 55 repetido", () => {
    expect(normalizarTelefone("+55 (021 11) 98927-9882")).toBe("5511989279882");
    expect(normalizarTelefone("+555511944691004")).toBe("5511944691004");
    expect(normalizarTelefone("0211199540762 6")).toBe("5511995407626");
  });
  it("mantém número estrangeiro", () => {
    expect(normalizarTelefone("+353 87 984 9245")).toBe("353879849245");
    expect(formatarTelefone("353879849245")).toBe("+353879849245");
    expect(ufDoTelefone("353879849245")).toBeNull();
  });
  it("sem DDD é inválido", () => {
    expect(normalizarTelefone("98101-1299")).toBeNull();
  });
  it("formata", () => {
    expect(formatarTelefone("5511981011299")).toBe("(11) 98101-1299");
  });
  it("UF pelo DDD", () => {
    expect(ufDoTelefone("5531999990000")).toBe("MG");
  });
});

describe("modais pelo nome", () => {
  it("identifica palavras inteiras", () => {
    expect(detectarModais("TSP João Carreta MG")).toEqual(["Carreta"]);
    expect(detectarModais("Nilson TRUCK SP")).toEqual(["Truck"]);
    expect(detectarModais("Igor Fiorino")).toEqual(["Van/Utilitário"]);
    expect(detectarModais("Pedro Trucks")).toEqual(["Truck"]);
    expect(detectarModais("TSP TAC - Wilson HR - ZN")).toEqual(["Van/Utilitário"]);
  });
  it("não confunde partes de palavras", () => {
    expect(detectarModais("Jerdevan")).toEqual([]);
    expect(detectarModais("Ivan")).toEqual([]);
    expect(detectarModais("Bauru")).toEqual([]);
  });
  it("separa por vírgula", () => {
    expect(interpretarModais("carreta, Baú, 3/4")).toEqual(["Carreta", "3/4", "Baú"]);
  });
});
