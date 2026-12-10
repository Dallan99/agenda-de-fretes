-- Alinha o perfil Master às permissões administrativas já existentes.
-- Preserva as regras específicas dos demais perfis e o acesso de leitura Comercial.

CREATE OR REPLACE FUNCTION public.tem_papel(_papeis text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND (
        ur.role::text = ANY(_papeis)
        OR (ur.role::text = 'operador' AND 'operacional' = ANY(_papeis))
        OR (ur.role::text = 'master' AND 'admin' = ANY(_papeis))
      )
  );
$function$;

DROP POLICY IF EXISTS "receber leitura" ON public.contas_receber;
CREATE POLICY "receber leitura" ON public.contas_receber
  FOR SELECT TO authenticated
  USING (public.tem_papel(ARRAY['admin','diretoria','financeiro','comercial']));
