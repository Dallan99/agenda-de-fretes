import { useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, ImageIcon, Send, Share2, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { linkWhatsApp } from "@/lib/telefone";
import { isCelular } from "@/lib/contatos";
import { compartilharImagem, copiarImagem, podeCompartilharArquivo } from "@/lib/imagemWhats";
import { cn } from "@/lib/utils";

type ContatoEnvio = { id: string; nome: string; telefone: string | null };
type Situacao = "pendente" | "aberto" | "pulado";

/** Troca {nome} pelo primeiro nome do contato. */
export function personalizar(mensagem: string, nome: string) {
  const primeiro = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  const bonito = primeiro ? primeiro[0]!.toUpperCase() + primeiro.slice(1).toLowerCase() : "";
  return mensagem.replace(/\{nome\}/gi, bonito);
}

/**
 * Envio da mesma mensagem para vários contatos: o WhatsApp de cada contato é aberto
 * em sequência com a mensagem pronta; a pessoa só confere e aperta "enviar".
 * (Envio 100% automático exige a API oficial do WhatsApp Business.)
 */
export function EnvioEmLoteDialog({ contatos, mensagem, imagem = null, onFechar }: { contatos: ContatoEnvio[]; mensagem: string; imagem?: File | null; onFechar: () => void }) {
  const celular = isCelular();
  const compartilhar = !!imagem && celular && podeCompartilharArquivo(imagem);
  const validos = useMemo(() => contatos.filter((c) => c.telefone), [contatos]);
  const semTelefone = contatos.length - validos.length;
  const [situacao, setSituacao] = useState<Record<string, Situacao>>({});
  const proximo = validos.find((c) => !situacao[c.id] || situacao[c.id] === "pendente");
  const abertos = validos.filter((c) => situacao[c.id] === "aberto").length;
  const feitos = validos.filter((c) => situacao[c.id] && situacao[c.id] !== "pendente").length;

  function abrir(c: ContatoEnvio) {
    // Copia a imagem antes de abrir a conversa (no computador cola-se com Ctrl+V).
    if (imagem && !celular) {
      copiarImagem(imagem).then((ok) => { if (!ok) toast.error("Não foi possível copiar a imagem. Anexe-a manualmente no WhatsApp."); });
    }
    const janela = window.open(linkWhatsApp(c.telefone!, personalizar(mensagem, c.nome), celular), "whatsapp-envio");
    if (!janela) {
      toast.error("O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.");
      return;
    }
    setSituacao((s) => ({ ...s, [c.id]: "aberto" }));
  }

  function pular(c: ContatoEnvio) {
    setSituacao((s) => ({ ...s, [c.id]: "pulado" }));
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Enviar mensagem para {validos.length} contato{validos.length === 1 ? "" : "s"}</DialogTitle>
          <DialogDescription>
            Clique em <b>Abrir próximo</b>: o WhatsApp abre com a mensagem pronta para aquele contato. Aperte enviar no WhatsApp, volte aqui e
            abra o próximo.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Mensagem{/\{nome\}/i.test(mensagem) ? " (exemplo com o 1º contato)" : ""}</p>
          <p className="whitespace-pre-wrap">{validos[0] ? personalizar(mensagem, validos[0].nome) : mensagem}</p>
        </div>

        {imagem && !celular && (
          <p className="flex items-start gap-2 rounded-lg border border-whatsapp/40 bg-whatsapp/5 p-3 text-sm">
            <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-whatsapp" />
            <span>Com imagem: a cada <b>Abrir próximo</b> a imagem já fica copiada. Na conversa, aperte <b>Ctrl+V</b> — o texto vira a legenda — e envie.</span>
          </p>
        )}
        {compartilhar && (
          <div className="space-y-2 rounded-lg border border-whatsapp/40 bg-whatsapp/5 p-3 text-sm">
            <p>No celular, a imagem vai pelo <b>Compartilhar</b>: escolha o WhatsApp e marque os contatos lá dentro (até 5 por vez). Repita até terminar.</p>
            <Button className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90" onClick={() => compartilharImagem(imagem!, personalizar(mensagem, "").replace(/\s+,/g, ","))}>
              <Share2 className="h-4 w-4" /> Compartilhar imagem e mensagem
            </Button>
            <p className="text-xs text-muted-foreground">A lista abaixo abre a conversa de cada contato só com o texto.</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-whatsapp transition-all" style={{ width: `${validos.length ? (feitos / validos.length) * 100 : 0}%` }} />
          </div>
          <span className="text-sm tabular-nums text-muted-foreground">{feitos}/{validos.length} · {abertos} aberto(s)</span>
        </div>

        {proximo ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Próximo</p>
              <p className="truncate font-semibold">{proximo.nome}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => pular(proximo)}><SkipForward className="h-4 w-4" /> Pular</Button>
            <Button className="bg-whatsapp text-whatsapp-foreground hover:bg-whatsapp/90" onClick={() => abrir(proximo)}>
              <Send className="h-4 w-4" /> Abrir próximo
            </Button>
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Todos os contatos da lista foram abertos ou pulados.
          </p>
        )}

        <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border text-sm">
          {validos.map((c) => {
            const s = situacao[c.id] ?? "pendente";
            return (
              <li key={c.id} className={cn("flex items-center justify-between gap-2 px-3 py-2", c.id === proximo?.id && "bg-accent/40")}>
                <span className="truncate">{c.nome}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={cn("text-xs", s === "aberto" ? "text-emerald-600" : s === "pulado" ? "text-muted-foreground" : "text-amber-600")}>
                    {s === "aberto" ? "Aberto" : s === "pulado" ? "Pulado" : "Pendente"}
                  </span>
                  <Button size="icon" variant="ghost" className="h-7 w-7" aria-label={`Abrir WhatsApp de ${c.nome}`} onClick={() => abrir(c)}>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </span>
              </li>
            );
          })}
        </ul>

        {semTelefone > 0 && <p className="text-xs text-amber-600">{semTelefone} contato(s) selecionado(s) sem telefone foram ignorados.</p>}
        <p className="text-xs text-muted-foreground">
          Dica: escreva <b>{"{nome}"}</b> na mensagem para trocar pelo primeiro nome de cada contato. Para evitar bloqueio do WhatsApp,
          prefira lotes de até 30–50 contatos por vez e mensagens que façam sentido para quem recebe.
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>Fechar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
