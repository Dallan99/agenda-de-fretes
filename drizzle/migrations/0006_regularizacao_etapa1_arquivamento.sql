-- Regularização da Etapa 1 (visões e proteção financeira) e do arquivamento.
-- Seguro para reaplicação: não altera nem remove registros existentes.

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'master';

ALTER TABLE public.fretes
  ADD COLUMN IF NOT EXISTS arquivado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS arquivado_em timestamptz,
  ADD COLUMN IF NOT EXISTS arquivado_por uuid;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fretes_arquivado_por_fkey' AND conrelid = 'public.fretes'::regclass) THEN
    ALTER TABLE public.fretes ADD CONSTRAINT fretes_arquivado_por_fkey
      FOREIGN KEY (arquivado_por) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.pode_gerenciar_arquivo_frete()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT public.tem_papel(ARRAY['master','admin','diretoria']); $$;

CREATE OR REPLACE FUNCTION public.validar_arquivamento_frete()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.arquivado IS DISTINCT FROM OLD.arquivado
     OR NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em
     OR NEW.arquivado_por IS DISTINCT FROM OLD.arquivado_por THEN
    IF NOT public.pode_gerenciar_arquivo_frete() THEN
      RAISE EXCEPTION 'Somente Master, Administrador e Diretoria podem arquivar ou desarquivar fretes.' USING ERRCODE = '42501';
    END IF;
    IF NEW.arquivado THEN
      IF NEW.data_carregamento IS NULL OR NEW.data_carregamento >= CURRENT_DATE
         OR NEW.status NOT IN ('disponivel','negociacao') THEN
        RAISE EXCEPTION 'Somente fretes vencidos e ainda não fechados podem ser arquivados.' USING ERRCODE = '23514';
      END IF;
      IF EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = NEW.id) THEN
        RAISE EXCEPTION 'Este frete possui viagem vinculada e não pode ser arquivado.' USING ERRCODE = '23514';
      END IF;
      NEW.arquivado_em := COALESCE(NEW.arquivado_em, now());
      NEW.arquivado_por := auth.uid();
    ELSE
      NEW.arquivado_em := NULL;
      NEW.arquivado_por := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fretes_validar_arquivamento ON public.fretes;
CREATE TRIGGER fretes_validar_arquivamento
BEFORE UPDATE ON public.fretes FOR EACH ROW EXECUTE FUNCTION public.validar_arquivamento_frete();

CREATE OR REPLACE FUNCTION public.arquivar_fretes_vencidos(_ids uuid[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE total integer;
BEGIN
  IF NOT public.pode_gerenciar_arquivo_frete() THEN
    RAISE EXCEPTION 'Somente Master, Administrador e Diretoria podem arquivar fretes.' USING ERRCODE = '42501';
  END IF;
  UPDATE public.fretes f
     SET arquivado = true, arquivado_em = now(), arquivado_por = auth.uid()
   WHERE f.id = ANY(COALESCE(_ids, ARRAY[]::uuid[]))
     AND f.arquivado = false
     AND f.data_carregamento < CURRENT_DATE
     AND f.status IN ('disponivel','negociacao')
     AND NOT EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = f.id);
  GET DIAGNOSTICS total = ROW_COUNT;
  RETURN total;
END;
$$;

CREATE OR REPLACE VIEW public.fretes_financeiro AS
SELECT f.id, f.codigo, f.cliente_id, f.origem, f.origem_uf, f.destino, f.destino_uf,
 f.endereco_carregamento, f.endereco_entrega, f.distancia_km, f.tipo_veiculo, f.qtd_veiculos,
 f.data_carregamento, f.hora_carregamento, f.valor_transportador, f.valor_cliente, f.margem,
 f.tipo_carga, f.condicoes_carregamento, f.condicoes_pagamento, f.observacoes, f.responsavel_id,
 f.status, f.criado_por, f.criado_em, f.atualizado_por, f.atualizado_em, f.tipo_frete,
 f.dias_semana, f.data_fim, f.arquivado, f.arquivado_em, f.arquivado_por,
 EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = f.id) AS tem_viagem
FROM public.fretes f
WHERE public.is_staff() AND NOT public.is_operacional_only() AND f.arquivado = false;

CREATE OR REPLACE VIEW public.fretes_operacional AS
SELECT f.id, f.codigo, f.cliente_id, f.origem, f.origem_uf, f.destino, f.destino_uf,
 f.endereco_carregamento, f.endereco_entrega, f.distancia_km, f.tipo_veiculo, f.qtd_veiculos,
 f.data_carregamento, f.hora_carregamento, f.valor_transportador, f.tipo_carga,
 f.condicoes_carregamento, f.condicoes_pagamento, f.observacoes, f.responsavel_id, f.status,
 f.criado_por, f.criado_em, f.atualizado_por, f.atualizado_em, f.tipo_frete, f.dias_semana,
 f.data_fim, f.arquivado, f.arquivado_em, f.arquivado_por,
 EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = f.id) AS tem_viagem
FROM public.fretes f WHERE public.is_staff() AND f.arquivado = false;

CREATE OR REPLACE VIEW public.fretes_arquivados_financeiro AS
SELECT f.id, f.codigo, f.cliente_id, f.origem, f.origem_uf, f.destino, f.destino_uf,
 f.endereco_carregamento, f.endereco_entrega, f.distancia_km, f.tipo_veiculo, f.qtd_veiculos,
 f.data_carregamento, f.hora_carregamento, f.valor_transportador, f.valor_cliente, f.margem,
 f.tipo_carga, f.condicoes_carregamento, f.condicoes_pagamento, f.observacoes, f.responsavel_id,
 f.status, f.criado_por, f.criado_em, f.atualizado_por, f.atualizado_em, f.tipo_frete,
 f.dias_semana, f.data_fim, f.arquivado, f.arquivado_em, f.arquivado_por,
 EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = f.id) AS tem_viagem
FROM public.fretes f
WHERE public.is_staff() AND NOT public.is_operacional_only() AND f.arquivado = true;

CREATE OR REPLACE VIEW public.fretes_arquivados_operacional AS
SELECT f.id, f.codigo, f.cliente_id, f.origem, f.origem_uf, f.destino, f.destino_uf,
 f.endereco_carregamento, f.endereco_entrega, f.distancia_km, f.tipo_veiculo, f.qtd_veiculos,
 f.data_carregamento, f.hora_carregamento, f.valor_transportador, f.tipo_carga,
 f.condicoes_carregamento, f.condicoes_pagamento, f.observacoes, f.responsavel_id, f.status,
 f.criado_por, f.criado_em, f.atualizado_por, f.atualizado_em, f.tipo_frete, f.dias_semana,
 f.data_fim, f.arquivado, f.arquivado_em, f.arquivado_por,
 EXISTS (SELECT 1 FROM public.viagens v WHERE v.frete_id = f.id) AS tem_viagem
FROM public.fretes f WHERE public.is_staff() AND f.arquivado = true;

CREATE OR REPLACE VIEW public.viagens_financeiro AS
SELECT v.id, v.numero, v.frete_id, v.cliente_id, v.transportador_id, v.motorista_id, v.veiculo_id,
 v.origem, v.origem_uf, v.destino, v.destino_uf, v.programado_para, v.carregamento_em,
 v.saida_em, v.previsao_chegada, v.entrega_em, v.valor_cliente, v.valor_transportador,
 v.status, v.observacoes, v.criado_por, v.criado_em, v.atualizado_por, v.atualizado_em
FROM public.viagens v WHERE public.is_staff() AND NOT public.is_operacional_only();

CREATE OR REPLACE VIEW public.viagens_operacional AS
SELECT v.id, v.numero, v.frete_id, v.cliente_id, v.transportador_id, v.motorista_id, v.veiculo_id,
 v.origem, v.origem_uf, v.destino, v.destino_uf, v.programado_para, v.carregamento_em,
 v.saida_em, v.previsao_chegada, v.entrega_em, v.valor_transportador, v.status, v.observacoes,
 v.criado_por, v.criado_em, v.atualizado_por, v.atualizado_em
FROM public.viagens v WHERE public.is_staff();

CREATE OR REPLACE FUNCTION public.frete_mural_publico(_slug text)
RETURNS TABLE(codigo text, origem text, origem_uf text, destino text, destino_uf text,
 tipo_veiculo text, qtd_veiculos integer, data_carregamento date, hora_carregamento time,
 valor_transportador numeric, tipo_carga text, condicoes_carregamento text,
 condicoes_pagamento text, telefone_contato text, logo_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT f.codigo, f.origem, f.origem_uf, f.destino, f.destino_uf, f.tipo_veiculo,
  f.qtd_veiculos, f.data_carregamento, f.hora_carregamento, f.valor_transportador,
  f.tipo_carga, f.condicoes_carregamento, f.condicoes_pagamento, m.telefone_contato, m.logo_url
 FROM public.fretes_mural m JOIN public.fretes f ON f.id = m.frete_id
 WHERE m.slug = _slug AND m.ativo = true AND f.status = 'disponivel' AND f.arquivado = false;
$$;

CREATE OR REPLACE FUNCTION public.frete_publico(_id uuid)
RETURNS TABLE(codigo text, origem text, origem_uf text, destino text, destino_uf text,
 tipo_veiculo text, qtd_veiculos integer, data_carregamento date, hora_carregamento time,
 valor_transportador numeric, tipo_carga text, condicoes_carregamento text,
 condicoes_pagamento text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
 SELECT codigo, origem, origem_uf, destino, destino_uf, tipo_veiculo, qtd_veiculos,
  data_carregamento, hora_carregamento, valor_transportador, tipo_carga,
  condicoes_carregamento, condicoes_pagamento, status
 FROM public.fretes WHERE id = _id AND status IN ('disponivel','negociacao') AND arquivado = false;
$$;

DROP POLICY IF EXISTS "receber leitura" ON public.contas_receber;
CREATE POLICY "receber leitura" ON public.contas_receber FOR SELECT TO authenticated
USING (public.tem_papel(ARRAY['admin','diretoria','financeiro','comercial']) AND NOT public.is_operacional_only());

DROP POLICY IF EXISTS "Autenticados leem histórico sem financeiro" ON public.historico_alteracoes;
CREATE POLICY "Autenticados leem histórico sem financeiro" ON public.historico_alteracoes FOR SELECT TO authenticated
USING (public.is_staff() AND (NOT public.is_operacional_only() OR tabela <> ALL (ARRAY['fretes','viagens','contas_receber'])));


REVOKE ALL ON FUNCTION public.arquivar_fretes_vencidos(uuid[]) FROM PUBLIC;

DO $$
BEGIN
  IF has_column_privilege('authenticated','public.fretes','valor_cliente','SELECT') THEN
    REVOKE SELECT (valor_cliente) ON public.fretes FROM authenticated;
  END IF;
  IF has_column_privilege('authenticated','public.fretes','margem','SELECT') THEN
    REVOKE SELECT (margem) ON public.fretes FROM authenticated;
  END IF;
  IF has_column_privilege('authenticated','public.viagens','valor_cliente','SELECT') THEN
    REVOKE SELECT (valor_cliente) ON public.viagens FROM authenticated;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT has_table_privilege('authenticated','public.fretes_financeiro','SELECT') THEN
    GRANT SELECT ON public.fretes_financeiro TO authenticated;
  END IF;
  IF NOT has_table_privilege('authenticated','public.fretes_operacional','SELECT') THEN
    GRANT SELECT ON public.fretes_operacional TO authenticated;
  END IF;
  IF NOT has_table_privilege('authenticated','public.fretes_arquivados_financeiro','SELECT') THEN
    GRANT SELECT ON public.fretes_arquivados_financeiro TO authenticated;
  END IF;
  IF NOT has_table_privilege('authenticated','public.fretes_arquivados_operacional','SELECT') THEN
    GRANT SELECT ON public.fretes_arquivados_operacional TO authenticated;
  END IF;
  IF NOT has_table_privilege('authenticated','public.viagens_financeiro','SELECT') THEN
    GRANT SELECT ON public.viagens_financeiro TO authenticated;
  END IF;
  IF NOT has_table_privilege('authenticated','public.viagens_operacional','SELECT') THEN
    GRANT SELECT ON public.viagens_operacional TO authenticated;
  END IF;
  IF NOT has_function_privilege('authenticated','public.arquivar_fretes_vencidos(uuid[])','EXECUTE') THEN
    GRANT EXECUTE ON FUNCTION public.arquivar_fretes_vencidos(uuid[]) TO authenticated;
  END IF;
END $$;
