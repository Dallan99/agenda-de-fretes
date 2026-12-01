import { describe, expect, it } from "vitest";
import { aliquotaIcms, calcularIcms } from "@/lib/icms";

describe("cálculo de ICMS por UF", () => {
  it("calcula por dentro para BA", () => {
    expect(calcularIcms(6500, "BA")).toEqual({ aliquota: 7, icms: 489.25, totalComIcms: 6989.25 });
  });
  it("calcula por dentro para SP", () => {
    expect(calcularIcms(1000, "SP")).toEqual({ aliquota: 12, icms: 136.36, totalComIcms: 1136.36 });
  });
  it("retorna null para UF vazia ou desconhecida", () => {
    expect(aliquotaIcms("")).toBeNull();
    expect(aliquotaIcms("XX")).toBeNull();
  });
});
