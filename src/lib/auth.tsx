import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { obterRolesUsuarioAtual } from "@/lib/usuarios.functions";

export type Perfil = "master" | "admin" | "diretoria" | "comercial" | "operacional" | "financeiro";
type AuthState = { session: Session | null; loading: boolean; isAdmin: boolean; nome: string; perfil: Perfil | null };
const initial: AuthState = { session: null, loading: true, isAdmin: false, nome: "", perfil: null };
const AuthContext = createContext<AuthState>(initial);

export function resolverPerfil(roles: readonly { role: string }[] | null | undefined): Perfil | null {
  const papeis = (roles ?? []).map(({ role }) => role.trim().toLowerCase());
  const raw = papeis.includes("master")
    ? "master"
    : papeis.includes("admin")
      ? "admin"
      : papeis.find((papel) => ["diretoria", "comercial", "operacional", "financeiro", "operador"].includes(papel));

  if (raw === "operador") return "operacional";
  return raw && ["master", "admin", "diretoria", "comercial", "operacional", "financeiro"].includes(raw)
    ? (raw as Perfil)
    : null;
}

export function perfilEhAdmin(perfil: Perfil): boolean {
  return perfil === "admin" || perfil === "master";
}

export function nomePerfil(perfil: Perfil | null) {
  if (!perfil) return "Acesso não validado";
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

      let ultimoErro: unknown;
      for (let tentativa = 1; tentativa <= 3; tentativa += 1) {
        try {
          // A permissão é a fonte principal de acesso. A consulta do nome é complementar
          // e não pode invalidar um usuário cuja função já foi confirmada.
          const roles = await obterRolesUsuarioAtual();
          if (!ativo || atual !== requisicao) return;

          const perfil = resolverPerfil(roles);
          if (!perfil) throw new Error("Nenhuma função válida foi encontrada para o usuário autenticado.");

          let nome = session.user.user_metadata?.["nome"];
          try {
            const { data: perfilUsuario, error: erroPerfil } = await supabase
              .from("profiles")
              .select("nome")
              .eq("id", session.user.id)
              .maybeSingle();
            if (erroPerfil) {
              console.warn("[Auth] Não foi possível carregar o nome do perfil; usando o e-mail da sessão.", erroPerfil);
            } else if (perfilUsuario?.nome) {
              nome = perfilUsuario.nome;
            }
          } catch (error) {
            console.warn("[Auth] Consulta complementar do perfil falhou; mantendo o acesso confirmado.", error);
          }

          if (!ativo || atual !== requisicao) return;
          setState({
            session,
            loading: false,
            isAdmin: perfilEhAdmin(perfil),
            nome: typeof nome === "string" && nome.trim() ? nome : session.user.email ?? "",
            perfil,
          });
          return;
        } catch (error) {
          ultimoErro = error;
          if (tentativa < 3) await new Promise((resolve) => setTimeout(resolve, tentativa * 700));
        }
      }

      if (!ativo || atual !== requisicao) return;
      console.error("[Auth] Não foi possível confirmar as permissões após novas tentativas:", ultimoErro);
      setState({
        session,
        loading: false,
        isAdmin: false,
        nome: session.user.email ?? "",
        perfil: null,
      });
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => carregar(session), 0);
    });

    supabase.auth.getSession().then(({ data }) => carregar(data.session)).catch((error) => {
      console.error("[Auth] Não foi possível recuperar a sessão:", error);
      if (ativo) setState({ ...initial, loading: false });
    });

    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
