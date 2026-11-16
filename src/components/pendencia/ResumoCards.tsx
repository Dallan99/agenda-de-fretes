import { CalendarDays, CheckCircle2, Truck, Users } from "lucide-react";

export function ResumoCards({ r }: { r: { total: number; aContratar: number; pesados: number; confirmados: number } }) {
  const cards = [
    { t: "Total de LTs", v: r.total, I: CalendarDays },
    { t: "A Contratar", v: r.aContratar, I: Users },
    { t: "Carreta / Truck / Toco", v: r.pesados, I: Truck },
    { t: "Fretes Confirmados", v: r.confirmados, I: CheckCircle2 },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ t, v, I }) => (
        <div key={t} className="flex items-center gap-3 rounded-xl bg-primary p-4 text-primary-foreground shadow-sm">
          <I className="h-9 w-9 shrink-0 opacity-90" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium opacity-90">{t}</p>
            <p className="font-display text-3xl font-bold leading-none">{v}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
