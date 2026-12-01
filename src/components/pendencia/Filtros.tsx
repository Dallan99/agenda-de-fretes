import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { hojeIso, somarDias, PERFIS } from "@/lib/pendencia";
import { nomeCliente, type Cliente } from "@/lib/fretes";

export type FiltrosPendencia = { inicio: string; fim: string; status: "todos" | "abertos" | "confirmados"; perfil: string; tipo: string; origem: string; destino: string; lt: string; cliente_id: string };
const sel = "h-9 rounded-md border bg-background px-2 text-sm";

export function Filtros({ f, set, clientes }: { f: FiltrosPendencia; set: (p: Partial<FiltrosPendencia>) => void; clientes: Cliente[] }) {
  const h = hojeIso();
  const atalhos = [
    { t: "Hoje", i: h, f: h }, { t: "Amanhã", i: somarDias(h, 1), f: somarDias(h, 1) },
    { t: "Próx. 3 dias", i: h, f: somarDias(h, 2) }, { t: "Semana", i: h, f: somarDias(h, 6) },
  ];
  return (
    <section className="space-y-3 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">De<Input type="date" className="h-9 w-40" value={f.inicio} onChange={(e) => e.target.value && set({ inicio: e.target.value, fim: e.target.value > f.fim ? e.target.value : f.fim })} /></label>
        <label className="text-xs text-muted-foreground">Até<Input type="date" className="h-9 w-40" value={f.fim} min={f.inicio} onChange={(e) => e.target.value && set({ fim: e.target.value })} /></label>
        {atalhos.map((a) => (
          <Button key={a.t} size="sm" variant={f.inicio === a.i && f.fim === a.f ? "default" : "outline"} onClick={() => set({ inicio: a.i, fim: a.f })}>{a.t}</Button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Buscar LT" placeholder="Buscar LT..." className="h-9 pl-8" value={f.lt} onChange={(e) => set({ lt: e.target.value })} />
        </div>
        <select aria-label="Status" className={sel} value={f.status} onChange={(e) => set({ status: e.target.value as FiltrosPendencia["status"] })}>
          <option value="todos">Todos</option><option value="abertos">A contratar</option><option value="confirmados">Confirmados</option>
        </select>
        <select aria-label="Perfil" className={sel} value={f.perfil} onChange={(e) => set({ perfil: e.target.value })}>
          <option value="">Todos os perfis</option>{PERFIS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <select aria-label="Filtrar por cliente" className={sel} value={f.cliente_id} onChange={(e) => set({ cliente_id: e.target.value })}>
          <option value="">Todos os clientes</option>{clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
        </select>
        <select aria-label="Tipo" className={sel} value={f.tipo} onChange={(e) => set({ tipo: e.target.value })}>
          <option value="">Diário e Spot</option><option value="diario">Diário</option><option value="spot">Spot</option>
        </select>
        <Input aria-label="Origem" placeholder="Origem" className="h-9 w-36" value={f.origem} onChange={(e) => set({ origem: e.target.value })} />
        <Input aria-label="Destino" placeholder="Destino" className="h-9 w-36" value={f.destino} onChange={(e) => set({ destino: e.target.value })} />
      </div>
    </section>
  );
}
