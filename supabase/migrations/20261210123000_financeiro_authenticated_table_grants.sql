-- Concede apenas os privilégios de tabela necessários ao ciclo financeiro.
-- As políticas RLS continuam sendo a barreira de acesso por perfil.

GRANT SELECT, INSERT, UPDATE ON public.contas_pagar TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.contas_receber TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.despesas_viagem TO authenticated;
GRANT SELECT ON public.viagens_financeiro TO authenticated;
GRANT SELECT ON public.fretes_financeiro TO authenticated;
GRANT SELECT ON public.transportadores TO authenticated;
