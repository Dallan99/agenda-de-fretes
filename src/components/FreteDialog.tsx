import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";
import {
  brl, calcularMargem, clientesQuery, nomeCliente, STATUS_FRETE, TIPOS_VEICULO, type Frete,
} from "@/lib/fretes";
import { UFS } from "@/lib/telefone";
import { lerPreferencias } from "@/lib/preferencias";

type Rota = { origem: string; origem_uf: string; destino: string; destino_uf: string; valor_transportador: string; valor_cliente: string };
const rotaVazia = (): Rota => ({ origem: "", origem_uf: "", destino: "", destino_uf: "", valor_transportador: "", valor_cliente: "" });
const sel = "h-9 w-full rounded-md border bg-background px-2 text-sm";

export function FreteDialog({ frete, onFechar }: { frete: Partial<Frete>; onFechar: () => void }) {
  const qc = useQueryClient();
  const { data: clientes = [] } = useQuery(clientesQuery);
  const novo = !frete.id;
  const [f, setF] = useState<Partial<Frete>>(() =>
    frete.id || frete.condicoes_pagamento ? frete : { ...frete, condicoes_pagamento: lerPreferencias().condicoesPagamentoPadrao || null },
  );
  const [rotas, setRotas] = useState<Rota[]>([
    {
      origem: frete.origem ?? "", origem_uf: frete.origem_uf ?? "", destino: frete.destino ?? "",
      destino_uf: frete.destino_uf ?? "", valor_transportador: frete.valor_transportador?.toString() ?? "",
      valor_cliente: frete.valor_cliente?.toString() ?? "",
    },
  ]);
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Frete, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const setRota = (i: number, k: keyof Rota, v: string) => setRotas((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  async function salvar(): Promise<any> {
    if (!f.tipo_veiculo) return toast.error("Escolha o tipo de veículo.");
    for (const [i, r] of rotas.entries()) {
      if (!r.origem.trim() || !r.destino.trim()) return toast.error(`Rota ${i + 1}: informe origem e destino.`);
      if (Number(r.valor_transportador) < 0 || Number(r.valor_cliente) < 0) return toast.error("Valores não podem ser negativos.");
    }
    const base = {
      cliente_id: f.cliente_id || null, endereco_carregamento: f.endereco_carregamento || null,
      endereco_entrega: f.endereco_entrega || null, distancia_km: f.distancia_km ? Number(f.distancia_km) : null,
      tipo_veiculo: f.tipo_veiculo, qtd_veiculos: Math.max(1, Number(f.qtd_veiculos) || 1),
      data_carregamento: f.data_carregamento || null, hora_carregamento: f.hora_carregamento || null,
      tipo_carga: f.tipo_carga || null, condicoes_carregamento: f.condicoes_carregamento || null,
      condicoes_pagamento: f.condicoes_pagamento || null, observacoes: f.observacoes || null,
      status: f.status ?? "disponivel",
    };
    const linhas: TablesInsert<"fretes">[] = rotas.map((r) => ({
      ...base, origem: r.origem.trim(), origem_uf: r.origem_uf || null, destino: r.destino.trim(),
      destino_uf: r.destino_uf || null, valor_transportador: Number(r.valor_transportador) || 0,
      valor_cliente: Number(r.valor_cliente) || 0,
    }));
    setSalvando(true);
    const { error } = novo
      ? await supabase.from("fretes").insert(linhas)
      : await supabase.from("fretes").update(linhas[0]!).eq("id", frete.id!);
    setSalvando(false);
    if (error) return toast.error(error.message);
    toast.success(novo && linhas.length > 1 ? `${linhas.length} fretes cadastrados.` : "Frete salvo.");
    qc.invalidateQueries({ queryKey: ["fretes"] });
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{novo ? "Novo frete" : `Editar frete ${frete.codigo}`}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <Label>Cliente / embarcador</Label>
            <select className={sel} value={f.cliente_id ?? ""} onChange={(e) => set("cliente_id", e.target.value || null)}>
              <option value="">— sem cliente —</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{nomeCliente(c)}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Status</Label>
            <select className={sel} value={f.status ?? "disponivel"} onChange={(e) => set("status", e.target.value)}>
              {Object.entries(STATUS_FRETE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border p-3">
          <div className="text-sm font-semibold">{novo ? "Rotas (cada rota vira um frete)" : "Rota"}</div>
          {rotas.map((r, i) => {
            const m = calcularMargem(Number(r.valor_cliente) || 0, Number(r.valor_transportador) || 0);
            return (
              <div key={i} className="grid items-end gap-2 border-b pb-2 last:border-0 sm:grid-cols-12">
                <div className="space-y-1 sm:col-span-3"><Label>Origem *</Label><Input value={r.origem} onChange={(e) => setRota(i, "origem", e.target.value)} /></div>
                <div className="space-y-1 sm:col-span-1"><Label>UF</Label>
                  <select className={sel} value={r.origem_uf} onChange={(e) => setRota(i, "origem_uf", e.target.value)}><option value="" />{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
                <div className="space-y-1 sm:col-span-3"><Label>Destino *</Label><Input value={r.destino} onChange={(e) => setRota(i, "destino", e.target.value)} /></div>
                <div className="space-y-1 sm:col-span-1"><Label>UF</Label>
                  <select className={sel} value={r.destino_uf} onChange={(e) => setRota(i, "destino_uf", e.target.value)}><option value="" />{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
                <div className="space-y-1 sm:col-span-2"><Label>Pago ao transp.</Label><Input type="number" min={0} step="0.01" value={r.valor_transportador} onChange={(e) => setRota(i, "valor_transportador", e.target.value)} /></div>
                <div className="space-y-1 sm:col-span-2"><Label>Cobrado cliente</Label><Input type="number" min={0} step="0.01" value={r.valor_cliente} onChange={(e) => setRota(i, "valor_cliente", e.target.value)} /></div>
                <div className="flex items-center justify-between text-xs sm:col-span-12">
                  <span className={m.reais < 0 ? "text-destructive" : "text-muted-foreground"}>
                    Margem prevista: <b>{brl(m.reais)}</b> ({m.pct}%)
                  </span>
                  {rotas.length > 1 && (
                    <Button size="sm" variant="ghost" onClick={() => setRotas((rs) => rs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /> Remover</Button>
                  )}
                </div>
              </div>
            );
          })}
          {novo && (
            <Button size="sm" variant="outline" onClick={() => setRotas((rs) => [...rs, rotaVazia()])}><Plus className="h-3.5 w-3.5" /> Adicionar rota</Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="space-y-1"><Label>Tipo de veículo *</Label>
            <select className={sel} value={f.tipo_veiculo ?? ""} onChange={(e) => set("tipo_veiculo", e.target.value)}>
              <option value="">—</option>{TIPOS_VEICULO.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div className="space-y-1"><Label>Qtd. veículos</Label><Input type="number" min={1} value={f.qtd_veiculos ?? 1} onChange={(e) => set("qtd_veiculos", e.target.value)} /></div>
          <div className="space-y-1"><Label>Data carregamento</Label><Input type="date" value={f.data_carregamento ?? ""} onChange={(e) => set("data_carregamento", e.target.value)} /></div>
          <div className="space-y-1"><Label>Horário</Label><Input type="time" value={f.hora_carregamento?.slice(0, 5) ?? ""} onChange={(e) => set("hora_carregamento", e.target.value)} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Endereço de carregamento</Label><Input value={f.endereco_carregamento ?? ""} onChange={(e) => set("endereco_carregamento", e.target.value)} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Endereço de entrega</Label><Input value={f.endereco_entrega ?? ""} onChange={(e) => set("endereco_entrega", e.target.value)} /></div>
          <div className="space-y-1"><Label>Distância (km)</Label><Input type="number" min={0} value={f.distancia_km ?? ""} onChange={(e) => set("distancia_km", e.target.value)} /></div>
          <div className="space-y-1"><Label>Tipo de carga</Label><Input value={f.tipo_carga ?? ""} onChange={(e) => set("tipo_carga", e.target.value)} /></div>
          <div className="space-y-1"><Label>Cond. carregamento</Label><Input placeholder="Ex.: chapa por conta" value={f.condicoes_carregamento ?? ""} onChange={(e) => set("condicoes_carregamento", e.target.value)} /></div>
          <div className="space-y-1"><Label>Cond. pagamento</Label><Input placeholder="Ex.: 70% adiant." value={f.condicoes_pagamento ?? ""} onChange={(e) => set("condicoes_pagamento", e.target.value)} /></div>
          <div className="space-y-1 sm:col-span-4"><Label>Observações</Label><Textarea value={f.observacoes ?? ""} onChange={(e) => set("observacoes", e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
