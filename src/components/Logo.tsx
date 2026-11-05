import { cn } from "@/lib/utils";

const ALT = "ConexVelo Transportes e Logística";

/**
 * Logo oficial da ConexVelo (arquivos em /public).
 * - padrão: versão horizontal (símbolo + nome), para o cabeçalho
 * - compact: só o símbolo, para telas pequenas
 * - vertical: versão empilhada, para a tela de login
 * No tema escuro o logo fica sobre uma plaquinha branca, porque o azul-marinho some no fundo escuro.
 */
export function Logo({
  className,
  compact = false,
  vertical = false,
}: {
  className?: string;
  compact?: boolean;
  vertical?: boolean;
}) {
  const src = compact ? "/logo-icone.png" : vertical ? "/logo-conexvelo.png" : "/logo-horizontal.png";
  const tamanho = compact ? "h-9 w-9" : vertical ? "h-28 w-auto" : "h-10 w-auto";
  return (
    <div className={cn("flex items-center", className)}>
      <span className="inline-flex rounded-md dark:bg-white dark:px-2 dark:py-1">
        <img src={src} alt={ALT} className={cn("block select-none", tamanho)} draggable={false} />
      </span>
    </div>
  );
}
