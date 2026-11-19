import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContatoDialog } from "@/components/ContatoDialog";
import { contatosQuery, type Contato } from "@/lib/contatos";
import { formatarTelefone, MODAIS } from "@/lib/telefone";

// recharts só é baixado quando o gráfico aparece
const GraficoContatos = lazy(() => import("@/components/graficos/GraficoContatos"));

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({
    meta: [
      { title: "Painel resumo – Agenda de Fretes" },
      { name: "description", content: "Totais de contatos por modal e por estado." },
      { property: "og:title", content: "Painel resumo – Agenda de Fretes" },
      { property: "og:description", content: "Totais de contatos por modal e por estado." },
    ],
  }),
  component: Painel,
});

function Painel() {
  const { data: todos = [] } = useQuery(contatosQuery);
  const [editando, setEditando] = useState<Contato | null>(null);

  const porModal = useMemo(
    () => MODAIS.map((m) => ({ nome: m, total: todos.filter((c) => c.modais?.includes(m)).length })),
    [todos],
  );
  const porUF = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of todos) if (c.uf) m[c.uf] = (m[c.uf] ?? 0) + 1;
    return Object.entries(m)
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => b.total - a.total);
  }, [todos]);
  const semModal = useMemo(() => todos.filter((c) => !c.modais?.length), [todos]);

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi titulo="Total de contatos" valor={todos.length} />
        <Kpi titulo="Estados atendidos" valor={porUF.length} />
        <Kpi titulo="Sem modal" valor={semModal.length} destaque />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Grafico titulo="Contatos por modal" dados={porModal} cor="var(--chart-1)" />
        <Grafico titulo="Contatos por UF" dados={porUF} cor="var(--chart-2)" />
      </div>
      <section className="rounded-xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Contatos sem modal</h2>
          <p className="text-xs text-muted-foreground">Complete o cadastro para que apareçam nos filtros.</p>
        </div>
        <ul className="max-h-[480px] divide-y overflow-y-auto">
          {semModal.slice(0, 300).map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.nome}</div>
                <div className="text-xs text-muted-foreground">
                  {formatarTelefone(c.telefone)} {c.uf && `· ${c.uf}`}
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditando(c)}>
                <Pencil className="h-3.5 w-3.5" /> Completar
              </Button>
            </li>
          ))}
          {semModal.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">Todos têm modal. 👏</li>}
        </ul>
      </section>
      <ContatoDialog aberto={!!editando} onFechar={() => setEditando(null)} contato={editando} todos={todos} />
    </main>
  );
}

function Kpi({ titulo, valor, destaque }: { titulo: string; valor: number; destaque?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{titulo}</div>
      <div className={`font-display text-3xl font-bold ${destaque ? "text-action" : "text-brand"}`}>
        {valor.toLocaleString("pt-BR")}
      </div>
    </div>
  );
}

function Grafico({ titulo, dados, cor }: { titulo: string; dados: { nome: string; total: number }[]; cor: string }) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-semibold">{titulo}</h2>
      <div className="h-72">
        <Suspense fallback={<div className="grid h-full place-items-center text-sm text-muted-foreground">Carregando gráfico…</div>}>
          <GraficoContatos dados={dados} cor={cor} />
        </Suspense>
      </div>
    </section>
  );
}
