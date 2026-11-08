ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'diretoria';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'comercial';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'operacional';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'financeiro';

CREATE TABLE public.clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  razao_social text NOT NULL,
  nome_fantasia text,
  cnpj text UNIQUE,
  contato_nome text,
  telefone text,
  email text,
  endereco text,
  cidade text,
  uf text,
  condicoes_comerciais text,
  prazo_pagamento_dias integer NOT NULL DEFAULT 30,
  ativo boolean NOT NULL DEFAULT true,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.clientes TO authenticated;
GRANT ALL ON public.clientes TO service_role;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autenticados leem clientes" ON public.clientes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Autenticados criam clientes" ON public.clientes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Autenticados editam clientes" ON public.clientes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE SEQUENCE public.fretes_codigo_seq START 1001;

CREATE TABLE public.fretes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE DEFAULT ('FR-' || nextval('public.fretes_codigo_seq')::text),
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  origem text NOT NULL,
  origem_uf text,
  destino text NOT NULL,
  destino_uf text,
  endereco_carregamento text,
  endereco_entrega text,
  distancia_km numeric,
  tipo_veiculo text NOT NULL,
  qtd_veiculos integer NOT NULL DEFAULT 1 CHECK (qtd_veiculos > 0),
  data_carregamento date,
  hora_carregamento time,
  valor_transportador numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_transportador >= 0),
  valor_cliente numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_cliente >= 0),
  margem numeric(12,2) GENERATED ALWAYS AS (valor_cliente - valor_transportador) STORED,
  tipo_carga text,
  condicoes_carregamento text,
  condicoes_pagamento text,
  observacoes text,
  responsavel_id uuid DEFAULT auth.uid(),
  status text NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel','negociacao','reservado','contratado','carregamento','transito','concluido','cancelado')),
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fretes_status_idx ON public.fretes(status);
CREATE INDEX fretes_cliente_idx ON public.fretes(cliente_id);
GRANT USAGE ON SEQUENCE public.fretes_codigo_seq TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fretes TO authenticated;
GRANT ALL ON public.fretes TO service_role;
ALTER TABLE public.fretes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autenticados leem fretes" ON public.fretes FOR SELECT TO authenticated USING (true);
CREATE POLICY "Autenticados criam fretes" ON public.fretes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Autenticados editam fretes" ON public.fretes FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.historico_alteracoes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tabela text NOT NULL,
  registro_id uuid NOT NULL,
  acao text NOT NULL,
  dados jsonb,
  usuario_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.historico_alteracoes TO authenticated;
GRANT ALL ON public.historico_alteracoes TO service_role;
ALTER TABLE public.historico_alteracoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autenticados leem histórico" ON public.historico_alteracoes FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.registrar_historico()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.atualizado_em := now();
    IF TG_TABLE_NAME = 'fretes' THEN NEW.atualizado_por := auth.uid(); END IF;
  END IF;
  INSERT INTO public.historico_alteracoes(tabela, registro_id, acao, dados, usuario_id)
  VALUES (TG_TABLE_NAME, NEW.id, TG_OP, to_jsonb(NEW), auth.uid());
  RETURN NEW;
END $$;
CREATE TRIGGER clientes_hist BEFORE INSERT OR UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION public.registrar_historico();
CREATE TRIGGER fretes_hist BEFORE INSERT OR UPDATE ON public.fretes FOR EACH ROW EXECUTE FUNCTION public.registrar_historico();

CREATE OR REPLACE FUNCTION public.frete_publico(_id uuid)
RETURNS TABLE(codigo text, origem text, origem_uf text, destino text, destino_uf text, tipo_veiculo text, qtd_veiculos integer, data_carregamento date, hora_carregamento time, valor_transportador numeric, tipo_carga text, condicoes_carregamento text, condicoes_pagamento text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT codigo, origem, origem_uf, destino, destino_uf, tipo_veiculo, qtd_veiculos, data_carregamento, hora_carregamento, valor_transportador, tipo_carga, condicoes_carregamento, condicoes_pagamento, status
  FROM public.fretes WHERE id = _id AND status IN ('disponivel','negociacao');
$$;
REVOKE ALL ON FUNCTION public.frete_publico(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.frete_publico(uuid) TO anon, authenticated;