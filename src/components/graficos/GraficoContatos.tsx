import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/**
 * Gráfico de barras do Painel de contatos.
 * Arquivo próprio para ser carregado sob demanda (React.lazy) e não pesar no carregamento inicial.
 */
export default function GraficoContatos({ dados, cor }: { dados: { nome: string; total: number }[]; cor: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={dados} margin={{ left: -20, right: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} interval={0} angle={-40} textAnchor="end" height={60} />
        <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} allowDecimals={false} />
        <Tooltip
          cursor={{ fill: "var(--muted)" }}
          contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)" }}
          formatter={(v) => [v, "Contatos"]}
        />
        <Bar dataKey="total" fill={cor} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
