import { describe, expect, it } from "vitest";
import { tipoDaDespesa } from "@/lib/viagens";

describe("tipoDaDespesa", () => {
  it("identifica tipos personalizados armazenados em outros pelo prefixo", () => {
    expect(tipoDaDespesa({ categoria: "outros", descricao: "[Combustível extra] abastecimento em Feira de Santana" })).toBe("Combustível extra");
    expect(tipoDaDespesa({ categoria: "outros", descricao: "[Impostos] taxa adicional" })).toBe("Impostos");
  });

  it("mantém o nome da categoria para despesas antigas sem prefixo", () => {
    expect(tipoDaDespesa({ categoria: "outros", descricao: "Despesa eventual" })).toBe("Outros");
    expect(tipoDaDespesa({ categoria: "pedagio", descricao: "Rodovia" })).toBe("Pedágio");
    expect(tipoDaDespesa({ categoria: "chapa", descricao: "Ajudante" })).toBe("Chapa");
  });
});
