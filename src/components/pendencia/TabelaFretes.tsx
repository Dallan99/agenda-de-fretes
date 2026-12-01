import { AlertTriangle, Info, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { brl, nomeCliente, type Cliente } from "@/lib/fretes";
import { ddmm, diaSemana, hojeIso, nomeDia, type Ocorrencia } from "@/lib/pendencia";
import { cn } from "@/lib/utils";
import { FreteArquivarBotao, FreteDesarquivarBotao } from "@/components/ArquivamentoFretes";

type Props = {
  dias: string[]; ocorrencias: Ocorrencia[]; podeEditar: boolean; podeArquivar: boolean; arquivados?: boolean; onArquivamentoConcluido: () => void; clientes: Cliente[]; podeVerReceita: boolean;
  onFechar: (o: Ocorrencia) => void; onReabrir: (o: Ocorrencia) => void;
  onEditar: (o: Ocorrencia) => void; onExcluir: (o: Ocorrencia) => void;
};

const TipoBadge = ({ tipo }: { tipo: string }) => (
  <span className={cn("rounded px-2 py-0.5 text-[11px] font-bold", tipo === "diario" ? "bg-primary/15 text-primary dark:text-brand" : "bg-action/15 text-action")}>
    {tipo === "diario" ? "DIÁRIO" : "SPOT"}
  </span>
);
const PerfilBadge = ({ p }: { p: string }) => <span className="rounded border px-2 py-0.5 text-xs font-medium">{p}</span>;
const Motorista = ({ o }: { o: Ocorrencia }) =>
  o.fechamento ? <span className="font-medium text-whatsapp">{o.fechamento.motorista}</span> : <span className="font-semibold whitespace-nowrap text-action">A contratar</span>;

const VencidoBadge = () => (
  <span className="inline-flex items-center gap-1 rounded-md border border-red-300 bg-red-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
    Vencido · não fechado
  </span>
);

function Acoes({ o, p }: { o: Ocorrencia; p: Props }) {
  return (
    <div className="flex items-center justify-end gap-1">
      {p.arquivados
        ? <FreteDesarquivarBotao frete={o.frete as any} permitido={p.podeArquivar} onConcluido={p.onArquivamentoConcluido} />
        : <>
          {o.fechamento
            ? <Button size="sm" variant="ghost" onClick={() => p.onReabrir(o)} title={`Fechado por ${o.fechamento.fechado_por_nome ?? ""}`}><RotateCcw className="h-4 w-4" /> Reabrir</Button>
            : <Button size="sm" variant="action" onClick={() => p.onFechar(o)}>Fechar frete</Button>}
          <FreteArquivarBotao frete={o.frete as any} permitido={p.podeArquivar && !o.fechamento} onConcluido={p.onArquivamentoConcluido} />
        </>}
      {!p.arquivados && p.podeEditar && <>
        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Editar frete" onClick={() => p.onEditar(o)}><Pencil className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Excluir frete" onClick={() => p.onExcluir(o)}><Trash2 className="h-4 w-4" /></Button>
      </>}
    </div>
  );
}

export function TabelaFretes(p: Props) {
  const hoje = hojeIso();
  const clientesPorId = new Map(p.clientes.map((c) => [c.id, c]));
  const porDia = p.dias.map((d) => ({ d, itens: p.ocorrencias.filter((o) => o.data === d) }));
  const rotuloDia = (d: string, n: number) => (
    <><div className="font-display text-xl font-bold">{ddmm(d)}</div><div className="text-sm">({n} LT{n === 1 ? "" : "s"})</div>{diaSemana(d) === 6 && <div className="text-sm">Sábado</div>}</>
  );
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <div className="bg-primary px-4 py-2 font-display text-lg font-bold text-primary-foreground">{p.arquivados ? "Fretes Arquivados" : "Programação por Data"}</div>
      {/* Computador */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-primary/90 text-primary-foreground">
            <tr>{["Data", "Dia da Semana", "Hora", "LT", "Cliente", "Origem", "Destino", "Perfil", "Motorista", "Frete Correto", "Tipo", "Ação"].map((h) => <th key={h} className="whitespace-nowrap px-2 py-2 text-left font-semibold">{h}</th>)}</tr>
          </thead>
          {porDia.map(({ d, itens }) => (
            <tbody key={d} className="border-t-4 border-background">
              {itens.length === 0 ? (
                <tr>
                  <td className="min-w-[96px] bg-primary px-3 py-3 text-center text-primary-foreground">{rotuloDia(d, 0)}</td>
                  <td className="px-2">{nomeDia(d)}</td>
                  <td colSpan={10} className="px-2 py-3 text-center text-muted-foreground"><Info className="mr-2 inline h-4 w-4" />Não há LTs para contratação nesta data.</td>
                </tr>
              ) : itens.map((o, i) => {
                const vencido = !p.arquivados && o.data < hoje && !o.fechamento;
                return (
                  <tr key={o.chave} className={cn(o.fechamento ? "bg-whatsapp/10" : vencido ? "bg-red-50 dark:bg-red-950/20" : i % 2 ? "bg-muted/40" : "")}>
                    {i === 0 && <td rowSpan={itens.length} className="min-w-[96px] bg-primary px-3 text-center align-middle text-primary-foreground">{rotuloDia(d, itens.length)}</td>}
                    <td className="whitespace-nowrap px-2 py-1.5">{nomeDia(d)}</td>
                    <td className="px-2 tabular-nums">{o.frete.hora_carregamento?.slice(0, 5) ?? "—"}</td>
                    <td className="px-2">
                      <div className="font-mono text-xs">{o.frete.codigo}</div>
                      {vencido && <div className="mt-1"><VencidoBadge /></div>}
                      {p.podeVerReceita && !Number(o.frete.valor_cliente) && <Badge variant="destructive" className="mt-1 text-[10px]">Este frete está sem receita</Badge>}
                    </td>
                    <td className="px-2">{nomeCliente(o.frete.cliente_id ? clientesPorId.get(o.frete.cliente_id) : undefined)}</td>
                    <td className="px-2">{o.frete.origem}</td>
                    <td className="px-2">{o.frete.destino}</td>
                    <td className="px-2"><PerfilBadge p={o.frete.tipo_veiculo} /></td>
                    <td className="px-2"><Motorista o={o} /></td>
                    <td className="px-2 text-right font-bold tabular-nums">{brl(o.frete.valor_transportador)}</td>
                    <td className="px-2"><TipoBadge tipo={o.frete.tipo_frete} /></td>
                    <td className="px-2"><Acoes o={o} p={p} /></td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      {/* Celular */}
      <div className="space-y-4 p-3 md:hidden">
        {porDia.map(({ d, itens }) => (
          <div key={d} className="space-y-2">
            <div className="rounded-lg bg-primary px-3 py-2 text-primary-foreground"><span className="font-display font-bold">{ddmm(d)}</span> · {nomeDia(d)} · {itens.length} LT{itens.length === 1 ? "" : "s"}</div>
            {itens.length === 0 && <p className="px-2 text-sm text-muted-foreground"><Info className="mr-1 inline h-4 w-4" />Não há LTs para contratação nesta data.</p>}
            {itens.map((o) => {
              const vencido = o.data < hoje && !o.fechamento;
              return (
                <div key={o.chave} className={cn("space-y-1 rounded-lg border p-3 text-sm", o.fechamento && "bg-whatsapp/10", vencido && "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/20")}>
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs">{o.frete.codigo}</span><TipoBadge tipo={o.frete.tipo_frete} /></div>
                  {vencido && <VencidoBadge />}
                  <div className="font-medium">{o.frete.hora_carregamento?.slice(0, 5)} · {o.frete.origem} ➜ {o.frete.destino}</div>
                  <div className="text-xs text-muted-foreground">Cliente: {nomeCliente(o.frete.cliente_id ? clientesPorId.get(o.frete.cliente_id) : undefined)}</div>
                  {p.podeVerReceita && !Number(o.frete.valor_cliente) && <Badge variant="destructive" className="text-[10px]">Este frete está sem receita</Badge>}
                  <div className="flex items-center justify-between"><PerfilBadge p={o.frete.tipo_veiculo} /><span className="font-bold">{brl(o.frete.valor_transportador)}</span></div>
                  <div className="flex items-center justify-between gap-2"><Motorista o={o} /><Acoes o={o} p={p} /></div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
