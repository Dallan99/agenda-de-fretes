import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

export function useTema() {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => {
    setEscuro(document.documentElement.classList.contains("dark"));
  }, []);
  const alternar = () => {
    const novo = !escuro;
    setEscuro(novo);
    document.documentElement.classList.toggle("dark", novo);
    localStorage.setItem("tema", novo ? "escuro" : "claro");
  };
  return { escuro, alternar };
}

export function BotaoTema() {
  const { escuro, alternar } = useTema();
  return (
    <Button variant="ghost" size="icon" onClick={alternar} aria-label={escuro ? "Tema claro" : "Tema escuro"}>
      {escuro ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  );
}

export function AppHeader() {
  const { isAdmin, nome } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3">
        <SidebarTrigger />
        <div className="flex-1" />
        <div className="hidden text-right text-xs leading-tight sm:block">
          <div className="font-medium">{nome}</div>
          <div className="text-muted-foreground">{isAdmin ? "Administrador" : "Operador"}</div>
        </div>
        <BotaoTema />
        <Button variant="ghost" size="icon" onClick={sair} aria-label="Sair">
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
