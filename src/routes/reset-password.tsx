import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nova senha – Agenda de Fretes" },
      { name: "description", content: "Defina uma nova senha de acesso à Agenda de Fretes." },
      { property: "og:title", content: "Nova senha – Agenda de Fretes" },
      { property: "og:description", content: "Defina uma nova senha de acesso à Agenda de Fretes." },
    ],
  }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState("");
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) { toast.error(error.message); return; }
    toast.success("Senha atualizada!");
    navigate({ to: "/busca" });
  }
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={salvar} className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6">
        <Logo />
        <h1 className="text-xl font-semibold">Definir nova senha</h1>
        <div className="space-y-1.5">
          <Label htmlFor="s">Nova senha</Label>
          <Input id="s" type="password" minLength={6} value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full bg-action text-action-foreground hover:bg-action/90">
          Salvar
        </Button>
      </form>
    </div>
  );
}
