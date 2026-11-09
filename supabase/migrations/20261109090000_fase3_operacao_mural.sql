-- FASE 3 — Operação e Mural de Fretes (somente aditiva)
-- REVERSÃO (executar manualmente, após exportar os dados criados nesta fase):
-- DROP FUNCTION IF EXISTS public.frete_mural_publico(text);
-- DROP TRIGGER IF EXISTS mural_historico ON public.fretes_mural;
-- DROP TRIGGER IF EXISTS documentos_historico ON public.documentos;
-- DROP TRIGGER IF EXISTS veiculos_historico ON public.veiculos;
-- DROP TRIGGER IF EXISTS motoristas_historico ON public.motoristas;
-- DROP TRIGGER IF EXISTS transportadores_historico ON public.transportadores;
-- DROP FUNCTION IF EXISTS public.registrar_historico_fase3_simples();
-- DROP FUNCTION IF EXISTS public.registrar_historico_fase3();
-- DROP POLICY IF EXISTS "Leitura pública do mural" ON storage.objects;
-- DROP POLICY IF EXISTS "Equipe envia documentos do mural" ON storage.objects;
-- DROP POLICY IF EXISTS "Equipe lê documentos do mural" ON storage.objects;
-- DROP POLICY IF EXISTS "Equipe apaga documentos do mural" ON storage.objects;
-- DELETE FROM public.historico_alteracoes WHERE tabela IN ('transportadores','motoristas','veiculos','documentos','fretes_mural');\n-- DELETE FROM storage.objects WHERE bucket_id = 'conexvelo-documentos';\n-- DELETE FROM storage.buckets WHERE id = 'conexvelo-documentos';
-- DROP TABLE IF EXISTS public.fretes_mural;
-- DROP TABLE IF EXISTS public.documentos;
-- DROP TABLE IF EXISTS public.veiculos;
-- DROP TABLE IF EXISTS public.motoristas;
-- DROP TABLE IF EXISTS public.transportadores;
-- Observação: a reversão remove os cadastros/documentos criados nesta fase. Não toca em contatos,
-- clientes, fretes, profiles ou histórico preexistente.

CREATE TABLE IF NOT EXISTS public.transportadores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_pessoa text NOT NULL DEFAULT 'pj' CHECK (tipo_pessoa IN ('pf','pj')),
  documento text NOT NULL UNIQUE,
  razao_social text NOT NULL,
  nome_fantasia text,
  contato_id uuid REFERENCES public.contatos(id) ON DELETE SET NULL,
  telefone text,
  email text,
  endereco text,
  cidade text,
  uf text,
  ativo boolean NOT NULL DEFAULT true,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transportadores_contato_idx ON public.transportadores(contato_id);

CREATE TABLE IF NOT EXISTS public.motoristas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  cpf text NOT NULL UNIQUE,
  cnh text NOT NULL,
  categoria_cnh text NOT NULL,
  validade_cnh date NOT NULL,
  transportador_id uuid REFERENCES public.transportadores(id) ON DELETE SET NULL,
  telefone text,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','inativo','bloqueado')),
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS motoristas_transportador_idx ON public.motoristas(transportador_id);
CREATE INDEX IF NOT EXISTS motoristas_validade_idx ON public.motoristas(validade_cnh);

CREATE TABLE IF NOT EXISTS public.veiculos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  placa text NOT NULL UNIQUE,
  renavam text,
  modelo text NOT NULL,
  tipo_veiculo text NOT NULL,
  capacidade_kg numeric(12,2),
  ano integer,
  transportador_id uuid REFERENCES public.transportadores(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','inativo','manutencao','bloqueado')),
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS veiculos_transportador_idx ON public.veiculos(transportador_id);

CREATE TABLE IF NOT EXISTS public.documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entidade_tipo text NOT NULL CHECK (entidade_tipo IN ('transportador','motorista','veiculo')),
  entidade_id uuid NOT NULL,
  nome text NOT NULL,
  storage_path text NOT NULL UNIQUE,
  validade date,
  enviado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documentos_entidade_idx ON public.documentos(entidade_tipo, entidade_id);

-- Configuração pública do mural separada da tabela fretes: nenhum campo de cliente/margem é exposto.
CREATE TABLE IF NOT EXISTS public.fretes_mural (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  frete_id uuid NOT NULL UNIQUE REFERENCES public.fretes(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text, '-', ''),
  telefone_contato text,
  logo_url text,
  ativo boolean NOT NULL DEFAULT true,
  publicado_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.transportadores, public.motoristas, public.veiculos, public.documentos, public.fretes_mural TO authenticated;
GRANT ALL ON public.transportadores, public.motoristas, public.veiculos, public.documentos, public.fretes_mural TO service_role;

ALTER TABLE public.transportadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.motoristas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.veiculos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fretes_mural ENABLE ROW LEVEL SECURITY;

-- Diretoria e Financeiro consultam; Operacional e Comercial mantêm; Admin mantém tudo.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['transportadores','motoristas','veiculos','documentos','fretes_mural'] LOOP
    EXECUTE format('CREATE POLICY "%s leitura autenticada" ON public.%I FOR SELECT TO authenticated USING (true)', t, t);
    EXECUTE format('CREATE POLICY "%s inclusão equipe" ON public.%I FOR INSERT TO authenticated WITH CHECK (
      public.has_role(auth.uid(), ''admin'') OR public.has_role(auth.uid(), ''operacional'') OR public.has_role(auth.uid(), ''comercial'') OR public.has_role(auth.uid(), ''operador''))', t, t);
    EXECUTE format('CREATE POLICY "%s edição equipe" ON public.%I FOR UPDATE TO authenticated USING (
      public.has_role(auth.uid(), ''admin'') OR public.has_role(auth.uid(), ''operacional'') OR public.has_role(auth.uid(), ''comercial'') OR public.has_role(auth.uid(), ''operador'')) WITH CHECK (
      public.has_role(auth.uid(), ''admin'') OR public.has_role(auth.uid(), ''operacional'') OR public.has_role(auth.uid(), ''comercial'') OR public.has_role(auth.uid(), ''operador''))', t, t);
    EXECUTE format('CREATE POLICY "%s exclusão admin" ON public.%I FOR DELETE TO authenticated USING (public.has_role(auth.uid(), ''admin''))', t, t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.registrar_historico_fase3()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE registro uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    registro := OLD.id;
  ELSE
    registro := NEW.id;
    NEW.atualizado_em := now();
    NEW.atualizado_por := auth.uid();
  END IF;
  INSERT INTO public.historico_alteracoes(tabela, registro_id, acao, dados, usuario_id)
  VALUES (TG_TABLE_NAME, registro, TG_OP, CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END, auth.uid());
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER transportadores_historico BEFORE INSERT OR UPDATE OR DELETE ON public.transportadores FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
CREATE TRIGGER motoristas_historico BEFORE INSERT OR UPDATE OR DELETE ON public.motoristas FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
CREATE TRIGGER veiculos_historico BEFORE INSERT OR UPDATE OR DELETE ON public.veiculos FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();

-- Documentos e publicações não possuem colunas atualizado_em/atualizado_por.
CREATE OR REPLACE FUNCTION public.registrar_historico_fase3_simples()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $
DECLARE registro uuid;
BEGIN
  registro := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  INSERT INTO public.historico_alteracoes(tabela, registro_id, acao, dados, usuario_id)
  VALUES (TG_TABLE_NAME, registro, TG_OP, CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END, auth.uid());
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $;
CREATE TRIGGER documentos_historico BEFORE INSERT OR UPDATE OR DELETE ON public.documentos FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3_simples();
CREATE TRIGGER mural_historico BEFORE INSERT OR UPDATE OR DELETE ON public.fretes_mural FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3_simples();

CREATE OR REPLACE FUNCTION public.frete_mural_publico(_slug text)
RETURNS TABLE (
  codigo text, origem text, origem_uf text, destino text, destino_uf text,
  tipo_veiculo text, qtd_veiculos integer, data_carregamento date, hora_carregamento time,
  valor_transportador numeric, tipo_carga text, condicoes_carregamento text,
  condicoes_pagamento text, telefone_contato text, logo_url text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT f.codigo, f.origem, f.origem_uf, f.destino, f.destino_uf, f.tipo_veiculo,
    f.qtd_veiculos, f.data_carregamento, f.hora_carregamento, f.valor_transportador,
    f.tipo_carga, f.condicoes_carregamento, f.condicoes_pagamento, m.telefone_contato, m.logo_url
  FROM public.fretes_mural m
  JOIN public.fretes f ON f.id = m.frete_id
  WHERE m.slug = _slug AND m.ativo = true AND f.status = 'disponivel';
$$;
REVOKE ALL ON FUNCTION public.frete_mural_publico(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.frete_mural_publico(text) TO anon, authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('conexvelo-documentos', 'conexvelo-documentos', false, 10485760,
  ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Equipe lê documentos do mural" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'conexvelo-documentos' AND (
  public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'operacional') OR
  public.has_role(auth.uid(),'comercial') OR public.has_role(auth.uid(),'diretoria') OR
  public.has_role(auth.uid(),'financeiro') OR public.has_role(auth.uid(),'operador')));
CREATE POLICY "Equipe envia documentos do mural" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'conexvelo-documentos' AND (
  public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'operacional') OR
  public.has_role(auth.uid(),'comercial') OR public.has_role(auth.uid(),'operador')));
CREATE POLICY "Equipe apaga documentos do mural" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'conexvelo-documentos' AND public.has_role(auth.uid(),'admin'));
