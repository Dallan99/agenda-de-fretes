-- Limit reads to registered staff, matching the public.documentos access model.
DROP POLICY IF EXISTS "Conexvelo documentos - leitura autenticada" ON storage.objects;
CREATE POLICY "Conexvelo documentos - leitura autenticada"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'conexvelo-documentos'
  AND public.is_staff()
);
