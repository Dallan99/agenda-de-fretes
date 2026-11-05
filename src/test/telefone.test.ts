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
