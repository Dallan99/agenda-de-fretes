export const MODAIS = [
  "Carreta",
  "Truck",
  "Toco",
  "3/4",
  "VUC",
  "Van/Utilitário",
  "Moto",
  "Baú",
  "Refrigerado",
  "Munck",
  "Sider",
  "Bitrem",
  "Prancha",
  "Cegonha",
] as const;
export type Modal = (typeof MODAIS)[number];

export const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB",
  "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

const DDD_UF: Record<string, string> = {};
const DDD_LIST: [string, number[]][] = [
  ["SP", [11, 12, 13, 14, 15, 16, 17, 18, 19]],
  ["RJ", [21, 22, 24]],
  ["ES", [27, 28]],
  ["MG", [31, 32, 33, 34, 35, 37, 38]],
  ["PR", [41, 42, 43, 44, 45, 46]],
  ["SC", [47, 48, 49]],
  ["RS", [51, 53, 54, 55]],
  ["DF", [61]],
  ["GO", [62, 64]],
  ["TO", [63]],
  ["MT", [65, 66]],
  ["MS", [67]],
  ["AC", [68]],
  ["RO", [69]],
  ["BA", [71, 73, 74, 75, 77]],
  ["SE", [79]],
  ["PE", [81, 87]],
  ["AL", [82]],
  ["PB", [83]],
  ["RN", [84]],
  ["CE", [85, 88]],
  ["PI", [86, 89]],
  ["PA", [91, 93, 94]],
  ["AM", [92, 97]],
  ["RR", [95]],
  ["AP", [96]],
  ["MA", [98, 99]],
];
for (const [uf, ddds] of DDD_LIST) for (const d of ddds) DDD_UF[String(d)] = uf;

export function ufPorDDD(ddd: string): string | null {
  return DDD_UF[ddd] ?? null;
}

/** Normaliza para "55" + DDD + número. Retorna null quando não dá para montar um número válido. */
export function normalizarTelefone(entrada: string | number | null | undefined): string | null {
  if (entrada === null || entrada === undefined) return null;
  let d = String(entrada).replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) {
    return DDD_UF[d.slice(2, 4)] ? d : null;
  }
  if (d.startsWith("0")) {
    d = d.replace(/^0+/, "");
    // código de operadora (2 dígitos) antes do DDD
    if (d.length === 12 || d.length === 13) d = d.slice(2);
  }
  if (d.length === 10 || d.length === 11) {
    return DDD_UF[d.slice(0, 2)] ? "55" + d : null;
  }
  return null;
}

export function formatarTelefone(tel: string | null | undefined): string {
  if (!tel) return "";
  const d = tel.replace(/\D/g, "");
  const local = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return tel;
}

export function ufDoTelefone(tel: string | null): string | null {
  if (!tel || tel.length < 4) return null;
  return ufPorDDD(tel.slice(2, 4));
}

export function semAcento(s: string | null | undefined): string {
  return (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

const PALAVRAS_MODAL: [Modal, string[]][] = [
  ["Carreta", ["carreta", "carretas", "carreteiro", "carreteira"]],
  ["Truck", ["truck", "trucado", "truk"]],
  ["Toco", ["toco"]],
  ["VUC", ["vuc"]],
  ["Van/Utilitário", ["van", "vans", "fiorino", "kombi", "utilitario", "ducato", "sprinter", "furgao"]],
  ["Moto", ["moto", "motoboy", "motoqueiro"]],
  ["Baú", ["bau"]],
  ["Refrigerado", ["refrigerado", "refrigerada", "frigorifico", "reefer"]],
  ["Munck", ["munck", "munk"]],
  ["Sider", ["sider"]],
  ["Bitrem", ["bitrem", "bi-trem"]],
  ["Prancha", ["prancha"]],
  ["Cegonha", ["cegonha", "cegonheiro"]],
];

/** Identifica modais por palavras inteiras (ex.: "Jerdevan" NÃO vira Van). */
export function detectarModais(texto: string | null | undefined): Modal[] {
  const t = semAcento(texto);
  if (!t) return [];
  const tokens = new Set(t.split(/[^a-z0-9-]+/).filter(Boolean));
  const encontrados = new Set<Modal>();
  for (const [modal, palavras] of PALAVRAS_MODAL) {
    if (palavras.some((p) => tokens.has(p))) encontrados.add(modal);
  }
  if (/(^|[^a-z0-9])bi\s+trem([^a-z0-9]|$)/.test(t)) encontrados.add("Bitrem");
  if (/(^|[^a-z0-9/])3\s*\/\s*4([^a-z0-9/]|$)/.test(t) || tokens.has("tres-quartos")) encontrados.add("3/4");
  return MODAIS.filter((m) => encontrados.has(m));
}

/** Converte o texto de uma célula de modal ("Carreta, truck; baú") em modais oficiais. */
export function interpretarModais(celula: string | null | undefined): Modal[] {
  if (!celula) return [];
  const res = new Set<Modal>();
  for (const parte of String(celula).split(/[,;]+/)) {
    const p = semAcento(parte.trim());
    if (!p) continue;
    const exato = MODAIS.find((m) => semAcento(m) === p);
    if (exato) res.add(exato);
    else for (const m of detectarModais(parte)) res.add(m);
  }
  return MODAIS.filter((m) => res.has(m));
}

export function linkWhatsApp(tel: string, mensagem: string, mobile: boolean): string {
  const txt = encodeURIComponent(mensagem ?? "");
  return mobile
    ? `https://wa.me/${tel}${txt ? `?text=${txt}` : ""}`
    : `https://web.whatsapp.com/send?phone=${tel}${txt ? `&text=${txt}` : ""}`;
}
