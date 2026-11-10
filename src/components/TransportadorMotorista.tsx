import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

/**
 * "O transportador também é o motorista": ao salvar o transportador,
 * já cria (ou vincula) o cadastro de motorista com os mesmos dados.
 */
export type DadosMotorista = { ativo: boolean; cpf: string; cnh: string; categoria_cnh: string; validade_cnh: string };
export const DADOS_MOTORISTA_VAZIO: DadosMotorista = { ativo: false, cpf: "", cnh: "", categoria_cnh: "", validade_cnh: "" };
const CATEGORIAS = ["A", "B", "C", "D", "E", "AB", "AC", "AD", "AE"];
const so = (v: string) => v.replace(/\D/g, "");

export function MotoristaJuntoCampos({
  pessoaFisica, dados, onChange,
}: { pessoaFisica: boolean; dados: DadosMotorista; onChange: (d: DadosMotorista) => void }) {
  const set = (k: keyof DadosMotorista, v: string | boolean) => onChange({ ...dados, [k]: v });
  return (
    <div className="space-y-3 rounded-lg border border-action/30 bg-action/5 p-3">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-[var(--action)]" checked={dados.ativo} onChange={(e) => set("ativo", e.target.checked)} />
        O transportador também é o motorista (cadastrar como motorista)
      </label>
      {dados.ativo && (
        <>
          <p className="text-xs text-muted-foreground">
            Nome, telefone{pessoaFisica ? " e CPF" : ""} serão copiados deste cadastro. Complete os dados da CNH.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {!pessoaFisica && (
              <div className="space-y-1 sm:col-span-2">
                <Label>CPF do motorista *</Label>
                <Input value={dados.cpf} onChange={(e) => set("cpf", e.target.value)} placeholder="000.000.000-00" />
              </div>
            )}
            <div className="space-y-1"><Label>Número da CNH *</Label><Input value={dados.cnh} onChange={(e) => set("cnh", e.target.value)} /></div>
            <div className="space-y-1"><Label>Categoria *</Label>
              <select className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={dados.categoria_cnh} onChange={(e) => set("categoria_cnh", e.target.value)}>
                <option value="">Selecione…</option>
                {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1"><Label>Validade da CNH *</Label><Input type="date" value={dados.validade_cnh} onChange={(e) => set("validade_cnh", e.target.value)} /></div>
          </div>
        </>
      )}
    </div>
  );
}

/** Retorna mensagem de erro de validação, ou null se estiver tudo certo. */
export function validarMotoristaJunto(d: DadosMotorista, cpf: string, cpfValido: (v: string) => boolean) {
  if (!d.ativo) return null;
  if (!cpfValido(cpf)) return "Informe um CPF válido para o motorista.";
  if (!d.cnh.trim()) return "Informe o número da CNH do motorista.";
  if (!d.categoria_cnh) return "Escolha a categoria da CNH.";
  if (!d.validade_cnh) return "Informe a validade da CNH.";
  return null;
}

/**
 * Cria o motorista ligado ao transportador. Se já existir motorista com o mesmo CPF,
 * apenas vincula ao transportador (sem duplicar).
 */
export async function salvarMotoristaJunto(
  transportadorId: string,
  t: { razao_social?: string; telefone?: string | null },
  d: DadosMotorista,
  cpf: string,
): Promise<{ ok: true; acao: "criado" | "vinculado" } | { ok: false; erro: string }> {
  const digitos = so(cpf);
  const busca = await supabase.from("motoristas").select("id,cpf").or(`cpf.eq."${digitos}",cpf.eq."${cpf.trim()}"`).limit(1);
  if (busca.error) return { ok: false, erro: busca.error.message };
  const existente = busca.data?.[0];
  if (existente) {
    const up = await supabase.from("motoristas").update({ transportador_id: transportadorId }).eq("id", existente.id);
    return up.error ? { ok: false, erro: up.error.message } : { ok: true, acao: "vinculado" };
  }
  const ins = await supabase.from("motoristas").insert({
    nome: String(t.razao_social ?? "").trim(),
    cpf: cpf.trim(),
    telefone: t.telefone || null,
    cnh: d.cnh.trim(),
    categoria_cnh: d.categoria_cnh,
    validade_cnh: d.validade_cnh,
    transportador_id: transportadorId,
    status: "ativo",
  });
  return ins.error ? { ok: false, erro: ins.error.message } : { ok: true, acao: "criado" };
}
