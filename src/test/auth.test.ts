import { describe, expect, it } from "vitest";
import { perfilEhAdmin, resolverPerfil } from "@/lib/auth";
import { rolesPodemGerenciarUsuarios } from "@/lib/user-management-access";

describe("perfis de acesso", () => {
  it("reconhece admin e master como administradores", () => {
    expect(resolverPerfil([{ role: "admin" }])).toBe("admin");
    expect(resolverPerfil([{ role: "master" }])).toBe("master");
    expect(perfilEhAdmin("admin")).toBe(true);
    expect(perfilEhAdmin("master")).toBe(true);
  });

  it("prioriza admin mesmo quando há outro papel antes na lista", () => {
    expect(resolverPerfil([{ role: "operacional" }, { role: "admin" }])).toBe("admin");
  });

  it("prioriza master e reconhece seus privilégios administrativos", () => {
    expect(resolverPerfil([{ role: "admin" }, { role: "master" }])).toBe("master");
    expect(perfilEhAdmin("master")).toBe(true);
  });

  it("restringe o módulo de usuários a admin e master", () => {
    for (const role of ["admin", "master"]) {
      expect(perfilEhAdmin(resolverPerfil([{ role }]))).toBe(true);
    }

    for (const role of ["diretoria", "operacional", "comercial", "financeiro", "operador"]) {
      expect(perfilEhAdmin(resolverPerfil([{ role }]))).toBe(false);
    }
  });

  it("aplica a mesma regra de autorização nas funções do servidor", () => {
    for (const role of ["admin", "master"]) {
      expect(rolesPodemGerenciarUsuarios([{ role }])).toBe(true);
    }

    for (const role of ["diretoria", "operacional", "comercial", "financeiro"]) {
      expect(rolesPodemGerenciarUsuarios([{ role }])).toBe(false);
    }
    expect(rolesPodemGerenciarUsuarios([])).toBe(false);
    expect(rolesPodemGerenciarUsuarios(null)).toBe(false);
  });

  it("mantém o perfil operacional sem privilégios administrativos", () => {
    expect(resolverPerfil([{ role: "operacional" }])).toBe("operacional");
    expect(perfilEhAdmin("operacional")).toBe(false);
  });

  it("converte o perfil legado operador para operacional", () => {
    expect(resolverPerfil([{ role: "operador" }])).toBe("operacional");
  });

  it("usa operacional como padrão para perfil ausente ou desconhecido", () => {
    expect(resolverPerfil(null)).toBe("operacional");
    expect(resolverPerfil([{ role: "perfil-desconhecido" }])).toBe("operacional");
  });
});
