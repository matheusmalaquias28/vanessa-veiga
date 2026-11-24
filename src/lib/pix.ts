/**
 * Pix "copia e cola" estático (BR Code, padrão EMV do Banco Central) com valor e
 * identificador do pedido. O pagamento cai direto na conta dona da chave; o site
 * não tem como confirmar o recebimento, que é conferido no banco.
 */

const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** Remove acentos e caracteres fora do padrão do BR Code, e corta no tamanho máximo. */
const clean = (s: string, max: number) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .toUpperCase()
    .trim()
    .slice(0, max);

/** CRC16-CCITT (polinômio 0x1021, início 0xFFFF), exigido no campo 63. */
function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function pixPayload({
  key,
  name,
  city,
  amount,
  txid,
}: {
  key: string;
  name: string;
  city: string;
  /** Em reais; omitido = quem paga digita o valor */
  amount?: number;
  /** Identificador do pedido (até 25 letras/números) */
  txid?: string;
}) {
  const ref = (txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const body =
    field("00", "01") +
    field("26", field("00", "br.gov.bcb.pix") + field("01", key.trim())) +
    field("52", "0000") +
    field("53", "986") +
    (amount ? field("54", amount.toFixed(2)) : "") +
    field("58", "BR") +
    field("59", clean(name, 25)) +
    field("60", clean(city, 15)) +
    field("62", field("05", ref)) +
    "6304";
  return body + crc16(body);
}
