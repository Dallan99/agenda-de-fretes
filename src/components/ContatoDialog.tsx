import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { perfisQuery, type Contato } from "@/lib/contatos";
import { formatarTelefone, MODAIS, normalizarModais, normalizarTelefone, ufDoTelefone, UFS } from "@/lib/telefone";

type Props = {
  aberto: boolean;
  onFechar: () => void;
  contato: Contato | null;
  todos: Contato[];
};

export function ContatoDialog({ aberto, onFechar, contato, todos }: Props) {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();
  const { data: perfis } = useQuery(perfisQuery);
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [uf, setUf] = useState("");
  const [cidade, setCidade] = useState("");
  const [modais, setModais] = useState<string[]>([]);
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setNome(contato?.nome ?? "");
    setTelefone(contato?.telefone ? formatarTelefone(contato.telefone) : "");
    setEmpresa(contato?.empresa ?? "");
    setUf(contato?.uf ?? "");
    setCidade(contato?.cidade_regiao ?? "");
    setModais(normalizarModais(contato?.modais));
    setObs(contato?.observacao ?? "");
  }, [aberto, contato]);

  const telNorm = useMemo(() => normalizarTelefone(telefone), [telefone]);
  const duplicado = useMemo(
    () => (telNorm ? todos.find((c) => c.telefone === telNorm && c.id !== contato?.id) : undefined),
    [telNorm, todos, contato],
  );

  function aoSairTelefone() {
    if (!telNorm) return;
    setTelefone(formatarTelefone(telNorm));
    if (!uf) {
      const u = ufDoTelefone(telNorm);
      if (u) setUf(u);
    }
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) { toast.error("Informe o nome."); return; }
    if (telefone.trim() && !telNorm) { toast.error("Telefone inválido. Informe com DDD."); return; }
    setSalvando(true);
    const dados = {
      nome: nome.trim(),
      telefone: telNorm,
      empresa: empresa.trim() || null,
      uf: uf || (telNorm ? ufDoTelefone(telNorm) : null),
      cidade_regiao: cidade.trim() || null,
      modais: normalizarModais(modais),
      observacao: obs.trim() || null,
    };
    const { error } = contato
      ? await supabase.from("contatos").update(dados).eq("id", contato.id)
      : await supabase.from("contatos").insert(dados);
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    toast.success(contato ? "Contato atualizado." : "Contato adicionado.");
    qc.invalidateQueries({ queryKey: ["contatos"] });
    onFechar();
  }

  async function excluir() {
    if (!contato) return;
    const { error } = await supabase.from("contatos").update({ ativo: false }).eq("id", contato.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Contato excluído.");
    qc.invalidateQueries({ queryKey: ["contatos"] });
    setConfirmarExclusao(false);
    onFechar();
  }

  const fmt = (d: string) => new Date(d).toLocaleString("pt-BR");

  return (
    <>
      <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{contato ? "Editar contato" : "Novo contato"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f-nome">Nome *</Label>
              <Input id="f-nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-tel">Telefone / WhatsApp</Label>
              <Input
                id="f-tel"
                inputMode="tel"
                placeholder="(11) 98101-1299"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                onBlur={aoSairTelefone}
              />
              {telefone && !telNorm && <p className="text-xs text-destructive">Número incompleto — inclua o DDD.</p>}
              {duplicado && (
                <p className="flex items-center gap-1 text-xs font-medium text-action">
                  <AlertTriangle className="h-3.5 w-3.5" /> Já cadastrado como “{duplicado.nome}”.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-emp">Empresa</Label>
              <Input id="f-emp" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>UF</Label>
              <Select value={uf || "_"} onValueChange={(v) => setUf(v === "_" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_">—</SelectItem>
                  {UFS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-cid">Cidade / região</Label>
              <Input id="f-cid" value={cidade} onChange={(e) => setCidade(e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Modais</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MODAIS.map((m) => (
                  <label key={m} className="flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm hover:bg-muted">
                    <Checkbox
                      checked={modais.includes(m)}
                      onCheckedChange={(c) => setModais((prev) => (c ? [...prev, m] : prev.filter((x) => x !== m)))}
                    />
                    {m}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="f-obs">Observação</Label>
              <Textarea id="f-obs" rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
            </div>
            {contato && (
              <div className="text-xs text-muted-foreground sm:col-span-2">
                Criado por {perfis?.[contato.criado_por ?? ""] ?? "—"} em {fmt(contato.criado_em)} · Editado por{" "}
                {perfis?.[contato.atualizado_por ?? ""] ?? "—"} em {fmt(contato.atualizado_em)}
              </div>
            )}
            <DialogFooter className="gap-2 sm:col-span-2 sm:justify-between">
              {contato && isAdmin ? (
                <Button type="button" variant="ghost" className="text-destructive" onClick={() => setConfirmarExclusao(true)}>
                  <Trash2 className="h-4 w-4" /> Excluir
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onFechar}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={salvando} className="bg-action text-action-foreground hover:bg-action/90">
                  {duplicado ? "Salvar mesmo assim" : "Salvar"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmarExclusao} onOpenChange={setConfirmarExclusao}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir contato?</AlertDialogTitle>
            <AlertDialogDescription>
              “{contato?.nome}” deixará de aparecer nas buscas. O registro fica guardado e pode ser recuperado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={excluir} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
