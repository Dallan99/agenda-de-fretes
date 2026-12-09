import { describe, expect, it } from "vitest";
import { diasAte, situacaoValidade } from "@/lib/vencimentos";
import { somarDias, calcularResultado, vencida } from "@/lib/viagens";

const hoje = new Date(2026, 10, 10); // 10/11/2026

describe("situação de validade", () => {
  it("classifica vencido, vencendo, em dia e sem validade", () => {
    expect(situacaoValidade("2026-11-09", 30, hoje)).toBe("vencido");
    expect(situacaoValidade("2026-11-10", 30, hoje)).toBe("vencendo");
    expect(situacaoValidade("2026-12-10", 30, hoje)).toBe("vencendo");
    expect(situacaoValidade("2026-12-11", 30, hoje)).toBe("em_dia");
    expect(situacaoValidade(null, 30, hoje)).toBe("sem_validade");
  });

  it("conta os dias até a validade", () => {
    expect(diasAte("2026-11-15", hoje)).toBe(5);
    expect(diasAte("2026-11-08", hoje)).toBe(-2);
  });
});

describe("prazos financeiros congelados", () => {
  it("calcula o vencimento a partir da data efetiva de faturamento", () => {
    expect(somarDias("2026-12-10", 30)).toBe("2027-01-09");
  });

  it("permite prazo zero e mantém a data-base", () => {
    expect(somarDias("2026-12-10", 0)).toBe("2026-12-10");
  });

  it("identifica vencimentos passados sem marcar datas futuras", () => {
    expect(vencida("2026-01-01")).toBe(true);
    expect(vencida("2099-01-01")).toBe(false);
  });

  it("calcula resultado e margem da viagem", () => {
    expect(calcularResultado(6500, 5000, 250)).toEqual({
      receita: 6500, custo: 5000, despesas: 250, resultado: 1250, margemPct: 19.2,
    });
  });
});
