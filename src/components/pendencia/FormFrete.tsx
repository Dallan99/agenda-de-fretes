import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { DIAS_CURTOS, PERFIS, type FreteP } from "@/lib/pendencia";
import { cn } from "@/lib/utils";

export function FormFrete({ frete, onFechar }: { frete?: FreteP; onFechar: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    codigo: frete?.codigo ?? "", data: frete?.data_carregamento ?? "", hora: frete?.hora_carregamento?.slice(0, 5) ?? "",
    origem: frete?.origem ?? "", destino: frete?.destino ?? "", perfil: frete?.tipo_veiculo ?? "Carreta",
    valor: frete ? String(frete.valor_transportador) : "", tipo: frete?.tipo_frete ?? "spot",
    dias: frete?.dias_semana ?? [0, 1, 2, 3, 4, 5, 6], dataFim: frete?.data_fim ?? "",
  });
  const [salvando, setSalvando] = useState(false);
  const set = (p: Partial<typeof f>) => setF((v) => ({ ...v, ...p }));

  async function salvar() {
    if (!f.origem.trim() || !f.destino.trim()) return toast.error("Informe origem e destino.");
    if (f.tipo === "spot" && !f.data) return toast.error("Frete SPOT precisa de data.");
    if (f.tipo === "diario" && !f.dias.length) return toast.error("Marque ao menos um dia da semana.");
    const corpo = {
      origem: f.origem.trim(), destino: f.destino.trim(), tipo_veiculo: f.perfil, valor_transportador: Number(f.valor.replace(",", ".")) || 0,
      data_carregamento: f.data || null, hora_carregamento: f.hora || null, tipo_frete: f.tipo,
      dias_semana: f.dias, data_fim: f.tipo === "diario" ? f.dataFim || null : null,
      ...(f.codigo.trim() ? { codigo: f.codigo.trim() } : {}),
    };
    setSalvando(true);
    const { error } = frete ? await supabase.from("fretes").update(corpo).eq("id", frete.id) : await supabase.from("fretes").insert(corpo);
    setSalvando(false);
    if (error) return toast.error(error.code === "23505" ? "Já existe um frete com esse LT." : error.message);
    toast.success(frete ? "Frete atualizado." : "Frete cadastrado.");
    qc.invalidateQueries({ queryKey: ["fretes"] });
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{frete ? `Editar frete ${frete.codigo}` : "Novo frete"}</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1"><Label>Tipo *</Label>
            <div className="flex gap-2">{[["spot", "SPOT (só na data)"], ["diario", "DIÁRIO (todo dia)"]].map(([v, t]) => (
              <Button key={v} type="button" size="sm" variant={f.tipo === v ? "default" : "outline"} onClick={() => set({ tipo: v! })}>{t}</Button>))}</div>
          </div>
          <div className="space-y-1"><Label>LT (código)</Label><Input placeholder="Automático se vazio" value={f.codigo} onChange={(e) => set({ codigo: e.target.value })} /></div>
          <div className="space-y-1"><Label>Perfil</Label>
            <select className="h-10 w-full rounded-md border bg-background px-2 text-sm" value={f.perfil} onChange={(e) => set({ perfil: e.target.value })}>
              {[...PERFIS, ...(PERFIS.includes(f.perfil as never) ? [] : [f.perfil])].map((p) => <option key={p}>{p}</option>)}
            </select></div>
          <div className="space-y-1"><Label>{f.tipo === "spot" ? "Data *" : "Começa em"}</Label><Input type="date" value={f.data} onChange={(e) => set({ data: e.target.value })} /></div>
          <div className="space-y-1"><Label>Hora</Label><Input type="time" value={f.hora} onChange={(e) => set({ hora: e.target.value })} /></div>
          <div className="space-y-1"><Label>Origem *</Label><Input value={f.origem} onChange={(e) => set({ origem: e.target.value })} /></div>
          <div className="space-y-1"><Label>Destino *</Label><Input value={f.destino} onChange={(e) => set({ destino: e.target.value })} /></div>
          <div className="space-y-1"><Label>Frete correto (R$)</Label><Input inputMode="decimal" value={f.valor} onChange={(e) => set({ valor: e.target.value })} /></div>
          {f.tipo === "diario" && <>
            <div className="space-y-1"><Label>Termina em</Label><Input type="date" value={f.dataFim} onChange={(e) => set({ dataFim: e.target.value })} /></div>
            <div className="col-span-2 space-y-1"><Label>Dias da semana</Label>
              <div className="flex flex-wrap gap-1">{DIAS_CURTOS.map((t, i) => {
                const on = f.dias.includes(i);
                return <button key={t} type="button" onClick={() => set({ dias: on ? f.dias.filter((x) => x !== i) : [...f.dias, i].sort() })}
                  className={cn("rounded-md border px-3 py-1 text-sm", on && "border-primary bg-primary text-primary-foreground")}>{t}</button>;
              })}</div></div>
          </>}
        </div>
        <DialogFooter><Button variant="outline" onClick={onFechar}>Cancelar</Button><Button variant="action" disabled={salvando} onClick={salvar}>Salvar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
