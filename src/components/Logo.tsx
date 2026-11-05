import { cn } from "@/lib/utils";

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" aria-hidden="true">
        <rect width="40" height="40" rx="9" className="fill-primary" />
        <path d="M9 26 L20 10 L24 16 L17 26 Z" className="fill-primary-foreground" />
        <path d="M21 26 L27 17 L33 26 Z" className="fill-action" />
        <rect x="8" y="29" width="25" height="2.5" rx="1.25" className="fill-action" />
      </svg>
      {!compact && (
        <div className="leading-tight">
          <div className="font-display text-lg font-bold tracking-tight text-brand">
            Conex<span className="text-action">Velo</span>
          </div>
          <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Transportes e Logística
          </div>
        </div>
      )}
    </div>
  );
}
