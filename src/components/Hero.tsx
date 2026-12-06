import { ArrowDown } from 'lucide-react';

export function Hero({ whatsappUrl }: { whatsappUrl: string }) {
  return (
    <section id="topo" className="hero">
      <div className="hero__watermark" aria-hidden="true">
        USE BM
      </div>
      <div className="hero__glow" aria-hidden="true" />

      <div className="hero__stack">
        <img
          src="/logo-use-bm.jpg"
          alt="USE BM — Moda Masculina"
          className="hero__logo"
          width={112}
          height={112}
        />

        <p className="hero__eyebrow">BM | Moda Masculina · Varejo</p>

        <h1 className="hero__title">
          Vestindo de acordo com <span>seu estilo.</span>
        </h1>

        <p className="hero__sub">
          Tocantinópolis - TO · Enviamos para todo o Brasil.
        </p>

        <div className="hero__actions">
          <a href="#catalogo" className="btn-brand">
            <span>Explorar catálogo</span>
            <ArrowDown size={18} />
          </a>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost"
          >
            Compre aqui pelo WhatsApp
          </a>
        </div>

        <p className="hero__micro">
          Atendimento direto com a loja para confirmar peças, frete e envio.
        </p>
      </div>
    </section>
  );
}
