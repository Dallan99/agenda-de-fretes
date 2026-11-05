import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BarChart3, LogOut, Moon, Search, Sun, Upload, UserCog } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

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

  const itens = [
    { to: "/busca" as const, label: "Busca", icon: Search },
    { to: "/painel" as const, label: "Painel", icon: BarChart3 },
    ...(isAdmin
      ? [
          { to: "/importar" as const, label: "Importar", icon: Upload },
          { to: "/usuarios" as const, label: "Usuários", icon: UserCog },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Link to="/busca" className="shrink-0">
          <Logo className="hidden sm:flex" />
          <Logo compact className="sm:hidden" />
        </Link>
        <nav className="flex flex-1 items-center gap-1">
          {itens.map((i) => (
            <Link
              key={i.to}
              to={i.to}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              )}
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}
            >
              <i.icon className="h-4 w-4" />
              <span className="hidden md:inline">{i.label}</span>
            </Link>
          ))}
        </nav>
        <div className="hidden text-right text-xs leading-tight lg:block">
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
