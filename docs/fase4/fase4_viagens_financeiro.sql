-- =====================================================================
-- FASE 4 — Viagens e Financeiro (SQL de REFERÊNCIA para o Lovable)
-- =====================================================================
-- Este arquivo NÃO é uma migration: fica em docs/ porque o banco deste
-- projeto é gerenciado pelo Lovable. Peça ao Lovable para aplicá-lo como
-- migration própria. Ele é somente ADITIVO: não altera dados existentes
-- de contatos, clientes, fretes, transportadores, motoristas, veículos,
-- profiles ou user_roles. A única alteração em objeto existente é ampliar
-- a lista de tipos aceitos em documentos.entidade_tipo.
--
-- REVERSÃO (manual, após exportar os dados criados nesta fase):
-- DROP TABLE IF EXISTS public.contas_pagar, public.contas_receber,
--   public.despesas_viagem, public.viagem_eventos, public.viagens CASCADE;
-- DROP SEQUENCE IF EXISTS public.viagens_numero_seq;
-- DROP FUNCTION IF EXISTS public.tem_papel(text[]);
-- DROP FUNCTION IF EXISTS public.viagens_preencher();
-- DROP FUNCTION IF EXISTS public.viagens_apos_status();
-- DROP FUNCTION IF EXISTS public.contas_pagar_regras();
-- DROP FUNCTION IF EXISTS public.contas_receber_regras();
-- DROP POLICY IF EXISTS "Financeiro envia comprovantes" ON storage.objects;
-- ALTER TABLE public.documentos DROP CONSTRAINT IF EXISTS documentos_entidade_tipo_check;
-- ALTER TABLE public.documentos ADD CONSTRAINT documentos_entidade_tipo_check
--   CHECK (entidade_tipo IN ('transportador','motorista','veiculo'));
-- DELETE FROM public.historico_alteracoes WHERE tabela IN
--   ('viagens','viagem_eventos','despesas_viagem','contas_receber','contas_pagar');
-- =====================================================================

-- Verifica se o usuário logado tem algum dos papéis informados.
-- "operador" (perfil antigo) equivale a "operacional".
CREATE OR REPLACE FUNCTION public.tem_papel(_papeis text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND (ur.role::text = ANY(_papeis)
           OR (ur.role::text = 'operador' AND 'operacional' = ANY(_papeis)))
  );
$$;
REVOKE ALL ON FUNCTION public.tem_papel(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.tem_papel(text[]) TO authenticated;

-- ---------------------------------------------------------------------
-- VIAGENS
-- ---------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.viagens_numero_seq START 1001;

CREATE TABLE IF NOT EXISTS public.viagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero text NOT NULL UNIQUE DEFAULT ('VG-' || nextval('public.viagens_numero_seq')::text),
  frete_id uuid NOT NULL REFERENCES public.fretes(id) ON DELETE RESTRICT,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  transportador_id uuid REFERENCES public.transportadores(id) ON DELETE SET NULL,
  motorista_id uuid REFERENCES public.motoristas(id) ON DELETE SET NULL,
  veiculo_id uuid REFERENCES public.veiculos(id) ON DELETE SET NULL,
  origem text NOT NULL,
  origem_uf text,
  destino text NOT NULL,
  destino_uf text,
  programado_para timestamptz,
  carregamento_em timestamptz,
  saida_em timestamptz,
  previsao_chegada timestamptz,
  entrega_em timestamptz,
  valor_cliente numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_cliente >= 0),
  valor_transportador numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_transportador >= 0),
  status text NOT NULL DEFAULT 'aguardando_contratacao' CHECK (status IN (
    'aguardando_contratacao','aguardando_carregamento','carregando','transito',
    'entregue','ocorrencia','finalizada','cancelada')),
  observacoes text,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS viagens_frete_idx ON public.viagens(frete_id);
CREATE INDEX IF NOT EXISTS viagens_status_idx ON public.viagens(status);
CREATE INDEX IF NOT EXISTS viagens_transportador_idx ON public.viagens(transportador_id);
CREATE INDEX IF NOT EXISTS viagens_cliente_idx ON public.viagens(cliente_id);

-- Linha do tempo: mudanças de status, ocorrências e anotações.
CREATE TABLE IF NOT EXISTS public.viagem_eventos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  viagem_id uuid NOT NULL REFERENCES public.viagens(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('status','ocorrencia','nota')),
  status text,
  titulo text NOT NULL,
  descricao text,
  gravidade text CHECK (gravidade IN ('baixa','media','alta')),
  resolvida boolean NOT NULL DEFAULT false,
  ocorrido_em timestamptz NOT NULL DEFAULT now(),
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS viagem_eventos_viagem_idx ON public.viagem_eventos(viagem_id, ocorrido_em);

-- Despesas adicionais (pedágio, chapa, estadia...) que reduzem o resultado.
CREATE TABLE IF NOT EXISTS public.despesas_viagem (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  viagem_id uuid NOT NULL REFERENCES public.viagens(id) ON DELETE CASCADE,
  categoria text NOT NULL DEFAULT 'outros' CHECK (categoria IN ('pedagio','chapa','estadia','descarga','seguro','outros')),
  descricao text NOT NULL,
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  data date NOT NULL DEFAULT current_date,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS despesas_viagem_viagem_idx ON public.despesas_viagem(viagem_id);

-- ---------------------------------------------------------------------
-- FINANCEIRO
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contas_receber (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  viagem_id uuid NOT NULL REFERENCES public.viagens(id) ON DELETE RESTRICT,
  cliente_id uuid REFERENCES public.clientes(id) ON DELETE SET NULL,
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  faturado_em date,
  vencimento date NOT NULL,
  recebido_em date,
  forma_recebimento text,
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','recebido','cancelado')),
  observacoes text,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
-- Uma única cobrança ativa por viagem.
CREATE UNIQUE INDEX IF NOT EXISTS contas_receber_viagem_ativa_uidx
  ON public.contas_receber(viagem_id) WHERE status <> 'cancelado';

CREATE TABLE IF NOT EXISTS public.contas_pagar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  viagem_id uuid NOT NULL REFERENCES public.viagens(id) ON DELETE RESTRICT,
  transportador_id uuid REFERENCES public.transportadores(id) ON DELETE SET NULL,
  valor numeric(12,2) NOT NULL CHECK (valor > 0),
  data_prevista date NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aprovado','pago','cancelado')),
  aprovado_por uuid,
  aprovado_em timestamptz,
  pago_em date,
  forma_pagamento text,
  comprovante_path text,
  pagamento_registrado_por uuid,
  observacoes text,
  criado_por uuid DEFAULT auth.uid(),
  criado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_por uuid,
  atualizado_em timestamptz NOT NULL DEFAULT now()
);
-- Impede pagar a mesma viagem duas vezes: só um pagamento ativo por viagem.
CREATE UNIQUE INDEX IF NOT EXISTS contas_pagar_viagem_ativa_uidx
  ON public.contas_pagar(viagem_id) WHERE status <> 'cancelado';

-- ---------------------------------------------------------------------
-- REGRAS (triggers). Os nomes começam com "a_" para rodarem antes do
-- trigger de histórico, que registra o estado final.
-- ---------------------------------------------------------------------

-- Viagem: herda dados do frete e registra horários automaticamente.
CREATE OR REPLACE FUNCTION public.viagens_preencher()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE f public.fretes%ROWTYPE;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO f FROM public.fretes WHERE id = NEW.frete_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Frete não encontrado.'; END IF;
    IF f.status = 'cancelado' THEN RAISE EXCEPTION 'Não é possível criar viagem para frete cancelado.'; END IF;
    NEW.cliente_id := COALESCE(NEW.cliente_id, f.cliente_id);
    NEW.origem := COALESCE(NULLIF(NEW.origem, ''), f.origem);
    NEW.origem_uf := COALESCE(NEW.origem_uf, f.origem_uf);
    NEW.destino := COALESCE(NULLIF(NEW.destino, ''), f.destino);
    NEW.destino_uf := COALESCE(NEW.destino_uf, f.destino_uf);
    IF NEW.valor_cliente = 0 THEN NEW.valor_cliente := f.valor_cliente; END IF;
    IF NEW.valor_transportador = 0 THEN NEW.valor_transportador := f.valor_transportador; END IF;
    IF NEW.programado_para IS NULL AND f.data_carregamento IS NOT NULL THEN
      NEW.programado_para := (f.data_carregamento + COALESCE(f.hora_carregamento, time '08:00'))
                             AT TIME ZONE 'America/Sao_Paulo';
    END IF;
  END IF;
  IF NEW.status = 'carregando' AND NEW.carregamento_em IS NULL THEN NEW.carregamento_em := now(); END IF;
  IF NEW.status = 'transito' AND NEW.saida_em IS NULL THEN NEW.saida_em := now(); END IF;
  IF NEW.status IN ('entregue','finalizada') AND NEW.entrega_em IS NULL THEN NEW.entrega_em := now(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_viagens_preencher BEFORE INSERT OR UPDATE ON public.viagens
  FOR EACH ROW EXECUTE FUNCTION public.viagens_preencher();

-- Viagem: registra mudança de status na linha do tempo e avança o status do frete.
CREATE OR REPLACE FUNCTION public.viagens_apos_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  ordem text[] := ARRAY['disponivel','negociacao','reservado','contratado','carregamento','transito','concluido'];
  alvo text;
  atual text;
BEGIN
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.viagem_eventos(viagem_id, tipo, status, titulo)
    VALUES (NEW.id, 'status', NEW.status, 'Status: ' || NEW.status);

    alvo := CASE NEW.status
      WHEN 'aguardando_carregamento' THEN 'contratado'
      WHEN 'carregando' THEN 'carregamento'
      WHEN 'transito' THEN 'transito'
      WHEN 'entregue' THEN 'concluido'
      WHEN 'finalizada' THEN 'concluido'
      ELSE NULL END;
    IF alvo IS NOT NULL THEN
      SELECT status INTO atual FROM public.fretes WHERE id = NEW.frete_id;
      -- Só avança; nunca retrocede nem mexe em frete cancelado.
      IF atual <> 'cancelado' AND array_position(ordem, alvo) > COALESCE(array_position(ordem, atual), 0) THEN
        UPDATE public.fretes SET status = alvo WHERE id = NEW.frete_id;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER viagens_apos_status AFTER INSERT OR UPDATE OF status ON public.viagens
  FOR EACH ROW EXECUTE FUNCTION public.viagens_apos_status();

-- Contas a pagar: fluxo pendente → aprovado → pago, com regras de papel.
CREATE OR REPLACE FUNCTION public.contas_pagar_regras()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pendente' THEN RAISE EXCEPTION 'Um pagamento sempre começa como pendente.'; END IF;
    NEW.aprovado_por := NULL; NEW.aprovado_em := NULL;
    NEW.pago_em := NULL; NEW.pagamento_registrado_por := NULL;
    IF NEW.transportador_id IS NULL THEN
      SELECT transportador_id INTO NEW.transportador_id FROM public.viagens WHERE id = NEW.viagem_id;
    END IF;
    RETURN NEW;
  END IF;

  -- Pagamento registrado é definitivo.
  IF OLD.status = 'pago' AND (NEW.status, NEW.valor, NEW.pago_em, NEW.comprovante_path, NEW.viagem_id)
       IS DISTINCT FROM (OLD.status, OLD.valor, OLD.pago_em, OLD.comprovante_path, OLD.viagem_id) THEN
    RAISE EXCEPTION 'Pagamento já registrado não pode ser alterado.';
  END IF;

  -- Mudou o valor de algo já aprovado: volta para aprovação.
  IF OLD.status = 'aprovado' AND NEW.status = 'aprovado' AND NEW.valor IS DISTINCT FROM OLD.valor THEN
    NEW.status := 'pendente'; NEW.aprovado_por := NULL; NEW.aprovado_em := NULL;
  END IF;

  IF NEW.status = 'aprovado' AND OLD.status <> 'aprovado' THEN
    IF OLD.status <> 'pendente' THEN RAISE EXCEPTION 'Só pagamentos pendentes podem ser aprovados.'; END IF;
    IF NOT public.tem_papel(ARRAY['admin','diretoria']) THEN
      RAISE EXCEPTION 'Somente Diretoria ou Administrador aprovam pagamentos.';
    END IF;
    NEW.aprovado_por := auth.uid(); NEW.aprovado_em := now();
  END IF;

  IF NEW.status = 'pago' AND OLD.status <> 'pago' THEN
    IF OLD.status <> 'aprovado' THEN RAISE EXCEPTION 'O pagamento precisa estar aprovado antes de ser registrado.'; END IF;
    IF NOT public.tem_papel(ARRAY['admin','financeiro']) THEN
      RAISE EXCEPTION 'Somente Financeiro ou Administrador registram pagamentos.';
    END IF;
    IF NEW.pago_em IS NULL OR NEW.comprovante_path IS NULL OR NEW.forma_pagamento IS NULL THEN
      RAISE EXCEPTION 'Informe data, forma de pagamento e comprovante para registrar o pagamento.';
    END IF;
    NEW.pagamento_registrado_por := auth.uid();
  END IF;

  IF NEW.status = 'pendente' AND OLD.status = 'aprovado' THEN
    NEW.aprovado_por := NULL; NEW.aprovado_em := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_contas_pagar_regras BEFORE INSERT OR UPDATE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.contas_pagar_regras();

-- Contas a receber: recebido exige data; recebimento registrado é definitivo.
CREATE OR REPLACE FUNCTION public.contas_receber_regras()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.cliente_id IS NULL THEN
    SELECT cliente_id INTO NEW.cliente_id FROM public.viagens WHERE id = NEW.viagem_id;
  END IF;
  IF NEW.status = 'recebido' AND NEW.recebido_em IS NULL THEN
    RAISE EXCEPTION 'Informe a data de recebimento.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'recebido'
     AND (NEW.status, NEW.valor, NEW.recebido_em) IS DISTINCT FROM (OLD.status, OLD.valor, OLD.recebido_em)
     AND NOT public.tem_papel(ARRAY['admin']) THEN
    RAISE EXCEPTION 'Recebimento já registrado só pode ser alterado por um Administrador.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_contas_receber_regras BEFORE INSERT OR UPDATE ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION public.contas_receber_regras();

-- Histórico (reaproveita as funções da Fase 3).
CREATE TRIGGER viagens_historico BEFORE INSERT OR UPDATE OR DELETE ON public.viagens
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
CREATE TRIGGER contas_receber_historico BEFORE INSERT OR UPDATE OR DELETE ON public.contas_receber
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
CREATE TRIGGER contas_pagar_historico BEFORE INSERT OR UPDATE OR DELETE ON public.contas_pagar
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3();
CREATE TRIGGER viagem_eventos_historico BEFORE INSERT OR UPDATE OR DELETE ON public.viagem_eventos
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3_simples();
CREATE TRIGGER despesas_viagem_historico BEFORE INSERT OR UPDATE OR DELETE ON public.despesas_viagem
  FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3_simples();

-- ---------------------------------------------------------------------
-- PERMISSÕES (RLS)
-- ---------------------------------------------------------------------
GRANT USAGE ON SEQUENCE public.viagens_numero_seq TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.viagens, public.viagem_eventos, public.despesas_viagem,
  public.contas_receber, public.contas_pagar TO authenticated;
GRANT ALL ON public.viagens, public.viagem_eventos, public.despesas_viagem,
  public.contas_receber, public.contas_pagar TO service_role;

ALTER TABLE public.viagens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viagem_eventos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas_viagem ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_receber ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contas_pagar ENABLE ROW LEVEL SECURITY;

-- Operação: todos os perfis consultam; Admin e Operacional mantêm; Financeiro lança despesas.
CREATE POLICY "viagens leitura" ON public.viagens FOR SELECT TO authenticated USING (true);
CREATE POLICY "viagens inclusão" ON public.viagens FOR INSERT TO authenticated
  WITH CHECK (public.tem_papel(ARRAY['admin','operacional']));
CREATE POLICY "viagens edição" ON public.viagens FOR UPDATE TO authenticated
  USING (public.tem_papel(ARRAY['admin','operacional'])) WITH CHECK (public.tem_papel(ARRAY['admin','operacional']));
CREATE POLICY "viagens exclusão" ON public.viagens FOR DELETE TO authenticated
  USING (public.tem_papel(ARRAY['admin']));

CREATE POLICY "eventos leitura" ON public.viagem_eventos FOR SELECT TO authenticated USING (true);
CREATE POLICY "eventos inclusão" ON public.viagem_eventos FOR INSERT TO authenticated
  WITH CHECK (public.tem_papel(ARRAY['admin','operacional']));
CREATE POLICY "eventos edição" ON public.viagem_eventos FOR UPDATE TO authenticated
  USING (public.tem_papel(ARRAY['admin','operacional'])) WITH CHECK (public.tem_papel(ARRAY['admin','operacional']));
CREATE POLICY "eventos exclusão" ON public.viagem_eventos FOR DELETE TO authenticated
  USING (public.tem_papel(ARRAY['admin']));

CREATE POLICY "despesas leitura" ON public.despesas_viagem FOR SELECT TO authenticated USING (true);
CREATE POLICY "despesas inclusão" ON public.despesas_viagem FOR INSERT TO authenticated
  WITH CHECK (public.tem_papel(ARRAY['admin','operacional','financeiro']));
CREATE POLICY "despesas edição" ON public.despesas_viagem FOR UPDATE TO authenticated
  USING (public.tem_papel(ARRAY['admin','operacional','financeiro']))
  WITH CHECK (public.tem_papel(ARRAY['admin','operacional','financeiro']));
CREATE POLICY "despesas exclusão" ON public.despesas_viagem FOR DELETE TO authenticated
  USING (public.tem_papel(ARRAY['admin','financeiro']));

-- Financeiro: só Admin, Diretoria e Financeiro enxergam. Diretoria pode atualizar
-- (para aprovar); os triggers acima limitam o que cada papel consegue fazer.
CREATE POLICY "receber leitura" ON public.contas_receber FOR SELECT TO authenticated
  USING (public.tem_papel(ARRAY['admin','diretoria','financeiro']));
CREATE POLICY "receber inclusão" ON public.contas_receber FOR INSERT TO authenticated
  WITH CHECK (public.tem_papel(ARRAY['admin','financeiro']));
CREATE POLICY "receber edição" ON public.contas_receber FOR UPDATE TO authenticated
  USING (public.tem_papel(ARRAY['admin','financeiro'])) WITH CHECK (public.tem_papel(ARRAY['admin','financeiro']));

CREATE POLICY "pagar leitura" ON public.contas_pagar FOR SELECT TO authenticated
  USING (public.tem_papel(ARRAY['admin','diretoria','financeiro']));
CREATE POLICY "pagar inclusão" ON public.contas_pagar FOR INSERT TO authenticated
  WITH CHECK (public.tem_papel(ARRAY['admin','financeiro']));
CREATE POLICY "pagar edição" ON public.contas_pagar FOR UPDATE TO authenticated
  USING (public.tem_papel(ARRAY['admin','diretoria','financeiro']))
  WITH CHECK (public.tem_papel(ARRAY['admin','diretoria','financeiro']));
-- Sem política de DELETE: contas não são apagadas, apenas canceladas.

-- ---------------------------------------------------------------------
-- DOCUMENTOS / STORAGE
-- ---------------------------------------------------------------------
-- Permite anexar canhotos/comprovantes às viagens (amplia a lista de tipos).
ALTER TABLE public.documentos DROP CONSTRAINT IF EXISTS documentos_entidade_tipo_check;
ALTER TABLE public.documentos ADD CONSTRAINT documentos_entidade_tipo_check
  CHECK (entidade_tipo IN ('transportador','motorista','veiculo','viagem'));

-- O Financeiro precisa enviar comprovantes de pagamento ao bucket existente.
CREATE POLICY "Financeiro envia comprovantes" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'conexvelo-documentos'
              AND (storage.foldername(name))[1] = 'comprovantes'
              AND public.tem_papel(ARRAY['admin','financeiro']));
