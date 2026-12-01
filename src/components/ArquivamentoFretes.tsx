import { useState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

type FreteArquivavel = { id: string; codigo: string; data_carregamento: string | null; status: string; tem_viagem?: boolean; arquivado?: boolean };

export function freteVencido(f: FreteArquivavel) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  return !!f.data_carregamento && f.data_carregamento.slice(0, 10) < today &&
    ["disponivel", "negociacao"].includes(f.status) && !f.arquivado;
}

function mensagemErro(error: { message?: string }) {
  const message = error.message ?? "Não foi possível atualizar o frete.";
  if (message.includes("viagem vinculada")) return "Este frete possui uma viagem vinculada e não pode ser arquivado.";
  if (message.includes("Somente Master")) return "Seu perfil não tem permissão para esta ação.";
  return message;
}

export function FreteArquivarBotao({ frete, permitido, onConcluido }: {
  frete: FreteArquivavel; permitido: boolean; onConcluido: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!permitido || !freteVencido(frete)) return null;
  async function arquivar() {
    if (frete.tem_viagem) { toast.error("Este frete possui uma viagem vinculada e não pode ser arquivado."); return; }
    setBusy(true);
    const { error } = await supabase.from("fretes").update({ arquivado: true }).eq("id", frete.id);
    setBusy(false);
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success("Frete arquivado.");
    onConcluido();
  }
  return <Button size="sm" variant="outline" disabled={busy || !!frete.tem_viagem} title={frete.tem_viagem ? "Possui viagem vinculada" : "Arquivar frete vencido"} onClick={arquivar}>
    <Archive className="mr-1 h-4 w-4" />{busy ? "Arquivando…" : frete.tem_viagem ? "Viagem vinculada" : "Arquivar"}
  </Button>;
}

export function FreteDesarquivarBotao({ frete, permitido, onConcluido }: {
  frete: FreteArquivavel; permitido: boolean; onConcluido: () => void;
}) {
  const [busy, setBusy] = useState(false);
  if (!permitido) return null;
  async function desarquivar() {
    setBusy(true);
    const { error } = await supabase.from("fretes").update({ arquivado: false }).eq("id", frete.id);
    setBusy(false);
    if (error) { toast.error(mensagemErro(error)); return; }
    toast.success("Frete desarquivado.");
    onConcluido();
  }
  return <Button size="sm" variant="outline" disabled={busy} onClick={desarquivar}>
    <ArchiveRestore className="mr-1 h-4 w-4" />{busy ? "Desarquivando…" : "Desarquivar"}
  </Button>;
}

export function ArquivarVencidosEmLote({ fretes, permitido, onConcluido }: {
  fretes: FreteArquivavel[]; permitido: boolean; onConcluido: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busy, setBusy] = useState(false);
  const elegiveis = fretes.filter(freteVencido);
  const ids = elegiveis.filter(f => !f.tem_viagem).map(f => f.id);
  if (!permitido || !elegiveis.length) return null;
  async function confirmar() {
    setBusy(true);
    const { data, error } = await (supabase as any).rpc("arquivar_fretes_vencidos", { _ids: ids });
    setBusy(false);
    if (error) { toast.error(mensagemErro(error)); return; }
    setAberto(false);
    toast.success((data ?? 0) + " frete(s) arquivado(s).");
    onConcluido();
  }
  return <>
    <Button variant="outline" size="sm" disabled={!ids.length} onClick={() => setAberto(true)}>
      <Archive className="mr-1 h-4 w-4" />Arquivar todos os vencidos ({ids.length})
    </Button>
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogContent>
        <DialogHeader><DialogTitle>Confirmar arquivamento</DialogTitle>
          <DialogDescription>{ids.length} frete(s) vencido(s), sem viagem vinculada, serão arquivados. Eles deixarão de aparecer na programação e nos indicadores. Nenhum frete será excluído.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setAberto(false)} disabled={busy}>Cancelar</Button>
          <Button type="button" onClick={confirmar} disabled={busy || !ids.length}>{busy ? "Arquivando…" : "Confirmar arquivamento"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
