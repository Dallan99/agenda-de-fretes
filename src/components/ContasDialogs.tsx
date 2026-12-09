import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { selectClasse } from "@/components/fase4";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/fretes";
import {
  db, FORMAS_PAGAMENTO, hojeISO, mensagemErro, somarDias, type ContaPagar, type ContaReceber, type Viagem,
} from "@/lib/viagens";

function invalidar(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["contas_receber"] });
  qc.invalidateQueries({ queryKey: ["contas_pagar"] });
  qc.invalidateQueries({ queryKey: ["viagem"] });
}

/** Gera a conta a receber (cobrança ao cliente) de uma viagem. */
export function NovaContaReceberDialog({ viagem, prazoDias, onFechar }: { viagem: Viagem; prazoDias: number; onFechar: () => void }) {
  const qc = useQueryClient();
  const [valor, setValor] = useState(String(viagem.valor_cliente ?? ""));
  const [faturado, setFaturado] = useState(hojeISO());
  const [vencimento, setVencimento] = useState(somarDias(viagem.entrega_em?.slice(0, 10) ?? hojeISO(), prazoDias ?? 30));
  const [vencimentoManual, setVencimentoManual] = useState(false);
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!(Number(valor) > 0)) return toast.error("Informe um valor maior que zero.");
    if (!vencimento) return toast.error("Informe o vencimento.");
    setSalvando(true);
    const { error } = await db.from("contas_receber").insert({
      viagem_id: viagem.id, cliente_id: viagem.cliente_id, valor: Number(valor),
      faturado_em: faturado || null, vencimento, vencimento_manual: vencimentoManual, observacoes: obs.trim() || null,
    });
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    toast.success("Conta a receber gerada.");
    invalidar(qc);
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gerar cobrança — {viagem.numero}</DialogTitle>
          <DialogDescription>Conta a receber do cliente referente a esta viagem.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2"><Label>Valor *</Label><Input type="number" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
          <div className="space-y-1"><Label>Faturamento</Label><Input type="date" value={faturado} onChange={(e) => { const data = e.target.value; setFaturado(data); if (!vencimentoManual && data) setVencimento(somarDias(data, prazoDias ?? 30)); }} /></div>
          <div className="space-y-1"><Label>Vencimento *</Label><Input type="date" value={vencimento} onChange={(e) => { setVencimento(e.target.value); setVencimentoManual(true); }} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Observações</Label><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Gerar cobrança"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Lança o pagamento ao transportador; nasce "aguardando aprovação". */
export function NovaContaPagarDialog({ viagem, prazoDias = 30, onFechar }: { viagem: Viagem; prazoDias?: number; onFechar: () => void }) {
  const qc = useQueryClient();
  const [valor, setValor] = useState(String(viagem.valor_transportador ?? ""));
  const [prevista, setPrevista] = useState(somarDias(hojeISO(), prazoDias ?? 30));
  const [previstaManual, setPrevistaManual] = useState(false);
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!viagem.transportador_id) return toast.error("Defina o transportador da viagem antes de lançar o pagamento.");
    if (!(Number(valor) > 0)) return toast.error("Informe um valor maior que zero.");
    setSalvando(true);
    const { error } = await db.from("contas_pagar").insert({
      viagem_id: viagem.id, transportador_id: viagem.transportador_id, valor: Number(valor),
      data_prevista: prevista, data_prevista_manual: previstaManual, observacoes: obs.trim() || null,
    });
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    toast.success("Pagamento lançado. Aguarda aprovação da Diretoria.");
    invalidar(qc);
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Lançar pagamento — {viagem.numero}</DialogTitle>
          <DialogDescription>O pagamento só poderá ser registrado depois de aprovado.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Valor *</Label><Input type="number" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} /></div>
          <div className="space-y-1"><Label>Data prevista *</Label><Input type="date" value={prevista} onChange={(e) => { setPrevista(e.target.value); setPrevistaManual(true); }} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Observações</Label><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Lançar pagamento"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Registra o pagamento de uma conta aprovada, com comprovante obrigatório. */
export function RegistrarPagamentoDialog({ conta, rotulo, onFechar }: { conta: ContaPagar; rotulo: string; onFechar: () => void }) {
  const qc = useQueryClient();
  const [data, setData] = useState(hojeISO());
  const [forma, setForma] = useState<string>("PIX");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!arquivo) return toast.error("Anexe o comprovante de pagamento.");
    if (!data) return toast.error("Informe a data do pagamento.");
    setSalvando(true);
    const caminho = `comprovantes/${conta.id}/${Date.now()}-${arquivo.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const up = await supabase.storage.from("conexvelo-documentos").upload(caminho, arquivo);
    if (up.error) { setSalvando(false); return toast.error(up.error.message); }
    // O banco só aceita "pago" se a conta estiver aprovada e com comprovante — e nunca duas vezes.
    const { data: atualizadas, error } = await db.from("contas_pagar")
      .update({ status: "pago", pago_em: data, forma_pagamento: forma, comprovante_path: caminho })
      .eq("id", conta.id).eq("status", "aprovado").select("id");
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    if (!atualizadas?.length) return toast.error("Este pagamento não está mais aprovado ou já foi registrado. Atualize a página.");
    toast.success("Pagamento registrado.");
    invalidar(qc);
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar pagamento</DialogTitle>
          <DialogDescription>{rotulo} · {brl(conta.valor)}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Data do pagamento *</Label><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
          <div className="space-y-1"><Label>Forma *</Label>
            <select className={selectClasse} value={forma} onChange={(e) => setForma(e.target.value)}>
              {FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div className="space-y-1 sm:col-span-2"><Label>Comprovante *</Label>
            <Input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Depois de registrado, o pagamento não pode ser alterado nem pago novamente.</p>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Registrando…" : "Confirmar pagamento"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Marca uma conta a receber como recebida. */
export function RegistrarRecebimentoDialog({ conta, rotulo, onFechar }: { conta: ContaReceber; rotulo: string; onFechar: () => void }) {
  const qc = useQueryClient();
  const [data, setData] = useState(hojeISO());
  const [forma, setForma] = useState<string>("PIX");
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!data) return toast.error("Informe a data do recebimento.");
    setSalvando(true);
    const { data: atualizadas, error } = await db.from("contas_receber")
      .update({ status: "recebido", recebido_em: data, forma_recebimento: forma })
      .eq("id", conta.id).eq("status", "aberto").select("id");
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    if (!atualizadas?.length) return toast.error("Esta conta já foi recebida ou cancelada. Atualize a página.");
    toast.success("Recebimento registrado.");
    invalidar(qc);
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar recebimento</DialogTitle>
          <DialogDescription>{rotulo} · {brl(conta.valor)}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Data *</Label><Input type="date" value={data} onChange={(e) => setData(e.target.value)} /></div>
          <div className="space-y-1"><Label>Forma</Label>
            <select className={selectClasse} value={forma} onChange={(e) => setForma(e.target.value)}>
              {FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Confirmar recebimento"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Abre o comprovante armazenado com link temporário. */
export async function abrirArquivo(caminho: string) {
  const { data, error } = await supabase.storage.from("conexvelo-documentos").createSignedUrl(caminho, 300);
  if (error) toast.error(error.message);
  else window.open(data.signedUrl, "_blank", "noopener");
}

/** Ajusta manualmente uma data financeira ainda em aberto, sem alterar o status. */
export function AjustarDataContaDialog({ tipo, id, dataInicial, onFechar }: {
  tipo: "receber" | "pagar";
  id: string;
  dataInicial: string;
  onFechar: () => void;
}) {
  const qc = useQueryClient();
  const [data, setData] = useState(dataInicial);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (!data) return toast.error("Informe a nova data.");
    setSalvando(true);
    const tabela = tipo === "receber" ? "contas_receber" : "contas_pagar";
    const campo = tipo === "receber" ? "vencimento" : "data_prevista";
    const manual = tipo === "receber" ? "vencimento_manual" : "data_prevista_manual";
    const { data: atualizadas, error } = await db.from(tabela)
      .update({ [campo]: data, [manual]: true })
      .eq("id", id)
      .in("status", tipo === "receber" ? ["aberto"] : ["pendente", "aprovado"])
      .select("id");
    setSalvando(false);
    if (error) return toast.error(mensagemErro(error));
    if (!atualizadas?.length) return toast.error("O lançamento não está mais em aberto. Atualize a página.");
    toast.success("Data financeira ajustada.");
    invalidar(qc);
    onFechar();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{tipo === "receber" ? "Ajustar vencimento" : "Ajustar previsão de pagamento"}</DialogTitle>
          <DialogDescription>A alteração fica registrada no histórico financeiro.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label>Nova data *</Label>
          <Input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : "Salvar data"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
