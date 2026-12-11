ALTER TABLE public.viagens
  ADD COLUMN IF NOT EXISTS comissao_status text NOT NULL DEFAULT 'pendente';

DO $$
BEGIN
  ALTER TABLE public.viagens
    ADD CONSTRAINT viagens_comissao_status_check
    CHECK (comissao_status IN ('com_comissao', 'sem_comissao', 'pendente'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

DO $$
BEGIN
  ALTER TABLE public.viagens
    ADD CONSTRAINT viagens_comissao_mesa_nao_negativa_check
    CHECK (comissao_mesa IS NULL OR comissao_mesa >= 0);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.viagens_preparar_composicao_financeira()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.comissao_status = 'com_comissao' THEN
      NEW.comissao_mesa := COALESCE(NEW.comissao_mesa, 50.00);
    ELSIF NEW.comissao_status = 'sem_comissao' THEN
      NEW.comissao_mesa := 0.00;
    ELSE
      NEW.comissao_mesa := NULL;
    END IF;
  ELSIF NEW.comissao_status IS DISTINCT FROM OLD.comissao_status THEN
    IF NEW.comissao_status = 'com_comissao' THEN
      NEW.comissao_mesa := COALESCE(NEW.comissao_mesa, 50.00);
    ELSIF NEW.comissao_status = 'sem_comissao' THEN
      NEW.comissao_mesa := 0.00;
    ELSE
      NEW.comissao_mesa := NULL;
    END IF;
  ELSIF NEW.comissao_status = 'com_comissao' AND NEW.comissao_mesa IS NULL THEN
    NEW.comissao_mesa := 50.00;
  ELSIF NEW.comissao_status = 'sem_comissao' THEN
    NEW.comissao_mesa := 0.00;
  END IF;

  IF NEW.status IN ('entregue', 'finalizada')
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    IF NEW.aliquota_imposto_pct IS NULL THEN
      NEW.aliquota_imposto_pct := 2.00;
    END IF;
    IF NEW.valor_impostos IS NULL THEN
      NEW.valor_impostos := round(COALESCE(NEW.valor_cliente, 0) * NEW.aliquota_imposto_pct / 100, 2);
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE VIEW public.viagens_financeiro AS
SELECT
  id,
  numero,
  frete_id,
  cliente_id,
  transportador_id,
  motorista_id,
  veiculo_id,
  origem,
  origem_uf,
  destino,
  destino_uf,
  programado_para,
  carregamento_em,
  saida_em,
  previsao_chegada,
  entrega_em,
  valor_cliente,
  valor_transportador,
  status,
  observacoes,
  criado_por,
  criado_em,
  atualizado_por,
  atualizado_em,
  prazo_recebimento_dias_snapshot,
  prazo_pagamento_dias_snapshot,
  condicoes_cliente_snapshot,
  condicoes_transportador_snapshot,
  aliquota_imposto_pct,
  valor_impostos,
  comissao_mesa,
  comissao_status
FROM public.viagens v
WHERE is_staff() AND NOT is_operacional_only();
