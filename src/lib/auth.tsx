import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { obterRolesUsuarioAtual } from "@/lib/usuarios.functions";

export type Perfil = "master" | "admin" | "diretoria" | "comercial" | "operacional" | "financeiro";
type AuthState = { session: Session | null; loading: boolean; isAdmin: boolean; nome: string; perfil: Perfil; erroAcesso: boolean };
const initial: AuthState = { session: null, loading: true, isAdmin: false, nome: "", perfil: "operacional", erroAcesso: false };
const AuthContext = createContext<AuthState>(initial);

export function resolverPerfil(roles: readonly { role: string }[] | null | undefined): Perfil {
  const papeis = (roles ?? []).map(({ role }) => role.trim().toLowerCase());
  const raw = papeis.includes("master")
    ? "master"
    : papeis.includes("admin")
      ? "admin"
      : papeis[0] ?? "operacional";

  if (raw === "operador") return "operacional";
  return (["master", "admin", "diretoria", "comercial", "operacional", "financeiro"].includes(raw)
    ? raw
    : "operacional") as Perfil;
}

export function perfilEhAdmin(perfil: Perfil): boolean {
  return perfil === "admin" || perfil === "master";
}

export function nomePerfil(perfil: Perfil) {
  return ({ master: "Master", admin: "Administrador", diretoria: "Diretoria", comercial: "Comercial", operacional: "Operacional", financeiro: "Financeiro" })[perfil];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initial);

  useEffect(() => {
    let ativo = true;
    let requisicao = 0;

    async function carregar(session: Session | null) {
      const atual = ++requisicao;
      if (!session) {
        if (ativo && atual === requisicao) setState({ ...initial, loading: false });
        return;
      }

      if (ativo && atual === requisicao) {
        setState({
          session,
          loading: true,
          isAdmin: false,
          nome: session.user.email ?? "",
          perfil: "operacional",
          erroAcesso: false,
        });
      }

      try {
        let roles: Awaited<ReturnType<typeof obterRolesUsuarioAtual>> | null = null;
        let ultimoErro: unknown;
        for (let tentativa = 0; tentativa < 3; tentativa += 1) {
          try {
            roles = await obterRolesUsuarioAtual();
            break;
          } catch (error) {
            ultimoErro = error;
            if (tentativa < 2) await new Promise((resolve) => setTimeout(resolve, 300 * (tentativa + 1)));
          }
        }
        if (roles === null) throw ultimoErro ?? new Error("Não foi possível validar o acesso.");

        const { data: perfilUsuario } = await supabase
          .from("profiles")
          .select("nome")
          .eq("id", session.user.id)
          .maybeSingle();

        if (!ativo || atual !== requisicao) return;
        const perfil = resolverPerfil(roles);
        setState({
          session,
          loading: false,
          isAdmin: perfilEhAdmin(perfil),
          nome: perfilUsuario?.nome ?? session.user.email ?? "",
          perfil,
          erroAcesso: false,
        });
      } catch (error) {
        if (!ativo || atual !== requisicao) return;
        console.error("[Auth] Não foi possível carregar o papel do usuário:", error);
        setState({
          session,
          loading: false,
          isAdmin: false,
          nome: session.user.email ?? "",
          perfil: "operacional",
          erroAcesso: true,
        });
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") {
        if (ativo) setState((current) => ({ ...current, session }));
        return;
      }
      setTimeout(() => carregar(session), 0);
    });

    supabase.auth.getSession().then(({ data }) => carregar(data.session));

    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
