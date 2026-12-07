import { useEffect, useRef } from 'react';

interface MeshVertex {
  u: number;
  v: number;
  ring: number;
  spoke: number;
  isGold: boolean;
}

interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
  isGold: boolean;
  shimmer: number;
}

export function Hero3DBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero__webgl-canvas';
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    container.appendChild(canvas);

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasFinePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || 680;
    let isMobile = width < 768;

    const updateSize = () => {
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || 680;
      isMobile = width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();

    // Malha paramétrica 3D inspirada no efeito Prismatic (teia curva geométrica)
    const rings = isMobile ? 11 : 16;
    const spokes = isMobile ? 22 : 30;
    const vertices: MeshVertex[] = [];
    const edges: [number, number, boolean][] = [];

    for (let r = 0; r < rings; r += 1) {
      const u = (r + 1) / rings;
      for (let s = 0; s < spokes; s += 1) {
        const v = (s / spokes) * Math.PI * 2;
        vertices.push({
          u,
          v,
          ring: r,
          spoke: s,
          isGold: (r + s) % 3 === 0,
        });
      }
    }

    const idxAt = (r: number, s: number) => r * spokes + ((s + spokes) % spokes);

    for (let r = 0; r < rings; r += 1) {
      for (let s = 0; s < spokes; s += 1) {
        const curr = idxAt(r, s);
        // Fio circunferencial curvo
        edges.push([curr, idxAt(r, s + 1), r % 2 === 0]);
        if (r < rings - 1) {
          // Fio radial com leve torção prismática
          edges.push([curr, idxAt(r + 1, s), s % 3 === 0]);
          if ((r + s) % 2 === 0) {
            edges.push([curr, idxAt(r + 1, s + 1), true]);
          }
        }
      }
    }

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let isVisible = !document.hidden;
    let disposed = false;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || prefersReduced) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.42;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.3;
    };

    const projected: ProjectedPoint[] = new Array(vertices.length);

    const renderFrame = (t: number) => {
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseRadius = Math.hypot(width, height) * (isMobile ? 0.68 : 0.62);
      const focal = isMobile ? 560 : 720;

      smoothX += (pointerX - smoothX) * 0.05;
      smoothY += (pointerY - smoothY) * 0.05;

      const rotX = -0.52 + Math.sin(t * 0.22) * 0.08 - smoothY * 0.4;
      const rotY = Math.sin(t * 0.16) * 0.14 + smoothX * 0.5;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      for (let i = 0; i < vertices.length; i += 1) {
        const vert = vertices[i];
        const twist = vert.u * 0.72 + Math.sin(t * 0.35 + vert.u * 3.1) * 0.14;
        const angle = vert.v + twist;

        // Forma prismática fluida com profundidade curva
        const radius = vert.u * baseRadius * (1 + 0.08 * Math.sin(vert.v * 3 + t * 0.5));
        const px = Math.cos(angle) * radius * 1.24;
        const py = Math.sin(angle) * radius * 0.92;
        const pz =
          Math.sin(vert.u * Math.PI * 1.5 - t * 0.55) * (isMobile ? 95 : 135) +
          Math.cos(vert.v * 3 + t * 0.4) * 42 -
          (1 - vert.u) * 85;

        // Rotação Y depois X
        const x1 = px * cosY - pz * sinY;
        const z1 = px * sinY + pz * cosY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = py * sinX + z1 * cosX;

        const zCam = z2 + focal + 120;
        const scale = focal / Math.max(120, zCam);

        projected[i] = {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          z: z2,
          scale,
          isGold: vert.isGold,
          shimmer: 0.45 + 0.55 * Math.sin(t * 1.15 - vert.u * 4.2 + vert.v * 2),
        };
      }

      // Desenha fios da teia prismática
      ctx.lineCap = 'round';
      for (let e = 0; e < edges.length; e += 1) {
        const [aIdx, bIdx, goldHint] = edges[e];
        const a = projected[aIdx];
        const b = projected[bIdx];

        const depthFactor = Math.max(0.18, Math.min(1, ((a.scale + b.scale) * 0.5 - 0.5) * 1.45));
        const light = (a.shimmer + b.shimmer) * 0.5;
        const alpha = depthFactor * (0.24 + light * 0.44);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineWidth = Math.max(0.75, depthFactor * 1.45);
        ctx.strokeStyle = goldHint
          ? `rgba(226, 188, 102, ${Math.min(0.88, alpha).toFixed(3)})`
          : `rgba(246, 246, 250, ${Math.min(0.72, alpha * 0.82).toFixed(3)})`;
        ctx.stroke();
      }

      // Desenha nós luminosos sutis nos cruzamentos frontais
      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        if (p.scale < 0.74) continue;
        const nodeAlpha = Math.min(0.92, (p.scale - 0.72) * 1.65 * p.shimmer);
        if (nodeAlpha <= 0.05) continue;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.isGold ? 1.85 : 1.35, 0, Math.PI * 2);
        ctx.fillStyle = p.isGold
          ? `rgba(235, 210, 140, ${nodeAlpha.toFixed(3)})`
          : `rgba(250, 250, 252, ${(nodeAlpha * 0.82).toFixed(3)})`;
        ctx.fill();
      }
    };

    // Primeiro quadro estático imediato (garante visualização mesmo em reduced motion)
    renderFrame(0.8);

    const startTime = performance.now();
    const loop = (now: number) => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(loop);
      if (!isVisible) return;
      const elapsed = (now - startTime) * 0.001;
      renderFrame(0.8 + elapsed);
    };

    if (!prefersReduced) {
      rafId = window.requestAnimationFrame(loop);
    }

    const resizeObs = new ResizeObserver(() => {
      updateSize();
      if (prefersReduced) renderFrame(0.8);
    });
    resizeObs.observe(container);

    const intersectObs = new IntersectionObserver(
      (entries) => {
        isVisible = (entries[0]?.isIntersecting ?? true) && !document.hidden;
      },
      { threshold: 0.05 }
    );
    intersectObs.observe(container);

    const onVisibility = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (hasFinePointer && !prefersReduced) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      intersectObs.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={containerRef} className="hero__3d-canvas" aria-hidden="true" />;
}
