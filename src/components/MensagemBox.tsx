import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, MessageSquareText, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function useMensagem() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [texto, setTexto] = useState("");
  const carregado = useRef(false);

  useEffect(() => {
    if (!uid) return;
    supabase
      .from("mensagens_usuario")
      .select("texto")
      .eq("user_id", uid)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setTexto(data.texto);
        carregado.current = true;
      });
  }, [uid]);

  useEffect(() => {
    if (!uid || !carregado.current) return;
    const t = setTimeout(() => {
      supabase.from("mensagens_usuario").upsert({ user_id: uid, texto, atualizado_em: new Date().toISOString() });
    }, 700);
    return () => clearTimeout(t);
  }, [texto, uid]);

  return { texto, setTexto };
}

export function MensagemBox({ texto, setTexto }: { texto: string; setTexto: (t: string) => void }) {
  const qc = useQueryClient();
  const [aberto, setAberto] = useState(true);
  const [nomeModelo, setNomeModelo] = useState("");
  const { data: modelos = [] } = useQuery({
    queryKey: ["modelos"],
    queryFn: async () => (await supabase.from("modelos_mensagem").select("*").order("nome")).data ?? [],
  });

  async function salvarModelo() {
    if (!nomeModelo.trim() || !texto.trim()) { toast.error("Dê um nome e escreva a mensagem."); return; }
    const { error } = await supabase.from("modelos_mensagem").insert({ nome: nomeModelo.trim(), texto });
    if (error) { toast.error(error.message); return; }
    setNomeModelo("");
    toast.success("Modelo salvo.");
    qc.invalidateQueries({ queryKey: ["modelos"] });
  }

  async function excluirModelo(id: string) {
    await supabase.from("modelos_mensagem").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["modelos"] });
  }

  return (
    <section className="rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setAberto(!aberto)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
      >
        <MessageSquareText className="h-4 w-4 text-whatsapp" />
        <span className="font-display text-sm font-semibold">Mensagem pronta para o WhatsApp</span>
        {!aberto && texto && <span className="truncate text-xs text-muted-foreground">— {texto}</span>}
        <ChevronDown className={cn("ml-auto h-4 w-4 shrink-0 transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && (
        <div className="space-y-3 border-t px-4 pb-4 pt-3">
          <Textarea
            rows={3}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex.: Olá! Tenho carga de Campinas/SP para Curitiba/PR, 28 t, coleta dia 12/11. Tem interesse?"
          />
          <div className="flex flex-wrap items-center gap-2">
            {modelos.map((m) => (
              <span key={m.id} className="inline-flex items-center rounded-full border bg-muted/50 text-xs">
                <button type="button" className="px-3 py-1 hover:text-brand" onClick={() => setTexto(m.texto)} title={m.texto}>
                  {m.nome}
                </button>
                <button
                  type="button"
                  className="pr-2 text-muted-foreground hover:text-destructive"
                  onClick={() => excluirModelo(m.id)}
                  aria-label={`Excluir modelo ${m.nome}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            ))}
            <div className="ml-auto flex w-full gap-2 sm:w-auto">
              <Input
                value={nomeModelo}
                onChange={(e) => setNomeModelo(e.target.value)}
                placeholder="Nome do modelo"
                className="h-8 sm:w-56"
              />
              <Button size="sm" variant="outline" onClick={salvarModelo}>
                <Save className="h-3.5 w-3.5" /> Salvar modelo
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">O texto é salvo automaticamente e vai preenchido em cada conversa.</p>
        </div>
      )}
    </section>
  );
}
