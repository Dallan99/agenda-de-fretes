import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { selectClasse } from "@/components/fase4";
import { useAuth } from "@/lib/auth";
import { brl, calcularMargem, clientesQuery, dataBR, fretesQueryFor, nomeCliente } from "@/lib/fretes";
import {
  db, deInputDataHora, mensagemErro, motoristasOpcoesQuery, paraInputDataHora,
  transportadoresOpcoesQuery, veiculosOpcoesQuery, type Opcao, type StatusComissao, type Viagem,
} from "@/lib/viagens";

type Props = { viagem?: Viagem; freteId?: string; onFechar: (idCriado?: string) => void };

/** Cria uma viagem a partir de um frete, ou edita os vínculos/horários de uma existente. */
export function ViagemDialog({ viagem, freteId, onFechar }: Props) {
  const qc = useQueryClient();
  const { perfil } = useAuth();
  const podeVerReceita = perfil !== "operacional";
  const nova = !viagem;
  const podeGerirComissao = ["master", "admin"].includes(perfil);
  const fretes = useQuery(fretesQueryFor(perfil));
  const { data: clientes = [] } = useQuery(clientesQuery);
  const transportadores = useQuery(transportadoresOpcoesQuery);
  const motoristas = useQuery(motoristasOpcoesQuery);
  const veiculos = useQuery(veiculosOpcoesQuery);

  const [form, setForm] = useState({
    frete_id: viagem?.frete_id ?? freteId ?? "",
    transportador_id: viagem?.transportador_id ?? "",
    motorista_id: viagem?.motorista_id ?? "",
    veiculo_id: viagem?.veiculo_id ?? "",
    programado_para: paraInputDataHora(viagem?.programado_para),
    previsao_chegada: paraInputDataHora(viagem?.previsao_chegada),
    valor_cliente: podeVerReceita && viagem ? String(viagem.valor_cliente ?? 0) : "",
    valor_transportador: viagem ? String(viagem.valor_transportador) : "",
    comissao_status: viagem?.comissao_status ?? "pendente" as StatusComissao,
    comissao_mesa: viagem?.comissao_mesa != null ? String(viagem.comissao_mesa) : "50",
    observacoes: viagem?.observacoes ?? "",
  });
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const clientesPorId = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);
  const fretesAbertos = useMemo(
    () => (fretes.data ?? []).filter((f) => f.id === form.frete_id || !["cancelado", "concluido"].includes(f.status)),
    [fretes.data, form.frete_id],
  );
  const frete = fretes.data?.find((f) => f.id === form.frete_id);

  // Frete escolhido antes de a lista carregar (atalho da tela de Fretes): preenche os valores uma vez.
  useEffect(() => {
    if (nova && frete && form.valor_transportador === "") {
      setForm((p) => ({ ...p, ...(podeVerReceita ? { valor_cliente: String(frete.valor_cliente ?? 0) } : {}), valor_transportador: String(frete.valor_transportador) }));
    }
  }, [nova, frete, form.valor_cliente, form.valor_transportador, podeVerReceita]);

  function escolherFrete(id: string) {
    const f = fretes.data?.find((x) => x.id === id);
    setForm((p) => ({
      ...p,
      frete_id: id,
      ...(podeVerReceita && f ? { valor_cliente: String(f.valor_cliente ?? 0) } : {}),
      valor_transportador: f ? String(f.valor_transportador) : p.valor_transportador,
    }));
  }

  // Motoristas e veículos do transportador escolhido aparecem primeiro; os sem vínculo também são aceitos.
  const filtrar = (lista: Opcao[] | undefined) =>
    (lista ?? []).filter((o) => !form.transportador_id || !o.transportador_id || o.transportador_id === form.transportador_id);

  const margem = calcularMargem(Number(form.valor_cliente) || 0, Number(form.valor_transportador) || 0);

  async function salvar() {
    if (!form.frete_id) return toast.error("Escolha o frete da viagem.");
    if (Number(form.valor_cliente) < 0 || Number(form.valor_transportador) < 0) return toast.error("Valores não podem ser negativos.");
    if (podeGerirComissao && form.comissao_status === "com_comissao" && (!Number.isFinite(Number(form.comissao_mesa)) || Number(form.comissao_mesa) < 0))
      return toast.error("Informe um valor de comissão válido.");
    if (form.programado_para && form.previsao_chegada && form.previsao_chegada < form.programado_para)
      return toast.error("A previsão de chegada não pode ser anterior ao carregamento programado.");

    const corpo: Record<string, unknown> = {
      transportador_id: form.transportador_id || null,
      motorista_id: form.motorista_id || null,
      veiculo_id: form.veiculo_id || null,
      programado_para: deInputDataHora(form.programado_para),
      previsao_chegada: deInputDataHora(form.previsao_chegada),
      ...(podeVerReceita ? { valor_cliente: Number(form.valor_cliente) || 0 } : {}),
      valor_transportador: Number(form.valor_transportador) || 0,
      ...(podeGerirComissao ? {
        comissao_status: form.comissao_status,
        comissao_mesa: form.comissao_status === "com_comissao" ? (form.comissao_mesa.trim() === "" ? 50 : Number(form.comissao_mesa)) : form.comissao_status === "sem_comissao" ? 0 : null,
      } : {}),
      observacoes: form.observacoes.trim() || null,
    };
    setSalvando(true);
    let idCriado: string | undefined;
    if (nova) {
      // Origem, destino e cliente são herdados do frete pelo banco.
      const { data, error } = await db
        .from("viagens")
        .insert({ ...corpo, frete_id: form.frete_id, origem: frete?.origem ?? "", destino: frete?.destino ?? "",
          status: form.transportador_id ? "aguardando_carregamento" : "aguardando_contratacao" })
        .select("id")
        .single();
      if (error) { setSalvando(false); return toast.error(mensagemErro(error)); }
      idCriado = data?.id;
    } else {
      const { error } = await db.from("viagens").update(corpo).eq("id", viagem!.id);
      if (error) { setSalvando(false); return toast.error(mensagemErro(error)); }
    }
    setSalvando(false);
    toast.success(nova ? "Viagem criada." : "Viagem atualizada.");
    qc.invalidateQueries({ queryKey: ["viagens"] });
    qc.invalidateQueries({ queryKey: ["viagem"] });
    qc.invalidateQueries({ queryKey: ["fretes"] });
    onFechar(idCriado);
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{nova ? "Nova viagem" : `Editar viagem ${viagem!.numero}`}</DialogTitle>
        </DialogHeader>

        <div className="space-y-1">
          <Label>Frete *</Label>
          <select className={selectClasse} value={form.frete_id} disabled={!nova} onChange={(e) => escolherFrete(e.target.value)}>
            <option value="">Selecione um frete…</option>
            {fretesAbertos.map((f) => (
              <option key={f.id} value={f.id}>
                {f.codigo} · {f.origem}/{f.origem_uf ?? ""} → {f.destino}/{f.destino_uf ?? ""} · {f.tipo_veiculo}
                {f.data_carregamento ? ` · ${dataBR(f.data_carregamento)}` : ""}
              </option>
            ))}
          </select>
          {frete && (
            <p className="text-xs text-muted-foreground">
              Cliente: {nomeCliente(frete.cliente_id ? clientesPorId.get(frete.cliente_id) : undefined)}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label>Transportador</Label>
            <select className={selectClasse} value={form.transportador_id} onChange={(e) => setForm((p) => ({ ...p, transportador_id: e.target.value, motorista_id: "", veiculo_id: "" }))}>
              <option value="">A contratar</option>
              {(transportadores.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Motorista</Label>
            <select className={selectClasse} value={form.motorista_id} onChange={(e) => set("motorista_id", e.target.value)}>
              <option value="">—</option>
              {filtrar(motoristas.data).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label>Veículo</Label>
            <select className={selectClasse} value={form.veiculo_id} onChange={(e) => set("veiculo_id", e.target.value)}>
              <option value="">—</option>
              {filtrar(veiculos.data).map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          </div>
        </div>
        {transportadores.isError && (
          <p className="text-xs text-amber-600">Não foi possível carregar transportadores, motoristas ou veículos.</p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Carregamento programado</Label>
            <Input type="datetime-local" value={form.programado_para} onChange={(e) => set("programado_para", e.target.value)} />
            {nova && <p className="text-xs text-muted-foreground">Em branco, usa a data do frete.</p>}
          </div>
          <div className="space-y-1">
            <Label>Previsão de chegada</Label>
            <Input type="datetime-local" value={form.previsao_chegada} onChange={(e) => set("previsao_chegada", e.target.value)} />
          </div>
          {podeVerReceita && <div className="space-y-1">
            <Label>Valor cobrado do cliente (receita, sem ICMS)</Label>
            <Input type="number" min={0} step="0.01" value={form.valor_cliente} onChange={(e) => set("valor_cliente", e.target.value)} />
          </div>}
          <div className="space-y-1">
            <Label>Valor ao transportador</Label>
            <Input type="number" min={0} step="0.01" value={form.valor_transportador} onChange={(e) => set("valor_transportador", e.target.value)} />
          </div>
        </div>
        {podeGerirComissao && (
          <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Classificação da comissão</Label>
              <select
                className={selectClasse}
                value={form.comissao_status}
                onChange={(e) => {
                  const status = e.target.value as StatusComissao;
                  setForm((p) => ({
                    ...p,
                    comissao_status: status,
                    comissao_mesa: status === "com_comissao"
                      ? (p.comissao_status === "com_comissao" ? p.comissao_mesa : "50")
                      : status === "sem_comissao" ? "0" : "",
                  }));
                }}
              >
                <option value="pendente">Pendente de classificação</option>
                <option value="com_comissao">Com comissão</option>
                <option value="sem_comissao">Sem comissão</option>
              </select>
            </div>
            {form.comissao_status === "com_comissao" && (
              <div className="space-y-1">
                <Label>Valor da comissão (R$)</Label>
                <Input type="number" min={0} step="0.01" value={form.comissao_mesa} onChange={(e) => set("comissao_mesa", e.target.value)} />
                <p className="text-xs text-muted-foreground">Padrão de R$ 50,00. Você pode ajustar o valor.</p>
              </div>
            )}
            {form.comissao_status !== "com_comissao" && (
              <p className="self-center text-xs text-muted-foreground">
                {form.comissao_status === "sem_comissao" ? "Nenhuma comissão será considerada no resultado." : "A comissão não será considerada no resultado até ser classificada."}
              </p>
            )}
          </div>
        )}
        {podeVerReceita && <p className={`text-sm ${margem.reais < 0 ? "text-destructive" : "text-muted-foreground"}`}>
          Margem prevista (antes das despesas): <b>{brl(margem.reais)}</b> ({margem.pct}%)
        </p>}

        <div className="space-y-1">
          <Label>Observações</Label>
          <Textarea value={form.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onFechar()}>Cancelar</Button>
          <Button variant="action" onClick={salvar} disabled={salvando}>{salvando ? "Salvando…" : nova ? "Criar viagem" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
