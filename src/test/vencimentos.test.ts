import { describe, expect, it } from "vitest";
import { diasAte, situacaoValidade } from "@/lib/vencimentos";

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
