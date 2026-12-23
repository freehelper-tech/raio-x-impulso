/* Reserva da campanha: se a base não responder, o cadastro vai CRIPTOGRAFADO por
   inteiro para um arquivo na Azure. O site só consegue criar arquivos, não ler.
   Depois, scripts/domingao-reserva.mjs coloca tudo na base.
   DOMINGAO_RESERVA_URL = endereço do contêiner com permissão só de criação. */
import crypto from "node:crypto";

export async function guardarReserva(chavePublica, id, dados) {
  const url = process.env.DOMINGAO_RESERVA_URL;
  if (!url) return false;
  const k = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", k, iv);
  const corpo = Buffer.concat([c.update(JSON.stringify(dados), "utf8"), c.final()]);
  const pacote = {
    k: crypto.publicEncrypt({ key: chavePublica, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, k).toString("base64"),
    iv: iv.toString("base64"), t: c.getAuthTag().toString("base64"), d: corpo.toString("base64"),
  };
  const u = new URL(url);
  u.pathname = u.pathname.replace(/\/$/, "") + `/${id}-${Date.now()}.json`;
  for (let t = 0; t < 2; t++) {
    try {
      const r = await fetch(u, { method: "PUT", headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": "application/json" }, body: JSON.stringify(pacote), signal: AbortSignal.timeout(5000) });
      if (r.status === 201) return true;
      console.error("domingao: reserva respondeu", r.status);
    } catch (e) { console.error("domingao: reserva falhou", e?.name); }
  }
  return false;
}
