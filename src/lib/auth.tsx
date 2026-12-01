import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
export type Perfil="master"|"admin"|"diretoria"|"comercial"|"operacional"|"financeiro";
type AuthState={session:Session|null;loading:boolean;isAdmin:boolean;nome:string;perfil:Perfil};
const initial:AuthState={session:null,loading:true,isAdmin:false,nome:"",perfil:"operacional"};
const AuthContext=createContext<AuthState>(initial);
export function nomePerfil(perfil:Perfil){return({master:"Master",admin:"Administrador",diretoria:"Diretoria",comercial:"Comercial",operacional:"Operacional",financeiro:"Financeiro"})[perfil];}
export function AuthProvider({children}:{children:ReactNode}){
 const [state,setState]=useState<AuthState>(initial);
 useEffect(()=>{let ativo=true;
 async function carregar(session:Session|null){
  if(!session){if(ativo)setState({...initial,loading:false});return;}
  const [{data:roles},{data:perfilUsuario}]=await Promise.all([supabase.from("user_roles").select("role").eq("user_id",session.user.id),supabase.from("profiles").select("nome").eq("id",session.user.id).maybeSingle()]);
  if(!ativo)return;const raw=roles?.some(r=>r.role==="master")?"master":roles?.some(r=>r.role==="admin")?"admin":roles?.[0]?.role??"operacional";
  const perfil:Perfil=raw==="operador"?"operacional":(["master","admin","diretoria","comercial","operacional","financeiro"].includes(raw)?raw as Perfil:"operacional");
  setState({session,loading:false,isAdmin:perfil==="admin"||perfil==="master",nome:perfilUsuario?.nome??session.user.email??"",perfil});
 }
 const {data:sub}=supabase.auth.onAuthStateChange((event,session)=>{if(event!=="TOKEN_REFRESHED")setTimeout(()=>carregar(session),0);});
 supabase.auth.getSession().then(({data})=>carregar(data.session));
 return()=>{ativo=false;sub.subscription.unsubscribe();};
 },[]);
 return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
