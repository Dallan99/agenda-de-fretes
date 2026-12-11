import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Download, MapPinned, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ViagemDialog } from "@/components/ViagemDialog";
import { AguardandoAtivacao, CabecalhoPagina, EstadoVazio, Indicador, selectClasse } from "@/components/fase4";
import { useAuth } from "@/lib/auth";
import { calcularIcms } from "@/lib/icms";
import { brl, clientesQuery, nomeCliente } from "@/lib/fretes";
import { semAcento } from "@/lib/telefone";
import {
  atrasada, dataHoraBR, exportarExcel, faltaTabela, nomePorId, rota, STATUS_COMISSAO_CLASSE, STATUS_COMISSAO_LABEL,
  STATUS_EM_ANDAMENTO, STATUS_VIAGEM, STATUS_VIAGEM_CLASSE, transportadoresOpcoesQuery, viagensQueryFor, type StatusViagem,
} from "@/lib/viagens";

export const Route = createFileRoute("/_authenticated/viagens/")({
  head: () => ({ meta: [{ title: "Viagens – ConexVelo ONE" }, { name: "description", content: "Acompanhamento operacional das viagens." }] }),
  component: Viagens,
});

type Filtro = "andamento" | "todas" | "atrasadas" | StatusViagem;

function Viagens() {
  const { perfil } = useAuth();
  const navigate = useNavigate();
  const podeEditar = ["master", "admin", "operacional"].includes(perfil);
  const podeVerReceita = perfil !== "operacional";
  const consulta = useQuery(viagensQueryFor(perfil));
  const { data: clientes = [] } = useQuery(clientesQuery);
  const transportadores = useQuery(transportadoresOpcoesQuery);
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("andamento");
  const [clienteFiltro, setClienteFiltro] = useState("");
  const [nova, setNova] = useState(false);
  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  const todas = consulta.data ?? [];
  const lista = useMemo(() => {
    const q = semAcento(busca.trim());
    return todas.filter((v) => {
      const texto = semAcento([v.numero, rota(v), nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined),
        nomePorId(transportadores.data, v.transportador_id)].join(" "));
      const passaFiltro =
        filtro === "todas" ? true
        : filtro === "andamento" ? STATUS_EM_ANDAMENTO.includes(v.status)
        : filtro === "atrasadas" ? atrasada(v)
        : v.status === filtro;
      return (!q || texto.includes(q)) && passaFiltro && (!clienteFiltro || v.cliente_id === clienteFiltro);
    });
  }, [todas, busca, filtro, clienteFiltro, clientesPorId, transportadores.data]);

  const emAndamento = todas.filter((v) => STATUS_EM_ANDAMENTO.includes(v.status)).length;
  const atrasadas = todas.filter(atrasada).length;
  const semTransportador = todas.filter((v) => v.status === "aguardando_contratacao").length;
  const comOcorrencia = todas.filter((v) => v.status === "ocorrencia").length;

  function exportar() {
    exportarExcel(
      lista.map((v) => ({
        Viagem: v.numero,
        Status: STATUS_VIAGEM[v.status],
        Cliente: nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined),
        Transportador: nomePorId(transportadores.data, v.transportador_id),
        Rota: rota(v),
        "Carregamento programado": dataHoraBR(v.programado_para),
        "Previsão de chegada": dataHoraBR(v.previsao_chegada),
        Entrega: dataHoraBR(v.entrega_em),
        ...(podeVerReceita ? { "Valor cliente": Number(v.valor_cliente) } : {}),
        "Valor transportador": Number(v.valor_transportador),
        ...(podeVerReceita ? {
          "Classificação da comissão": STATUS_COMISSAO_LABEL[v.comissao_status ?? "pendente"],
          "Comissão (R$)": v.comissao_status === "com_comissao" ? Number(v.comissao_mesa ?? 0) : 0,
        } : {}),
      })),
      "viagens-conexvelo",
      "Viagens",
    );
  }

  return (
    <main className="space-y-4 p-4 md:p-6">
      <CabecalhoPagina titulo="Viagens" subtitulo="Acompanhamento operacional, do carregamento à entrega.">
        <Button variant="secondary" onClick={exportar} disabled={!lista.length}><Download className="h-4 w-4" /> Exportar Excel</Button>
        {podeEditar && <Button variant="action" onClick={() => setNova(true)}><Plus className="h-4 w-4" /> Nova viagem</Button>}
      </CabecalhoPagina>

      {consulta.isError && faltaTabela(consulta.error) ? (
        <AguardandoAtivacao />
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador rotulo="Em andamento" valor={consulta.isLoading ? "—" : String(emAndamento)} />
            <Indicador rotulo="Atrasadas" valor={consulta.isLoading ? "—" : String(atrasadas)} destaque={atrasadas ? "negativo" : undefined} />
            <Indicador rotulo="Sem transportador" valor={consulta.isLoading ? "—" : String(semTransportador)} destaque={semTransportador ? "alerta" : undefined} />
            <Indicador rotulo="Com ocorrência" valor={consulta.isLoading ? "—" : String(comOcorrencia)} destaque={comOcorrencia ? "alerta" : undefined} />
          </section>

          <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Buscar viagens" placeholder="Buscar número, cliente, transportador ou rota..." className="pl-9" value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
            <select aria-label="Filtrar viagens" className={`${selectClasse} sm:w-60`} value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
              <option value="andamento">Em andamento</option>
              <option value="atrasadas">Atrasadas</option>
              <option value="todas">Todas</option>
              {Object.entries(STATUS_VIAGEM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <select aria-label="Filtrar por cliente" className={`${selectClasse} sm:w-60`} value={clienteFiltro} onChange={(e) => setClienteFiltro(e.target.value)}>
              <option value="">Todos os clientes</option>{clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
            </select>
          </section>

          {consulta.isError ? (
            <section className="rounded-xl border border-destructive/30 bg-card p-8 text-center text-sm text-destructive">
              Não foi possível carregar as viagens. {(consulta.error as Error)?.message}
            </section>
          ) : consulta.isLoading ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando viagens…</div>
          ) : lista.length === 0 ? (
            <EstadoVazio
              icone={<MapPinned className="h-7 w-7" />}
              titulo={todas.length ? "Nenhuma viagem encontrada" : "Nenhuma viagem cadastrada"}
              texto={todas.length ? "Altere a busca ou o filtro para ver outras viagens." : "Crie uma viagem a partir de um frete para acompanhar carregamento, trânsito e entrega."}
            >
              {!todas.length && podeEditar && <Button className="mt-4" variant="action" onClick={() => setNova(true)}><Plus className="h-4 w-4" /> Nova viagem</Button>}
            </EstadoVazio>
          ) : (
            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b px-4 py-3 text-sm font-medium">{lista.length.toLocaleString("pt-BR")} {lista.length === 1 ? "viagem" : "viagens"}</div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-3">Viagem / Cliente</th><th className="px-3 py-3">Rota</th><th className="px-3 py-3">Transportador</th>
                      <th className="px-3 py-3">Programado</th><th className="px-3 py-3">Previsão chegada</th><th className="px-3 py-3">Status</th>{podeVerReceita && <th className="px-3 py-3">Comissão</th>}
                      {podeVerReceita && <><th className="px-3 py-3 text-right">Receita sem ICMS</th><th className="px-3 py-3 text-right">ICMS</th><th className="px-3 py-3 text-right">Total com ICMS</th></>}<th className="px-3 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {lista.map((v) => (
                      <tr key={v.id} className="cursor-pointer hover:bg-muted/30" onClick={() => navigate({ to: "/viagens/$id", params: { id: v.id } })}>
                        <td className="px-3 py-3"><div className="font-semibold">{v.numero}</div><div className="text-xs text-muted-foreground">{nomeCliente(v.cliente_id ? clientesPorId.get(v.cliente_id) : undefined)}</div>
                          {podeVerReceita && !Number(v.valor_cliente) && <Badge variant="destructive" className="mt-1 text-[10px]">Este frete está sem receita</Badge>}</td>
                        <td className="px-3 py-3">{rota(v)}</td>
                        <td className="px-3 py-3">{v.transportador_id ? nomePorId(transportadores.data, v.transportador_id) : <span className="text-amber-600">A contratar</span>}</td>
                        <td className="px-3 py-3">{dataHoraBR(v.programado_para)}</td>
                        <td className="px-3 py-3">
                          {dataHoraBR(v.previsao_chegada)}
                          {atrasada(v) && <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-destructive"><AlertTriangle className="h-3 w-3" /> Atrasada</span>}
                        </td>
                        <td className="px-3 py-3"><Badge className={STATUS_VIAGEM_CLASSE[v.status]}>{STATUS_VIAGEM[v.status]}</Badge></td>
                        {podeVerReceita && (() => {
                          const statusComissao = v.comissao_status ?? "pendente";
                          return <td className="px-3 py-3"><Badge className={STATUS_COMISSAO_CLASSE[statusComissao]}>{STATUS_COMISSAO_LABEL[statusComissao]}</Badge></td>;
                        })()}
                        {podeVerReceita && (() => { const imposto = calcularIcms(Number(v.valor_cliente), v.destino_uf); return <><td className="px-3 py-3 text-right tabular-nums">{brl(v.valor_cliente)}</td><td className="px-3 py-3 text-right tabular-nums">{imposto.aliquota === null ? "Informe a UF" : `${imposto.aliquota}% · ${brl(imposto.icms)}`}</td><td className="px-3 py-3 text-right tabular-nums">{imposto.aliquota === null ? "—" : brl(imposto.totalComIcms)}</td></>; })()}
                        <td className="px-3 py-3 text-right">
                          <Button size="sm" variant="outline" asChild onClick={(e) => e.stopPropagation()}>
                            <Link to="/viagens/$id" params={{ id: v.id }}>Abrir</Link>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {nova && (
        <ViagemDialog
          onFechar={(id) => {
            setNova(false);
            if (id) navigate({ to: "/viagens/$id", params: { id } });
          }}
        />
      )}
    </main>
  );
}
