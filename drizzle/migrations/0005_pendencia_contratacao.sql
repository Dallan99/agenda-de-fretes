ALTER TABLE public.fretes ADD COLUMN IF NOT EXISTS tipo_frete text NOT NULL DEFAULT 'spot';
ALTER TABLE public.fretes ADD CONSTRAINT fretes_tipo_frete_chk CHECK (tipo_frete IN ('spot','diario'));
ALTER TABLE public.fretes ADD COLUMN IF NOT EXISTS dias_semana int[] NOT NULL DEFAULT '{0,1,2,3,4,5,6}';
ALTER TABLE public.fretes ADD COLUMN IF NOT EXISTS data_fim date;

CREATE TABLE public.fretes_fechamentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  frete_id uuid NOT NULL REFERENCES public.fretes(id) ON DELETE CASCADE,
  data date NOT NULL,
  motorista text NOT NULL,
  placa text,
  telefone text,
  observacao text,
  viagem_id uuid REFERENCES public.viagens(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'confirmado',
  fechado_por uuid DEFAULT auth.uid(),
  fechado_por_nome text,
  fechado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (frete_id, data)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fretes_fechamentos TO authenticated;
GRANT ALL ON public.fretes_fechamentos TO service_role;
ALTER TABLE public.fretes_fechamentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff le fechamentos" ON public.fretes_fechamentos FOR SELECT TO authenticated USING (public.is_staff());
CREATE POLICY "staff fecha" ON public.fretes_fechamentos FOR INSERT TO authenticated WITH CHECK (public.is_staff() AND fechado_por = auth.uid());
CREATE POLICY "staff atualiza" ON public.fretes_fechamentos FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY "staff reabre" ON public.fretes_fechamentos FOR DELETE TO authenticated USING (public.is_staff());
CREATE TRIGGER fechamentos_historico BEFORE INSERT OR UPDATE OR DELETE ON public.fretes_fechamentos FOR EACH ROW EXECUTE FUNCTION public.registrar_historico_fase3_simples();
ALTER PUBLICATION supabase_realtime ADD TABLE public.fretes_fechamentos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.fretes;