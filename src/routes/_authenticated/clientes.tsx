import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { brl, clientesQuery, fretesQuery, type Cliente } from "@/lib/fretes";
import { semAcento, UFS } from "@/lib/telefone";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { title: "Clientes – ConexVelo ONE" },
      { name: "description", content: "Cadastro de clientes e embarcadores com faturamento e margem." },
      { property: "og:title", content: "Clientes – ConexVelo ONE" },
      { property: "og:description", content: "Cadastro de clientes e embarcadores com faturamento e margem." },
    ],
  }),
  component: Clientes,
});

function Clientes() {
  const { data: clientes = [] } = useQuery(clientesQuery);
  const { data: fretes = [] } = useQuery(fretesQuery);
  const [q, setQ] = useState("");
  const [editando, setEditando] = useState<Partial<Cliente> | null>(null);

  const stats = useMemo(() => {
    const m: Record<string, { n: number; fat: number; margem: number }> = {};
    for (const f of fretes) {
      if (!f.cliente_id || f.status === "cancelado") continue;
      const s = (m[f.cliente_id] ??= { n: 0, fat: 0, margem: 0 });
      s.n++;
      if (["contratado", "carregamento", "transito", "concluido"].includes(f.status)) {
        s.fat += Number(f.valor_cliente) * f.qtd_veiculos;
        s.margem += Number(f.margem ?? 0) * f.qtd_veiculos;
      }
    }
    return m;
  }, [fretes]);

  const lista = clientes.filter((c) =>
    semAcento([c.razao_social, c.nome_fantasia, c.cnpj, c.cidade].join(" ")).includes(semAcento(q)),
  );

  return (
    <main className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold text-brand">Clientes</h1>
        <div className="flex-1" />
        <Input placeholder="Buscar cliente..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-64" />
        <Button variant="action" onClick={() => setEditando({ prazo_pagamento_dias: 30 })}>
          <Plus className="h-4 w-4" /> Novo cliente
        </Button>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Cliente</th>
              <th className="px-3 py-2">CNPJ</th>
              <th className="px-3 py-2">Cidade</th>
              <th className="px-3 py-2 text-right">Fretes</th>
              <th className="px-3 py-2 text-right">Faturamento</th>
              <th className="px-3 py-2 text-right">Margem</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {lista.map((c) => {
              const s = stats[c.id];
              return (
                <tr key={c.id}>
                  <td className="px-3 py-2">
                    <div className="font-medium">{c.nome_fantasia || c.razao_social}</div>
                    {c.nome_fantasia && <div className="text-xs text-muted-foreground">{c.razao_social}</div>}
                  </td>
                  <td className="px-3 py-2">{c.cnpj}</td>
                  <td className="px-3 py-2">{[c.cidade, c.uf].filter(Boolean).join("/")}</td>
                  <td className="px-3 py-2 text-right">{s?.n ?? 0}</td>
                  <td className="px-3 py-2 text-right">{brl(s?.fat)}</td>
                  <td className="px-3 py-2 text-right">{brl(s?.margem)}</td>
                  <td className="px-3 py-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => setEditando(c)} aria-label="Editar">
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {lista.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">Nenhum cliente cadastrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {editando && <ClienteDialog cliente={editando} onFechar={() => setEditando(null)} />}
    </main>
  );
}

function ClienteDialog({ cliente, onFechar }: { cliente: Partial<Cliente>; onFechar: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Partial<Cliente>>(cliente);
  const [salvando, setSalvando] = useState(false);
  const set = (k: keyof Cliente, v: string | number | null) => setF((p) => ({ ...p, [k]: v }));

  async function salvar(): Promise<unknown> {
    if (!f.razao_social?.trim()) return toast.error("Informe a razão social.");
    const cnpj = f.cnpj?.replace(/\D/g, "") || null;
    if (cnpj && cnpj.length !== 14 && cnpj.length !== 11) return toast.error("CNPJ/CPF inválido.");
    setSalvando(true);
    const dados = {
      razao_social: f.razao_social.trim(), nome_fantasia: f.nome_fantasia || null, cnpj,
      contato_nome: f.contato_nome || null, telefone: f.telefone || null, email: f.email || null,
      endereco: f.endereco || null, cidade: f.cidade || null, uf: f.uf || null,
      condicoes_comerciais: f.condicoes_comerciais || null, prazo_pagamento_dias: Number(f.prazo_pagamento_dias) || 0,
    };
    const { error } = f.id
      ? await supabase.from("clientes").update(dados).eq("id", f.id)
      : await supabase.from("clientes").insert(dados);
    setSalvando(false);
    if (error) return toast.error(error.code === "23505" ? "Já existe um cliente com este CNPJ." : error.message);
    toast.success("Cliente salvo.");
    qc.invalidateQueries({ queryKey: ["clientes"] });
    onFechar();
  }

  const campo = (k: keyof Cliente, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input value={(f[k] as string | number | null) ?? ""} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{f.id ? "Editar cliente" : "Novo cliente"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {campo("razao_social", "Razão social *")}
          {campo("nome_fantasia", "Nome fantasia")}
          {campo("cnpj", "CNPJ")}
          {campo("contato_nome", "Contato")}
          {campo("telefone", "Telefone")}
          {campo("email", "E-mail", { type: "email" })}
          <div className="sm:col-span-2">{campo("endereco", "Endereço")}</div>
          {campo("cidade", "Cidade")}
          <div className="space-y-1">
            <Label>UF</Label>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={f.uf ?? ""} onChange={(e) => set("uf", e.target.value || null)}>
              <option value="">—</option>
              {UFS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </div>
          {campo("prazo_pagamento_dias", "Prazo de pagamento (dias)", { type: "number", min: 0 })}
          <div className="space-y-1 sm:col-span-2">
            <Label>Condições comerciais</Label>
            <Textarea value={f.condicoes_comerciais ?? ""} onChange={(e) => set("condicoes_comerciais", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button onClick={salvar} disabled={salvando}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
