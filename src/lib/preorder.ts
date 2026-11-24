/**
 * Envio do formulário de pré-compra para o e-mail da cliente via Web3Forms.
 * A chave de acesso é pública por natureza (fica no navegador) e só permite
 * enviar para o e-mail cadastrado nela: NEXT_PUBLIC_WEB3FORMS_KEY no .env.local
 * e nas variáveis de ambiente da hospedagem.
 */
const ENDPOINT = "https://api.web3forms.com/submit";
const KEY = process.env.NEXT_PUBLIC_WEB3FORMS_KEY;

export const PREORDER_WARNING =
  "ATENÇÃO: isto NÃO é uma confirmação de compra. Confira o pagamento no banco antes de enviar o livro.";

/** Código curto para cruzar o pedido com o Pix e o comprovante, ex.: VV-4821 */
export const newOrderRef = () => `VV-${Math.floor(1000 + Math.random() * 9000)}`;

export type Preorder = {
  ref: string;
  book: string;
  digital: boolean;
  qty: number;
  total?: string;
  name: string;
  email: string;
  phone: string;
  cpf?: string;
  address?: string;
};

/** Envia sem travar a compra: em caso de falha, o comprador ainda segue para o Pix e o e-mail com comprovante. */
export async function sendPreorder(o: Preorder): Promise<boolean> {
  if (!KEY) {
    console.warn("[pré-compra] NEXT_PUBLIC_WEB3FORMS_KEY não configurada; formulário não enviado.");
    return false;
  }
  const message = [
    PREORDER_WARNING,
    "",
    `Pedido: ${o.ref}`,
    `${o.digital ? "E-book" : "Livro"}: ${o.book}${o.digital ? "" : ` (${o.qty}x)`}`,
    `Total a receber via Pix: ${o.total ?? "—"}${o.digital ? " (e-book, sem frete)" : " (frete fixo incluso)"}`,
    "",
    `Nome: ${o.name}`,
    `E-mail: ${o.email}`,
    `Telefone: ${o.phone}`,
    ...(o.cpf ? [`CPF: ${o.cpf}`] : []),
    ...(o.address ? [`Endereço de entrega: ${o.address}`] : []),
    "",
    o.digital
      ? "Depois de confirmar o Pix no banco, envie o e-book para o e-mail acima."
      : "Depois de confirmar o Pix no banco, despache o livro para o endereço acima.",
  ].join("\n");

  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: KEY,
        subject: `Formulário de pré-compra preenchido · ${o.ref} · ${o.book}`,
        from_name: "Site Vanessa Veiga",
        replyto: o.email,
        message,
      }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.success !== false;
  } catch {
    return false;
  }
}
