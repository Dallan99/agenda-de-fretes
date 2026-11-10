import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";

/** Aviso exibido enquanto as tabelas da Fase 4 ainda não existem no banco. */
export function AguardandoAtivacao() {
  return (
    <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
      <div className="flex items-center gap-2 font-semibold">
        <AlertCircle className="h-5 w-5 text-amber-600" /> Módulo aguardando ativação
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        A estrutura de Viagens e Financeiro ainda não foi criada no banco. Peça ao Lovable para aplicar o arquivo
        <code className="mx-1 rounded bg-muted px-1">docs/fase4/fase4_viagens_financeiro.sql</code>
        e atualize esta página. Nenhum dado existente foi alterado.
      </p>
    </section>
  );
}

export function CabecalhoPagina({ titulo, subtitulo, children }: { titulo: string; subtitulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div>
        <h1 className="text-2xl">{titulo}</h1>
        <p className="text-sm text-muted-foreground">{subtitulo}</p>
      </div>
      <div className="flex-1" />
      {children}
    </div>
  );
}

export function EstadoVazio({ icone, titulo, texto, children }: { icone: ReactNode; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <section className="flex flex-col items-center rounded-xl border border-dashed bg-card px-5 py-14 text-center">
      <div className="mb-3 rounded-full bg-muted p-4 text-muted-foreground">{icone}</div>
      <h2 className="text-base">{titulo}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{texto}</p>
      {children}
    </section>
  );
}

export function Indicador({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: "positivo" | "negativo" | "alerta" }) {
  const cor =
    destaque === "positivo" ? "text-emerald-600 dark:text-emerald-400"
    : destaque === "negativo" ? "text-destructive"
    : destaque === "alerta" ? "text-amber-600 dark:text-amber-400"
    : "";
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${cor}`}>{valor}</p>
    </div>
  );
}

export const selectClasse = "h-10 w-full rounded-md border bg-background px-3 text-sm";
