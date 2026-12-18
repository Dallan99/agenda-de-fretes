import { createFileRoute, redirect } from "@tanstack/react-router";
import { obterRolesUsuarioAtual } from "@/lib/usuarios.functions";
import { perfilEhAdmin, resolverPerfil } from "@/lib/auth";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download, FileUp, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { contatosQuery } from "@/lib/contatos";
import { detectarModais, formatarTelefone, interpretarModais, normalizarTelefone, semAcento, ufDoTelefone, UFS } from "@/lib/telefone";

export const Route = createFileRoute("/_authenticated/importar")({
  beforeLoad: async () => {
    const roles = await obterRolesUsuarioAtual();
    if (!perfilEhAdmin(resolverPerfil(roles))) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Importar planilha – Agenda de Fretes" },
      { name: "description", content: "Importe contatos de transportadores a partir de planilhas Excel ou CSV." },
      { property: "og:title", content: "Importar planilha – Agenda de Fretes" },
      { property: "og:description", content: "Importe contatos de transportadores a partir de planilhas Excel ou CSV." },
    ],
  }),
  component: Importar,
});

async function baixarModeloContatos() {
  const XLSX = await import("xlsx");
  const cabecalhos = ["Nome", "Telefone / WhatsApp", "Empresa / Transportadora", "UF", "Região", "Tipo de veículo", "Observação"];
  const contatos = XLSX.utils.aoa_to_sheet([cabecalhos]);
  contatos["!cols"] = [28, 22, 32, 10, 24, 22, 36].map((wch) => ({ wch }));
  contatos["!autofilter"] = { ref: "A1:G1" };
  contatos["!freeze"] = { xSplit: 0, ySplit: 1, topLeftCell: "A2", activePane: "bottomLeft", state: "frozen" };
  const instrucoes = XLSX.utils.aoa_to_sheet([
    ["INSTRUÇÕES PARA IMPORTAÇÃO DE CONTATOS"],
    ["Preencha uma linha para cada contato."],
    ["Nome e Telefone / WhatsApp são obrigatórios."],
    ["Mantenha telefone como texto para preservar o código de área e zeros."],
    ["Empresa / Transportadora: nome da empresa vinculada ao contato, quando houver."],
    ["UF: informe a sigla do estado com duas letras. Se ficar em branco, o sistema poderá tentar identificar pela região do telefone."],
    ["Região: informe cidade ou região de atuação."],
    ["Tipo de veículo: informe um ou mais tipos separados por vírgula."],
    ["Observação: campo livre e opcional."],
    ["Não altere os títulos das colunas e não inclua linhas de exemplo."],
  ]);
  instrucoes["!cols"] = [{ wch: 110 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, contatos, "Contatos");
  XLSX.utils.book_append_sheet(wb, instrucoes, "Instruções");
  XLSX.writeFile(wb, "modelo_importacao_contatos_conexvelo.xlsx");
}

const CAMPOS = [
  { chave: "nome", rotulo: "Nome", dicas: ["nome", "contato", "motorista"] },
  { chave: "telefone", rotulo: "Telefone / WhatsApp", dicas: ["telefone", "whatsapp", "celular", "fone", "numero", "zap"] },
  { chave: "empresa", rotulo: "Empresa / Transportadora", dicas: ["empresa", "transportadora", "razao"] },
  { chave: "uf", rotulo: "UF", dicas: ["uf", "estado"] },
  { chave: "regiao", rotulo: "Região", dicas: ["regiao", "cidade", "local"] },
  { chave: "modal", rotulo: "Tipo de veículo", dicas: ["modal", "veiculo", "tipo", "caminhao"] },
  { chave: "obs", rotulo: "Observação", dicas: ["obs", "observacao", "nota"] },
] as const;
type Chave = (typeof CAMPOS)[number]["chave"];

type Linha = {
  n: number;
  nome: string;
  telefone: string | null;
  empresa: string | null;
  uf: string | null;
  cidade_regiao: string | null;
  modais: string[];
  modalPeloNome: boolean;
  observacao: string | null;
  status: "novo" | "duplicado" | "erro";
  erro?: string;
  existenteId?: string;
  existenteNome?: string;
};

function Importar() {
  const { isAdmin, loading } = useAuth();
  const qc = useQueryClient();
  const { data: existentes = [] } = useQuery(contatosQuery);
  const [cabecalhos, setCabecalhos] = useState<string[]>([]);
  const [dados, setDados] = useState<unknown[][]>([]);
  const [mapa, setMapa] = useState<Record<Chave, number>>({} as Record<Chave, number>);
  const [arquivo, setArquivo] = useState("");
  const [aba, setAba] = useState<"novo" | "duplicado" | "erro">("novo");
  const [acaoDup, setAcaoDup] = useState<"ignorar" | "atualizar">("ignorar");
  const [importando, setImportando] = useState(false);

  async function lerArquivo(f: File) {
    const XLSX = await import("xlsx");
    const buf = await f.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0] ?? ""];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "", raw: false });
    const cab = (rows[0] ?? []).map((c) => String(c ?? "").trim());
    setCabecalhos(cab);
    setDados(rows.slice(1).filter((r) => r.some((c) => String(c ?? "").trim())));
    setArquivo(f.name);
    const novo = {} as Record<Chave, number>;
    for (const campo of CAMPOS) {
      const idx = cab.findIndex((h) => campo.dicas.some((d) => semAcento(h).includes(d)));
      novo[campo.chave] = idx;
    }
    setMapa(novo);
  }

  const linhas = useMemo<Linha[]>(() => {
    const porTel = new Map(existentes.filter((c) => c.telefone).map((c) => [c.telefone!, c]));
    const vistos = new Set<string>();
    const pega = (r: unknown[], k: Chave) => ((mapa[k] ?? -1) >= 0 ? String(r[mapa[k]!] ?? "").trim() : "");
    return dados.map((r, i) => {
      const nome = pega(r, "nome");
      const telBruto = pega(r, "telefone");
      const telefone = normalizarTelefone(telBruto);
      let modais: string[] = interpretarModais(pega(r, "modal"));
      let modalPeloNome = false;
      if (!modais.length) {
        modais = detectarModais(nome);
        modalPeloNome = modais.length > 0;
      }
      const ufCel = pega(r, "uf").toUpperCase();
      const uf = UFS.includes(ufCel) ? ufCel : ufDoTelefone(telefone);
      const base = {
        n: i + 2,
        nome,
        telefone,
        empresa: pega(r, "empresa") || null,
        uf,
        cidade_regiao: pega(r, "regiao") || null,
        modais,
        modalPeloNome,
        observacao: pega(r, "obs") || null,
      };
      if (!nome) return { ...base, status: "erro", erro: "Sem nome" };
      if (!telefone) return { ...base, status: "erro", erro: telBruto ? `Telefone inválido: ${telBruto}` : "Sem telefone" };
      if (vistos.has(telefone)) return { ...base, status: "erro", erro: "Repetido na planilha" };
      vistos.add(telefone);
      const ex = porTel.get(telefone);
      if (ex) return { ...base, status: "duplicado", existenteId: ex.id, existenteNome: ex.nome };
      return { ...base, status: "novo" };
    });
  }, [dados, mapa, existentes]);

  const cont = { novo: 0, duplicado: 0, erro: 0 };
  for (const l of linhas) cont[l.status]++;
  const listadas = linhas.filter((l) => l.status === aba);

  async function importar() {
    setImportando(true);
    try {
      const campos = (l: Linha) => ({
        nome: l.nome,
        telefone: l.telefone,
        empresa: l.empresa,
        uf: l.uf,
        cidade_regiao: l.cidade_regiao,
        modais: l.modais,
        observacao: l.observacao,
      });
      const novos = linhas.filter((l) => l.status === "novo").map(campos);
      for (let i = 0; i < novos.length; i += 500) {
        const { error } = await supabase.from("contatos").insert(novos.slice(i, i + 500));
        if (error) throw error;
      }
      let atualizados = 0;
      if (acaoDup === "atualizar") {
        const dups = linhas.filter((l) => l.status === "duplicado");
        for (let i = 0; i < dups.length; i += 20) {
          await Promise.all(
            dups.slice(i, i + 20).map(async (l) => {
              const { error } = await supabase.from("contatos").update(campos(l)).eq("id", l.existenteId!);
              if (error) throw error;
            }),
          );
          atualizados += Math.min(20, dups.length - i);
        }
      }
      toast.success(`${novos.length} contatos importados${atualizados ? `, ${atualizados} atualizados` : ""}.`);
      qc.invalidateQueries({ queryKey: ["contatos"] });
      setDados([]);
      setCabecalhos([]);
      setArquivo("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao importar");
    } finally {
      setImportando(false);
    }
  }

  if (loading) return null;
  if (!isAdmin)
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center text-muted-foreground">
        A importação é exclusiva para administradores.
      </main>
    );

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Importar planilha</h1>
          <p className="text-sm text-muted-foreground">Arquivos .xlsx ou .csv. A primeira linha deve conter os nomes das colunas.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void baixarModeloContatos()}><Download className="h-4 w-4" /> Baixar modelo Excel</Button>
      </div>

      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed bg-card p-8 text-center hover:border-action">
        <FileUp className="h-8 w-8 text-action" />
        <span className="font-medium">{arquivo || "Clique para escolher o arquivo"}</span>
        {arquivo && <span className="text-xs text-muted-foreground">{dados.length} linhas encontradas</span>}
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && lerArquivo(e.target.files[0])}
        />
      </label>

      {cabecalhos.length > 0 && (
        <>
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">1. Relacione as colunas</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CAMPOS.map((c) => (
                <div key={c.chave} className="space-y-1">
                  <Label className="text-xs">{c.rotulo}</Label>
                  <Select
                    value={String(mapa[c.chave] ?? -1)}
                    onValueChange={(v) => setMapa((m) => ({ ...m, [c.chave]: Number(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="-1">— não usar —</SelectItem>
                      {cabecalhos.map((h, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {h || `Coluna ${i + 1}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Vários tipos de veículo na mesma célula devem ser separados por vírgula. Sem tipo, tentamos identificar pelo nome.
            </p>
          </section>

          <section className="rounded-xl border bg-card p-4">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="font-semibold">2. Prévia</h2>
              <Tabs value={aba} onValueChange={(v) => setAba(v as typeof aba)}>
                <TabsList>
                  <TabsTrigger value="novo">Novos ({cont.novo})</TabsTrigger>
                  <TabsTrigger value="duplicado">Duplicados ({cont.duplicado})</TabsTrigger>
                  <TabsTrigger value="erro">Com erro ({cont.erro})</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
            <div className="max-h-[420px] overflow-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-primary text-left text-primary-foreground">
                  <tr>
                    <th className="px-2 py-2">Linha</th>
                    <th className="px-2 py-2">Nome</th>
                    <th className="px-2 py-2">Telefone</th>
                    <th className="px-2 py-2">UF</th>
                    <th className="px-2 py-2">Modais</th>
                    <th className="px-2 py-2">{aba === "erro" ? "Erro" : aba === "duplicado" ? "Já cadastrado como" : "Empresa"}</th>
                  </tr>
                </thead>
                <tbody>
                  {listadas.slice(0, 300).map((l) => (
                    <tr key={l.n} className="border-t">
                      <td className="px-2 py-1.5 text-muted-foreground">{l.n}</td>
                      <td className="px-2 py-1.5">{l.nome}</td>
                      <td className="px-2 py-1.5 tabular-nums">{formatarTelefone(l.telefone)}</td>
                      <td className="px-2 py-1.5">{l.uf}</td>
                      <td className="px-2 py-1.5">
                        {l.modais.join(", ")}
                        {l.modalPeloNome && <span className="ml-1 text-xs text-action">(pelo nome)</span>}
                      </td>
                      <td className="px-2 py-1.5 text-muted-foreground">
                        {aba === "erro" ? <span className="text-destructive">{l.erro}</span> : aba === "duplicado" ? l.existenteNome : l.empresa}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {listadas.length > 300 && <p className="p-2 text-center text-xs text-muted-foreground">Mostrando 300 de {listadas.length}.</p>}
              {listadas.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nada aqui.</p>}
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="mb-2 font-semibold">3. Duplicados</h2>
              <RadioGroup value={acaoDup} onValueChange={(v) => setAcaoDup(v as typeof acaoDup)} className="flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="ignorar" /> Ignorar
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value="atualizar" /> Atualizar com os dados da planilha
                </label>
              </RadioGroup>
            </div>
            <Button
              className="bg-action text-action-foreground hover:bg-action/90 sm:ml-auto"
              size="lg"
              disabled={importando || (cont.novo === 0 && (acaoDup === "ignorar" || cont.duplicado === 0))}
              onClick={importar}
            >
              {importando && <Loader2 className="h-4 w-4 animate-spin" />}
              Importar {cont.novo} novos{acaoDup === "atualizar" && cont.duplicado ? ` e atualizar ${cont.duplicado}` : ""}
            </Button>
          </section>
        </>
      )}
    </main>
  );
}
