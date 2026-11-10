/** Situação de um documento/CNH em relação à data de validade. */
export type SituacaoValidade = "vencido" | "vencendo" | "em_dia" | "sem_validade";

export const ROTULO_SITUACAO: Record<SituacaoValidade, string> = {
  vencido: "Vencido",
  vencendo: "Vence em 30 dias",
  em_dia: "Em dia",
  sem_validade: "Sem validade",
};

export const CLASSE_SITUACAO: Record<SituacaoValidade, string> = {
  vencido: "bg-destructive/10 text-destructive",
  vencendo: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  em_dia: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  sem_validade: "bg-muted text-muted-foreground",
};

const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Compara datas ISO (AAAA-MM-DD) no fuso local; "vencendo" = até `dias` dias à frente. */
export function situacaoValidade(validade: string | null | undefined, dias = 30, hoje = new Date()): SituacaoValidade {
  if (!validade) return "sem_validade";
  const v = validade.slice(0, 10);
  const h = isoLocal(hoje);
  if (v < h) return "vencido";
  const limite = new Date(hoje);
  limite.setDate(limite.getDate() + dias);
  return v <= isoLocal(limite) ? "vencendo" : "em_dia";
}

/** Dias até a validade (negativo = vencido há N dias). */
export function diasAte(validade: string, hoje = new Date()) {
  const [a, m, d] = validade.slice(0, 10).split("-").map(Number);
  const alvo = Date.UTC(a!, (m ?? 1) - 1, d ?? 1);
  const base = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  return Math.round((alvo - base) / 86400000);
}
