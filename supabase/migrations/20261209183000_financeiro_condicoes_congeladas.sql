-- Condições financeiras congeladas por frete/viagem e prazos por transportador.
-- Somente aditivo: não preenche snapshots em registros antigos e não recalcula
-- contas existentes. As políticas RLS e os gatilhos de aprovação/pagamento permanecem.

ALTER TABLE public.transportadores
  ADD COLUMN IF NOT EXISTS prazo_pagamento_dias integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS condicoes_pagamento text;

ALTER TABLE public.fretes
  ADD COLUMN IF NOT EXISTS prazo_recebimento_dias_snapshot integer,
  ADD COLUMN IF NOT EXISTS condicoes_cliente_snapshot text;

ALTER TABLE public.viagens
  ADD COLUMN IF NOT EXISTS prazo_recebimento_dias_snapshot integer,
  ADD COLUMN IF NOT EXISTS prazo_pagamento_dias_snapshot integer,
  ADD COLUMN IF NOT EXISTS condicoes_cliente_snapshot text,
  ADD COLUMN IF NOT EXISTS condicoes_transportador_snapshot text;

ALTER TABLE public.contas_receber
  ADD COLUMN IF NOT EXISTS prazo_recebimento_dias_snapshot integer,
  ADD COLUMN IF NOT EXISTS vencimento_manual boolean NOT NULL DEFAULT false;

ALTER TABLE public.contas_pagar
  ADD COLUMN IF NOT EXISTS prazo_pagamento_dias_snapshot integer,
  ADD COLUMN IF NOT EXISTS data_prevista_manual boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.financeiro_congelar_condicoes_frete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.cliente_id IS NOT NULL THEN
    SELECT COALESCE(prazo_pagamento_dias,30), condicoes_comerciais
      INTO NEW.prazo_recebimento_dias_snapshot, NEW.condicoes_cliente_snapshot
    FROM public.clientes WHERE id = NEW.cliente_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS z_financeiro_congelar_condicoes_frete ON public.fretes;
CREATE TRIGGER z_financeiro_congelar_condicoes_frete
BEFORE INSERT ON public.fretes
FOR EACH ROW EXECUTE FUNCTION public.financeiro_congelar_condicoes_frete();

CREATE OR REPLACE FUNCTION public.financeiro_congelar_condicoes_viagem()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.fretes%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO f FROM public.fretes WHERE id = NEW.frete_id;
    IF FOUND THEN
      SELECT COALESCE(f.prazo_recebimento_dias_snapshot, c.prazo_pagamento_dias, 30),
             COALESCE(f.condicoes_cliente_snapshot, c.condicoes_comerciais)
        INTO NEW.prazo_recebimento_dias_snapshot, NEW.condicoes_cliente_snapshot
      FROM public.clientes c
      WHERE c.id = COALESCE(f.cliente_id, NEW.cliente_id);
      NEW.prazo_recebimento_dias_snapshot := COALESCE(NEW.prazo_recebimento_dias_snapshot, f.prazo_recebimento_dias_snapshot, 30);
      NEW.condicoes_cliente_snapshot := COALESCE(NEW.condicoes_cliente_snapshot, f.condicoes_cliente_snapshot);
    END IF;
    IF NEW.transportador_id IS NOT NULL THEN
      SELECT COALESCE(prazo_pagamento_dias,30), condicoes_pagamento
        INTO NEW.prazo_pagamento_dias_snapshot, NEW.condicoes_transportador_snapshot
      FROM public.transportadores WHERE id = NEW.transportador_id;
    END IF;
    NEW.prazo_recebimento_dias_snapshot := COALESCE(NEW.prazo_recebimento_dias_snapshot,30);
    NEW.prazo_pagamento_dias_snapshot := COALESCE(NEW.prazo_pagamento_dias_snapshot,30);
  ELSIF NEW.transportador_id IS DISTINCT FROM OLD.transportador_id THEN
    IF NEW.transportador_id IS NOT NULL THEN
      SELECT COALESCE(prazo_pagamento_dias,30), condicoes_pagamento
        INTO NEW.prazo_pagamento_dias_snapshot, NEW.condicoes_transportador_snapshot
      FROM public.transportadores WHERE id = NEW.transportador_id;
    ELSE
      NEW.prazo_pagamento_dias_snapshot := NULL;
      NEW.condicoes_transportador_snapshot := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS z_financeiro_congelar_condicoes_viagem ON public.viagens;
CREATE TRIGGER z_financeiro_congelar_condicoes_viagem
BEFORE INSERT OR UPDATE OF cliente_id, transportador_id ON public.viagens
FOR EACH ROW EXECUTE FUNCTION public.financeiro_congelar_condicoes_viagem();

CREATE OR REPLACE FUNCTION public.financeiro_congelar_condicoes_contas()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prazo integer; data_base date;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF TG_TABLE_NAME = 'contas_receber' THEN
      SELECT COALESCE(v.prazo_recebimento_dias_snapshot, c.prazo_pagamento_dias, 30)
        INTO prazo
      FROM public.viagens v
      LEFT JOIN public.clientes c ON c.id = COALESCE(NEW.cliente_id, v.cliente_id)
      WHERE v.id = NEW.viagem_id;
      NEW.prazo_recebimento_dias_snapshot := COALESCE(prazo,30);
      IF NOT NEW.vencimento_manual THEN
        data_base := COALESCE(NEW.faturado_em,timezone('America/Sao_Paulo', now())::date);
        NEW.faturado_em := data_base;
        NEW.vencimento := data_base + NEW.prazo_recebimento_dias_snapshot;
      END IF;
    ELSE
      SELECT COALESCE(v.prazo_pagamento_dias_snapshot, t.prazo_pagamento_dias, 30),
             COALESCE(v.entrega_em::date, timezone('America/Sao_Paulo', now())::date)
        INTO prazo, data_base
      FROM public.viagens v
      LEFT JOIN public.transportadores t ON t.id = COALESCE(NEW.transportador_id, v.transportador_id)
      WHERE v.id = NEW.viagem_id;
      NEW.prazo_pagamento_dias_snapshot := COALESCE(prazo,30);
      IF NOT NEW.data_prevista_manual THEN
        NEW.data_prevista := data_base + NEW.prazo_pagamento_dias_snapshot;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS z_financeiro_congelar_condicoes_receber ON public.contas_receber;
CREATE TRIGGER z_financeiro_congelar_condicoes_receber
BEFORE INSERT ON public.contas_receber
FOR EACH ROW EXECUTE FUNCTION public.financeiro_congelar_condicoes_contas();

DROP TRIGGER IF EXISTS z_financeiro_congelar_condicoes_pagar ON public.contas_pagar;
CREATE TRIGGER z_financeiro_congelar_condicoes_pagar
BEFORE INSERT ON public.contas_pagar
FOR EACH ROW EXECUTE FUNCTION public.financeiro_congelar_condicoes_contas();

CREATE OR REPLACE VIEW public.viagens_financeiro AS
SELECT id, numero, frete_id, cliente_id, transportador_id, motorista_id, veiculo_id,
  origem, origem_uf, destino, destino_uf, programado_para, carregamento_em, saida_em,
  previsao_chegada, entrega_em, valor_cliente, valor_transportador, status, observacoes,
  criado_por, criado_em, atualizado_por, atualizado_em,
  prazo_recebimento_dias_snapshot, prazo_pagamento_dias_snapshot,
  condicoes_cliente_snapshot, condicoes_transportador_snapshot
FROM public.viagens v
WHERE is_staff() AND NOT is_operacional_only();

CREATE OR REPLACE VIEW public.viagens_operacional AS
SELECT id, numero, frete_id, cliente_id, transportador_id, motorista_id, veiculo_id,
  origem, origem_uf, destino, destino_uf, programado_para, carregamento_em, saida_em,
  previsao_chegada, entrega_em, valor_transportador, status, observacoes,
  criado_por, criado_em, atualizado_por, atualizado_em,
  CASE WHEN is_operacional_only() THEN NULL ELSE prazo_pagamento_dias_snapshot END AS prazo_pagamento_dias_snapshot,
  CASE WHEN is_operacional_only() THEN NULL ELSE condicoes_transportador_snapshot END AS condicoes_transportador_snapshot
FROM public.viagens v
WHERE is_staff();

COMMENT ON COLUMN public.fretes.prazo_recebimento_dias_snapshot IS 'Prazo do cliente congelado na criação do frete; NULL em fretes legados.';
COMMENT ON COLUMN public.viagens.prazo_recebimento_dias_snapshot IS 'Prazo do cliente congelado na criação da viagem; NULL em viagens legadas.';
COMMENT ON COLUMN public.viagens.prazo_pagamento_dias_snapshot IS 'Prazo do transportador congelado na criação/vínculo da viagem; NULL em viagens legadas.';
COMMENT ON COLUMN public.contas_receber.vencimento_manual IS 'Quando true, preserva o vencimento informado manualmente no lançamento.';
COMMENT ON COLUMN public.contas_pagar.data_prevista_manual IS 'Quando true, preserva a previsão informada manualmente no lançamento.';

-- Garante que o histórico registre os snapshots depois de calculados pelos triggers financeiros.
DROP TRIGGER IF EXISTS fretes_hist ON public.fretes;
CREATE TRIGGER zz_fretes_hist BEFORE INSERT OR UPDATE ON public.fretes
FOR EACH ROW EXECUTE FUNCTION public.registrar_historico();

DROP TRIGGER IF EXISTS viagens_historico ON public.viagens;
CREATE TRIGGER zz_viagens_historico BEFORE INSERT OR UPDATE OR DELETE ON public.viagens
FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();

DROP TRIGGER IF EXISTS contas_receber_historico ON public.contas_receber;
CREATE TRIGGER zz_contas_receber_historico BEFORE INSERT OR UPDATE OR DELETE ON public.contas_receber
FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();

DROP TRIGGER IF EXISTS contas_pagar_historico ON public.contas_pagar;
CREATE TRIGGER zz_contas_pagar_historico BEFORE INSERT OR UPDATE OR DELETE ON public.contas_pagar
FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
