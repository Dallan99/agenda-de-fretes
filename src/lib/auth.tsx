import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = {
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  nome: string;
};

const AuthContext = createContext<AuthState>({ session: null, loading: true, isAdmin: false, nome: "" });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, isAdmin: false, nome: "" });

  useEffect(() => {
    let ativo = true;
    async function carregar(session: Session | null) {
      if (!session) {
        if (ativo) setState({ session: null, loading: false, isAdmin: false, nome: "" });
        return;
      }
      const [{ data: roles }, { data: perfil }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", session.user.id),
        supabase.from("profiles").select("nome").eq("id", session.user.id).maybeSingle(),
      ]);
      if (!ativo) return;
      setState({
        session,
        loading: false,
        isAdmin: !!roles?.some((r) => r.role === "admin"),
        nome: perfil?.nome ?? session.user.email ?? "",
      });
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "TOKEN_REFRESHED") return;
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
