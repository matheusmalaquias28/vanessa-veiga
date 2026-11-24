"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { checkout, contact } from "@/lib/content";
import { pixPayload } from "@/lib/pix";
import { newOrderRef, sendPreorder } from "@/lib/preorder";
import { getLenis } from "../layout/SmoothScroll";

type BookInfo = {
  title: string;
  cover?: string;
  price?: string;
  tone: string;
  /** E-book: sem frete, sem endereço, entrega por e-mail */
  digital?: boolean;
};

type Form = {
  name: string;
  email: string;
  phone: string;
  cpf: string;
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  uf: string;
};

const empty: Form = { name: "", email: "", phone: "", cpf: "", cep: "", street: "", number: "", complement: "", district: "", city: "", uf: "" };

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "R$ 49,90" → 49.9 */
const parsePrice = (s?: string) => (s ? Number(s.replace(/[^\d,]/g, "").replace(",", ".")) || undefined : undefined);

const digits = (s: string) => s.replace(/\D/g, "");
const maskPhone = (s: string) => {
  const d = digits(s).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
const maskCpf = (s: string) =>
  digits(s)
    .slice(0, 11)
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const maskCep = (s: string) => digits(s).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");

function validate(f: Form, digital?: boolean) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().split(/\s+/).length < 2) e.name = "Informe nome e sobrenome";
  if (!/^\S+@\S+\.\S+$/.test(f.email)) e.email = "E-mail inválido";
  if (digits(f.phone).length < 10) e.phone = "Telefone incompleto";
  if (digital) return e;
  if (digits(f.cpf).length !== 11) e.cpf = "CPF incompleto";
  if (digits(f.cep).length !== 8) e.cep = "CEP incompleto";
  if (!f.street.trim()) e.street = "Informe a rua";
  if (!f.number.trim()) e.number = "Nº";
  if (!f.district.trim()) e.district = "Informe o bairro";
  if (!f.city.trim()) e.city = "Informe a cidade";
  if (!f.uf) e.uf = "UF";
  return e;
}

/** QR Code real do Pix copia e cola, desenhado em SVG no navegador. */
function PixQr({ payload, className }: { payload: string; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#141414", light: "#ffffff" } }).then(
      (out) => alive && setSvg(out),
    );
    return () => {
      alive = false;
    };
  }, [payload]);
  return (
    <div
      role="img"
      aria-label="QR Code do Pix"
      className={`aspect-square [&>svg]:h-full [&>svg]:w-full ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function Field({
  label,
  error,
  className = "",
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.75rem] font-medium text-ink/60">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={!!error}
        className={`w-full rounded-xl border bg-white/70 px-4 py-3 text-[0.9375rem] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink/30 focus:border-ink focus:shadow-[0_0_0_4px_rgba(20,20,20,0.07)] ${
          error ? "border-crimson" : "border-ink/15"
        }`}
        {...input}
      />
      {error && <p className="mt-1 text-[0.75rem] text-crimson">{error}</p>}
    </div>
  );
}

function EbookBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full bg-gold px-3 py-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-ink ${className}`}>
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M2 3.5h12v9H2zM2.5 4l5.5 4.5L13.5 4" />
      </svg>
      E-book
    </span>
  );
}

function ShippingBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full bg-gold px-3 py-1.5 text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-ink ${className}`}>
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        <path d="M1.5 4h8v6.5h-8zM9.5 6.5h3l2 2v2h-5M4 12.5a1.2 1.2 0 1 0 0-.01M12 12.5a1.2 1.2 0 1 0 0-.01" />
      </svg>
      Frete fixo
    </span>
  );
}

export function BuyModal({ book }: { book: BookInfo }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [qty, setQty] = useState(1);
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [cepState, setCepState] = useState<"idle" | "loading" | "error">("idle");
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [orderRef, setOrderRef] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const digital = !!book.digital;
  const unit = parsePrice(book.price);
  const subtotal = unit ? unit * qty : undefined;
  const total = subtotal !== undefined ? subtotal + (digital ? 0 : checkout.shipping) : undefined;
  const Badge = digital ? EbookBadge : ShippingBadge;
  const pix = pixPayload({ key: checkout.pixKey, name: checkout.pixName, city: checkout.pixCity, amount: total, txid: orderRef });

  // trava a rolagem da página (Lenis + nativa), Esc fecha e devolve o foco ao botão
  useEffect(() => {
    if (!open) return;
    const lenis = getLenis();
    lenis?.stop();
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>("input, button")?.focus(), 60);
    const btn = trigger.current;
    return () => {
      lenis?.start();
      html.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
      btn?.focus();
    };
  }, [open]);

  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
  }, [step]);

  const set = (k: keyof Form, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  // CEP completo: preenche rua, bairro, cidade e UF pelo ViaCEP
  const onCep = async (raw: string) => {
    const v = maskCep(raw);
    set("cep", v);
    const d = digits(v);
    if (d.length !== 8) return setCepState("idle");
    setCepState("loading");
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      const j = await r.json();
      if (j.erro) throw new Error();
      setForm((f) => ({
        ...f,
        street: j.logradouro || f.street,
        district: j.bairro || f.district,
        city: j.localidade || f.city,
        uf: j.uf || f.uf,
      }));
      setErrors((e) => ({ ...e, street: undefined, district: undefined, city: undefined, uf: undefined }));
      setCepState("idle");
    } catch {
      setCepState("error");
    }
  };

  const address = `${form.street}, ${form.number}${form.complement ? ` – ${form.complement}` : ""}, ${form.district}, ${form.city}/${form.uf}, CEP ${form.cep}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const errs = validate(form, digital);
    setErrors(errs);
    if (Object.keys(errs).length) {
      panel.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    // avisa a cliente que há um pedido a conferir; não é confirmação de pagamento
    const ref = newOrderRef();
    setOrderRef(ref);
    setSending(true);
    await sendPreorder({
      ref,
      book: book.title,
      digital,
      qty,
      total: total !== undefined ? brl(total) : undefined,
      name: form.name,
      email: form.email,
      phone: form.phone,
      ...(digital ? {} : { cpf: form.cpf, address }),
    });
    setSending(false);
    setStep(2);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pix);
    } catch {
      /* sem permissão de área de transferência: o código continua visível para copiar à mão */
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const mailText = [
    "Olá, Vanessa! Fiz o pagamento via Pix e gostaria de confirmar meu pedido.",
    ...(orderRef ? [`Pedido: ${orderRef}`] : []),
    "Segue o comprovante em anexo.",
    "",
    digital ? `E-book: ${book.title}` : `Livro: ${book.title} (${qty}x)`,
    digital
      ? `Total: ${total !== undefined ? brl(total) : ""}`
      : total !== undefined
        ? `Total: ${brl(total)} (frete fixo incluso)`
        : `Frete fixo: ${brl(checkout.shipping)}`,
    "",
    `Nome: ${form.name}`,
    `E-mail${digital ? " (para receber o e-book)" : ""}: ${form.email}`,
    `Telefone: ${form.phone}`,
    ...(digital ? [] : [`CPF: ${form.cpf}`, `Endereço: ${address}`]),
  ].join("\n");
  const mailHref = `mailto:${contact.email}?subject=${encodeURIComponent(`Comprovante${orderRef ? ` ${orderRef}` : ""}: ${book.title}`)}&body=${encodeURIComponent(mailText)}`;

  const close = () => setOpen(false);

  const summary = (
    <div className="flex gap-4 lg:flex-col lg:gap-6">
      <div
        className="relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-md shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] lg:w-40"
        style={{ background: book.tone }}
      >
        {book.cover && <Image src={book.cover} alt="" fill sizes="160px" className="object-cover" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="eyebrow text-paper/50">Seu pedido</p>
        <p className="mt-1.5 text-[0.9375rem] font-semibold leading-snug lg:text-lg">{book.title}</p>
        <dl className="mt-4 space-y-2 text-sm font-light text-paper/70">
          {!digital && (
          <div className="flex items-center justify-between gap-4">
            <dt>Quantidade</dt>
            <dd className="flex items-center gap-1 rounded-full border border-paper/20 p-0.5">
              <button
                type="button"
                aria-label="Diminuir quantidade"
                disabled={step === 2 || qty <= 1}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-paper/10 disabled:opacity-30"
              >
                −
              </button>
              <span className="w-5 text-center tabular-nums text-paper">{qty}</span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                disabled={step === 2 || qty >= 10}
                onClick={() => setQty((q) => Math.min(10, q + 1))}
                className="grid size-7 place-items-center rounded-full transition-colors hover:bg-paper/10 disabled:opacity-30"
              >
                +
              </button>
            </dd>
          </div>
          )}
          {subtotal !== undefined && (
            <div className="flex justify-between">
              <dt>{digital ? "E-book" : `Livro${qty > 1 ? "s" : ""}`}</dt>
              <dd className="tabular-nums">{brl(subtotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>{digital ? "Entrega" : "Frete fixo"}</dt>
            <dd className="tabular-nums">{digital ? "Por e-mail" : brl(checkout.shipping)}</dd>
          </div>
          {total !== undefined && (
            <div className="flex justify-between border-t border-paper/15 pt-3 text-base font-semibold text-paper">
              <dt>Total</dt>
              <dd className="tabular-nums">{brl(total)}</dd>
            </div>
          )}
        </dl>
      </div>
    </div>
  );

  const shippingNotice = (
    <div className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
      <Badge />
      <p className="mt-2.5 text-[0.8125rem] font-light leading-relaxed text-paper/75">
        {digital ? (
          <>
            Livro digital, <strong className="font-semibold text-paper">sem frete</strong>. Você recebe o arquivo no seu e-mail após a confirmação do Pix.
          </>
        ) : (
          <>
            Frete único de <strong className="font-semibold text-paper">{brl(checkout.shipping)}</strong> para todo o Brasil, por pedido.
          </>
        )}
      </p>
    </div>
  );

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => {
          setStep(1);
          setOpen(true);
        }}
        className="flex w-full items-center justify-center gap-3 bg-ink px-8 py-5 text-sm font-medium uppercase tracking-[0.2em] text-paper transition-colors duration-300 hover:bg-crimson sm:w-auto sm:self-start"
      >
        Quero comprar
        <span aria-hidden>→</span>
      </button>
      <p className="mt-4 flex flex-wrap items-center gap-3 text-sm font-light text-ink/55">
        <span className="rounded-full bg-gold px-2.5 py-1 text-[0.625rem] font-bold uppercase tracking-[0.16em] text-ink">{digital ? "E-book" : "Frete fixo"}</span>
        {digital ? "Enviado por e-mail" : `${brl(checkout.shipping)} para todo o Brasil`} · pagamento via Pix
      </p>

      {/* só abre depois de um clique, então já estamos no navegador e o portal é seguro */}
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
            <div className="modal-fade absolute inset-0 bg-ink/70 backdrop-blur-md" onClick={close} aria-hidden />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="modal-rise relative flex max-h-[94svh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-canvas text-ink shadow-[0_40px_120px_-30px_rgba(0,0,0,0.7)] sm:max-h-[90svh] sm:rounded-3xl lg:flex-row"
            >
              {/* resumo */}
              <aside className="shrink-0 bg-ink p-5 text-paper sm:p-7 lg:flex lg:w-[340px] lg:flex-col lg:justify-between lg:p-9">
                {summary}
                <div className="mt-5 hidden lg:block">{shippingNotice}</div>
              </aside>

              {/* etapas */}
              <div ref={panel} data-lenis-prevent className="relative flex-1 overflow-y-auto overscroll-contain p-5 sm:p-8 lg:p-10">
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fechar"
                  className="absolute right-4 top-4 grid size-10 place-items-center rounded-full text-ink/60 transition-colors hover:bg-ink/5 hover:text-ink sm:right-6 sm:top-6"
                >
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                    <path d="m3 3 10 10M13 3 3 13" />
                  </svg>
                </button>

                <ol className="flex items-center gap-3 pr-12 text-[0.75rem] font-medium" aria-label="Etapas">
                  {[digital ? "Seus dados" : "Dados e entrega", "Pagamento"].map((s, i) => {
                    const n = (i + 1) as 1 | 2;
                    const done = step > n;
                    const current = step === n;
                    return (
                      <li key={s} className="flex items-center gap-3" aria-current={current ? "step" : undefined}>
                        {i > 0 && <span className="h-px w-6 bg-ink/20 sm:w-10" aria-hidden />}
                        <span
                          className={`grid size-6 place-items-center rounded-full text-[0.6875rem] tabular-nums transition-colors ${
                            current ? "bg-ink text-paper" : done ? "bg-crimson text-paper" : "bg-ink/10 text-ink/50"
                          }`}
                        >
                          {done ? "✓" : n}
                        </span>
                        <span className={current ? "text-ink" : "text-ink/45"}>{s}</span>
                      </li>
                    );
                  })}
                </ol>

                {step === 1 ? (
                  <form onSubmit={submit} noValidate className="modal-step mt-7">
                    <h2 id={titleId} className="display text-[clamp(1.75rem,3vw,2.5rem)]">
                      {digital ? "Onde você quer " : "Para onde vamos "}
                      <span className="serif-accent text-crimson">{digital ? "receber?" : "enviar?"}</span>
                    </h2>
                    <p className="mt-2 text-sm font-light text-ink/60">Preencha seus dados. Leva menos de um minuto.</p>

                    <div className="mt-5 lg:hidden">
                      <div className="flex items-center gap-3 rounded-2xl bg-gold/15 p-3.5 text-[0.8125rem] font-light text-ink/75">
                        <Badge className="shrink-0" />
                        {digital ? "Enviado para o seu e-mail, sem frete" : `${brl(checkout.shipping)} para todo o Brasil`}
                      </div>
                    </div>

                    <fieldset className="mt-7">
                      <legend className="eyebrow mb-4 text-ink/45">Seus dados</legend>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Nome completo" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} error={errors.name} className="sm:col-span-2" placeholder="Como está no documento" />
                        <Field label="E-mail" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} error={errors.email} placeholder="voce@email.com" />
                        <Field label="WhatsApp / telefone" type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={(e) => set("phone", maskPhone(e.target.value))} error={errors.phone} placeholder="(00) 00000-0000" />
                        {!digital && <Field label="CPF" inputMode="numeric" value={form.cpf} onChange={(e) => set("cpf", maskCpf(e.target.value))} error={errors.cpf} placeholder="000.000.000-00" />}
                      </div>
                    </fieldset>

                    {!digital && (
                    <fieldset className="mt-8">
                      <legend className="eyebrow mb-4 text-ink/45">Endereço de entrega</legend>
                      <div className="grid grid-cols-6 gap-4">
                        <div className="col-span-6 sm:col-span-3">
                          <Field label="CEP" inputMode="numeric" autoComplete="postal-code" value={form.cep} onChange={(e) => onCep(e.target.value)} error={errors.cep} placeholder="00000-000" />
                          <p className="mt-1 h-4 text-[0.6875rem] text-ink/45" aria-live="polite">
                            {cepState === "loading" ? "Buscando endereço…" : cepState === "error" ? "CEP não encontrado. Preencha à mão." : "O endereço é preenchido pelo CEP."}
                          </p>
                        </div>
                        <Field label="Rua / avenida" autoComplete="address-line1" value={form.street} onChange={(e) => set("street", e.target.value)} error={errors.street} className="col-span-6" />
                        <Field label="Número" inputMode="numeric" value={form.number} onChange={(e) => set("number", e.target.value)} error={errors.number} className="col-span-2" />
                        <Field label="Complemento (opcional)" autoComplete="address-line2" value={form.complement} onChange={(e) => set("complement", e.target.value)} className="col-span-4" placeholder="Apto, bloco…" />
                        <Field label="Bairro" value={form.district} onChange={(e) => set("district", e.target.value)} error={errors.district} className="col-span-6 sm:col-span-3" />
                        <Field label="Cidade" autoComplete="address-level2" value={form.city} onChange={(e) => set("city", e.target.value)} error={errors.city} className="col-span-4 sm:col-span-2" />
                        <div className="col-span-2 sm:col-span-1">
                          <label htmlFor={`${titleId}-uf`} className="mb-1.5 block text-[0.75rem] font-medium text-ink/60">
                            UF
                          </label>
                          <select
                            id={`${titleId}-uf`}
                            autoComplete="address-level1"
                            aria-invalid={!!errors.uf}
                            value={form.uf}
                            onChange={(e) => set("uf", e.target.value)}
                            className={`w-full appearance-none rounded-xl border bg-white/70 px-3 py-3 text-[0.9375rem] outline-none focus:border-ink ${errors.uf ? "border-crimson" : "border-ink/15"}`}
                          >
                            <option value="">—</option>
                            {UFS.map((u) => (
                              <option key={u}>{u}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </fieldset>
                    )}

                    <button
                      type="submit"
                      disabled={sending}
                      aria-busy={sending}
                      className="mt-9 flex w-full items-center justify-center gap-3 rounded-full bg-ink px-8 py-4 text-sm font-medium uppercase tracking-[0.18em] text-paper transition-colors hover:bg-crimson disabled:cursor-wait disabled:opacity-70"
                    >
                      {sending ? "Registrando pedido…" : <>Continuar para o pagamento <span aria-hidden>→</span></>}
                    </button>
                  </form>
                ) : (
                  <div className="modal-step mt-7">
                    <h2 id={titleId} className="display text-[clamp(1.75rem,3vw,2.5rem)]">
                      Pague com <span className="serif-accent text-crimson">Pix.</span>
                    </h2>
                    <p className="mt-2 text-sm font-light text-ink/60">
                      O pagamento vai <strong className="font-semibold text-ink">direto para a conta da Vanessa</strong>. Escaneie o QR Code
                      ou use o Pix copia e cola.
                    </p>
                    {orderRef && (
                      <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-ink/5 px-3 py-1.5 text-[0.75rem] text-ink/70">
                        Seu pedido <strong className="font-semibold tabular-nums text-ink">{orderRef}</strong>
                      </p>
                    )}

                    <div className="mt-6 grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
                      <div className="mx-auto w-full max-w-[220px] rounded-2xl border border-ink/10 bg-white p-4 sm:mx-0 sm:w-52">
                        <PixQr payload={pix} className="w-full" />
                        <p className="mt-2 text-center text-[0.625rem] uppercase tracking-[0.18em] text-ink/40">Aponte a câmera do app do banco</p>
                      </div>

                      <div className="min-w-0 space-y-4">
                        {total !== undefined && (
                          <div>
                            <p className="text-[0.75rem] font-medium text-ink/55">Valor a pagar</p>
                            <p className="text-3xl font-semibold tracking-tight tabular-nums">{brl(total)}</p>
                            <p className="text-[0.75rem] font-light text-ink/50">{digital ? "E-book, sem frete" : `Já inclui o frete fixo de ${brl(checkout.shipping)}`}</p>
                          </div>
                        )}
                        <div>
                          <p className="mb-1.5 text-[0.75rem] font-medium text-ink/55">Pix copia e cola</p>
                          <div className="flex items-stretch gap-2">
                            <code className="min-w-0 flex-1 truncate rounded-xl border border-ink/15 bg-white/70 px-3 py-3 font-mono text-[0.75rem] text-ink/70">
                              {pix}
                            </code>
                            <button
                              type="button"
                              onClick={copy}
                              className={`shrink-0 rounded-xl px-4 text-[0.75rem] font-semibold uppercase tracking-[0.12em] transition-colors ${
                                copied ? "bg-crimson text-paper" : "bg-ink text-paper hover:bg-crimson"
                              }`}
                            >
                              {copied ? "Copiado!" : "Copiar"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 rounded-2xl border border-ink/10 bg-white/60 p-5">
                      <p className="eyebrow text-ink/45">Prefere digitar a chave?</p>
                      <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                        {[
                          ["Chave Pix (e-mail)", checkout.pixKey],
                          ["Favorecida", checkout.pixName],
                        ].map(([k, v]) => (
                          <div key={k}>
                            <dt className="text-[0.6875rem] text-ink/50">{k}</dt>
                            <dd className="font-medium">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>

                    <div className="mt-4 flex items-center gap-3 rounded-2xl bg-gold/15 p-3.5 text-[0.8125rem] font-light text-ink/75">
                      <Badge className="shrink-0" />
                      {digital
                        ? "Assim que o Pix for confirmado, o e-book chega no e-mail informado."
                        : `${brl(checkout.shipping)} para todo o Brasil, já calculado no seu pedido.`}
                    </div>

                    <div className="mt-8 rounded-3xl bg-ink p-6 text-paper sm:flex sm:items-center sm:justify-between sm:gap-6">
                      <p className="text-lg font-semibold leading-snug">
                        Fez o pagamento? <span className="font-light text-paper/70">Envie o comprovante por e-mail para confirmar.</span>
                      </p>
                      <a
                        href={mailHref}
                        className="mt-5 flex shrink-0 items-center justify-center gap-2.5 rounded-full bg-paper px-6 py-3.5 text-sm font-semibold text-ink transition-transform hover:scale-[1.03] sm:mt-0"
                      >
                        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                          <rect x="3" y="5" width="18" height="14" rx="2" />
                          <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
                        </svg>
                        Enviar e-mail
                      </a>
                    </div>

                    <button type="button" onClick={() => setStep(1)} className="mt-6 text-sm font-light text-ink/55 underline-offset-4 hover:text-ink hover:underline">
                      ← Corrigir meus dados
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
