import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rolesPodemGerenciarUsuarios } from "@/lib/user-management-access";

/**
 * Gestão de usuários e tipos de acesso.
 * Tudo roda no servidor com a chave de serviço do Supabase; cada função
 * confere primeiro se quem chamou é Administrador.
 *
 * Níveis de acesso:
 * - Master: o primeiro Administrador do sistema (o dono). Não pode ser bloqueado nem rebaixado,
 *   e é o único que cria, promove, rebaixa ou bloqueia Administradores.
 * - Administrador: gerencia Operadores, importa planilhas e exclui contatos.
 * - Operador: busca, cadastra e edita contatos.
 */

export type Papel = "admin" | "diretoria" | "comercial" | "operacional" | "financeiro";
export type Nivel = "master" | Papel;

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  nivel: Nivel;
  bloqueado: boolean;
  confirmado: boolean;
  criadoEm: string;
  ultimoAcesso: string | null;
};

const BLOQUEIO = "876000h"; // ~100 anos

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function listarTodosUsuarios(sb: Awaited<ReturnType<typeof admin>>) {
  const porPagina = 1000;
  const primeiraPagina = await sb.auth.admin.listUsers({ page: 1, perPage: porPagina });
  if (primeiraPagina.error) throw new Error("Não foi possível carregar os usuários.");

  const usuarios = [...primeiraPagina.data.users];
  let proximaPagina = primeiraPagina.data.nextPage;

  while (proximaPagina) {
    const { data, error } = await sb.auth.admin.listUsers({ page: proximaPagina, perPage: porPagina });
    if (error) throw new Error("Não foi possível carregar os usuários.");
    usuarios.push(...data.users);
    proximaPagina = data.nextPage;
  }

  return [...new Map(usuarios.map((usuario) => [usuario.id, usuario])).values()];
}

async function exigirAdmin(userId: string) {
  const sb = await admin();
  const { data, error } = await sb.from("user_roles").select("role").eq("user_id", userId).in("role", ["admin", "master"]);
  if (error) throw new Error("Não foi possível conferir o seu acesso.");
  if (!rolesPodemGerenciarUsuarios(data)) throw new Error("Somente administradores podem gerenciar usuários.");
  return sb;
}

/** O Master é o Administrador mais antigo (quem criou a primeira conta). */
async function idMaster(sb: Awaited<ReturnType<typeof admin>>): Promise<string | null> {
  const { data: masters, error: masterError } = await sb.from("user_roles").select("user_id").eq("role", "master").limit(1);
  if (masterError) throw new Error("Não foi possível conferir o usuário Master.");
  if (masters?.[0]?.user_id) return masters[0].user_id;

  const { data, error } = await sb.from("user_roles").select("user_id").eq("role", "admin");
  if (error) throw new Error("Não foi possível conferir o usuário Master.");
  let master: string | null = null;
  let maisAntigo = Infinity;
  for (const r of data ?? []) {
    const { data: u } = await sb.auth.admin.getUserById(r.user_id);
    const t = u?.user?.created_at ? new Date(u.user.created_at).getTime() : Infinity;
    if (t < maisAntigo) {
      maisAntigo = t;
      master = r.user_id;
    }
  }
  return master;
}

async function papelAtual(sb: Awaited<ReturnType<typeof admin>>, userId: string): Promise<Papel> {
  const { data, error } = await sb.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw new Error("Não foi possível conferir o tipo de acesso.");
  const papel = data?.find((r) => r.role === "admin" || r.role === "master")?.role ?? data?.[0]?.role ?? "operacional";
  return papel === "operador" ? "operacional" : papel === "master" ? "admin" : (papel as Papel);
}

/**
 * Regras sobre quem pode mexer em quem:
 * - ninguém mexe no acesso do Master (ele mesmo pode trocar o próprio nome e senha);
 * - só o Master mexe em Administradores.
 */
async function conferirAlvo(
  sb: Awaited<ReturnType<typeof admin>>,
  quem: string,
  alvo: string,
  { proprioPermitido = false }: { proprioPermitido?: boolean } = {},
) {
  const master = await idMaster(sb);
  if (alvo === master && !(proprioPermitido && quem === master)) {
    throw new Error("O usuário Master não pode ser alterado por outros usuários.");
  }
  if (quem !== master && quem !== alvo && (await papelAtual(sb, alvo)) === "admin") {
    throw new Error("Somente o Master pode alterar Administradores.");
  }
  return master;
}

async function definirPapel(sb: Awaited<ReturnType<typeof admin>>, userId: string, papel: Papel) {
  const { error: e1 } = await sb.from("user_roles").delete().eq("user_id", userId);
  if (e1) throw new Error("Não foi possível alterar o tipo de acesso.");
  const { error: e2 } = await sb.from("user_roles").insert({ user_id: userId, role: papel });
  if (e2) throw new Error("Não foi possível alterar o tipo de acesso.");
}

export type ListaUsuarios = { usuarios: Usuario[]; meuId: string; souMaster: boolean };

export const listarUsuarios = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ListaUsuarios> => {
    const sb = await exigirAdmin(context.userId);
    const master = await idMaster(sb);
    const usuariosAuth: Awaited<ReturnType<typeof listarTodosUsuarios>> = await listarTodosUsuarios(sb);
    const [{ data: roles, error: rolesError }, { data: perfis }] = await Promise.all([
      sb.from("user_roles").select("user_id, role"),
      sb.from("profiles").select("id, nome"),
    ]);
    if (rolesError) throw new Error("Não foi possível carregar os tipos de acesso.");
    const papelDe = new Map<string, Papel>();
    for (const r of roles ?? []) {
      const papel: Papel = r.role === "operador" ? "operacional" : r.role === "master" ? "admin" : (r.role as Papel);
      if (papel === "admin" || !papelDe.has(r.user_id)) papelDe.set(r.user_id, papel);
    }
    const nomeDe = new Map((perfis ?? []).map((p) => [p.id, p.nome ?? ""]));
    const usuarios = usuariosAuth
      .map((u): Usuario => ({
        id: u.id,
        nome: nomeDe.get(u.id) || (u.user_metadata?.["nome"] as string | undefined) || u.email?.split("@")[0] || "—",
        email: u.email ?? "",
        papel: papelDe.get(u.id) ?? "operacional",
        nivel: u.id === master ? "master" : (papelDe.get(u.id) ?? "operacional"),
        bloqueado: !!u.banned_until && new Date(u.banned_until).getTime() > Date.now(),
        confirmado: !!u.email_confirmed_at,
        criadoEm: u.created_at,
        ultimoAcesso: u.last_sign_in_at ?? null,
      }))
      .sort((a, b) => {
        const ordem: Record<Nivel, number> = { master: 0, admin: 1, diretoria: 2, comercial: 3, operacional: 4, financeiro: 5 };
        return ordem[a.nivel] - ordem[b.nivel] || a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
      });
    return { usuarios, meuId: context.userId, souMaster: context.userId === master };
  });

const novoUsuarioSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome."),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  senha: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres."),
  papel: z.enum(["admin", "diretoria", "comercial", "operacional", "financeiro"]),
});

export const criarUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: z.input<typeof novoUsuarioSchema>) => novoUsuarioSchema.parse(d))
  .handler(async ({ data, context }) => {
    const sb = await exigirAdmin(context.userId);
    if (data.papel === "admin" && (await idMaster(sb)) !== context.userId) {
      throw new Error("Somente o Master pode criar Administradores.");
    }
    const emailNormalizado = data.email.trim().toLowerCase();
    const existente = (await listarTodosUsuarios(sb)).find(
      (usuario) => usuario.email?.trim().toLowerCase() === emailNormalizado,
    );

    let id = existente?.id;
    if (!id) {
      const { data: criado, error } = await sb.auth.admin.createUser({
        email: emailNormalizado,
        password: data.senha,
        email_confirm: true,
        user_metadata: { nome: data.nome },
      });
      if (error || !criado.user) {
        const msg = error?.message ?? "";
        if (/password/i.test(msg)) throw new Error("Senha fraca. Use pelo menos 6 caracteres, misturando letras e números.");
        throw new Error("Não foi possível criar o usuário.");
      }
      id = criado.user.id;
    }

    const { data: perfilAtual, error: perfilConsultaError } = await sb
      .from("profiles")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (perfilConsultaError) throw new Error("Não foi possível conferir o perfil do usuário.");

    const dadosPerfil = perfilAtual
      ? { id, email: emailNormalizado }
      : {
          id,
          nome: (existente?.user_metadata?.["nome"] as string | undefined) || data.nome,
          email: emailNormalizado,
        };
    const { error: perfilError } = await sb.from("profiles").upsert(dadosPerfil);
    if (perfilError) throw new Error("A conta existe, mas não foi possível completar o perfil. Tente novamente.");

    const { data: papeisAtuais, error: papeisError } = await sb
      .from("user_roles")
      .select("role")
      .eq("user_id", id);
    if (papeisError) throw new Error("A conta existe, mas não foi possível conferir suas permissões. Tente novamente.");

    if (!papeisAtuais?.length) {
      const { error: papelError } = await sb.from("user_roles").insert({ user_id: id, role: data.papel });
      if (papelError) throw new Error("O perfil foi localizado, mas não foi possível configurar o acesso. Tente novamente.");
    }

    return { id, existente: !!existente };
  });

export const alterarPapel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; papel: Papel }) =>
    z.object({ userId: z.string().uuid(), papel: z.enum(["admin", "diretoria", "comercial", "operacional", "financeiro"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await exigirAdmin(context.userId);
    const master = await conferirAlvo(sb, context.userId, data.userId);
    if (data.papel === "admin" && context.userId !== master) {
      throw new Error("Somente o Master pode promover a Administrador.");
    }
    await definirPapel(sb, data.userId, data.papel);
    return { ok: true };
  });

export const bloquearUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; bloquear: boolean }) =>
    z.object({ userId: z.string().uuid(), bloquear: z.boolean() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await exigirAdmin(context.userId);
    if (data.bloquear && data.userId === context.userId) throw new Error("Você não pode bloquear a si mesmo.");
    await conferirAlvo(sb, context.userId, data.userId);
    const { error } = await sb.auth.admin.updateUserById(data.userId, {
      ban_duration: data.bloquear ? BLOQUEIO : "none",
    });
    if (error) throw new Error("Não foi possível alterar o bloqueio.");
    return { ok: true };
  });

export const redefinirSenha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; senha: string }) =>
    z.object({ userId: z.string().uuid(), senha: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres.") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await exigirAdmin(context.userId);
    await conferirAlvo(sb, context.userId, data.userId, { proprioPermitido: true });
    const { error } = await sb.auth.admin.updateUserById(data.userId, { password: data.senha });
    if (error) throw new Error("Não foi possível trocar a senha.");
    return { ok: true };
  });

export const renomearUsuario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; nome: string }) =>
    z.object({ userId: z.string().uuid(), nome: z.string().trim().min(2, "Informe o nome.") }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await exigirAdmin(context.userId);
    await conferirAlvo(sb, context.userId, data.userId, { proprioPermitido: true });
    const { error } = await sb.from("profiles").update({ nome: data.nome }).eq("id", data.userId);
    if (error) throw new Error("Não foi possível salvar o nome.");
    return { ok: true };
  });

/** Retorna os papéis do usuário autenticado diretamente de public.user_roles. */
export const obterRolesUsuarioAtual = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = await admin();
    const { data, error } = await sb.from("user_roles").select("role").eq("user_id", context.userId);
    if (error) throw new Error("Não foi possível carregar seu tipo de acesso.");
    return data ?? [];
  });

/** Usado na tela de login: o cadastro aberto só existe enquanto não há nenhum Administrador. */
export const cadastroAberto = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const sb = await admin();
    const { count } = await sb.from("user_roles").select("id", { count: "exact", head: true }).in("role", ["admin", "master"]);
    return { aberto: (count ?? 0) === 0 };
  } catch {
    return { aberto: true };
  }
});
