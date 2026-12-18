import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Building2, Download, FileUp, Pencil, Plus } from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { brl, clientesQuery, fretesQueryFor, type Cliente } from "@/lib/fretes";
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
  const { perfil } = useAuth();
  const podeVerReceita = perfil !== "operacional";
  const { data: clientes = [] } = useQuery(clientesQuery);
  const { data: fretes = [] } = useQuery(fretesQueryFor(perfil));
  const [q, setQ] = useState("");
  const [situacao, setSituacao] = useState<"todos" | "ativos" | "inativos">("ativos");
  const [ordem, setOrdem] = useState<"az" | "za" | "recentes">("az");
  const [limite, setLimite] = useState(25);
  const [editando, setEditando] = useState<Partial<Cliente> | null>(null);

  const stats = useMemo(() => {
    const m: Record<string, { n: number; fat: number; margem: number }> = {};
    for (const f of fretes) {
      if (!f.cliente_id || f.status === "cancelado") continue;
      const s = (m[f.cliente_id] ??= { n: 0, fat: 0, margem: 0 });
      s.n++;
      if (podeVerReceita && ["contratado", "carregamento", "transito", "concluido"].includes(f.status)) {
        s.fat += Number(f.valor_cliente) * f.qtd_veiculos;
        s.margem += Number(f.margem ?? 0) * f.qtd_veiculos;
      }
    }
    return m;
  }, [fretes, podeVerReceita]);

  const lista = useMemo(() => {
    const filtrados = clientes.filter((c) =>
      semAcento([c.razao_social, c.nome_fantasia, c.cnpj, c.cidade].join(" ")).includes(semAcento(q)) &&
      (situacao === "todos" || (situacao === "ativos" ? c.ativo : !c.ativo)),
    );
    return filtrados.sort((a,b) => ordem === "recentes"
      ? new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()
      : ordem === "za"
        ? (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social,"pt-BR") * -1
        : (a.nome_fantasia || a.razao_social).localeCompare(b.nome_fantasia || b.razao_social,"pt-BR"));
  }, [clientes,q,situacao,ordem]);
  const exibidos = lista.slice(0,limite);
  function exportar(){const rows=lista.map(c=>({Cliente:c.nome_fantasia||c.razao_social,"Razão social":c.razao_social,CNPJ:c.cnpj??"",Cidade:[c.cidade,c.uf].filter(Boolean).join("/"),Fretes:stats[c.id]?.n??0,...(podeVerReceita?{Faturamento:stats[c.id]?.fat??0,Margem:stats[c.id]?.margem??0}:{}),Status:c.ativo?"Ativo":"Inativo"}));const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Clientes");XLSX.writeFile(wb,"conexvelo-clientes.xlsx");}


  return (
    <main className="flex-1 space-y-5 bg-background p-4 md:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div><h1 className="text-3xl">CLIENTES</h1><p className="mt-1 text-sm text-muted-foreground">Embarcadores, condições comerciais e contatos.</p></div>
        <div className="flex-1"/>
        <Button variant="outline" onClick={exportar}><Download className="h-4 w-4"/> Exportar Excel</Button>
        <Button variant="action" onClick={() => setEditando({ prazo_pagamento_dias: 30, ativo: true })}><Plus className="h-4 w-4"/> Novo cliente</Button>
      </div>
      <section className="flex flex-col gap-3 rounded-xl border bg-card p-3 md:flex-row">
        <Input aria-label="Buscar clientes" placeholder="Buscar por nome, CNPJ ou cidade" value={q} onChange={e=>{setQ(e.target.value);setLimite(25);}} className="min-w-0 flex-1"/>
        <select aria-label="Situação do cliente" className="h-10 rounded-md border bg-background px-3 text-sm md:w-44" value={situacao} onChange={e=>{setSituacao(e.target.value as typeof situacao);setLimite(25);}}><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="todos">Todos</option></select>
        <select aria-label="Ordenação" className="h-10 rounded-md border bg-background px-3 text-sm md:w-48" value={ordem} onChange={e=>setOrdem(e.target.value as typeof ordem)}><option value="az">Nome (A–Z)</option><option value="za">Nome (Z–A)</option><option value="recentes">Mais recentes</option></select>
      </section>
      {lista.length===0 ? <section className="flex flex-col items-center rounded-xl border border-dashed bg-card px-5 py-14 text-center"><div className="mb-4 rounded-xl bg-muted p-4"><Building2 className="h-8 w-8 text-muted-foreground"/></div><h2 className="text-xl">{q || situacao !== "ativos" ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}</h2><p className="mt-1 max-w-md text-sm text-muted-foreground">{q || situacao !== "ativos" ? "Altere a busca ou os filtros para visualizar outros clientes." : "Cadastre o primeiro embarcador para começar a lançar fretes."}</p>{!q && situacao === "ativos" && <Button className="mt-4" variant="action" onClick={()=>setEditando({prazo_pagamento_dias:30,ativo:true})}><Plus className="h-4 w-4"/> Novo cliente</Button>}</section> : <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-medium">{lista.length.toLocaleString("pt-BR")} clientes</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase text-muted-foreground"><tr><th className="px-3 py-3">Cliente</th><th className="px-3 py-3">CNPJ</th><th className="px-3 py-3">Cidade</th><th className="px-3 py-3 text-right">Fretes</th>{podeVerReceita && <><th className="px-3 py-3 text-right">Faturamento</th><th className="px-3 py-3 text-right">Margem</th></>}<th className="px-3 py-3">Status</th><th className="px-3 py-3"/></tr></thead>
          <tbody className="divide-y">{exibidos.map(c=>{const s=stats[c.id];return <tr key={c.id} className="hover:bg-muted/30"><td className="px-3 py-3"><div className="font-medium">{c.nome_fantasia||c.razao_social}</div>{c.nome_fantasia&&<div className="text-xs text-muted-foreground">{c.razao_social}</div>}</td><td className="px-3 py-3">{c.cnpj||"—"}</td><td className="px-3 py-3">{[c.cidade,c.uf].filter(Boolean).join("/")||"—"}</td><td className="px-3 py-3 text-right tabular-nums">{s?.n??0}</td>{podeVerReceita && <><td className="px-3 py-3 text-right tabular-nums">{brl(s?.fat??0)}</td><td className="px-3 py-3 text-right tabular-nums">{brl(s?.margem??0)}</td></>}<td className="px-3 py-3"><span className={c.ativo?"text-emerald-700 dark:text-emerald-300":"text-muted-foreground"}>{c.ativo?"Ativo":"Inativo"}</span></td><td className="px-3 py-3 text-right"><Button size="icon" variant="ghost" onClick={()=>setEditando(c)} aria-label="Editar cliente"><Pencil className="h-4 w-4"/></Button></td></tr>;})}</tbody>
        </table></div>
        {exibidos.length<lista.length&&<div className="border-t p-3 text-center"><Button variant="outline" onClick={()=>setLimite(n=>n+25)}>Carregar mais</Button></div>}
      </section>}
            {editando && <ClienteDialog cliente={editando} clientes={clientes} onFechar={() => setEditando(null)} />}
    </main>
  );
}

const CAMPOS_IMPORTACAO = [
  { chave: "razao_social", rotulo: "Razão social", aliases: ["razao social", "razao", "empresa", "nome da empresa"] },
  { chave: "nome_fantasia", rotulo: "Nome fantasia", aliases: ["nome fantasia", "fantasia"] },
  { chave: "cnpj", rotulo: "CNPJ", aliases: ["cnpj", "documento", "cpf cnpj"] },
  { chave: "contato_nome", rotulo: "Contato", aliases: ["contato", "responsavel", "nome do contato"] },
  { chave: "telefone", rotulo: "Telefone", aliases: ["telefone", "celular", "whatsapp", "fone"] },
  { chave: "email", rotulo: "E-mail", aliases: ["email", "e mail", "email comercial"] },
  { chave: "endereco", rotulo: "Endereço", aliases: ["endereco", "logradouro", "rua", "endereco completo"] },
  { chave: "cidade", rotulo: "Cidade", aliases: ["cidade", "municipio"] },
  { chave: "uf", rotulo: "UF", aliases: ["uf", "estado"] },
  { chave: "prazo_pagamento_dias", rotulo: "Prazo de pagamento", aliases: ["prazo", "prazo pagamento", "prazo de pagamento", "prazo de pagamento dias", "dias para pagamento"] },
  { chave: "condicoes_comerciais", rotulo: "Condições comerciais", aliases: ["condicoes comerciais", "condicoes de pagamento", "observacoes comerciais"] },
] as const;

type CampoImportacao = (typeof CAMPOS_IMPORTACAO)[number]["chave"];
type DadosImportacao = { nomeArquivo: string; cabecalhos: string[]; linha: unknown[]; mapa: Record<CampoImportacao, number>; outrasLinhas: number };

function normalizarCabecalho(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function validarCnpjImportado(valor: string) {
  const cnpj = valor.replace(/\D/g, "");
  if (!cnpj) return true;
  if (cnpj.length === 11) return true;
  if (cnpj.length !== 14 || /^([0-9])\1{13}$/.test(cnpj)) return false;
  const calcular = (base: string, pesos: number[]) => {
    const soma = base.split("").reduce((total, digito, i) => total + Number(digito) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const primeiro = calcular(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = calcular(cnpj.slice(0, 12) + primeiro, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return cnpj.endsWith(`${primeiro}${segundo}`);
}

function baixarModeloImportacao() {
  const cabecalhos = CAMPOS_IMPORTACAO.map((campo) => campo.rotulo);
  const exemplo = [
    "EXEMPLO - NÃO IMPORTAR",
    "Empresa Exemplo",
    "12.345.678/0001-95",
    "João da Silva",
    "11999999999",
    "contato@exemplo.com.br",
    "Rua Exemplo, 100",
    "Barueri",
    "SP",
    "30",
    "Pagamento em 30 dias",
  ];
  const clientes = XLSX.utils.aoa_to_sheet([cabecalhos, exemplo]);
  clientes["!cols"] = [28, 24, 22, 22, 18, 30, 32, 20, 8, 22, 34].map((wch) => ({ wch }));
  clientes["!autofilter"] = { ref: "A1:K2" };
  clientes["!freeze"] = { xSplit: 0, ySplit: 1, topLeftCell: "A2", activePane: "bottomLeft", state: "frozen" };

  const instrucoes = XLSX.utils.aoa_to_sheet([
    ["INSTRUÇÕES PARA IMPORTAÇÃO DE CLIENTES"],
    ["1. Preencha uma linha para cada cliente, abaixo do cabeçalho."],
    ["2. Não altere os nomes das colunas da primeira linha."],
    ["3. Evite espaços em branco desnecessários."],
    ["4. Informe um CNPJ válido para cada empresa."],
    ["5. Mantenha CNPJ e telefone como texto para preservar zeros à esquerda."],
    ["6. A primeira linha de dados é um exemplo e está marcada EXEMPLO - NÃO IMPORTAR."],
    ["7. Apague ou mantenha a linha de exemplo; ela será ignorada pelo importador."],
    ["8. Salve o arquivo no formato XLSX antes de importar."],
    ["9. A importação atual preenche um cliente por vez. Para vários clientes, importe cada linha individualmente."],
  ]);
  instrucoes["!cols"] = [{ wch: 112 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, clientes, "Clientes");
  XLSX.utils.book_append_sheet(workbook, instrucoes, "Instruções");
  XLSX.writeFile(workbook, "modelo_importacao_clientes_conexvelo.xlsx");
}

function ClienteDialog({ cliente, clientes, onFechar }: { cliente: Partial<Cliente>; clientes: Cliente[]; onFechar: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Partial<Cliente>>(cliente);
  const [salvando, setSalvando] = useState(false);
  const [importacao, setImportacao] = useState<DadosImportacao | null>(null);
  const [confirmarSubstituicao, setConfirmarSubstituicao] = useState(false);
  const inputArquivoRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof Cliente, v: string | number | null) => setF((p) => ({ ...p, [k]: v }));

  async function lerPlanilha(arquivo: File) {
    const extensaoValida = /\.(xlsx|xls|csv)$/i.test(arquivo.name);
    if (!extensaoValida) return toast.error("Formato inválido. Selecione XLSX, XLS ou CSV.");
    if (arquivo.size > 10 * 1024 * 1024) return toast.error("A planilha deve ter no máximo 10 MB.");
    try {
      const buffer = await arquivo.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellFormula: false });
      const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
      if (!sheet) return toast.error("Não foi encontrada uma aba com dados.");
      const linhas = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", raw: false });
      const candidatas = linhas.slice(0, 10).map((linha, indice) => {
        const cabecalhos = linha.map((celula) => String(celula ?? "").trim());
        const normalizados = cabecalhos.map(normalizarCabecalho);
        const pontos = CAMPOS_IMPORTACAO.reduce((total, campo) =>
          total + (normalizados.some((cab) => campo.aliases.some((alias) => cab === normalizarCabecalho(alias))) ? 1 : 0), 0);
        return { indice, cabecalhos, pontos };
      });
      const escolhida = candidatas.sort((a, b) => b.pontos - a.pontos)[0];
      if (!escolhida || !escolhida.cabecalhos.some(Boolean)) return toast.error("Não foi possível identificar os cabeçalhos da planilha.");
      const dados = linhas.slice(escolhida.indice + 1).filter((linha) => {
        if (!linha.some((celula) => String(celula ?? "").trim())) return false;
        const primeiraCelula = normalizarCabecalho(String(linha[0] ?? ""));
        return !primeiraCelula.startsWith("exemplo nao importar");
      });
      if (!dados.length) return toast.error("A planilha não contém uma linha de cliente após o cabeçalho.");
      const mapa = {} as Record<CampoImportacao, number>;
      for (const campo of CAMPOS_IMPORTACAO) {
        mapa[campo.chave] = escolhida.cabecalhos.findIndex((cab) =>
          campo.aliases.some((alias) => normalizarCabecalho(cab) === normalizarCabecalho(alias)));
      }
      setImportacao({ nomeArquivo: arquivo.name, cabecalhos: escolhida.cabecalhos, linha: dados[0], mapa, outrasLinhas: Math.max(0, dados.length - 1) });
      setConfirmarSubstituicao(false);
    } catch {
      toast.error("Não foi possível ler a planilha. Verifique se o arquivo não está protegido ou danificado.");
    }
  }

  function valorImportado(chave: CampoImportacao) {
    if (!importacao) return "";
    const indice = importacao.mapa[chave];
    return indice >= 0 ? String(importacao.linha[indice] ?? "").trim() : "";
  }

  function confirmarImportacao() {
    if (!importacao) return;
    const cnpj = valorImportado("cnpj").replace(/\D/g, "");
    if (cnpj && !validarCnpjImportado(cnpj)) return toast.error("O CNPJ/CPF informado na planilha é inválido.");
    if (cnpj && clientes.some((c) => (c.cnpj ?? "").replace(/\D/g, "") === cnpj && c.id !== f.id)) {
      return toast.error("Já existe um cliente cadastrado com este CNPJ/CPF. A importação foi bloqueada.");
    }
    const preenchidos: Partial<Cliente> = {};
    for (const campo of CAMPOS_IMPORTACAO) {
      const valor = valorImportado(campo.chave);
      if (!valor) continue;
      if (campo.chave === "prazo_pagamento_dias") {
        const prazo = Number.parseInt(valor, 10);
        if (!Number.isFinite(prazo) || prazo < 0) return toast.error("O prazo de pagamento da planilha é inválido.");
        preenchidos.prazo_pagamento_dias = prazo;
      } else if (campo.chave === "uf") {
        const uf = valor.toUpperCase();
        if (!UFS.includes(uf)) return toast.error("A UF informada na planilha não é válida.");
        preenchidos.uf = uf;
      } else {
        Object.assign(preenchidos, { [campo.chave]: campo.chave === "cnpj" ? cnpj : valor });
      }
    }
    const possuiDadosDigitados = CAMPOS_IMPORTACAO.some((campo) => String(f[campo.chave] ?? "").trim());
    if (possuiDadosDigitados && !confirmarSubstituicao) {
      setConfirmarSubstituicao(true);
      return;
    }
    setF((atual) => ({ ...atual, ...preenchidos }));
    setImportacao(null);
    setConfirmarSubstituicao(false);
    if (importacao.outrasLinhas > 0) {
      toast.success("Primeiro cliente preenchido. As demais linhas não foram importadas.");
    } else {
      toast.success("Dados da planilha preenchidos. Confira os campos antes de salvar.");
    }
  }

  async function salvar(): Promise<any> {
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
        {!f.id && (
          <section className="space-y-3 rounded-lg border border-dashed bg-muted/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Importar dados da planilha</p>
                <p className="text-xs text-muted-foreground">Excel ou CSV. O arquivo é lido neste navegador.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={baixarModeloImportacao}>
                  <Download className="h-4 w-4" /> Baixar modelo Excel
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => inputArquivoRef.current?.click()}>
                  <FileUp className="h-4 w-4" /> Importar planilha
                </Button>
              </div>
              <input ref={inputArquivoRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => {
                const arquivo = e.target.files?.[0];
                if (arquivo) void lerPlanilha(arquivo);
                e.currentTarget.value = "";
              }} />
            </div>
            {importacao && (
              <div className="space-y-3 rounded-md border bg-background p-3">
                <div>
                  <p className="text-sm font-medium">{importacao.nomeArquivo}</p>
                  <p className="text-xs text-muted-foreground">Prévia do primeiro cliente encontrado.</p>
                  {importacao.outrasLinhas > 0 && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{importacao.outrasLinhas} outra(s) linha(s) encontrada(s). Nesta tela, somente a primeira será usada.</p>}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CAMPOS_IMPORTACAO.map((campo) => (
                    <div key={campo.chave} className="space-y-1">
                      <Label className="text-xs">{campo.rotulo}</Label>
                      <select className="h-9 w-full min-w-0 rounded-md border bg-background px-2 text-xs" value={String(importacao.mapa[campo.chave])} onChange={(e) => setImportacao((atual) => atual ? ({ ...atual, mapa: { ...atual.mapa, [campo.chave]: Number(e.target.value) } }) : atual)}>
                        <option value="-1">Não importar</option>
                        {importacao.cabecalhos.map((cab, indice) => <option key={indice} value={indice}>{cab || `Coluna ${indice + 1}`}</option>)}
                      </select>
                      <p className="truncate text-xs text-muted-foreground">{valorImportado(campo.chave) || "Campo não identificado"}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Confira o mapeamento. Ao confirmar, os dados preencherão o formulário e poderão ser editados antes de salvar.</p>
                {confirmarSubstituicao && <p className="text-xs text-amber-700 dark:text-amber-300">Já existem dados digitados no formulário. Clique novamente para confirmar a substituição dos campos correspondentes.</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => { setImportacao(null); setConfirmarSubstituicao(false); }}>Cancelar importação</Button>
                  <Button type="button" size="sm" variant="action" onClick={confirmarImportacao}>{confirmarSubstituicao ? "Confirmar substituição" : "Confirmar preenchimento"}</Button>
                </div>
              </div>
            )}
          </section>
        )}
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
