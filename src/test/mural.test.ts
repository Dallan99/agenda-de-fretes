import { beforeEach, describe, expect, it, vi } from "vitest";

const { from, query } = vi.hoisted(() => {
  const query = {
    select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
  };
  return { from: vi.fn(), query };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));

import { contatoMural, muralInternoQueryFor, rodapeContatoMural, TELEFONE_MURAL_INICIAL } from "@/lib/mural";

beforeEach(() => {
  vi.clearAllMocks();
  from.mockReturnValue(query);
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  query.range.mockResolvedValue({ data: [], error: null });
});

async function consultar(perfil: string) {
  const options = muralInternoQueryFor(perfil);
  const fn = options.queryFn;
  if (typeof fn !== "function") throw new Error("Consulta não configurada");
  return fn({ queryKey: options.queryKey, client: {} as never, signal: new AbortController().signal, meta: undefined });
}

describe("Mural interno", () => {
  it("consulta a view operacional sem depender de slug público", async () => {
    await consultar("operacional");
    expect(from).toHaveBeenCalledWith("fretes_operacional");
  });
  it("consulta a view financeira para administrador", async () => {
    await consultar("admin");
    expect(from).toHaveBeenCalledWith("fretes_financeiro");
  });
  it("lista apenas status disponivel", async () => {
    await consultar("admin");
    expect(query.eq).toHaveBeenCalledWith("status", "disponivel");
  });
  it("exclui os fretes arquivados", async () => {
    await consultar("admin");
    expect(query.eq).toHaveBeenCalledWith("arquivado", false);
  });
  it("busca todas as páginas, sem truncar em mil fretes", async () => {
    query.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => ({ id: String(i) })), error: null });
    query.range.mockResolvedValueOnce({ data: [{ id: "1000" }], error: null });
    expect(await consultar("admin")).toHaveLength(1001);
    expect(query.range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });
  it("não pede receita nem margem comercial", async () => {
    await consultar("admin");
    const campos = String(query.select.mock.calls[0]?.[0]).split(",");
    expect(campos).not.toContain("valor_cliente");
    expect(campos).not.toContain("margem");
  });
  it("preserva falhas de acesso em vez de tratá-las como lista vazia", async () => {
    const error = { code: "42501", message: "permission denied" };
    query.range.mockResolvedValueOnce({ data: null, error });
    await expect(consultar("admin")).rejects.toEqual(error);
  });
});

describe("Telefone do mural", () => {
  it("começa vazio", () => {
    expect(TELEFONE_MURAL_INICIAL).toBe("");
  });
  it("omite o contato quando vazio ou só com espaços", () => {
    expect(rodapeContatoMural("")).toBe("");
    expect(rodapeContatoMural("   ")).toBe("");
    expect(contatoMural("   ")).toBe("");
  });
  it("usa apenas o telefone informado explicitamente", () => {
    expect(rodapeContatoMural("  (11) 98888-7777 ")).toBe("\n\nContato: (11) 98888-7777");
  });
});