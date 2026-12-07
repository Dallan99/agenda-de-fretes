import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { BotaoTema } from "@/components/AppHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { cadastroAberto } from "@/lib/usuarios.functions";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Entrar – Agenda de Fretes ConexVelo" },
      { name: "description", content: "Acesso da equipe de operação à Agenda de Fretes da ConexVelo." },
      { property: "og:title", content: "Entrar – Agenda de Fretes ConexVelo" },
      { property: "og:description", content: "Acesso da equipe de operação à Agenda de Fretes da ConexVelo." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [modo, setModo] = useState<"entrar" | "cadastrar" | "esqueci">("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  // "Criar conta" só aparece enquanto o sistema não tem Administrador (o primeiro vira Master).
  // Depois disso, novos usuários são criados pelo Master/Administrador na tela Usuários.
  const [podeCadastrar, setPodeCadastrar] = useState(false);
  useEffect(() => {
    cadastroAberto()
      .then((r) => setPodeCadastrar(r.aberto))
      .catch(() => setPodeCadastrar(false));
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) throw error;
        navigate({ to: "/" });
      } else if (modo === "cadastrar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: senha,
          options: { emailRedirectTo: window.location.origin, data: { nome } },
        });
        if (error) throw error;
        if (data.session) navigate({ to: "/" });
        else {
          toast.success("Conta criada! Confirme pelo link enviado ao seu e-mail.");
          setModo("entrar");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Enviamos um link para redefinir sua senha.");
        setModo("entrar");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro";
      toast.error(
        msg.includes("Invalid login")
          ? "E-mail ou senha incorretos."
          : /banned/i.test(msg)
            ? "Seu acesso está bloqueado. Fale com o administrador."
            : msg,
      );
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bg-sidebar lg:grid-cols-[1.1fr_0.9fr]">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "repeating-linear-gradient(135deg, transparent 0px, transparent 13px, white 14px, transparent 15px)" }} />
      <section className="relative z-10 flex flex-col justify-between px-7 py-8 text-white md:px-14 md:py-12 lg:min-h-screen">
        <div className="flex items-center"><span className="rounded-xl bg-white px-4 py-3"><Logo largura="w-[280px] sm:w-[380px]" /></span></div>
        <div className="my-12 max-w-2xl">
          <div className="mb-6 inline-block -rotate-2 bg-action px-4 py-2 text-xs font-extrabold tracking-[0.18em] text-white shadow">SISTEMA DE GESTÃO LOGÍSTICA</div>
          <h1 className="max-w-2xl text-5xl font-extrabold italic leading-[0.95] text-white sm:text-6xl xl:text-7xl">CONTROLE TOTAL DA OPERAÇÃO, DO FRETE AO RESULTADO.</h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/75 md:text-lg">Fretes, transportadores, viagens, financeiro e indicadores em uma única plataforma.</p>
        </div>
        <p className="text-xs text-white/55">© 2026 ConexVelo Transportes e Logística</p>
      </section>
      <section className="relative z-10 flex items-center justify-center bg-background px-4 py-12 sm:px-8">
        <div className="absolute right-4 top-4"><BotaoTema /></div>
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl sm:p-9">
          <div className="mb-7"><p className="text-xs font-bold tracking-[0.18em] text-action">CONEXVELO ONE</p><h2 className="mt-2 text-3xl">ACESSE SUA CONTA</h2><p className="mt-1 text-sm text-muted-foreground">{modo === "esqueci" ? "Informe seu e-mail para recuperar o acesso." : "Entre com seu e-mail e senha corporativos."}</p></div>
          <form onSubmit={enviar} className="space-y-4">
            {modo === "cadastrar" && <div className="space-y-1.5"><Label htmlFor="nome">Nome</Label><Input id="nome" value={nome} onChange={e => setNome(e.target.value)} required /></div>}
            <div className="space-y-1.5"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
            {modo !== "esqueci" && <div className="space-y-1.5"><Label htmlFor="senha">Senha</Label><Input id="senha" type="password" minLength={6} value={senha} onChange={e => setSenha(e.target.value)} required /></div>}
            <Button type="submit" disabled={carregando} className="mt-2 w-full bg-action text-white hover:bg-action/90">{modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Criar conta" : "Enviar link"}</Button>
            <div className="flex flex-wrap justify-between gap-3 text-sm">
              {modo === "entrar" ? <><button type="button" className="text-muted-foreground hover:text-foreground" onClick={() => setModo("esqueci")}>Esqueci a senha</button>{podeCadastrar ? <button type="button" className="font-medium text-brand" onClick={() => setModo("cadastrar")}>Criar conta</button> : <span className="text-xs text-muted-foreground">Sem acesso? Peça ao administrador.</span>}</> : <button type="button" className="font-medium text-brand" onClick={() => setModo("entrar")}>Voltar para entrar</button>}
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
