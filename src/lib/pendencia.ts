import type { Tables } from "@/integrations/supabase/types";

export type FreteP = Tables<"fretes">;
export type Fechamento = Tables<"fretes_fechamentos">;
export const PERFIS = ["Carreta", "Truck", "Toco"] as const;
export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** "2026-11-13" -> Date local ao meio-dia (evita pulo de fuso). */
const paraData = (iso: string) => new Date(`${iso}T12:00:00`);
export const isoLocal = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hojeIso = () => isoLocal(new Date());
export function somarDias(iso: string, n: number) { const d = paraData(iso); d.setDate(d.getDate() + n); return isoLocal(d); }
export const diaSemana = (iso: string) => paraData(iso).getDay();
export const nomeDia = (iso: string) => DIAS_LONGOS[diaSemana(iso)]!;
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
export const ddmmaaaa = (iso: string) => `${ddmm(iso)}/${iso.slice(0, 4)}`;

export function diasDoPeriodo(inicio: string, fim: string): string[] {
  const dias: string[] = [];
  for (let d = inicio; d <= fim && dias.length < 62; d = somarDias(d, 1)) dias.push(d);
  return dias;
}

export type Ocorrencia = { chave: string; data: string; frete: FreteP; fechamento?: Fechamento };

/** SPOT aparece só na sua data; DIÁRIO aparece em todo dia do período (dias da semana ativos, até a data de término). */
export function gerarOcorrencias(fretes: FreteP[], fechamentos: Fechamento[], inicio: string, fim: string): Ocorrencia[] {
  const fech = new Map(fechamentos.map((f) => [`${f.frete_id}|${f.data}`, f]));
  const dias = diasDoPeriodo(inicio, fim);
  const out: Ocorrencia[] = [];
  for (const f of fretes) {
    if (f.status === "cancelado") continue;
    const datas = f.tipo_frete === "diario"
      ? dias.filter((d) => f.dias_semana.includes(diaSemana(d)) && (!f.data_fim || d <= f.data_fim) && (!f.data_carregamento || d >= f.data_carregamento))
      : f.data_carregamento && f.data_carregamento >= inicio && f.data_carregamento <= fim ? [f.data_carregamento] : [];
    for (const d of datas) out.push({ chave: `${f.id}|${d}`, data: d, frete: f, fechamento: fech.get(`${f.id}|${d}`) });
  }
  return out.sort((a, b) => a.data.localeCompare(b.data) || (a.frete.hora_carregamento ?? "").localeCompare(b.frete.hora_carregamento ?? "") || a.frete.codigo.localeCompare(b.frete.codigo));
}

export function resumo(ocs: Ocorrencia[]) {
  const confirmados = ocs.filter((o) => o.fechamento).length;
  return {
    total: ocs.length,
    aContratar: ocs.length - confirmados,
    pesados: ocs.filter((o) => (PERFIS as readonly string[]).includes(o.frete.tipo_veiculo)).length,
    confirmados,
  };
}

const brl = (v: number) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Texto para WhatsApp com os fretes ainda a contratar. */
export function textoResumo(ocs: Ocorrencia[]) {
  const abertas = ocs.filter((o) => !o.fechamento);
  if (!abertas.length) return "Nenhum frete a contratar no período.";
  const linhas = ["🔶 *CONEXVELO – FRETES A CONTRATAR* 🔶"];
  let dia = "";
  for (const o of abertas) {
    if (o.data !== dia) { dia = o.data; linhas.push("", `📅 *${ddmm(o.data)} – ${nomeDia(o.data)}*`); }
    linhas.push(`${o.frete.hora_carregamento?.slice(0, 5) ?? "--:--"} · ${o.frete.origem} ➜ ${o.frete.destino} · ${o.frete.tipo_veiculo} · *${brl(o.frete.valor_transportador)}*`);
  }
  return linhas.join("\n");
}

/** Converte "13/11/2026", "13/11" ou "2026-11-13" (ou número serial do Excel) em ISO. */
export function lerData(v: unknown, anoPadrao = new Date().getFullYear()): string | null {
  if (typeof v === "number") { const d = new Date(Math.round((v - 25569) * 86400000)); return d.toISOString().slice(0, 10); }
  const s = String(v ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (!m) return null;
  const ano = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : String(anoPadrao);
  return `${ano}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
}
export function lerValor(v: unknown): number {
  if (typeof v === "number") return v;
  const s = String(v ?? "").replace(/[R$\s]/g, "");
  return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0;
}
export function lerHora(v: unknown): string | null {
  if (typeof v === "number") { const min = Math.round(v * 1440); return `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`; }
  const m = String(v ?? "").trim().match(/^(\d{1,2})[:h](\d{2})/);
  return m ? `${m[1]!.padStart(2, "0")}:${m[2]}` : null;
}
