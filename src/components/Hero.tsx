import { useRef, type PointerEvent } from 'react';
import { ArrowDown } from 'lucide-react';
import { Hero3DBackground } from './Hero3DBackground';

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

    stageRef.current.style.setProperty('--rx', `${(-ny * 6).toFixed(2)}deg`);
    stageRef.current.style.setProperty('--ry', `${(nx * 8).toFixed(2)}deg`);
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
      <Hero3DBackground />
      <div className="hero__contrast-veil" aria-hidden="true" />

      <div className="hero__stack">
        <div ref={stageRef} className="hero__3d-stage">
          <img
            src="/logo-use-bm.jpg"
            alt="USE BM — Moda Masculina"
            className="hero__logo"
            width={164}
            height={164}
          />
        </div>

        <p className="hero__eyebrow">USE BM · Moda Masculina · Varejo</p>

        <h1 className="hero__title">
          Catálogo oficial <span>de peças.</span>
        </h1>

        <p className="hero__sub">
          Tocantinópolis - TO · Enviamos para todo o Brasil.
        </p>

        <div className="hero__actions">
          <a href="#catalogo" className="btn-brand">
            <span>Ver catálogo</span>
            <ArrowDown size={17} />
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
      </div>
    </section>
  );
}
