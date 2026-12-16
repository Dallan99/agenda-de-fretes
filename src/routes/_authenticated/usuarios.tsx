import { createFileRoute, redirect } from "@tanstack/react-router";
import { perfilEhAdmin, resolverPerfil } from "@/lib/auth";
import { obterRolesUsuarioAtual } from "@/lib/usuarios.functions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Crown, KeyRound, Loader2, Lock, LockOpen, Pencil, RefreshCw, ShieldCheck, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import {
  alterarPapel,
  bloquearUsuario,
  criarUsuario,
  listarUsuarios,
  redefinirSenha,
  renomearUsuario,
  type Nivel,
  type Papel,
  type Usuario,
} from "@/lib/usuarios.functions";

export const Route = createFileRoute("/_authenticated/usuarios")({
  beforeLoad: async () => {
    const roles = await obterRolesUsuarioAtual();
    if (!perfilEhAdmin(resolverPerfil(roles))) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Usuários – Agenda de Fretes" },
      { name: "description", content: "Crie usuários e defina o tipo de acesso de cada um." },
    ],
  }),
  component: Usuarios,
});

const NIVEIS: { nivel: "master" | Papel; nome: string; texto: string }[] = [
  { nivel: "master", nome: "Master", texto: "Dono do sistema. Faz tudo, inclusive gerenciar Administradores. Não pode ser bloqueado." },
  { nivel: "admin", nome: "Administrador", texto: "Gerencia usuários, configurações, importações e acessos." },
  { nivel: "diretoria", nome: "Diretoria", texto: "Acesso gerencial e acompanhamento dos indicadores." },
  { nivel: "comercial", nome: "Comercial", texto: "Gestão de clientes, fretes e negociações." },
  { nivel: "operacional", nome: "Operacional", texto: "Acompanhamento e execução das rotinas operacionais." },
  { nivel: "financeiro", nome: "Financeiro", texto: "Acompanhamento dos valores e informações financeiras." },
];

const NOME_NIVEL: Record<Nivel, string> = {
  master: "Master", admin: "Administrador", diretoria: "Diretoria",
  comercial: "Comercial", operacional: "Operacional", financeiro: "Financeiro",
};


function erroMsg(e: unknown) {
  if (e instanceof Error) {
    // erros de validação (zod) chegam como JSON
    try {
      const j = JSON.parse(e.message);
      if (Array.isArray(j) && j[0]?.message) return String(j[0].message);
    } catch {
      /* mensagem simples */
    }
    return e.message;
  }
  return "Algo deu errado. Tente de novo.";
}

function gerarSenha() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
  const nums = "23456789";
  const pega = (s: string, n: number) =>
    Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => s[v % s.length]).join("");
  return pega(letras, 5) + pega(nums, 3);
}

function data(iso: string | null) {
  if (!iso) return "Nunca entrou";
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function Usuarios() {
  const { isAdmin, loading, session } = useAuth();
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: ["usuarios", session?.user.id],
    queryFn: () => listarUsuarios(),
    enabled: isAdmin,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const [novoAberto, setNovoAberto] = useState(false);
  const [senhaDe, setSenhaDe] = useState<Usuario | null>(null);
  const [nomeDe, setNomeDe] = useState<Usuario | null>(null);
  const [bloqueioDe, setBloqueioDe] = useState<Usuario | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  const recarregar = () => qc.invalidateQueries({ queryKey: ["usuarios"] });

  if (loading) return null;
  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 text-center text-muted-foreground">
        Somente administradores podem gerenciar usuários.
      </main>
    );
  }

  const lista = consulta.data?.usuarios ?? [];
  const souMaster = consulta.data?.souMaster ?? false;
  const meuId = consulta.data?.meuId;

  /** O que eu posso fazer com esse usuário (as mesmas regras são conferidas no servidor). */
  function podeGerenciar(u: Usuario) {
    if (u.nivel === "master") return false;
    if (u.nivel === "admin") return souMaster;
    return true;
  }

  async function trocarPapel(u: Usuario, papel: Papel) {
    setOcupado(u.id);
    try {
      await alterarPapel({ data: { userId: u.id, papel } });
      toast.success(`${u.nome} agora é ${NOME_NIVEL[papel]}.`);
      await recarregar();
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(null);
    }
  }

  async function alternarBloqueio(u: Usuario) {
    setOcupado(u.id);
    try {
      await bloquearUsuario({ data: { userId: u.id, bloquear: !u.bloqueado } });
      toast.success(u.bloqueado ? `${u.nome} foi desbloqueado.` : `${u.nome} foi bloqueado e não consegue mais entrar.`);
      await recarregar();
    } catch (e) {
      toast.error(erroMsg(e));
    } finally {
      setOcupado(null);
      setBloqueioDe(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 px-4 py-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Usuários e acessos</h1>
          <p className="text-sm text-muted-foreground">
            Crie o login de cada pessoa da equipe e defina o que ela pode fazer no sistema.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => consulta.refetch()}
            disabled={consulta.isFetching}
          >
            <RefreshCw className={`mr-1.5 h-4 w-4 ${consulta.isFetching ? "animate-spin" : ""}`} />
            Atualizar lista
          </Button>
          <Button onClick={() => setNovoAberto(true)} className="bg-action text-action-foreground hover:bg-action/90">
            <UserPlus className="mr-1.5 h-4 w-4" /> Novo usuário
          </Button>
        </div>
      </div>

      <section className="grid gap-3 md:grid-cols-3">
        {NIVEIS.map((n) => (
          <div key={n.nivel} className="rounded-xl border bg-card p-4">
            <div className="mb-1 flex items-center gap-2 font-semibold">
              <IconeNivel nivel={n.nivel} />
              {n.nome}
            </div>
            <p className="text-sm text-muted-foreground">{n.texto}</p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <Users className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-semibold">{lista.length} usuários</h2>
          {consulta.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        </div>

        {consulta.isError && (
          <p className="px-4 py-6 text-sm text-destructive">{erroMsg(consulta.error)}</p>
        )}
        {consulta.isLoading && <p className="px-4 py-6 text-sm text-muted-foreground">Carregando usuários…</p>}

        <ul className="divide-y">
          {lista.map((u) => {
            const gerencia = podeGerenciar(u);
            const souEu = u.id === meuId;
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{u.nome}</span>
                    {souEu && <Badge variant="secondary">Você</Badge>}
                    {u.bloqueado && <Badge variant="destructive">Bloqueado</Badge>}
                  </div>
                  <div className="truncate text-sm text-muted-foreground">{u.email}</div>
                  <div className="text-xs text-muted-foreground">Último acesso: {data(u.ultimoAcesso)}</div>
                </div>

                <div className="w-44">
                  {u.nivel === "master" ? (
                    <div className="flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-medium">
                      <IconeNivel nivel="master" /> Master
                    </div>
                  ) : (
                    <Select
                      value={u.papel}
                      disabled={!gerencia || ocupado === u.id}
                      onValueChange={(v) => trocarPapel(u, v as Papel)}
                    >
                      <SelectTrigger aria-label={`Tipo de acesso de ${u.nome}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="diretoria">Diretoria</SelectItem>
                        <SelectItem value="comercial">Comercial</SelectItem>
                        <SelectItem value="operacional">Operacional</SelectItem>
                        <SelectItem value="financeiro">Financeiro</SelectItem>
                        <SelectItem value="admin" disabled={!souMaster}>
                          Administrador
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(gerencia || souEu) && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => setNomeDe(u)}>
                        <Pencil className="mr-1 h-3.5 w-3.5" /> Nome
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setSenhaDe(u)}>
                        <KeyRound className="mr-1 h-3.5 w-3.5" /> Senha
                      </Button>
                    </>
                  )}
                  {gerencia && !souEu && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={ocupado === u.id}
                      onClick={() => (u.bloqueado ? alternarBloqueio(u) : setBloqueioDe(u))}
                      className={u.bloqueado ? "" : "text-destructive hover:text-destructive"}
                    >
                      {u.bloqueado ? (
                        <>
                          <LockOpen className="mr-1 h-3.5 w-3.5" /> Desbloquear
                        </>
                      ) : (
                        <>
                          <Lock className="mr-1 h-3.5 w-3.5" /> Bloquear
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <NovoUsuario aberto={novoAberto} onFechar={() => setNovoAberto(false)} souMaster={souMaster} onCriado={recarregar} />
      <TrocarSenha usuario={senhaDe} onFechar={() => setSenhaDe(null)} />
      <TrocarNome usuario={nomeDe} onFechar={() => setNomeDe(null)} onSalvo={recarregar} />

      <AlertDialog open={!!bloqueioDe} onOpenChange={(v) => !v && setBloqueioDe(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Bloquear {bloqueioDe?.nome}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa não consegue mais entrar no sistema. Os contatos que ela cadastrou continuam salvos. Você pode
              desbloquear quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (bloqueioDe) alternarBloqueio(bloqueioDe);
              }}
            >
              Bloquear
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function IconeNivel({ nivel }: { nivel: Nivel }) {
  if (nivel === "master") return <Crown className="h-4 w-4 text-action" />;
  if (nivel === "admin") return <ShieldCheck className="h-4 w-4 text-brand" />;
  return <Users className="h-4 w-4 text-muted-foreground" />;
}

function NovoUsuario({
  aberto,
  onFechar,
  souMaster,
  onCriado,
}: {
  aberto: boolean;
  onFechar: () => void;
  souMaster: boolean;
  onCriado: () => void;
}) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState(gerarSenha);
  const [papel, setPapel] = useState<Papel>("operacional");
  const [salvando, setSalvando] = useState(false);
  const [criado, setCriado] = useState<{ email: string; senha: string | null; existente: boolean } | null>(null);

  function fechar() {
    setNome("");
    setEmail("");
    setSenha(gerarSenha());
    setPapel("operacional");
    setCriado(null);
    onFechar();
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const resultado = await criarUsuario({ data: { nome, email, senha, papel } });
      setCriado({
        email: email.trim().toLowerCase(),
        senha: resultado.existente ? null : senha,
        existente: resultado.existente,
      });
      if (resultado.existente) {
        toast.success("Conta existente localizada e cadastro conferido.");
      }
      onCriado();
    } catch (err) {
      toast.error(erroMsg(err));
    } finally {
      setSalvando(false);
    }
  }

  async function copiar() {
    if (!criado) return;
    const txt = `Acesso à Agenda de Fretes ConexVelo\nEndereço: ${window.location.origin}\nE-mail: ${criado.email}\nSenha: ${criado.senha}`;
    try {
      await navigator.clipboard.writeText(txt);
      toast.success("Dados de acesso copiados.");
    } catch {
      toast.error("Não foi possível copiar. Anote os dados manualmente.");
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="sm:max-w-md">
        {criado ? (
          <>
            <DialogHeader>
              <DialogTitle>{criado.existente ? "Usuário já cadastrado" : "Usuário criado"}</DialogTitle>
              <DialogDescription>
                {criado.existente
                  ? "A conta existente foi localizada. A senha e as permissões atuais foram preservadas."
                  : "Envie estes dados para a pessoa. Ela já pode entrar."}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1 rounded-lg border bg-muted/40 p-3 font-mono text-sm">
              <div>E-mail: {criado.email}</div>
              {criado.senha ? (
                <div>Senha: {criado.senha}</div>
              ) : (
                <div className="font-sans text-muted-foreground">
                  A senha atual foi mantida. Se necessário, use a opção Senha na lista de usuários.
                </div>
              )}
            </div>
            <DialogFooter>
              {criado.senha && (
                <Button variant="outline" onClick={copiar}>
                  Copiar dados
                </Button>
              )}
              <Button onClick={fechar}>Concluir</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={salvar} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Novo usuário</DialogTitle>
              <DialogDescription>O acesso já fica liberado, sem precisar confirmar e-mail.</DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="nu-nome">Nome</Label>
              <Input id="nu-nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nu-email">E-mail (é o login)</Label>
              <Input id="nu-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nu-senha">Senha inicial</Label>
              <div className="flex gap-2">
                <Input id="nu-senha" value={senha} minLength={6} onChange={(e) => setSenha(e.target.value)} required />
                <Button type="button" variant="outline" onClick={() => setSenha(gerarSenha())}>
                  Gerar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">A pessoa pode trocar depois em "Esqueci a senha".</p>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo de acesso</Label>
              <Select value={papel} onValueChange={(v) => setPapel(v as Papel)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="diretoria">Diretoria</SelectItem>
                  <SelectItem value="comercial">Comercial</SelectItem>
                  <SelectItem value="operacional">Operacional</SelectItem>
                  <SelectItem value="financeiro">Financeiro</SelectItem>
                  <SelectItem value="admin" disabled={!souMaster}>
                    Administrador{souMaster ? "" : " (só o Master pode criar)"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={fechar}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvando} className="bg-action text-action-foreground hover:bg-action/90">
                {salvando && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                Criar usuário
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function TrocarSenha({ usuario, onFechar }: { usuario: Usuario | null; onFechar: () => void }) {
  const [senha, setSenha] = useState(gerarSenha);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario) return;
    setSalvando(true);
    try {
      await redefinirSenha({ data: { userId: usuario.id, senha } });
      toast.success(`Senha de ${usuario.nome} alterada.`);
      setSenha(gerarSenha());
      onFechar();
    } catch (err) {
      toast.error(erroMsg(err));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={!!usuario} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Nova senha para {usuario?.nome}</DialogTitle>
            <DialogDescription>A senha antiga deixa de funcionar na hora.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input aria-label="Nova senha" value={senha} minLength={6} onChange={(e) => setSenha(e.target.value)} required />
            <Button type="button" variant="outline" onClick={() => setSenha(gerarSenha())}>
              Gerar
            </Button>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              Salvar senha
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TrocarNome({
  usuario,
  onFechar,
  onSalvo,
}: {
  usuario: Usuario | null;
  onFechar: () => void;
  onSalvo: () => void;
}) {
  const [nome, setNome] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [deQuem, setDeQuem] = useState<string | null>(null);
  if (usuario && usuario.id !== deQuem) {
    setDeQuem(usuario.id);
    setNome(usuario.nome);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!usuario) return;
    setSalvando(true);
    try {
      await renomearUsuario({ data: { userId: usuario.id, nome } });
      toast.success("Nome atualizado.");
      onSalvo();
      setDeQuem(null);
      onFechar();
    } catch (err) {
      toast.error(erroMsg(err));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog
      open={!!usuario}
      onOpenChange={(v) => {
        if (!v) {
          setDeQuem(null);
          onFechar();
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={salvar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Alterar nome</DialogTitle>
          </DialogHeader>
          <Input aria-label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
