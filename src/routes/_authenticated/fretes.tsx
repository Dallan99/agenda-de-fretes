import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPinned, Plus, Search, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FreteDialog } from "@/components/FreteDialog";
import { ViagemDialog } from "@/components/ViagemDialog";
import { useAuth } from "@/lib/auth";
import { fretesQuery, clientesQuery, brl, dataBR, horaBR, STATUS_FRETE, nomeCliente, type Frete, type StatusFrete } from "@/lib/fretes";
import { semAcento } from "@/lib/telefone";

export const Route = createFileRoute("/_authenticated/fretes")({
  head: () => ({ meta: [{ title: "Fretes – ConexVelo ONE" }, { name: "description", content: "Consulte e gerencie os fretes cadastrados." }] }),
  component: Fretes,
});

const statusClass: Record<StatusFrete, string> = {
  disponivel: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  negociacao: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  reservado: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  contratado: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  carregamento: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  transito: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  concluido: "bg-muted text-muted-foreground",
  cancelado: "bg-destructive/10 text-destructive",
};

function Fretes() {
  const consulta = useQuery(fretesQuery);
  const { data: clientes = [] } = useQuery(clientesQuery);
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState<"todos" | StatusFrete>("todos");
  const [editando, setEditando] = useState<Partial<Frete> | null>(null);
  const [viagemDoFrete, setViagemDoFrete] = useState<string | null>(null);
  const { perfil } = useAuth();
  const navigate = useNavigate();
  const criaViagem = ["admin", "operacional"].includes(perfil);
  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  const lista = useMemo(() => {
    const q = semAcento(busca.trim());
    return (consulta.data ?? []).filter((f) => {
      const cliente = nomeCliente(f.cliente_id ? clientesPorId.get(f.cliente_id) : undefined);
      const texto = semAcento([f.codigo, f.origem, f.origem_uf, f.destino, f.destino_uf, f.tipo_veiculo, cliente].join(" "));
      return (!q || texto.includes(q)) && (status === "todos" || f.status === status);
    });
  }, [consulta.data, busca, status, clientesPorId]);

  return (
    <main className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase italic text-brand">Fretes</h1>
          <p className="text-sm text-muted-foreground">Consulte e gerencie as oportunidades cadastradas.</p>
        </div>
        <div className="flex-1" />
        <Button variant="action" onClick={() => setEditando({ status: "disponivel", qtd_veiculos: 1 })}>
          <Plus className="h-4 w-4" /> Novo frete
        </Button>
      </div>

      <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar fretes" placeholder="Buscar código, cliente, origem ou destino..." className="pl-9" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <select aria-label="Filtrar por status" className="h-10 rounded-md border bg-background px-3 text-sm sm:w-56" value={status} onChange={(e) => setStatus(e.target.value as "todos" | StatusFrete)}>
          <option value="todos">Todos os status</option>
          {Object.entries(STATUS_FRETE).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </section>

      {consulta.isError ? (
        <section className="rounded-xl border border-destructive/30 bg-card p-8 text-center">
          <p className="font-medium text-destructive">Não foi possível carregar os fretes.</p>
          <p className="mt-1 text-sm text-muted-foreground">{consulta.error instanceof Error ? consulta.error.message : "Tente novamente."}</p>
        </section>
      ) : consulta.isLoading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Carregando fretes…</div>
      ) : lista.length === 0 ? (
        <section className="flex flex-col items-center rounded-xl border border-dashed bg-card px-5 py-14 text-center">
          <div className="mb-3 rounded-full bg-muted p-4"><Truck className="h-7 w-7 text-muted-foreground" /></div>
          <h2 className="font-semibold">{busca || status !== "todos" ? "Nenhum frete encontrado" : "Nenhum frete cadastrado"}</h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{busca || status !== "todos" ? "Altere a busca ou o filtro para visualizar outros fretes." : "Cadastre o primeiro frete para começar a organizar suas operações."}</p>
          {!busca && status === "todos" && <Button className="mt-4" variant="action" onClick={() => setEditando({ status: "disponivel", qtd_veiculos: 1 })}><Plus className="h-4 w-4" /> Cadastrar frete</Button>}
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border bg-card">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <p className="text-sm font-medium">{lista.length.toLocaleString("pt-BR")} {lista.length === 1 ? "frete" : "fretes"}</p>
            {consulta.isFetching && <span className="text-xs text-muted-foreground">Atualizando…</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
                <tr><th className="px-3 py-3">Código / Cliente</th><th className="px-3 py-3">Origem</th><th className="px-3 py-3">Destino</th><th className="px-3 py-3">Veículo</th><th className="px-3 py-3">Carregamento</th><th className="px-3 py-3">Status</th><th className="px-3 py-3 text-right">Pago ao transportador</th><th className="px-3 py-3" /></tr>
              </thead>
              <tbody className="divide-y">
                {lista.map((f) => (
                  <tr key={f.id} className="hover:bg-muted/30">
                    <td className="px-3 py-3"><div className="font-semibold">{f.codigo}</div><div className="text-xs text-muted-foreground">{nomeCliente(f.cliente_id ? clientesPorId.get(f.cliente_id) : undefined)}</div></td>
                    <td className="px-3 py-3">{[f.origem, f.origem_uf].filter(Boolean).join("/")}</td>
                    <td className="px-3 py-3">{[f.destino, f.destino_uf].filter(Boolean).join("/")}</td>
                    <td className="px-3 py-3">{f.tipo_veiculo}{f.qtd_veiculos > 1 ? ` · ${f.qtd_veiculos} veículos` : ""}</td>
                    <td className="px-3 py-3">{f.data_carregamento ? dataBR(f.data_carregamento) : "—"}{f.hora_carregamento ? ` · ${horaBR(f.hora_carregamento)}` : ""}</td>
                    <td className="px-3 py-3"><Badge className={statusClass[f.status as StatusFrete] ?? ""}>{STATUS_FRETE[f.status as StatusFrete] ?? f.status}</Badge></td>
                    <td className="px-3 py-3 text-right tabular-nums">{brl(f.valor_transportador)}</td>
                    <td className="px-3 py-3 text-right"><div className="flex justify-end gap-1">{criaViagem && !["concluido", "cancelado"].includes(f.status) && <Button size="sm" variant="ghost" title="Criar viagem para este frete" onClick={() => setViagemDoFrete(f.id)}><MapPinned className="h-4 w-4" /> Viagem</Button>}<Button size="sm" variant="outline" onClick={() => setEditando(f)}>Editar</Button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {editando && <FreteDialog frete={editando} onFechar={() => setEditando(null)} />}
      {viagemDoFrete && (
        <ViagemDialog
          freteId={viagemDoFrete}
          onFechar={(id) => {
            setViagemDoFrete(null);
            if (id) navigate({ to: "/viagens/$id", params: { id } });
          }}
        />
      )}
    </main>
  );
}
