/**
 * Preferências guardadas neste navegador (não vão para o banco).
 * Quando houver tabela de configurações no banco, mover para lá.
 */
const CHAVE = "conexvelo:preferencias";

export type Preferencias = {
  telefoneMural: string;
  condicoesPagamentoPadrao: string;
};

const PADRAO: Preferencias = { telefoneMural: "", condicoesPagamentoPadrao: "" };

export function lerPreferencias(): Preferencias {
  try {
    const bruto = typeof window !== "undefined" ? window.localStorage.getItem(CHAVE) : null;
    return bruto ? { ...PADRAO, ...(JSON.parse(bruto) as Partial<Preferencias>) } : PADRAO;
  } catch {
    return PADRAO;
  }
}

export function salvarPreferencias(p: Preferencias) {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
