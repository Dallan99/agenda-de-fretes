import type { Contato } from "./contatos";
import { formatarTelefone, linkWhatsApp } from "./telefone";

function linhas(contatos: Contato[], mensagem: string) {
  return contatos.map((c) => ({
    Nome: c.nome,
    Telefone: formatarTelefone(c.telefone),
    Empresa: c.empresa ?? "",
    UF: c.uf ?? "",
    Região: c.cidade_regiao ?? "",
    Modal: (c.modais ?? []).join(", "),
    Observação: c.observacao ?? "",
    "Link WhatsApp": c.telefone ? linkWhatsApp(c.telefone, mensagem, true) : "",
  }));
}

function nomeArquivo(titulo: string, ext: string) {
  const base = titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `${base || "contatos"}.${ext}`;
}

export async function baixarExcel(contatos: Contato[], titulo: string, mensagem: string) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(linhas(contatos, mensagem));
  ws["!cols"] = [{ wch: 32 }, { wch: 17 }, { wch: 26 }, { wch: 5 }, { wch: 22 }, { wch: 24 }, { wch: 40 }, { wch: 45 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Contatos");
  XLSX.writeFile(wb, nomeArquivo(titulo, "xlsx"));
}

const NAVY: [number, number, number] = [10, 51, 94];
const LARANJA: [number, number, number] = [244, 122, 31];

async function carregarLogo(): Promise<string | null> {
  try {
    const r = await fetch("/logo-one-horizontal.png");
    if (!r.ok) return null;
    const blob = await r.blob();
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

export async function baixarPDF(contatos: Contato[], titulo: string) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  // logo oficial (public/logo-one-horizontal.png, proporção 560x82)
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
  doc.text(titulo, w - 12, 15, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 100, 115);
  const data = new Date().toLocaleString("pt-BR");
  doc.text(`Gerado em ${data}  •  ${contatos.length} contato${contatos.length === 1 ? "" : "s"}`, w - 12, 21, {
    align: "right",
  });

  doc.setDrawColor(...LARANJA);
  doc.setLineWidth(1);
  doc.line(12, 26, w - 12, 26);

  autoTable(doc, {
    startY: 30,
    margin: { left: 12, right: 12 },
    head: [["Nome", "Telefone", "Empresa", "UF", "Região", "Modal", "Observação"]],
    body: contatos.map((c) => [
      c.nome,
      formatarTelefone(c.telefone),
      c.empresa ?? "",
      c.uf ?? "",
      c.cidade_regiao ?? "",
      (c.modais ?? []).join(", "),
      c.observacao ?? "",
    ]),
    styles: { fontSize: 8, cellPadding: 1.8, textColor: [15, 31, 51] },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [243, 245, 248] },
    columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 28 }, 3: { cellWidth: 10 }, 6: { cellWidth: 70 } },
    didDrawPage: () => {
      doc.setFontSize(8);
      doc.setTextColor(120, 130, 145);
      const p = doc.getNumberOfPages();
      doc.text(`Página ${p}`, w - 12, doc.internal.pageSize.getHeight() - 6, { align: "right" });
    },
  });

  doc.save(nomeArquivo(titulo, "pdf"));
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function imprimir(contatos: Contato[], titulo: string) {
  const win = window.open("", "_blank");
  if (!win) return false;
  const rows = contatos
    .map(
      (c) =>
        `<tr><td>${esc(c.nome)}</td><td>${esc(formatarTelefone(c.telefone))}</td><td>${esc(c.empresa ?? "")}</td><td>${esc(c.uf ?? "")}</td><td>${esc(c.cidade_regiao ?? "")}</td><td>${esc((c.modais ?? []).join(", "))}</td><td>${esc(c.observacao ?? "")}</td></tr>`,
    )
    .join("");
  win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
<style>
@page{size:A4 landscape;margin:12mm}
body{font-family:Arial,sans-serif;color:#0F1F33;font-size:11px}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #F47A1F;padding-bottom:8px;margin-bottom:10px}
.logo img{height:40px;width:auto;display:block}
h1{font-size:16px;margin:0;text-align:right}.meta{font-size:10px;color:#556;text-align:right}
table{width:100%;border-collapse:collapse}th{background:#0A335E;color:#fff;text-align:left;padding:5px}
td{padding:4px 5px;border-bottom:1px solid #dde}tr:nth-child(even) td{background:#F3F5F8}
th,td{-webkit-print-color-adjust:exact;print-color-adjust:exact}
</style></head><body>
<header><div class="logo"><img src="${window.location.origin}/logo-one-horizontal.png" alt="ConexVelo Transportes e Logística"></div>
<div><h1>${esc(titulo)}</h1><div class="meta">Gerado em ${new Date().toLocaleString("pt-BR")} • ${contatos.length} contatos</div></div></header>
<table><thead><tr><th>Nome</th><th>Telefone</th><th>Empresa</th><th>UF</th><th>Região</th><th>Modal</th><th>Observação</th></tr></thead><tbody>${rows}</tbody></table>
<script>window.onload=function(){window.print()}</script></body></html>`);
  win.document.close();
  return true;
}

export async function copiarNumeros(contatos: Contato[]) {
  const txt = contatos.map((c) => `${c.nome}: ${formatarTelefone(c.telefone)}`).join("\n");
  await navigator.clipboard.writeText(txt);
}
