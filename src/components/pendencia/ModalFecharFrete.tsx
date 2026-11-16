import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/fretes";
import { ddmmaaaa, nomeDia, type Ocorrencia } from "@/lib/pendencia";
import type { DadosFechamento } from "@/hooks/useFretes";

export function ModalFecharFrete({ o, onConfirmar, onFechar }: { o: Ocorrencia; onConfirmar: (d: DadosFechamento) => Promise<boolean>; onFechar: () => void }) {
  const [d, setD] = useState<DadosFechamento>({ motorista: "", placa: "", telefone: "", observacao: "" });
  const [salvando, setSalvando] = useState(false);
  const f = o.frete;
  async function confirmar() {
    if (!d.motorista.trim()) return toast.error("Informe o motorista.");
    setSalvando(true);
    const ok = await onConfirmar(d);
    setSalvando(false);
    if (ok) onFechar();
  }
  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Fechar frete {f.codigo}</DialogTitle></DialogHeader>
        <div className="rounded-lg bg-muted p-3 text-sm">
          <div className="font-semibold">{f.origem} ➜ {f.destino}</div>
          <div>{ddmmaaaa(o.data)} ({nomeDia(o.data)}) às {f.hora_carregamento?.slice(0, 5) ?? "—"} · {f.tipo_veiculo}</div>
          <div className="font-bold">{brl(f.valor_transportador)}</div>
        </div>
        <div className="space-y-3">
          <div className="space-y-1"><Label>Motorista *</Label><Input autoFocus value={d.motorista} onChange={(e) => setD({ ...d, motorista: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Placa</Label><Input value={d.placa} onChange={(e) => setD({ ...d, placa: e.target.value.toUpperCase() })} /></div>
            <div className="space-y-1"><Label>Telefone</Label><Input inputMode="tel" value={d.telefone} onChange={(e) => setD({ ...d, telefone: e.target.value })} /></div>
          </div>
          <div className="space-y-1"><Label>Observação</Label><Textarea rows={2} value={d.observacao} onChange={(e) => setD({ ...d, observacao: e.target.value })} /></div>
          <p className="text-xs text-muted-foreground">Ao confirmar, a viagem deste dia é criada automaticamente.</p>
        </div>
        <DialogFooter><Button variant="outline" onClick={onFechar}>Cancelar</Button><Button variant="action" disabled={salvando} onClick={confirmar}>{salvando ? "Salvando…" : "Confirmar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
