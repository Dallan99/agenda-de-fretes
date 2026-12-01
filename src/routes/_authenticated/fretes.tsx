import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Download, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";
import { clientesQuery, nomeCliente } from "@/lib/fretes";
import { supabase } from "@/integrations/supabase/client";
import { useFretes, useFecharFrete } from "@/hooks/useFretes";
import { ResumoCards } from "@/components/pendencia/ResumoCards";
import { Filtros, type FiltrosPendencia } from "@/components/pendencia/Filtros";
import { TabelaFretes } from "@/components/pendencia/TabelaFretes";
import { ModalFecharFrete } from "@/components/pendencia/ModalFecharFrete";
import { FormFrete } from "@/components/pendencia/FormFrete";
import { ImportarFretes } from "@/components/pendencia/ImportarFretes";
import { ddmm, ddmmaaaa, diasDoPeriodo, hojeIso, nomeDia, resumo, somarDias, textoResumo, type FreteP, type Ocorrencia } from "@/lib/pendencia";
import { semAcento } from "@/lib/telefone";
import { gerarOcorrencias } from "@/lib/pendencia";
import { ArquivarVencidosEmLote } from "@/components/ArquivamentoFretes";

export const Route = createFileRoute("/_authenticated/fretes")({
  head: () => ({ meta: [{ title: "Pendência de Contratação – ConexVelo ONE" }, { name: "description", content: "Fretes oferecidos à ConexVelo por data, para fechar a contratação." }] }),
  component: Pendencia,
});

function Pendencia() {
  const h = hojeIso();
  const [f, setF] = useState<FiltrosPendencia>({ inicio: h, fim: somarDias(h, 2), status: "todos", perfil: "", tipo: "", origem: "", destino: "", lt: "", cliente_id: "" });
  const set = (p: Partial<FiltrosPendencia>) => setF((v) => ({ ...v, ...p }));
  const { ocorrencias, carregando, erro } = useFretes(f.inicio, f.fim);
  const { fechar, reabrir } = useFecharFrete();
  const { perfil } = useAuth();
  const [mostrarArquivados, setMostrarArquivados] = useState(false);
  const podeArquivar = ["master", "admin", "diretoria"].includes(perfil);
  const fonteArquivados = perfil === "operacional" ? "fretes_arquivados_operacional" : "fretes_arquivados_financeiro";
  const arquivados = useQuery({
    queryKey: ["fretes-arquivados", perfil],
    enabled: mostrarArquivados,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from(fonteArquivados).select("*").order("data_carregamento", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const fechamentosArquivados = useQuery({
    queryKey: ["fechamentos-arquivados", f.inicio, f.fim],
    enabled: mostrarArquivados,
    queryFn: async () => {
      const { data, error } = await supabase.from("fretes_fechamentos").select("*").gte("data", f.inicio).lte("data", f.fim);
      if (error) throw error;
      return data ?? [];
    },
  });
  const ocorrenciasTela = mostrarArquivados
    ? arquivados.data && fechamentosArquivados.data
      ? gerarOcorrencias(arquivados.data as FreteP[], fechamentosArquivados.data, f.inicio, f.fim)
      : []
    : ocorrencias;
  const podeVerReceita = perfil !== "operacional";
  const { data: clientes = [] } = useQuery(clientesQuery);
  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const qc = useQueryClient();
  const podeEditar = ["admin", "operacional"].includes(perfil);
  const [fechando, setFechando] = useState<Ocorrencia | null>(null);
  const [editando, setEditando] = useState<FreteP | "novo" | null>(null);
  const [importando, setImportando] = useState(false);

  const lista = useMemo(() => {
    const has = (a: string, b: string) => !b || semAcento(a).includes(semAcento(b));
    return ocorrenciasTela.filter((o) =>
      (f.status === "todos" || (f.status === "confirmados") === !!o.fechamento) &&
      (!f.perfil || o.frete.tipo_veiculo === f.perfil) && (!f.tipo || o.frete.tipo_frete === f.tipo) &&
      (!f.cliente_id || o.frete.cliente_id === f.cliente_id) &&
      has(o.frete.origem, f.origem) && has(o.frete.destino, f.destino) && has(o.frete.codigo, f.lt));
  }, [ocorrenciasTela, f]);
  const dias = diasDoPeriodo(f.inicio, f.fim);
  const r = resumo(lista);
  const fretesVencidosVisiveis = [...new Map(lista.filter((o) => !o.fechamento && o.data < h && !mostrarArquivados).map((o) => [o.frete.id, o.frete])).values()];

  async function excluir(o: Ocorrencia) {
    if (!confirm(`Excluir o frete ${o.frete.codigo}${o.frete.tipo_frete === "diario" ? " (todos os dias)" : ""}?`)) return;
    const { error } = await supabase.from("fretes").update({ status: "cancelado" }).eq("id", o.frete.id);
    if (error) return toast.error(error.message);
    toast.success("Frete excluído.");
    qc.invalidateQueries({ queryKey: ["fretes"] });
  }
  function exportar() {
    const linhas = [["Data", "Dia", "Hora", "LT", "Cliente", "Origem", "UF destino", "Destino", "Perfil", "Motorista", "Frete", "Tipo"],
      ...lista.map((o) => [ddmmaaaa(o.data), nomeDia(o.data), o.frete.hora_carregamento?.slice(0, 5) ?? "", o.frete.codigo,
        nomeCliente(o.frete.cliente_id ? clientesPorId.get(o.frete.cliente_id) : undefined), o.frete.origem, o.frete.destino_uf ?? "", o.frete.destino,
        o.frete.tipo_veiculo, o.fechamento?.motorista ?? "A contratar", String(o.frete.valor_transportador).replace(".", ","), o.frete.tipo_frete === "diario" ? "Diário" : "Spot"])];
    const csv = "\ufeff" + linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `pendencia-${f.inicio}-a-${f.fim}.csv`;
    a.click();
  }

  return (
    <main className="space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
        <Logo largura="w-[170px]" className="hidden sm:flex" />
        <div className="min-w-0 sm:border-l sm:pl-4">
          <h1 className="font-display text-2xl font-bold text-primary dark:text-brand md:text-3xl">Pendência de Contratação</h1>
          <p className="text-muted-foreground">Período: {ddmm(f.inicio)} a {ddmmaaaa(f.fim)}</p>
        </div>
        <div className="flex flex-1 flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(textoResumo(lista)).then(() => toast.success("Resumo copiado."))}><Copy className="h-4 w-4" /> Copiar resumo</Button>
          <select aria-label="Exibir fretes" className="h-9 rounded-md border bg-background px-3 text-sm" value={mostrarArquivados ? "arquivados" : "ativos"} onChange={(e) => setMostrarArquivados(e.target.value === "arquivados")}><option value="ativos">Fretes ativos</option><option value="arquivados">Arquivados</option></select>
          {!mostrarArquivados && <ArquivarVencidosEmLote fretes={fretesVencidosVisiveis as any[]} permitido={podeArquivar} onConcluido={() => { qc.invalidateQueries({ queryKey: ["fretes"] }); qc.invalidateQueries({ queryKey: ["fretes-arquivados"] }); }} />}
          <Button variant="outline" size="sm" onClick={exportar}><Download className="h-4 w-4" /> Exportar</Button>
          {podeEditar && <>
            <Button variant="outline" size="sm" onClick={() => setImportando(true)}><Upload className="h-4 w-4" /> Importar</Button>
            <Button variant="action" size="sm" onClick={() => setEditando("novo")}><Plus className="h-4 w-4" /> Novo frete</Button>
          </>}
        </div>
      </header>
      {!mostrarArquivados && <ResumoCards r={r} />}
      <Filtros f={f} set={set} clientes={clientes} />
      {(erro || (mostrarArquivados && (arquivados.isError || fechamentosArquivados.isError))) ? <p className="rounded-xl border p-6 text-center text-destructive">Não foi possível carregar os fretes.</p>
        : (carregando || (mostrarArquivados && (arquivados.isLoading || fechamentosArquivados.isLoading))) ? <p className="rounded-xl border p-6 text-center text-muted-foreground">Carregando…</p>
        : <TabelaFretes dias={dias} ocorrencias={lista} podeEditar={podeEditar && !mostrarArquivados} podeArquivar={podeArquivar} arquivados={mostrarArquivados} onArquivamentoConcluido={() => { qc.invalidateQueries({ queryKey: ["fretes"] }); qc.invalidateQueries({ queryKey: ["fretes-arquivados"] }); }} clientes={clientes} podeVerReceita={podeVerReceita} onFechar={setFechando}
            onReabrir={(o) => confirm(`Reabrir o frete ${o.frete.codigo} de ${ddmm(o.data)}? A viagem criada será cancelada.`) && reabrir(o)}
            onEditar={(o) => setEditando(o.frete)} onExcluir={excluir} />}
      {fechando && <ModalFecharFrete o={fechando} onConfirmar={(d) => fechar(fechando, d)} onFechar={() => setFechando(null)} />}
      {editando && <FormFrete frete={editando === "novo" ? undefined : editando} onFechar={() => setEditando(null)} />}
      {importando && <ImportarFretes onFechar={() => setImportando(false)} />}
    </main>
  );
}
