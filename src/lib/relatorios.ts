/**
 * Geração de relatórios em Excel e PDF com a identidade ConexVelo.
 * Os dados chegam já prontos (colunas + linhas); aqui só formatamos o arquivo.
 */

export type Coluna = { titulo: string; largura?: number; alinhar?: "left" | "right" | "center" };
export type Relatorio = {
  titulo: string;
  subtitulo?: string;
  colunas: Coluna[];
  linhas: (string | number)[][];
  /** Linha final em negrito (totais). */
  total?: (string | number)[];
  orientacao?: "portrait" | "landscape";
};

const NAVY: [number, number, number] = [7, 52, 91];
const LARANJA: [number, number, number] = [244, 119, 0];

export function nomeArquivo(titulo: string) {
  return (
    titulo
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase() || "relatorio"
  );
}

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Valores numéricos viram moeda no PDF quando a coluna tem "R$" no título. */
function celula(v: string | number, coluna: Coluna | undefined) {
  if (typeof v !== "number") return v;
  if (coluna?.titulo.includes("R$")) return moeda(v);
  if (coluna?.titulo.includes("%")) return `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  return v.toLocaleString("pt-BR");
}

export async function baixarExcelRelatorio(r: Relatorio) {
  const XLSX = await import("xlsx");
  const dados = [r.colunas.map((c) => c.titulo), ...r.linhas, ...(r.total ? [r.total] : [])];
  const ws = XLSX.utils.aoa_to_sheet(dados);
  ws["!cols"] = r.colunas.map((c) => ({ wch: Math.max(10, Math.round((c.largura ?? 30) / 2)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, r.titulo.slice(0, 31).replace(/[\\/?*[\]:]/g, " "));
  XLSX.writeFile(wb, `${nomeArquivo(r.titulo)}.xlsx`);
}

async function carregarLogo(): Promise<string | null> {
  try {
    const resp = await fetch("/logo-one-horizontal.png");
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string>((ok, erro) => {
      const fr = new FileReader();
      fr.onload = () => ok(String(fr.result));
      fr.onerror = () => erro(fr.error);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function baixarPDFRelatorio(r: Relatorio) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: r.orientacao ?? "landscape", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  const logo = await carregarLogo();
  if (logo) {
    doc.addImage(logo, "PNG", 12, 10, 68, 10);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...NAVY);
    doc.text("Conex", 12, 17);
    doc.setTextColor(...LARANJA);
    doc.text("Velo", 12 + doc.getTextWidth("Conex"), 17);
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 31, 51);
  doc.text(r.titulo, w - 12, 15, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 100, 115);
  const meta = [r.subtitulo, `Gerado em ${new Date().toLocaleString("pt-BR")}`, `${r.linhas.length} registro(s)`]
    .filter(Boolean)
    .join("  •  ");
  doc.text(meta, w - 12, 21, { align: "right" });
  doc.setDrawColor(...LARANJA);
  doc.setLineWidth(1);
  doc.line(12, 26, w - 12, 26);

  const colunas: Record<number, { cellWidth?: number; halign?: "left" | "right" | "center" }> = {};
  r.colunas.forEach((c, i) => {
    colunas[i] = { ...(c.largura ? { cellWidth: c.largura } : {}), ...(c.alinhar ? { halign: c.alinhar } : {}) };
  });

  autoTable(doc, {
    startY: 30,
    margin: { left: 12, right: 12 },
    head: [r.colunas.map((c) => c.titulo)],
    body: r.linhas.map((l) => l.map((v, i) => celula(v, r.colunas[i]))),
    foot: r.total ? [r.total.map((v, i) => celula(v, r.colunas[i]))] : undefined,
    showFoot: "lastPage",
    styles: { fontSize: 8, cellPadding: 1.8, textColor: [15, 31, 51] },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    footStyles: { fillColor: [232, 236, 242], textColor: [15, 31, 51], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [243, 245, 248] },
    columnStyles: colunas,
    didDrawPage: () => {
      doc.setFontSize(8);
      doc.setTextColor(120, 130, 145);
      doc.text("ConexVelo ONE", 12, h - 6);
      doc.text(`Página ${doc.getNumberOfPages()}`, w - 12, h - 6, { align: "right" });
    },
  });

  doc.save(`${nomeArquivo(r.titulo)}.pdf`);
}
