import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Copy, FileSpreadsheet, FileText, Pencil, Plus, Printer, Search, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContatoDialog } from "@/components/ContatoDialog";
import { MensagemBox, useMensagem } from "@/components/MensagemBox";
import { EnvioEmLoteDialog } from "@/components/EnvioEmLote";
import { comLinkDaImagem, compartilharImagem, copiarImagem, publicarImagem, retirarEnvio } from "@/lib/imagemWhats";
import { contatosQuery, descricaoFiltro, isCelular, type Contato } from "@/lib/contatos";
import { baixarExcel, baixarPDF, copiarNumeros, imprimir } from "@/lib/exportar";
import { formatarTelefone, linkWhatsApp, MODAIS, normalizarModais, semAcento } from "@/lib/telefone";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/busca")({
  head: () => ({
    meta: [
      { title: "Busca de contatos – Agenda de Fretes" },
      { name: "description", content: "Filtre transportadores por modal e UF e chame no WhatsApp." },
      { property: "og:title", content: "Busca de contatos – Agenda de Fretes" },
      { property: "og:description", content: "Filtre transportadores por modal e UF e chame no WhatsApp." },
    ],
  }),
  component: Busca,
});

const POR_PAGINA = 100;

function WhatsIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4C2.7 15.6 2.2 13.8 2.2 12 2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9 1.8 1.8 2.9 4.3 2.9 6.9 0 5.4-4.4 9.8-9.8 9.8zm8.4-18.2C18.1 1.3 15.2.1 12 .1 5.5.1.1 5.4.1 12c0 2.1.5 4.1 1.6 5.9L0 24l6.3-1.7c1.7.9 3.7 1.4 5.7 1.4 6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.5-8.4z" />
    </svg>
  );
}

function Busca() {
  const { data: todos = [], isLoading } = useQuery(contatosQuery);
  // Vindo do Mural de Fretes: já traz a arte do anúncio e o texto.
  const [doMural] = useState(() => retirarEnvio());
  const { texto: mensagem, setTexto: setMensagem } = useMensagem(doMural?.texto || undefined);
  const [imagem, setImagem] = useState<File | null>(doMural?.imagem ?? null);
  // Padrão: a imagem vai como link no fim do texto (clicou, foi). Alternativa: copiar e colar (Ctrl+V).
  const [modoImagem, setModoImagem] = useState<"link" | "colar">("link");
  const [linkImagem, setLinkImagem] = useState<string | null>(null);
  const [preparandoImagem, setPreparandoImagem] = useState(false);
  useEffect(() => {
    setLinkImagem(null);
    if (!imagem || modoImagem !== "link") return;
    let cancelado = false;
    setPreparandoImagem(true);
    publicarImagem(imagem)
      .then((url) => { if (!cancelado) setLinkImagem(url); })
      .catch(() => {
        if (cancelado) return;
        toast.error("Não foi possível preparar o link da imagem. Use a opção copiar e colar.");
        setModoImagem("colar");
      })
      .finally(() => { if (!cancelado) setPreparandoImagem(false); });
    return () => { cancelado = true; };
  }, [imagem, modoImagem]);
  const textoEnvio = modoImagem === "link" ? comLinkDaImagem(mensagem, linkImagem) : mensagem;
  const imagemParaColar = modoImagem === "colar" ? imagem : null;
  useEffect(() => {
    if (doMural) toast.success("Anúncio do Mural carregado. Marque os contatos e clique em Enviar para selecionados.");
  }, [doMural]);
  const [busca, setBusca] = useState("");
  const [uf, setUf] = useState<string | null>(null);
  const [modais, setModais] = useState<string[]>([]);
  const [semModal, setSemModal] = useState(false);
  const [limite, setLimite] = useState(POR_PAGINA);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [envioLote, setEnvioLote] = useState(false);
  const [editando, setEditando] = useState<Contato | null>(null);
  const [dialogAberto, setDialogAberto] = useState(false);

  const porBusca = useMemo(() => {
    const q = semAcento(busca.trim());
    if (!q) return todos;
    const digitos = busca.replace(/\D/g, "");
    return todos.filter((c) => {
      const alvo = semAcento(`${c.nome} ${c.empresa ?? ""} ${c.cidade_regiao ?? ""}`);
      if (alvo.includes(q)) return true;
      return digitos.length >= 3 && (c.telefone ?? "").includes(digitos);
    });
  }, [todos, busca]);

  const passaModal = (c: Contato) => {
    if (!modais.length && !semModal) return true;
    const ms = normalizarModais(c.modais);
    return (semModal && ms.length === 0) || ms.some((m) => modais.includes(m));
  };

  const contagemUF = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of porBusca) if (passaModal(c)) m[c.uf || "—"] = (m[c.uf || "—"] ?? 0) + 1;
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porBusca, modais, semModal]);

  const baseModal = useMemo(() => porBusca.filter((c) => !uf || c.uf === uf), [porBusca, uf]);
  const contagemModal = useMemo(() => {
    const m: Record<string, number> = { __sem: 0 };
    for (const c of baseModal) {
      const modalidades = normalizarModais(c.modais);
      if (!modalidades.length) m['__sem'] = (m['__sem'] ?? 0) + 1;
      for (const x of modalidades) m[x] = (m[x] ?? 0) + 1;
    }
    return m;
  }, [baseModal]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filtrados = useMemo(() => baseModal.filter(passaModal), [baseModal, modais, semModal]);
  const visiveis = filtrados.slice(0, limite);
  const desc = descricaoFiltro(uf, modais, semModal);
  const titulo = `Contatos de fretes${desc ? ` – ${desc}` : ""}`;
  const alvoAcoes = selecionados.size ? filtrados.filter((c) => selecionados.has(c.id)) : filtrados;

  const ufsOrdenadas = Object.entries(contagemUF).sort((a, b) => a[0].localeCompare(b[0]));

  function alternarModal(m: string) {
    setModais((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));
    setLimite(POR_PAGINA);
  }

  function alternarSel(id: string) {
    setSelecionados((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  // "Selecionar todos" vale para todos os contatos do filtro atual, não só os já carregados na tela.
  const todosVisiveisSel = filtrados.length > 0 && filtrados.every((c) => selecionados.has(c.id));
  function selTodos() {
    setSelecionados((p) => {
      const n = new Set(p);
      if (todosVisiveisSel) filtrados.forEach((c) => n.delete(c.id));
      else filtrados.forEach((c) => n.add(c.id));
      return n;
    });
  }

  function abrirWhats(c: Contato) {
    if (!c.telefone) { toast.error("Contato sem telefone."); return; }
    if (imagemParaColar && isCelular()) {
      // No celular o link não leva imagem: abre o Compartilhar (a pessoa escolhe o contato no WhatsApp).
      compartilharImagem(imagemParaColar, mensagem).then((r) => {
        if (r === "sem_suporte") window.open(linkWhatsApp(c.telefone!, textoEnvio, true), "_blank", "noopener");
      });
      return;
    }
    if (imagemParaColar) {
      copiarImagem(imagemParaColar).then((ok) =>
        ok ? toast.success("Imagem copiada: na conversa, aperte Ctrl+V e envie.") : toast.error("Não foi possível copiar a imagem; envie só o texto ou anexe manualmente."),
      );
    }
    if (preparandoImagem) { toast.info("Aguarde: preparando o link da imagem…"); return; }
    window.open(linkWhatsApp(c.telefone, textoEnvio, isCelular()), "_blank", "noopener");
  }

  const temFiltro = busca || uf || modais.length || semModal;

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                setLimite(POR_PAGINA);
              }}
              placeholder="Buscar por nome, empresa, cidade ou número"
              className="h-11 pl-9"
            />
          </div>
          <Select
            value={uf ?? "_todas"}
            onValueChange={(v) => {
              setUf(v === "_todas" ? null : v);
              setLimite(POR_PAGINA);
            }}
          >
            <SelectTrigger className="h-11 sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="_todas">Todas as UFs</SelectItem>
              {ufsOrdenadas
                .filter(([u]) => u !== "—")
                .map(([u, n]) => (
                  <SelectItem key={u} value={u}>
                    {u} ({n})
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Button
            className="h-11 bg-action text-action-foreground hover:bg-action/90"
            onClick={() => {
              setEditando(null);
              setDialogAberto(true);
            }}
          >
            <Plus className="h-4 w-4" /> Novo contato
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {MODAIS.map((m) => {
            const ativo = modais.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => alternarModal(m)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  ativo ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:border-primary/50",
                )}
              >
                {m} <span className={cn("ml-0.5 text-xs", ativo ? "opacity-80" : "text-muted-foreground")}>{contagemModal[m] ?? 0}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSemModal(!semModal)}
            className={cn(
              "rounded-full border border-dashed px-3 py-1.5 text-sm font-medium transition-colors",
              semModal ? "border-action bg-action text-action-foreground" : "hover:border-action",
            )}
          >
            Sem modal <span className="ml-0.5 text-xs opacity-80">{contagemModal['__sem']}</span>
          </button>
          {temFiltro && (
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setUf(null);
                setModais([]);
                setSemModal(false);
              }}
              className="flex items-center gap-1 px-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" /> Limpar
            </button>
          )}
        </div>
      </section>

      <MensagemBox texto={mensagem} setTexto={setMensagem} imagem={imagem} setImagem={setImagem} modoImagem={modoImagem} setModoImagem={setModoImagem} estadoImagem={preparandoImagem ? "preparando" : linkImagem ? "pronta" : "nenhum"} />

      <section className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <h1 className="text-xl font-semibold sm:text-2xl">
          <span className="text-action">{isLoading ? "…" : filtrados.length.toLocaleString("pt-BR")}</span>{" "}
          contato{filtrados.length === 1 ? "" : "s"}
          {desc && <span className="text-muted-foreground"> – {desc}</span>}
        </h1>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          {selecionados.size > 0 && (
            <Badge variant="secondary" className="gap-1">
              {selecionados.size} selecionado{selecionados.size > 1 ? "s" : ""}
              <button onClick={() => setSelecionados(new Set())} aria-label="Limpar seleção">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          <Button
            size="sm"
            className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90"
            onClick={() => {
              if (!selecionados.size) return toast.error("Marque os contatos que vão receber a mensagem.");
              if (!mensagem.trim()) return toast.error("Escreva a mensagem na caixa acima antes de enviar.");
              if (preparandoImagem) return toast.info("Aguarde: preparando o link da imagem…");
              setEnvioLote(true);
            }}
            title="Abre o WhatsApp de cada contato selecionado com a mesma mensagem"
          >
            <Send className="h-4 w-4" /> Enviar para selecionados{selecionados.size ? ` (${selecionados.size})` : ""}
          </Button>
          <Button size="sm" variant="outline" onClick={() => baixarExcel(alvoAcoes, titulo, mensagem)} disabled={!alvoAcoes.length}>
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button size="sm" variant="outline" onClick={() => baixarPDF(alvoAcoes, titulo)} disabled={!alvoAcoes.length}>
            <FileText className="h-4 w-4" /> PDF
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => !imprimir(alvoAcoes, titulo) && toast.error("Permita pop-ups para imprimir.")}
            disabled={!alvoAcoes.length}
          >
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={async () => {
              await copiarNumeros(alvoAcoes);
              toast.success(`${alvoAcoes.length} números copiados.`);
            }}
            disabled={!alvoAcoes.length}
          >
            <Copy className="h-4 w-4" /> Copiar números
          </Button>
        </div>
      </section>

      {/* Tabela (telas médias e grandes) */}
      <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-primary text-left text-primary-foreground">
            <tr>
              <th className="w-10 px-3 py-2.5">
                <Checkbox
                  checked={todosVisiveisSel}
                  onCheckedChange={selTodos}
                  aria-label="Selecionar todos"
                  className="border-primary-foreground data-[state=checked]:bg-action data-[state=checked]:border-action"
                />
              </th>
              <th className="px-3 py-2.5 font-semibold">Contato</th>
              <th className="px-3 py-2.5 font-semibold">Telefone</th>
              <th className="px-3 py-2.5 font-semibold">Local</th>
              <th className="px-3 py-2.5 font-semibold">Modais / observação</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {visiveis.map((c) => (
              <tr key={c.id} className={cn("border-t align-top hover:bg-muted/40", selecionados.has(c.id) && "bg-accent/40")}>
                <td className="px-3 py-3">
                  <Checkbox checked={selecionados.has(c.id)} onCheckedChange={() => alternarSel(c.id)} aria-label={`Selecionar ${c.nome}`} />
                </td>
                <td className="px-3 py-3">
                  <div className="font-semibold">{c.nome}</div>
                  {c.empresa && <div className="text-xs text-muted-foreground">{c.empresa}</div>}
                </td>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">{formatarTelefone(c.telefone) || "—"}</td>
                <td className="px-3 py-3">
                  {c.uf && <span className="font-semibold">{c.uf}</span>}
                  {c.cidade_regiao && <span className="text-muted-foreground"> · {c.cidade_regiao}</span>}
                </td>
                <td className="max-w-md px-3 py-3">
                  <Modais modais={c.modais} />
                  {c.observacao && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{c.observacao}</p>}
                </td>
                <td className="px-3 py-3">
                  <div className="flex justify-end gap-1.5">
                    <Button size="sm" className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90" onClick={() => abrirWhats(c)}>
                      <WhatsIcon /> WhatsApp
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditando(c);
                        setDialogAberto(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Editar
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cartões (celular) */}
      <div className="space-y-2.5 md:hidden">
        {visiveis.length > 0 && (
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-sm font-medium">
            <Checkbox checked={todosVisiveisSel} onCheckedChange={selTodos} aria-label="Selecionar todos" />
            <span className="flex-1">{todosVisiveisSel ? "Desmarcar todos" : "Selecionar todos"} ({filtrados.length})</span>
            {selecionados.size > 0 && <span className="text-xs text-action">{selecionados.size} selecionado(s)</span>}
          </label>
        )}
        {visiveis.map((c) => (
          <article key={c.id} className={cn("rounded-xl border bg-card p-3.5", selecionados.has(c.id) && "border-action")}>
            <div className="flex items-start gap-3">
              <Checkbox className="mt-1" checked={selecionados.has(c.id)} onCheckedChange={() => alternarSel(c.id)} aria-label={`Selecionar ${c.nome}`} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{c.nome}</div>
                {c.empresa && <div className="text-xs text-muted-foreground">{c.empresa}</div>}
                <div className="mt-1 text-sm tabular-nums">{formatarTelefone(c.telefone)}</div>
                <div className="text-xs text-muted-foreground">
                  {[c.uf, c.cidade_regiao].filter(Boolean).join(" · ")}
                </div>
                <div className="mt-2">
                  <Modais modais={c.modais} />
                </div>
                {c.observacao && <p className="mt-1.5 text-xs text-muted-foreground">{c.observacao}</p>}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90" onClick={() => abrirWhats(c)}>
                <WhatsIcon /> WhatsApp
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setEditando(c);
                  setDialogAberto(true);
                }}
              >
                <Pencil className="h-4 w-4" /> Editar
              </Button>
            </div>
          </article>
        ))}
      </div>

      {!isLoading && filtrados.length === 0 && (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
          {todos.length === 0 ? "Nenhum contato cadastrado ainda." : "Nenhum contato encontrado com esses filtros."}
        </div>
      )}

      {filtrados.length > limite && (
        <div className="flex justify-center pb-6">
          <Button variant="outline" onClick={() => setLimite((l) => l + POR_PAGINA)}>
            Carregar mais ({(filtrados.length - limite).toLocaleString("pt-BR")} restantes)
          </Button>
        </div>
      )}

      <ContatoDialog aberto={dialogAberto} onFechar={() => setDialogAberto(false)} contato={editando} todos={todos} />
          {envioLote && (
        <EnvioEmLoteDialog
          contatos={todos.filter((c) => selecionados.has(c.id))}
          mensagem={textoEnvio}
          imagem={imagemParaColar}
          onFechar={() => setEnvioLote(false)}
        />
      )}
    </main>
  );
}

function Modais({ modais }: { modais: string[] | null }) {
  const modalidades = normalizarModais(modais);
  if (!modalidades.length) return <span className="text-xs italic text-muted-foreground">Sem modal</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {modalidades.map((m) => (
        <span key={m} className="rounded bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
          {m}
        </span>
      ))}
    </div>
  );
}
