-- Restrict document storage writes to the uploader or an authorized administrator.
-- Keep team-wide reads because the Documents module is a shared operational register.
DROP POLICY IF EXISTS "Conexvelo documentos - exclusão autenticada" ON storage.objects;
CREATE POLICY "Conexvelo documentos - exclusão autenticada"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'conexvelo-documentos'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  )
);

DROP POLICY IF EXISTS "Conexvelo documentos - atualização autenticada" ON storage.objects;
CREATE POLICY "Conexvelo documentos - atualização autenticada"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'conexvelo-documentos'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  )
)
WITH CHECK (
  bucket_id = 'conexvelo-documentos'
  AND (
    owner_id = (SELECT auth.uid()::text)
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  )
);

DROP POLICY IF EXISTS "Conexvelo documentos - envio autenticado" ON storage.objects;
CREATE POLICY "Conexvelo documentos - envio autenticado"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'conexvelo-documentos'
  AND owner_id = (SELECT auth.uid()::text)
  AND public.is_staff()
);

-- SELECT intentionally remains staff-wide: the application centralizes operational
-- documents for authorized team members in its Documents module.
