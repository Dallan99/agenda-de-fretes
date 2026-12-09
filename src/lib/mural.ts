import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Frete } from "@/lib/fretes";

export const TELEFONE_MURAL_INICIAL = "";
export const contatoMural = (telefone: string) => telefone.trim();
export const rodapeContatoMural = (telefone: string) => {
  const contato = contatoMural(telefone);
  return contato ? `\n\nContato: ${contato}` : "";
};

export function muralInternoQueryFor(perfil: string) {
  const fonte = perfil === "operacional" ? "fretes_operacional" : "fretes_financeiro";
  return queryOptions({
    queryKey: ["fretes", "mural-interno", perfil],
    queryFn: async () => {
      const todos: (Frete & { tem_viagem: boolean })[] = [];
      const tamanho = 1000;
      for (let inicio = 0; ; inicio += tamanho) {
        const { data, error } = await supabase.from(fonte)
          .select("id,codigo,origem,origem_uf,destino,destino_uf,tipo_veiculo,qtd_veiculos,valor_transportador,data_carregamento,hora_carregamento,condicoes_carregamento,condicoes_pagamento,status,arquivado,tem_viagem")
          .eq("status", "disponivel")
          .eq("arquivado", false)
          .order("criado_em", { ascending: false })
          .order("id", { ascending: true })
          .range(inicio, inicio + tamanho - 1);
        if (error) throw error;
        const pagina = (data ?? []) as unknown as (Frete & { tem_viagem: boolean })[];
        todos.push(...pagina);
        if (pagina.length < tamanho) return todos;
      }
    },
    staleTime: 30_000,
  });
}
