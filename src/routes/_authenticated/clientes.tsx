import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Building2, Download, FileUp, Pencil, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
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
  const [importacaoLoteAberta, setImportacaoLoteAberta] = useState(false);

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
        <Button variant="outline" onClick={baixarModeloImportacao}><Download className="h-4 w-4"/> Baixar modelo Excel</Button>
        <Button variant="outline" onClick={() => setImportacaoLoteAberta(true)}><FileUp className="h-4 w-4"/> Importar clientes em lote</Button>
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
      {importacaoLoteAberta && <ClienteImportacaoLoteDialog clientes={clientes} onFechar={() => setImportacaoLoteAberta(false)} />}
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
  const clientes = XLSX.utils.aoa_to_sheet([cabecalhos]);
  clientes["!cols"] = [28, 24, 22, 22, 18, 30, 32, 20, 8, 22, 34].map((wch) => ({ wch }));
  clientes["!autofilter"] = { ref: "A1:K1" };
  clientes["!freeze"] = { xSplit: 0, ySplit: 1, topLeftCell: "A2", activePane: "bottomLeft", state: "frozen" };

  const instrucoes = XLSX.utils.aoa_to_sheet([
    ["INSTRUÇÕES PARA IMPORTAÇÃO DE CLIENTES"],
    ["1. Preencha uma linha para cada cliente, abaixo do cabeçalho."],
    ["2. Não altere os nomes das colunas da primeira linha."],
    ["3. Evite espaços em branco desnecessários."],
    ["4. Informe um CNPJ válido para cada empresa."],
    ["5. Mantenha CNPJ e telefone como texto para preservar zeros à esquerda."],
    ["6. Salve o arquivo no formato XLSX antes de importar."],
    ["7. A importação em lote permite revisar e cadastrar vários clientes de uma só vez."],
  ]);
  instrucoes["!cols"] = [{ wch: 112 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, clientes, "Clientes");
  XLSX.utils.book_append_sheet(workbook, instrucoes, "Instruções");
  XLSX.writeFile(workbook, "modelo_importacao_clientes_conexvelo.xlsx");
}


type LinhaLote = { id: number; numero: number; original: string[]; dados: Record<CampoImportacao,string> };
type ValidadaLote = LinhaLote & { erros: string[]; status: "valido"|"sistema"|"planilha"|"cnpj"|"incompleto" };

function cnpjValidoLote(valor: string) {
  const c = valor.replace(/\D/g,"");
  if(c.length!==14 || /^(\d)\1{13}$/.test(c)) return false;
  const calc=(base:string,pesos:number[])=>{const soma=base.split("").reduce((t,d,i)=>t+Number(d)*pesos[i],0);const r=soma%11;return r<2?0:11-r;};
  const a=calc(c.slice(0,12),[5,4,3,2,9,8,7,6,5,4,3,2]);
  const b=calc(c.slice(0,12)+a,[6,5,4,3,2,9,8,7,6,5,4,3,2]);
  return c.endsWith(String(a)+String(b));
}

function validarLote(linha:LinhaLote, sistema:Set<string>, usados:Set<string>):ValidadaLote {
  const d=linha.dados, cnpj=d.cnpj.replace(/\D/g,""), erros:string[]=[];
  let status:ValidadaLote["status"]="valido";
  if(!d.razao_social.trim()) erros.push("Razão social obrigatória.");
  if(!cnpj) erros.push("CNPJ obrigatório.");
  else if(!cnpjValidoLote(cnpj)){erros.push("CNPJ inválido.");status="cnpj";}
  if(cnpj && cnpjValidoLote(cnpj)){
    if(sistema.has(cnpj)){erros.push("CNPJ já cadastrado no sistema.");status="sistema";}
    else if(usados.has(cnpj)){erros.push("CNPJ repetido nesta planilha.");status="planilha";}
    else usados.add(cnpj);
  }
  if(d.uf.trim()&&!UFS.includes(d.uf.trim().toUpperCase() as (typeof UFS)[number]))erros.push("UF inválida.");
  if(d.prazo_pagamento_dias.trim()&&(!Number.isFinite(Number(d.prazo_pagamento_dias))||Number(d.prazo_pagamento_dias)<0))erros.push("Prazo de pagamento inválido.");
  if(d.email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim()))erros.push("E-mail inválido.");
  if(status==="valido"&&erros.length)status="incompleto";
  return {...linha,erros,status};
}

function ClienteImportacaoLoteDialog({clientes,onFechar}:{clientes:Cliente[];onFechar:()=>void}) {
  const qc=useQueryClient(), arquivoRef=useRef<HTMLInputElement>(null), importacaoEmAndamento=useRef(false);
  const [arquivo,setArquivo]=useState(""),[cab,setCab]=useState<string[]>([]);
  const [mapa,setMapa]=useState<Record<CampoImportacao,number>|null>(null);
  const [linhas,setLinhas]=useState<LinhaLote[]>([]),[ignoradas,setIgnoradas]=useState(0);
  const [salvando,setSalvando]=useState(false),[progresso,setProgresso]=useState(0);
  const [resultado,setResultado]=useState<{ok:number;falhas:{linha:LinhaLote;motivo:string}[]}|null>(null);
  const sistema=useMemo(()=>new Set(clientes.map(c=>(c.cnpj??"").replace(/\D/g,"")).filter(c=>c.length===14)),[clientes]);
  const validadas=useMemo(()=>{const usados=new Set<string>();return linhas.map(l=>validarLote(l,sistema,usados));},[linhas,sistema]);
  const resumo=useMemo(()=>({
    total:validadas.length,validos:validadas.filter(l=>l.status==="valido").length,
    sistema:validadas.filter(l=>l.status==="sistema").length,planilha:validadas.filter(l=>l.status==="planilha").length,
    cnpj:validadas.filter(l=>l.status==="cnpj").length,incompletos:validadas.filter(l=>l.status==="incompleto").length
  }),[validadas]);

  async function ler(arquivoSelecionado:File){
    if(!/\.(xlsx|xls|csv)$/i.test(arquivoSelecionado.name))return toast.error("Formato inválido. Selecione XLSX, XLS ou CSV.");
    if(arquivoSelecionado.size>10*1024*1024)return toast.error("A planilha deve ter no máximo 10 MB.");
    try{
      const wb=XLSX.read(await arquivoSelecionado.arrayBuffer(),{type:"array",cellFormula:false});
      const ws=wb.Sheets[wb.SheetNames[0]??""];if(!ws)return toast.error("A primeira aba não contém dados.");
      const brutos=XLSX.utils.sheet_to_json<unknown[]>(ws,{header:1,defval:"",raw:false});
      const candidatos=brutos.slice(0,10).map((r,i)=>{
        const h=r.map(v=>String(v??"").trim()),n=h.map(normalizarCabecalho);
        return {i,h,p:CAMPOS_IMPORTACAO.reduce((t,c)=>t+(n.some(v=>c.aliases.some(a=>v===normalizarCabecalho(a)))?1:0),0)};
      }).sort((a,b)=>b.p-a.p);
      const escolhido=candidatos[0];if(!escolhido||escolhido.p<2)return toast.error("Não foi possível identificar os cabeçalhos.");
      const novoMapa={} as Record<CampoImportacao,number>;
      for(const campo of CAMPOS_IMPORTACAO)novoMapa[campo.chave]=escolhido.h.findIndex(h=>campo.aliases.some(a=>normalizarCabecalho(h)===normalizarCabecalho(a)));
      let vazias=0,exemplos=0;const novas:LinhaLote[]=[];
      brutos.slice(escolhido.i+1).forEach((r,i)=>{
        if(!r.some(v=>String(v??"").trim())){vazias++;return;}
        if(normalizarCabecalho(String(r[0]??"")).startsWith("exemplo nao importar")){exemplos++;return;}
        const original=r.map(v=>String(v??"").trim()),dados={} as Record<CampoImportacao,string>;
        for(const campo of CAMPOS_IMPORTACAO){const col=novoMapa[campo.chave];dados[campo.chave]=col>=0?original[col]??"":"";}
        novas.push({id:i+1,numero:escolhido.i+i+2,original,dados});
      });
      if(!novas.length)return toast.error("A planilha não contém clientes após o cabeçalho.");
      setArquivo(arquivoSelecionado.name);setCab(escolhido.h);setMapa(novoMapa);setLinhas(novas);setIgnoradas(vazias+exemplos);setResultado(null);
    }catch{return toast.error("Não foi possível ler a planilha. Verifique se não está protegida ou danificada.");}
  }

  function alterar(id:number,campo:CampoImportacao,valor:string){setLinhas(ls=>ls.map(l=>l.id===id?{...l,dados:{...l.dados,[campo]:valor}}:l));}
  function remapear(campo:CampoImportacao,coluna:number){
    setMapa(m=>m?{...m,[campo]:coluna}:m);
    setLinhas(ls=>ls.map(l=>({...l,dados:{...l.dados,[campo]:coluna>=0?l.original[coluna]??"":""}})));
  }
  function baixarFalhas(){
    if(!resultado?.falhas.length)return;
    const rows=resultado.falhas.map(({linha,motivo})=>({"Linha":linha.numero,...Object.fromEntries(CAMPOS_IMPORTACAO.map(c=>[c.rotulo,linha.dados[c.chave]])),Motivo:motivo}));
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),"Não cadastrados");
    XLSX.writeFile(wb,"conexvelo-clientes-nao-cadastrados.xlsx");
  }
  async function importar(){
    if(importacaoEmAndamento.current||!resumo.validos)return;
    importacaoEmAndamento.current=true;
    setSalvando(true);setProgresso(0);
    const aprovados=validadas.filter(l=>l.status==="valido");
    const falhas=validadas.filter(l=>l.status!=="valido").map(l=>({linha:l,motivo:l.erros.join(" ")}));
    let ok=0;
    for(let i=0;i<aprovados.length;i++){
      const l=aprovados[i],d=l.dados;
      const payload={
        razao_social:d.razao_social.trim(),nome_fantasia:d.nome_fantasia||null,cnpj:d.cnpj.replace(/\D/g,""),
        contato_nome:d.contato_nome||null,telefone:d.telefone||null,email:d.email||null,endereco:d.endereco||null,
        cidade:d.cidade||null,uf:d.uf?d.uf.toUpperCase():null,condicoes_comerciais:d.condicoes_comerciais||null,
        prazo_pagamento_dias:d.prazo_pagamento_dias?Number(d.prazo_pagamento_dias):0
      };
      try{
        const {error}=await supabase.from("clientes").insert(payload);
        if(error){
          falhas.push({linha:l,motivo:error.code==="23505"?"CNPJ já cadastrado durante a importação.":"Não foi possível cadastrar este cliente. Verifique os dados e suas permissões."});
          if(error.code==="42501"||error.code==="PGRST301"){
            for(const restante of aprovados.slice(i+1))falhas.push({linha:restante,motivo:"Importação interrompida: usuário sem permissão para cadastrar."});
            break;
          }
        }else ok++;
      }catch{
        falhas.push({linha:l,motivo:"Falha de comunicação durante o cadastro."});
        for(const restante of aprovados.slice(i+1))falhas.push({linha:restante,motivo:"Não processado devido à falha de comunicação."});
        break;
      }
      setProgresso(Math.round(((i+1)/aprovados.length)*100));
    }
    importacaoEmAndamento.current=false;
    setSalvando(false);setResultado({ok,falhas});
    if(ok){await qc.invalidateQueries({queryKey:["clientes"]});toast.success(ok+" cliente(s) cadastrado(s).");}
    if(falhas.length)toast.error(falhas.length+" registro(s) não foram cadastrados.");
  }

  const labels:Record<ValidadaLote["status"],string>={valido:"Válido",sistema:"Já cadastrado",planilha:"Duplicado na planilha",cnpj:"CNPJ inválido",incompleto:"Corrigir dados"};
  return <Dialog open onOpenChange={o=>!o&&!salvando&&onFechar()}>
    <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-6xl">
      <DialogHeader><DialogTitle>Importar clientes em lote</DialogTitle><p className="text-sm text-muted-foreground">Baixe o modelo, envie ao cliente e revise a planilha preenchida antes de cadastrar.</p></DialogHeader>
      {!resultado&&<>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
          <div><p className="text-sm font-medium">1. Modelo Excel</p><p className="text-xs text-muted-foreground">Uma linha por empresa. Não altere os títulos das colunas.</p></div>
          <Button type="button" variant="outline" onClick={baixarModeloImportacao}><Download className="h-4 w-4"/> Baixar modelo Excel</Button>
        </div>
        <div className="space-y-2 rounded-lg border p-3"><p className="text-sm font-medium">2. Selecione a planilha preenchida</p>
          <p className="text-xs text-muted-foreground">XLSX, XLS ou CSV. Limite de 10 MB. Arquivo: {arquivo||"nenhum selecionado"}</p>
          <input ref={arquivoRef} type="file" accept=".xlsx,.xls,.csv" className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2" onChange={e=>{const f=e.target.files?.[0];if(f)void ler(f);e.currentTarget.value="";}}/>
        </div>
      </>}
      {linhas.length>0&&!resultado&&<>
        {mapa&&<details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Ajustar identificação das colunas</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{CAMPOS_IMPORTACAO.map(c=><label key={c.chave} className="space-y-1 text-xs"><span className="block font-medium">{c.rotulo}</span>
            <select className="h-9 w-full rounded-md border bg-background px-2 text-sm" value={mapa[c.chave]} onChange={e=>remapear(c.chave,Number(e.target.value))}><option value={-1}>Não importar</option>{cab.map((h,i)=><option key={i} value={i}>{h||"Coluna "+(i+1)}</option>)}</select>
          </label>)}</div>
        </details>}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {[["Total",resumo.total],["Válidos",resumo.validos],["Já cadastrados",resumo.sistema],["Duplicados na planilha",resumo.planilha],["CNPJ inválido",resumo.cnpj],["Incompletos",resumo.incompletos]].map(([t,v])=><div key={String(t)} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{t}</p><p className="text-xl font-semibold tabular-nums">{v}</p></div>)}
        </section>
        <p className="text-xs text-muted-foreground">{ignoradas} linha(s) vazia(s) ou de exemplo ignorada(s).</p>
        <div><p className="mb-2 text-sm font-medium">3. Confira e corrija os dados</p><p className="mb-3 text-xs text-muted-foreground">Edite os campos ou retire uma linha. A validação é atualizada automaticamente.</p>
          <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[1500px] text-xs">
            <thead className="bg-muted text-left"><tr><th className="p-2">Linha</th>{CAMPOS_IMPORTACAO.map(c=><th key={c.chave} className="p-2">{c.rotulo}</th>)}<th className="p-2">Validação</th><th className="p-2">Ação</th></tr></thead>
            <tbody className="divide-y">{validadas.map(l=><tr key={l.id} className="align-top"><td className="p-2">{l.numero}</td>
              {CAMPOS_IMPORTACAO.map(c=><td key={c.chave} className="min-w-36 p-1"><Input aria-label={c.rotulo+", linha "+l.numero} className="h-8 min-w-32 text-xs" value={l.dados[c.chave]} onChange={e=>alterar(l.id,c.chave,e.target.value)}/></td>)}
              <td className="max-w-64 p-2"><span className={l.status==="valido"?"font-medium text-emerald-700 dark:text-emerald-300":"font-medium text-destructive"}>{labels[l.status]}</span>{l.erros.length>0&&<p className="mt-1 whitespace-normal text-muted-foreground">{l.erros.join(" ")}</p>}</td>
              <td className="p-2"><Button type="button" size="icon" variant="ghost" aria-label={"Remover linha "+l.numero} onClick={()=>setLinhas(ls=>ls.filter(x=>x.id!==l.id))}><Trash2 className="h-4 w-4"/></Button></td>
            </tr>)}</tbody>
          </table></div>
        </div>
        {salvando&&<div className="space-y-2" aria-live="polite"><div className="flex justify-between text-xs"><span>Importando clientes...</span><span>{progresso}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{width:progresso+"%"}}/></div></div>}
      </>}
      {resultado&&<section className="space-y-4"><div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-emerald-600"/><p className="font-medium">Processamento concluído</p></div>
        <div className="grid grid-cols-2 gap-3"><div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Cadastrados</p><p className="text-2xl font-semibold">{resultado.ok}</p></div><div className="rounded-lg border p-3"><p className="text-sm text-muted-foreground">Não cadastrados</p><p className="text-2xl font-semibold">{resultado.falhas.length}</p></div></div>
        {resultado.falhas.length>0&&<div className="space-y-2"><div className="flex items-center gap-2 text-sm"><AlertCircle className="h-4 w-4 text-destructive"/> Motivos dos registros não cadastrados</div>
          <div className="max-h-56 overflow-auto rounded-lg border p-3 text-xs">{resultado.falhas.map((f,i)=><p key={f.linha.id+"-"+i} className="border-b py-2 last:border-0">Linha {f.linha.numero}: {f.linha.dados.razao_social||"Sem razão social"} — {f.motivo}</p>)}</div>
          <Button type="button" variant="outline" onClick={baixarFalhas}><Download className="h-4 w-4"/> Baixar registros não cadastrados</Button>
        </div>}
      </section>}
      <DialogFooter><Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>{resultado?"Fechar":"Cancelar"}</Button>
        {!resultado&&<Button type="button" variant="action" onClick={importar} disabled={!resumo.validos||salvando||!linhas.length}>{salvando?"Importando...":"Importar "+resumo.validos+" cliente(s) válido(s)"}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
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
