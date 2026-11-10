import { cn } from "@/lib/utils";

const ALT = "ConexVelo ONE – Sistema de Transportes e Logística";

/**
 * Logo do sistema ConexVelo ONE (arquivos em /public).
 * - padrão: versão horizontal (símbolo + nome + "Sistema de Transportes e Logística")
 * - compact: só o símbolo, para o menu recolhido
 * - vertical: versão antiga empilhada da ConexVelo (mantida para outros usos)
 * Os arquivos anteriores (logo-horizontal.png, logo-icone.png) continuam em /public.
 * No tema escuro o logo fica sobre uma plaquinha branca, porque o azul-marinho some no fundo escuro.
 */
export function Logo({
  className,
  compact = false,
  vertical = false,
  largura,
}: {
  className?: string;
  compact?: boolean;
  vertical?: boolean;
  /** Classes de largura para a versão horizontal (padrão: 220px, cabe no menu lateral). */
  largura?: string;
}) {
  const src = compact ? "/logo-one-icone.png" : vertical ? "/logo-conexvelo.png" : "/logo-one-horizontal.png";
  const tamanho = compact ? "h-9 w-9" : vertical ? "h-28 w-auto" : cn("h-auto", largura ?? "w-[220px]");
  return (
    <div className={cn("flex items-center", className)}>
      <span className="inline-flex rounded-md dark:bg-white dark:px-2 dark:py-1">
        <img src={src} alt={ALT} className={cn("block select-none", tamanho)} draggable={false} />
      </span>
    </div>
  );
}
