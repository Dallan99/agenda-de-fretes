-- Restringe a leitura de dados de gestão de usuários a Admin e Master.
-- Não altera usuários, papéis existentes ou qualquer registro de negócio.

CREATE OR REPLACE FUNCTION public.can_manage_user_module()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
SET row_security = off
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles AS ur
    WHERE ur.user_id = auth.uid()
      AND ur.role::text IN ('admin', 'master')
  );
$$;

REVOKE ALL ON FUNCTION public.can_manage_user_module() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_user_module() TO authenticated;

-- Remove políticas anteriores destas duas tabelas para evitar permissões
-- permissivas somadas por OR pelo PostgreSQL.
DO $$
DECLARE
  policy_record record;
BEGIN
  FOR policy_record IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('user_roles', 'profiles')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.%I',
      policy_record.policyname,
      CASE
        WHEN EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public'
            AND tablename = 'user_roles'
            AND policyname = policy_record.policyname
        ) THEN 'user_roles'
        ELSE 'profiles'
      END
    );
  END LOOP;
END
$$;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Papéis só podem ser consultados por Admin e Master.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_roles FROM anon, authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;

CREATE POLICY user_roles_admin_master_select
ON public.user_roles
FOR SELECT
TO authenticated
USING (public.can_manage_user_module());

-- Cada usuário continua podendo ler e atualizar apenas seu próprio perfil.
-- Admin e Master podem consultar os perfis para administrar usuários.
CREATE POLICY profiles_owner_or_admin_master_select
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = auth.uid()
  OR public.can_manage_user_module()
);

CREATE POLICY profiles_owner_update
ON public.profiles
FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());
