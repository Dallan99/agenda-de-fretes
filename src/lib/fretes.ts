import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Frete = Tables<"fretes">;
export type Cliente = Tables<"clientes">;

export const TIPOS_VEICULO = ["Fiorino", "VUC", "HR", "3/4", "Toco", "Truck", "Carreta", "Outros"] as const;

export const STATUS_FRETE = {
  disponivel: "Disponível",
  negociacao: "Em negociação",
  reservado: "Reservado",
  contratado: "Contratado",
  carregamento: "Em carregamento",
  transito: "Em trânsito",
  concluido: "Concluído",
  cancelado: "Cancelado",
} as const;
export type StatusFrete = keyof typeof STATUS_FRETE;

export const brl = (v: number | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function calcularMargem(valorCliente: number, valorTransportador: number) {
  const reais = Math.round((valorCliente - valorTransportador) * 100) / 100;
  const pct = valorCliente > 0 ? Math.round((reais / valorCliente) * 1000) / 10 : 0;
  return { reais, pct };
}

export function dataBR(d: string | null | undefined) {
  if (!d) return "";
  const [a, m, dia] = d.split("-");
  return `${dia}/${m}/${a}`;
}

export const horaBR = (h: string | null | undefined) => (h ? h.slice(0, 5) : "");

const local = (cidade: string, uf: string | null) => (uf ? `${cidade}/${uf}` : cidade);

type FreteAnuncio = Pick<
  Frete,
  | "codigo"
  | "origem"
  | "origem_uf"
  | "destino"
  | "destino_uf"
  | "tipo_veiculo"
  | "qtd_veiculos"
  | "data_carregamento"
  | "hora_carregamento"
  | "valor_transportador"
  | "tipo_carga"
  | "condicoes_carregamento"
  | "condicoes_pagamento"
>;

/** Bloco de texto de um frete, para WhatsApp (negrito com *). */
export function blocoFrete(f: FreteAnuncio): string {
  const linhas = [
    `📍 *${local(f.origem, f.origem_uf)} ➜ ${local(f.destino, f.destino_uf)}*`,
    `🚚 ${f.tipo_veiculo}${f.qtd_veiculos > 1 ? ` (${f.qtd_veiculos} veículos)` : ""}`,
    `💰 *${brl(f.valor_transportador)}*`,
  ];
  if (f.data_carregamento)
    linhas.push(`📅 ${dataBR(f.data_carregamento)}${f.hora_carregamento ? ` às ${horaBR(f.hora_carregamento)}` : ""}`);
  if (f.tipo_carga) linhas.push(`📦 ${f.tipo_carga}`);
  if (f.condicoes_carregamento) linhas.push(`🏗️ ${f.condicoes_carregamento}`);
  if (f.condicoes_pagamento) linhas.push(`💳 ${f.condicoes_pagamento}`);
  linhas.push(`Cód.: ${f.codigo}`);
  return linhas.join("\n");
}

export function textoAnuncio(fretes: FreteAnuncio[], telefone: string, link?: string): string {
  const cab = fretes.length > 1 ? "🔶 *CONEXVELO – FRETES DISPONÍVEIS* 🔶" : "🔶 *CONEXVELO – FRETE DISPONÍVEL* 🔶";
  const corpo = fretes.map(blocoFrete).join("\n\n— — —\n\n");
  const rod = [telefone && `📞 Interessados: ${telefone}`, link && `🔗 ${link}`].filter(Boolean).join("\n");
  return [cab, corpo, rod].filter(Boolean).join("\n\n");
}

export function fretesQueryFor(perfil: string) {
  const fonte = perfil === "operacional" ? "fretes_operacional" : "fretes_financeiro";
  return queryOptions({
    queryKey: ["fretes", perfil],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from(fonte).select("*").order("criado_em", { ascending: false }).limit(5000);
      if (error) throw error;
      return (data ?? []) as (Frete & { tem_viagem: boolean })[];
    },
    staleTime: 30_000,
  });
}

export const fretesQuery = fretesQueryFor("admin");

export const clientesQuery = queryOptions({
  queryKey: ["clientes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("clientes").select("*").order("razao_social").limit(5000);
    if (error) throw error;
    return data;
  },
  staleTime: 60_000,
});

export function nomeCliente(c: Cliente | undefined) {
  return c ? c.nome_fantasia || c.razao_social : "—";
}
