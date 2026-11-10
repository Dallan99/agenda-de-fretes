import { useState } from "react";
import { Input } from "@/components/ui/input";

/** Operações (clientes de last mile) em que o motorista ou veículo está cadastrado e pode rodar. */
export const OPERACOES_PADRAO = ["Mercado Livre", "Shopee"] as const;

export function normalizarOperacoes(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const vistos = new Set<string>();
  const saida: string[] = [];
  for (const item of v) {
    const t = String(item ?? "").trim();
    const k = t.toLowerCase();
    if (t && !vistos.has(k)) {
      vistos.add(k);
      saida.push(t);
    }
  }
  return saida;
}

/** Caixas de marcar para as operações padrão + campo livre para outras (separadas por vírgula). */
export function OperacoesAptasCampo({ valor, onChange }: { valor: unknown; onChange: (v: string[]) => void }) {
  const atual = normalizarOperacoes(valor);
  const padraoMarcadas = OPERACOES_PADRAO.filter((p) => atual.some((a) => a.toLowerCase() === p.toLowerCase()));
  const outrasIniciais = atual.filter((a) => !OPERACOES_PADRAO.some((p) => p.toLowerCase() === a.toLowerCase()));
  const [outrasTexto, setOutrasTexto] = useState(outrasIniciais.join(", "));

  function emitir(padrao: readonly string[], outras: string) {
    onChange(normalizarOperacoes([...padrao, ...outras.split(",")]));
  }

  function alternar(op: string, marcado: boolean) {
    const novas = marcado ? [...padraoMarcadas, op] : padraoMarcadas.filter((p) => p !== op);
    emitir(OPERACOES_PADRAO.filter((p) => novas.includes(p)), outrasTexto);
  }

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex flex-wrap gap-4">
        {OPERACOES_PADRAO.map((op) => (
          <label key={op} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--action)]"
              checked={padraoMarcadas.includes(op)}
              onChange={(e) => alternar(op, e.target.checked)}
            />
            {op}
          </label>
        ))}
      </div>
      <Input
        placeholder="Outras operações (separe por vírgula). Ex.: Amazon, Magalu"
        value={outrasTexto}
        onChange={(e) => {
          setOutrasTexto(e.target.value);
          emitir(padraoMarcadas, e.target.value);
        }}
      />
      <p className="text-xs text-muted-foreground">Marque todas as operações em que está cadastrado e pode fazer entregas.</p>
    </div>
  );
}

/** Etiquetas das operações para listas e seletores. */
export function OperacoesAptasEtiquetas({ valor }: { valor: unknown }) {
  const ops = normalizarOperacoes(valor);
  if (!ops.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {ops.map((o) => (
        <span key={o} className="rounded-full bg-action/10 px-2 py-0.5 text-xs font-medium text-action">{o}</span>
      ))}
    </span>
  );
}
