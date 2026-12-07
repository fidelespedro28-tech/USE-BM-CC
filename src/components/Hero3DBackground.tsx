import { useEffect, useRef } from 'react';

interface MeshVertex {
  u: number;
  v: number;
  isGold: boolean;
}

interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  isGold: boolean;
  shimmer: number;
}

function buildPrismaticMesh(mobile: boolean) {
  const rings = mobile ? 12 : 16;
  const spokes = mobile ? 24 : 32;
  const vertices: MeshVertex[] = [];
  const edges: [number, number, boolean][] = [];

  for (let r = 0; r < rings; r += 1) {
    const u = (r + 1) / rings;
    for (let s = 0; s < spokes; s += 1) {
      const v = (s / spokes) * Math.PI * 2;
      vertices.push({
        u,
        v,
        isGold: (r + s) % 3 === 0,
      });
    }
  }

  const idxAt = (r: number, s: number) => r * spokes + ((s + spokes) % spokes);

  for (let r = 0; r < rings; r += 1) {
    for (let s = 0; s < spokes; s += 1) {
      const curr = idxAt(r, s);
      edges.push([curr, idxAt(r, s + 1), r % 2 === 0]);
      if (r < rings - 1) {
        edges.push([curr, idxAt(r + 1, s), s % 3 === 0]);
        if ((r + s) % 2 === 0) {
          edges.push([curr, idxAt(r + 1, s + 1), true]);
        }
      }
    }
  }

  return { vertices, edges };
}

export function Hero3DBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero__webgl-canvas';
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    container.appendChild(canvas);

    const reducedMotionMql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const finePointerMql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)') : null;

    let prefersReduced = reducedMotionMql?.matches ?? false;
    const hasFinePointer = finePointerMql?.matches ?? false;

    let width = Math.max(1, container.clientWidth || window.innerWidth);
    let height = Math.max(1, container.clientHeight || 680);
    let isMobile = width < 768;

    let mesh = buildPrismaticMesh(isMobile);
    let projected: ProjectedPoint[] = new Array(mesh.vertices.length);

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let inViewport = true;
    let disposed = false;
    let rafId = 0;
    let currentT = 0.8;

    const renderFrame = (t: number) => {
      currentT = t;
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseRadius = Math.hypot(width, height) * (isMobile ? 0.86 : 0.78);
      const focal = isMobile ? 620 : 780;

      smoothX += (pointerX - smoothX) * 0.05;
      smoothY += (pointerY - smoothY) * 0.05;

      const rotX = -0.5 + Math.sin(t * 0.22) * 0.07 - smoothY * 0.35;
      const rotY = Math.sin(t * 0.16) * 0.12 + smoothX * 0.45;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      const { vertices, edges } = mesh;

      for (let i = 0; i < vertices.length; i += 1) {
        const vert = vertices[i];
        const twist = vert.u * 0.7 + Math.sin(t * 0.34 + vert.u * 3.0) * 0.12;
        const angle = vert.v + twist;

        const radius = vert.u * baseRadius * (1 + 0.07 * Math.sin(vert.v * 3 + t * 0.48));
        const px = Math.cos(angle) * radius * 1.28;
        const py = Math.sin(angle) * radius * 1.06;
        const pz =
          Math.sin(vert.u * Math.PI * 1.45 - t * 0.52) * (isMobile ? 75 : 110) +
          Math.cos(vert.v * 3 + t * 0.38) * 34 -
          (1 - vert.u) * 70;

        const x1 = px * cosY - pz * sinY;
        const z1 = px * sinY + pz * cosY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = py * sinX + z1 * cosX;

        const zCam = z2 + focal + 360;
        const scale = focal / Math.max(260, zCam);

        projected[i] = {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          scale,
          isGold: vert.isGold,
          shimmer: 0.45 + 0.55 * Math.sin(t * 1.1 - vert.u * 4.0 + vert.v * 2),
        };
      }

      ctx.lineCap = 'round';
      for (let e = 0; e < edges.length; e += 1) {
        const [aIdx, bIdx, goldHint] = edges[e];
        const a = projected[aIdx];
        const b = projected[bIdx];

        const depthFactor = Math.max(0.2, Math.min(1, ((a.scale + b.scale) * 0.5 - 0.42) * 1.5));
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

      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        if (p.scale < 0.66) continue;
        const nodeAlpha = Math.min(0.92, (p.scale - 0.64) * 1.65 * p.shimmer);
        if (nodeAlpha <= 0.05) continue;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.isGold ? 1.85 : 1.35, 0, Math.PI * 2);
        ctx.fillStyle = p.isGold
          ? `rgba(235, 210, 140, ${nodeAlpha.toFixed(3)})`
          : `rgba(250, 250, 252, ${(nodeAlpha * 0.82).toFixed(3)})`;
        ctx.fill();
      }
    };

    const updateSize = () => {
      const nextWidth = Math.max(1, container.clientWidth || window.innerWidth);
      const nextHeight = Math.max(1, container.clientHeight || 680);
      const nextMobile = nextWidth < 768;

      width = nextWidth;
      height = nextHeight;

      if (nextMobile !== isMobile) {
        isMobile = nextMobile;
        mesh = buildPrismaticMesh(isMobile);
        projected = new Array(mesh.vertices.length);
      }

      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Re-desenha imediatamente após redimensionar para evitar quadro branco/piscada
      renderFrame(currentT);
    };

    updateSize();

    let lastNow = performance.now();
    const shouldRun = () => !disposed && !prefersReduced && inViewport && !document.hidden;

    const loop = (now: number) => {
      if (!shouldRun()) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) * 0.001));
      lastNow = now;
      renderFrame(currentT + dt);
      rafId = window.requestAnimationFrame(loop);
    };

    const syncAnimation = () => {
      if (shouldRun()) {
        if (!rafId) {
          lastNow = performance.now();
          rafId = window.requestAnimationFrame(loop);
        }
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    syncAnimation();

    const onPointerMove = (e: PointerEvent) => {
      if (!hasFinePointer || prefersReduced) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.42;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.3;
    };

    const resizeObs = new ResizeObserver(() => {
      updateSize();
    });
    resizeObs.observe(container);

    const intersectObs = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        syncAnimation();
      },
      { threshold: 0.01 }
    );
    intersectObs.observe(container);

    const onVisibility = () => {
      syncAnimation();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      if (prefersReduced) {
        renderFrame(0.8);
      }
      syncAnimation();
    };
    reducedMotionMql?.addEventListener('change', onReducedMotionChange);

    if (hasFinePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      intersectObs.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotionMql?.removeEventListener('change', onReducedMotionChange);
      window.removeEventListener('pointermove', onPointerMove);
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={containerRef} className="hero__3d-canvas" aria-hidden="true" />;
}
