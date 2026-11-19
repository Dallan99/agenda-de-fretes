import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { brl } from "@/lib/fretes";

/**
 * Gráfico de faturamento por mês da Visão Geral.
 * Fica em arquivo próprio para ser carregado sob demanda (React.lazy):
 * a biblioteca recharts só é baixada quando o gráfico aparece.
 */
export type PontoMes = { mes: string; faturamento: number; margem: number; fretes: number };

type DicaProps = { active?: boolean; payload?: { payload: PontoMes }[] };
function DicaMes({ active, payload }: DicaProps) {
  const p = active ? payload?.[0]?.payload : undefined;
  if (!p) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-foreground">{p.mes}</p>
      <p className="text-muted-foreground">Faturamento: <span className="text-foreground">{brl(p.faturamento)}</span></p>
      <p className="text-muted-foreground">Margem: <span className="text-foreground">{brl(p.margem)}</span></p>
      <p className="text-muted-foreground">Fretes: <span className="text-foreground">{p.fretes}</span></p>
    </div>
  );
}

export default function GraficoFaturamento({ dados }: { dados: PontoMes[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={dados} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="mes" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
        <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
          tickFormatter={(v: number) => v >= 1000 ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil` : `R$ ${v}`} />
        <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<DicaMes />} />
        <Bar dataKey="faturamento" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}
