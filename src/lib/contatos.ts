import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Contato = Tables<"contatos">;

export async function buscarTodosContatos(): Promise<Contato[]> {
  const todos: Contato[] = [];
  const tam = 1000;
  for (let de = 0; ; de += tam) {
    const { data, error } = await supabase
      .from("contatos")
      .select("*")
      .eq("ativo", true)
      .order("nome")
      .range(de, de + tam - 1);
    if (error) throw error;
    todos.push(...data);
    if (data.length < tam) break;
  }
  return todos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
}

export const contatosQuery = queryOptions({
  queryKey: ["contatos"],
  queryFn: buscarTodosContatos,
  staleTime: 60_000,
});

export async function buscarPerfis(): Promise<Record<string, string>> {
  const { data } = await supabase.from("profiles").select("id, nome, email");
  const m: Record<string, string> = {};
  for (const p of data ?? []) m[p.id] = p.nome || p.email || "—";
  return m;
}

export const perfisQuery = queryOptions({ queryKey: ["perfis"], queryFn: buscarPerfis, staleTime: 300_000 });

export function isCelular(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent);
}

export function descricaoFiltro(uf: string | null, modais: string[], semModal: boolean): string {
  const m = [...modais, ...(semModal ? ["Sem modal"] : [])];
  const partes: string[] = [];
  if (m.length) partes.push(m.join(", "));
  if (uf) partes.push(`${m.length ? "em " : ""}${uf}`);
  return partes.join(" ");
}
