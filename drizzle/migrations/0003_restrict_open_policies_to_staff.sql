CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

ALTER POLICY "Autenticados editam clientes" ON public.clientes USING (public.is_staff()) WITH CHECK (public.is_staff());
ALTER POLICY "Autenticados leem clientes" ON public.clientes USING (public.is_staff());
ALTER POLICY "Autenticados criam clientes" ON public.clientes WITH CHECK (public.is_staff());
ALTER POLICY "Autenticados leem contatos" ON public.contatos USING (public.is_staff());
ALTER POLICY "Autenticados editam contatos" ON public.contatos USING (public.is_staff()) WITH CHECK (public.is_staff());
ALTER POLICY "Autenticados criam contatos" ON public.contatos WITH CHECK (public.is_staff());
ALTER POLICY "despesas leitura" ON public.despesas_viagem USING (public.is_staff());
ALTER POLICY "documentos leitura autenticada" ON public.documentos USING (public.is_staff());
ALTER POLICY "Autenticados editam fretes" ON public.fretes USING (public.is_staff()) WITH CHECK (public.is_staff());
ALTER POLICY "Autenticados leem fretes" ON public.fretes USING (public.is_staff());
ALTER POLICY "Autenticados criam fretes" ON public.fretes WITH CHECK (public.is_staff());
ALTER POLICY "Autenticados leem histórico" ON public.historico_alteracoes USING (public.is_staff());
ALTER POLICY "motoristas leitura autenticada" ON public.motoristas USING (public.is_staff());
ALTER POLICY "Perfis visíveis para autenticados" ON public.profiles USING (id = auth.uid() OR public.is_staff());
ALTER POLICY "transportadores leitura autenticada" ON public.transportadores USING (public.is_staff());
ALTER POLICY "veiculos leitura autenticada" ON public.veiculos USING (public.is_staff());
ALTER POLICY "eventos leitura" ON public.viagem_eventos USING (public.is_staff());
ALTER POLICY "viagens leitura" ON public.viagens USING (public.is_staff());