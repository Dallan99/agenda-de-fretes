import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, FileUp, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CabecalhoPagina, EstadoVazio, Indicador, selectClasse } from "@/components/fase4";
import { abrirArquivo } from "@/components/ContasDialogs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { dataBR } from "@/lib/fretes";
import { semAcento } from "@/lib/telefone";
import { baixarExcelRelatorio } from "@/lib/relatorios";
import { CLASSE_SITUACAO, diasAte, ROTULO_SITUACAO, situacaoValidade, type SituacaoValidade } from "@/lib/vencimentos";

export const Route = createFileRoute("/_authenticated/documentos")({
  head: () => ({ meta: [{ title: "Documentos – ConexVelo ONE" }, { name: "description", content: "Documentos da operação e alertas de vencimento." }] }),
  component: Documentos,
});

type Tipo = "transportador" | "motorista" | "veiculo" | "viagem" | "cnh";
const TIPOS: Record<Tipo, string> = { transportador: "Transportador", motorista: "Motorista", veiculo: "Veículo", viagem: "Viagem", cnh: "CNH" };

type Linha = {
  chave: string;
  nome: string;
  tipo: Tipo;
  dono: string;
  validade: string | null;
  situacao: SituacaoValidade;
  caminho: string | null;
  enviadoEm: string | null;
};

function Documentos() {
  const { perfil } = useAuth();
  const podeAnexar = ["master", "admin", "operacional", "comercial"].includes(perfil);
  const docs = useQuery({
    queryKey: ["documentos-central"],
    queryFn: async () => {
      const { data, error } = await supabase.from("documentos").select("*").order("criado_em", { ascending: false }).limit(5000);
      if (error) throw error;
      return data;
    },
  });
  const transportadores = useQuery({
    queryKey: ["doc-transportadores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("transportadores").select("id,razao_social,nome_fantasia").order("razao_social");
      if (error) throw error;
      return data;
    },
  });
  const motoristas = useQuery({
    queryKey: ["doc-motoristas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("motoristas").select("id,nome,cnh,categoria_cnh,validade_cnh,status").order("nome");
      if (error) throw error;
      return data;
    },
  });
  const veiculos = useQuery({
    queryKey: ["doc-veiculos"],
    queryFn: async () => {
      const { data, error } = await supabase.from("veiculos").select("id,placa,modelo").order("placa");
      if (error) throw error;
      return data;
    },
  });

  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<"todos" | Tipo>("todos");
  const [situacao, setSituacao] = useState<"alertas" | "todos" | SituacaoValidade>("alertas");
  const [anexando, setAnexando] = useState(false);

  const linhas = useMemo<Linha[]>(() => {
    const nomeT = new Map((transportadores.data ?? []).map((t) => [t.id, t.nome_fantasia || t.razao_social]));
    const nomeM = new Map((motoristas.data ?? []).map((m) => [m.id, m.nome]));
    const nomeV = new Map((veiculos.data ?? []).map((v) => [v.id, `${v.placa} · ${v.modelo}`]));
    const dono = (t: string, id: string) =>
      (t === "transportador" ? nomeT.get(id) : t === "motorista" ? nomeM.get(id) : t === "veiculo" ? nomeV.get(id) : t === "viagem" ? "Viagem" : undefined) ?? "—";
    const arquivos: Linha[] = (docs.data ?? []).map((d) => ({
      chave: d.id, nome: d.nome, tipo: (d.entidade_tipo as Tipo) ?? "transportador", dono: dono(d.entidade_tipo, d.entidade_id),
      validade: d.validade, situacao: situacaoValidade(d.validade), caminho: d.storage_path, enviadoEm: d.criado_em,
    }));
    // A CNH fica no cadastro do motorista; entra aqui para centralizar os vencimentos.
    const cnhs: Linha[] = (motoristas.data ?? []).filter((m) => m.status !== "inativo").map((m) => ({
      chave: "cnh-" + m.id, nome: `CNH ${m.cnh} (cat. ${m.categoria_cnh})`, tipo: "cnh", dono: m.nome,
      validade: m.validade_cnh, situacao: situacaoValidade(m.validade_cnh), caminho: null, enviadoEm: null,
    }));
    return [...arquivos, ...cnhs];
  }, [docs.data, transportadores.data, motoristas.data, veiculos.data]);

  const filtradas = useMemo(() => {
    const q = semAcento(busca.trim());
    return linhas
      .filter((l) => (tipo === "todos" || l.tipo === tipo)
        && (situacao === "todos" || (situacao === "alertas" ? ["vencido", "vencendo"].includes(l.situacao) : l.situacao === situacao))
        && (!q || semAcento(`${l.nome} ${l.dono}`).includes(q)))
      .sort((a, b) => (a.validade ?? "9999").localeCompare(b.validade ?? "9999"));
  }, [linhas, busca, tipo, situacao]);

  const vencidos = linhas.filter((l) => l.situacao === "vencido").length;
  const vencendo = linhas.filter((l) => l.situacao === "vencendo").length;
  const carregando = docs.isLoading || motoristas.isLoading;

  function exportar() {
    baixarExcelRelatorio({
      titulo: "Documentos e vencimentos",
      colunas: [{ titulo: "Documento" }, { titulo: "Tipo" }, { titulo: "Vinculado a" }, { titulo: "Validade" }, { titulo: "Situação" }],
      linhas: filtradas.map((l) => [l.nome, TIPOS[l.tipo], l.dono, l.validade ? dataBR(l.validade) : "—", ROTULO_SITUACAO[l.situacao]]),
    });
  }

  return (
    <main className="space-y-4 p-4 md:p-6">
      <CabecalhoPagina titulo="Documentos" subtitulo="Documentos da operação e alertas de vencimento.">
        <Button variant="secondary" onClick={exportar} disabled={!filtradas.length}><Download className="h-4 w-4" /> Exportar Excel</Button>
        {podeAnexar && <Button variant="action" onClick={() => setAnexando(true)}><FileUp className="h-4 w-4" /> Anexar documento</Button>}
      </CabecalhoPagina>

      <section className="grid gap-3 sm:grid-cols-3">
        <Indicador rotulo="Vencidos" valor={carregando ? "—" : String(vencidos)} destaque={vencidos ? "negativo" : undefined} />
        <Indicador rotulo="Vencem em 30 dias" valor={carregando ? "—" : String(vencendo)} destaque={vencendo ? "alerta" : undefined} />
        <Indicador rotulo="Total acompanhado" valor={carregando ? "—" : String(linhas.length)} />
      </section>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 md:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar documentos" placeholder="Buscar documento, transportador, motorista ou placa..." className="pl-9" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select aria-label="Filtrar por situação" className={`${selectClasse} md:w-56`} value={situacao} onChange={(e) => setSituacao(e.target.value as typeof situacao)}>
          <option value="alertas">Vencidos e a vencer</option>
          <option value="todos">Todas as situações</option>
          {Object.entries(ROTULO_SITUACAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select aria-label="Filtrar por tipo" className={`${selectClasse} md:w-48`} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
          <option value="todos">Todos os tipos</option>
          {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </section>

      {docs.isError ? (
        <section className="rounded-xl border border-destructive/30 bg-card p-8 text-center text-sm text-destructive">Não foi possível carregar os documentos.</section>
      ) : carregando ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando documentos…</div>
      ) : filtradas.length === 0 ? (
        <EstadoVazio icone={<FileText className="h-7 w-7" />}
          titulo={situacao === "alertas" && linhas.length ? "Nenhum documento vencido ou a vencer" : "Nenhum documento encontrado"}
          texto={situacao === "alertas" && linhas.length ? "Tudo em dia nos próximos 30 dias." : "Anexe documentos aos transportadores, motoristas e veículos para acompanhar os vencimentos aqui."} />
      ) : (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
                <tr><th className="px-3 py-3">Documento</th><th className="px-3 py-3">Tipo</th><th className="px-3 py-3">Vinculado a</th><th className="px-3 py-3">Validade</th><th className="px-3 py-3">Situação</th><th className="px-3 py-3" /></tr>
              </thead>
              <tbody className="divide-y">
                {filtradas.map((l) => (
                  <tr key={l.chave}>
                    <td className="px-3 py-3 font-medium">{l.nome}</td>
                    <td className="px-3 py-3">{TIPOS[l.tipo] ?? l.tipo}</td>
                    <td className="px-3 py-3">{l.dono}</td>
                    <td className="px-3 py-3">
                      {l.validade ? dataBR(l.validade) : "—"}
                      {l.validade && l.situacao !== "em_dia" && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {diasAte(l.validade) < 0 ? `há ${-diasAte(l.validade)} dia(s)` : diasAte(l.validade) === 0 ? "hoje" : `em ${diasAte(l.validade)} dia(s)`}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3"><Badge className={CLASSE_SITUACAO[l.situacao]}>{ROTULO_SITUACAO[l.situacao]}</Badge></td>
                    <td className="px-3 py-3 text-right">
                      {l.caminho ? <Button size="sm" variant="outline" onClick={() => abrirArquivo(l.caminho!)}>Abrir</Button>
                        : <span className="text-xs text-muted-foreground">No cadastro do motorista</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {anexando && (
        <AnexarDialog
          transportadores={(transportadores.data ?? []).map((t) => ({ id: t.id, nome: t.nome_fantasia || t.razao_social }))}
          motoristas={(motoristas.data ?? []).map((m) => ({ id: m.id, nome: m.nome }))}
          veiculos={(veiculos.data ?? []).map((v) => ({ id: v.id, nome: `${v.placa} · ${v.modelo}` }))}
          onFechar={() => setAnexando(false)}
        />
      )}
    </main>
  );
}

type Opcao = { id: string; nome: string };

function AnexarDialog({ transportadores, motoristas, veiculos, onFechar }: { transportadores: Opcao[]; motoristas: Opcao[]; veiculos: Opcao[]; onFechar: () => void }) {
  const qc = useQueryClient();
  const [tipo, setTipo] = useState<"transportador" | "motorista" | "veiculo">("transportador");
  const [entidade, setEntidade] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [validade, setValidade] = useState("");
  const [salvando, setSalvando] = useState(false);
  const opcoes = tipo === "transportador" ? transportadores : tipo === "motorista" ? motoristas : veiculos;
  const pasta = tipo === "veiculo" ? "veiculos" : tipo === "motorista" ? "motoristas" : "transportadores";

  async function salvar() {
    if (!entidade) return toast.error(`Escolha o ${TIPOS[tipo].toLowerCase()}.`);
    if (!arquivo) return toast.error("Escolha o arquivo.");
    setSalvando(true);
    const caminho = `${pasta}/${entidade}/${Date.now()}-${arquivo.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("conexvelo-documentos").upload(caminho, arquivo);
    if (up.error) { setSalvando(false); return toast.error(up.error.message); }
    const { error } = await supabase.from("documentos").insert({ entidade_tipo: tipo, entidade_id: entidade, nome: arquivo.name, storage_path: caminho, validade: validade || null });
    setSalvando(false);
    if (error) return toast.error(error.message);
    toast.success("Documento anexado.");
    qc.invalidateQueries({ queryKey: ["documentos-central"] });
    qc.invalidateQueries({ queryKey: ["docs", entidade] });
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Anexar documento</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Vincular a</Label>
              <select className={selectClasse} value={tipo} onChange={(e) => { setTipo(e.target.value as typeof tipo); setEntidade(""); }}>
                <option value="transportador">Transportador</option><option value="motorista">Motorista</option><option value="veiculo">Veículo</option>
              </select>
            </div>
            <div className="space-y-1"><Label>Validade</Label><Input type="date" value={validade} onChange={(e) => setValidade(e.target.value)} /></div>
          </div>
          <div className="space-y-1"><Label>{TIPOS[tipo]} *</Label>
            <select className={selectClasse} value={entidade} onChange={(e) => setEntidade(e.target.value)}>
              <option value="">Selecione…</option>
              {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </select>
            {!opcoes.length && <p className="text-xs text-muted-foreground">Nenhum cadastro encontrado. Cadastre primeiro no módulo correspondente.</p>}
          </div>
          <div className="space-y-1"><Label>Arquivo (PDF ou imagem) *</Label><Input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Enviando…" : "Anexar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
