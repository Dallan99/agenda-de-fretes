/**
 * Imagem junto da mensagem do WhatsApp.
 * O link oficial (wa.me) só leva texto. Então:
 * - no computador: copiamos a imagem para a área de transferência e a pessoa cola (Ctrl+V) na conversa;
 * - no celular: usamos o "Compartilhar" do aparelho com imagem + texto.
 */

/** Converte qualquer imagem para PNG (único formato que o navegador aceita copiar). */
async function paraPng(arquivo: Blob): Promise<Blob> {
  if (arquivo.type === "image/png") return arquivo;
  const bmp = await createImageBitmap(arquivo);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0);
  return await new Promise<Blob>((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error("Falha ao converter imagem"))), "image/png"));
}

/** Copia a imagem. Precisa ser chamada direto no clique (antes de qualquer await). */
export async function copiarImagem(arquivo: Blob): Promise<boolean> {
  try {
    if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) return false;
    // Passar a Promise mantém o "gesto do usuário" válido enquanto a conversão acontece.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": paraPng(arquivo) })]);
    return true;
  } catch {
    return false;
  }
}

export function podeCompartilharArquivo(arquivo: File | null) {
  try {
    return !!arquivo && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [arquivo] });
  } catch {
    return false;
  }
}

/** Abre o menu Compartilhar do celular com imagem + texto. Retorna false se o aparelho não suportar. */
export async function compartilharImagem(arquivo: File, texto: string): Promise<"ok" | "cancelado" | "sem_suporte"> {
  if (!podeCompartilharArquivo(arquivo)) return "sem_suporte";
  try {
    await navigator.share({ files: [arquivo], text: texto });
    return "ok";
  } catch (e) {
    return (e as Error)?.name === "AbortError" ? "cancelado" : "sem_suporte";
  }
}

// ---- Passagem de imagem + texto de uma tela para outra (ex.: Mural → Contatos) ----
let pendente: { imagem: File | null; texto: string } | null = null;

export function prepararEnvio(imagem: File | null, texto: string) {
  pendente = { imagem, texto };
}

/** Retorna o que foi preparado e limpa logo em seguida (tolera a dupla chamada do React em desenvolvimento). */
export function retirarEnvio() {
  const p = pendente;
  if (p) setTimeout(() => { if (pendente === p) pendente = null; }, 1500);
  return p;
}
