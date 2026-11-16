import { useEffect } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { gerarOcorrencias, type Ocorrencia } from "@/lib/pendencia";
import { useAuth } from "@/lib/auth";

export const fretesPendenciaQuery = queryOptions({
  queryKey: ["fretes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("fretes").select("*").order("criado_em", { ascending: false }).limit(5000);
    if (error) throw error;
    return data;
  },
});
const fechamentosQuery = (inicio: string, fim: string) => queryOptions({
  queryKey: ["fechamentos", inicio, fim],
  queryFn: async () => {
    const { data, error } = await supabase.from("fretes_fechamentos").select("*").gte("data", inicio).lte("data", fim);
    if (error) throw error;
    return data;
  },
});

/** Fretes + fechamentos do período, com atualização em tempo real. */
export function useFretes(inicio: string, fim: string) {
  const qc = useQueryClient();
  const fretes = useQuery(fretesPendenciaQuery);
  const fech = useQuery(fechamentosQuery(inicio, fim));
  useEffect(() => {
    const canal = supabase.channel("pendencia")
      .on("postgres_changes", { event: "*", schema: "public", table: "fretes_fechamentos" }, () => qc.invalidateQueries({ queryKey: ["fechamentos"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "fretes" }, () => qc.invalidateQueries({ queryKey: ["fretes"] }))
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, [qc]);
  const ocorrencias = fretes.data && fech.data ? gerarOcorrencias(fretes.data, fech.data, inicio, fim) : [];
  return { ocorrencias, carregando: fretes.isLoading || fech.isLoading, erro: fretes.error ?? fech.error };
}

export type DadosFechamento = { motorista: string; placa: string; telefone: string; observacao: string };

export function useFecharFrete() {
  const qc = useQueryClient();
  const { nome, session } = useAuth();
  const atualizar = () => { qc.invalidateQueries({ queryKey: ["fechamentos"] }); qc.invalidateQueries({ queryKey: ["viagens"] }); qc.invalidateQueries({ queryKey: ["fretes"] }); };

  async function fechar(o: Ocorrencia, d: DadosFechamento): Promise<boolean> {
    const f = o.frete;
    const { data: fe, error } = await supabase.from("fretes_fechamentos").insert({
      frete_id: f.id, data: o.data, motorista: d.motorista.trim(), placa: d.placa.trim() || null,
      telefone: d.telefone.replace(/\D/g, "") || null, observacao: d.observacao.trim() || null,
      fechado_por: session?.user.id, fechado_por_nome: nome,
    }).select("id").single();
    if (error) {
      if (error.code === "23505") {
        const { data: ja } = await supabase.from("fretes_fechamentos").select("fechado_por_nome").eq("frete_id", f.id).eq("data", o.data).maybeSingle();
        toast.error(`Este frete já foi fechado por ${ja?.fechado_por_nome ?? "outro usuário"}.`);
        atualizar();
      } else toast.error(error.message);
      return false;
    }
    // Cria a viagem do dia já contratada.
    const hora = f.hora_carregamento?.slice(0, 5) ?? "08:00";
    const obs = [`Motorista: ${d.motorista.trim()}`, d.placa && `Placa: ${d.placa.trim()}`, d.telefone && `Tel.: ${d.telefone}`, d.observacao.trim()].filter(Boolean).join(" · ");
    const { data: vg, error: ev } = await supabase.from("viagens").insert({
      frete_id: f.id, origem: f.origem, destino: f.destino, status: "aguardando_carregamento",
      programado_para: new Date(`${o.data}T${hora}:00-03:00`).toISOString(), observacoes: obs,
    }).select("id").single();
    if (ev) toast.warning(`Frete fechado, mas a viagem não foi criada: ${ev.message}`);
    else await supabase.from("fretes_fechamentos").update({ viagem_id: vg.id }).eq("id", fe.id);
    toast.success("Frete fechado.");
    atualizar();
    return true;
  }

  async function reabrir(o: Ocorrencia) {
    if (!o.fechamento) return;
    const { error } = await supabase.from("fretes_fechamentos").delete().eq("id", o.fechamento.id);
    if (error) return toast.error(error.message);
    if (o.fechamento.viagem_id) {
      const { error: ev } = await supabase.from("viagens").update({ status: "cancelada" }).eq("id", o.fechamento.viagem_id);
      if (ev) toast.warning("Frete reaberto, mas confira a viagem criada no fechamento.");
    }
    toast.success("Frete reaberto.");
    atualizar();
  }
  return { fechar, reabrir };
}
