export function rolesPodemGerenciarUsuarios(roles: readonly { role: string }[] | null | undefined): boolean {
  return (roles ?? []).some(({ role }) => {
    const papel = role.trim().toLowerCase();
    return papel === "admin" || papel === "master";
  });
}
