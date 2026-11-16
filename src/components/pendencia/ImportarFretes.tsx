import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/fretes";
import { ddmmaaaa, lerData, lerHora, lerValor } from "@/lib/pendencia";

type Linha = { data: string | null; hora: string | null; codigo: string; origem: string; destino: string; perfil: string; valor: number; tipo: string; erro?: string };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Colunas: Data, Hora, LT, Origem, Destino, Perfil, Frete, (Tipo opcional). Cabeçalho é detectado e ignorado. */
function converter(linhas: unknown[][]): Linha[] {
  const cab = (linhas[0] ?? []).map((c) => norm(String(c ?? "")));
  const temCab = cab.includes("lt") || cab.includes("origem");
  const idx = (nome: string, pad: number) => { const i = cab.findIndex((c) => c.startsWith(nome)); return temCab && i >= 0 ? i : pad; };
  const c = { data: idx("data", 0), hora: idx("hora", 1), lt: idx("lt", 2), origem: idx("origem", 3), destino: idx("destino", 4), perfil: idx("perfil", 5), valor: idx("frete", 6), tipo: idx("tipo", 7) };
  return (temCab ? linhas.slice(1) : linhas).filter((l) => l.some((x) => String(x ?? "").trim())).map((l) => {
    const tipo = norm(String(l[c.tipo] ?? "")).startsWith("diar") ? "diario" : "spot";
    const r: Linha = { data: lerData(l[c.data]), hora: lerHora(l[c.hora]), codigo: String(l[c.lt] ?? "").trim(), origem: String(l[c.origem] ?? "").trim(),
      destino: String(l[c.destino] ?? "").trim(), perfil: String(l[c.perfil] ?? "Carreta").trim() || "Carreta", valor: lerValor(l[c.valor]), tipo };
    if (!r.origem || !r.destino) r.erro = "Sem origem/destino";
    else if (tipo === "spot" && !r.data) r.erro = "Data inválida";
    return r;
  });
}

export function ImportarFretes({ onFechar }: { onFechar: () => void }) {
  const qc = useQueryClient();
  const [texto, setTexto] = useState("");
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [salvando, setSalvando] = useState(false);

  async function arquivo(file: File) {
    const XLSX = await import("xlsx");
    const wb = XLSX.read(await file.arrayBuffer());
    const ws = wb.Sheets[wb.SheetNames[0]!]!;
    setLinhas(converter(XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true })));
  }
  const colar = () => setLinhas(converter(texto.split(/\r?\n/).map((l) => l.split(l.includes("\t") ? "\t" : ";"))));

  async function salvar() {
    const ok = linhas.filter((l) => !l.erro);
    if (!ok.length) return;
    setSalvando(true);
    const { error } = await supabase.from("fretes").insert(ok.map((l) => ({
      ...(l.codigo ? { codigo: l.codigo } : {}), origem: l.origem, destino: l.destino, tipo_veiculo: l.perfil,
      valor_transportador: l.valor, data_carregamento: l.data, hora_carregamento: l.hora, tipo_frete: l.tipo,
    })));
    setSalvando(false);
    if (error) return toast.error(error.code === "23505" ? "Algum LT da lista já existe no sistema." : error.message);
    toast.success(`${ok.length} fretes importados.`);
    qc.invalidateQueries({ queryKey: ["fretes"] });
    onFechar();
  }

  const erros = linhas.filter((l) => l.erro).length;
  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader><DialogTitle>Importar fretes</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Planilha Excel/CSV ou linhas coladas com as colunas: <b>Data, Hora, LT, Origem, Destino, Perfil, Frete</b> (e opcionalmente <b>Tipo</b>: Diário/Spot).</p>
        <input type="file" accept=".xlsx,.xls,.csv" aria-label="Arquivo de fretes" onChange={(e) => e.target.files?.[0] && arquivo(e.target.files[0])} className="text-sm" />
        <Textarea rows={4} placeholder={"13/11/2026;12:00;LT0QBD02LLFQ1;FBS_SP_Guarulhos;BRFSP1;Carreta;1350,00"} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <Button variant="outline" size="sm" className="w-fit" onClick={colar} disabled={!texto.trim()}>Pré-visualizar texto colado</Button>
        {linhas.length > 0 && (
          <div className="max-h-72 overflow-auto rounded border text-xs">
            <table className="w-full"><thead className="sticky top-0 bg-muted"><tr>{["Data", "Hora", "LT", "Origem", "Destino", "Perfil", "Frete", "Tipo", ""].map((h) => <th key={h} className="px-2 py-1 text-left">{h}</th>)}</tr></thead>
              <tbody>{linhas.map((l, i) => (
                <tr key={i} className={l.erro ? "bg-destructive/10" : ""}>
                  <td className="px-2">{l.data ? ddmmaaaa(l.data) : "—"}</td><td className="px-2">{l.hora}</td><td className="px-2">{l.codigo || "auto"}</td>
                  <td className="px-2">{l.origem}</td><td className="px-2">{l.destino}</td><td className="px-2">{l.perfil}</td><td className="px-2">{brl(l.valor)}</td>
                  <td className="px-2">{l.tipo === "diario" ? "Diário" : "Spot"}</td><td className="px-2 text-destructive">{l.erro}</td>
                </tr>))}</tbody></table>
          </div>
        )}
        <DialogFooter>
          {linhas.length > 0 && <span className="mr-auto text-sm">{linhas.length - erros} prontos{erros ? ` · ${erros} com erro (serão ignorados)` : ""}</span>}
          <Button variant="outline" onClick={onFechar}>Cancelar</Button>
          <Button variant="action" disabled={salvando || linhas.length - erros === 0} onClick={salvar}>Importar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
