const UFS_7 = new Set(["AC","AP","AM","PA","RO","RR","TO","AL","BA","CE","MA","PB","PE","PI","RN","SE","DF","GO","MT","MS","ES"]);
const UFS_12 = new Set(["SP","RJ","MG","PR","SC","RS"]);

export function aliquotaIcms(uf: string | null | undefined): number | null {
  const normalizada = String(uf ?? "").trim().toUpperCase();
  if (UFS_7.has(normalizada)) return 7;
  if (UFS_12.has(normalizada)) return 12;
  return null;
}

export function calcularIcms(receita: number, uf: string | null | undefined) {
  const aliquota = aliquotaIcms(uf);
  if (aliquota === null || !Number.isFinite(receita) || receita < 0) {
    return { aliquota, icms: 0, totalComIcms: 0 };
  }
  const totalComIcms = Math.round((receita / (1 - aliquota / 100)) * 100) / 100;
  const icms = Math.round((totalComIcms - receita) * 100) / 100;
  return { aliquota, icms, totalComIcms };
}
