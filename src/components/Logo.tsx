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
  // Arquivos otimizados: horizontal 760x111 (~14 KB), ícone 72x72 (~2 KB).
  // width/height reservam o espaço antes do carregamento (evita "pulo" do layout).
  const [src, w, h] = compact
    ? ["/logo-one-icone-72.png", 72, 72]
    : vertical
      ? ["/logo-conexvelo.png", 480, 295]
      : ["/logo-one-horizontal.png", 760, 111];
  const tamanho = compact ? "h-9 w-9" : vertical ? "h-28 w-auto" : cn("h-auto", largura ?? "w-[220px]");
  return (
    <div className={cn("flex items-center", className)}>
      <span className="inline-flex rounded-md dark:bg-white dark:px-2 dark:py-1">
        <img
          src={src}
          alt={ALT}
          width={w}
          height={h}
          decoding="async"
          fetchPriority="high"
          className={cn("block select-none", tamanho)}
          draggable={false}
        />
      </span>
    </div>
  );
}
