import { useRef, type PointerEvent } from 'react';
import { ArrowDown } from 'lucide-react';

export function Hero({ whatsappUrl }: { whatsappUrl: string }) {
  const stageRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: PointerEvent<HTMLElement>) => {
    if (
      typeof window === 'undefined' ||
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !stageRef.current
    ) {
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;

    stageRef.current.style.setProperty('--rx', `${(-ny * 8).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--ry', `${(nx * 10).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty('--rx', '0deg');
    stageRef.current.style.setProperty('--ry', '0deg');
  };

  return (
    <section
      id="topo"
      className="hero"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="hero__watermark" aria-hidden="true">
        USE BM
      </div>
      <div className="hero__glow" aria-hidden="true" />

      <div className="hero__stack">
        <div ref={stageRef} className="hero__3d-stage">
          <div className="hero__3d-ring hero__3d-ring--outer" aria-hidden="true" />
          <div className="hero__3d-ring hero__3d-ring--inner" aria-hidden="true" />
          <img
            src="/logo-use-bm.jpg"
            alt="USE BM — Moda Masculina"
            className="hero__logo"
            width={120}
            height={120}
          />
        </div>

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
