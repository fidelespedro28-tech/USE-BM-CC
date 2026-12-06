import { useEffect, useRef } from 'react';

interface WebNode {
  bx: number;
  by: number;
  bz: number;
  phase: number;
  isGold: boolean;
}

export function Hero3DBackground() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let cleanupFn: (() => void) | undefined;

    void (async () => {
      try {
        const THREE = await import('three');
        if (disposed || !container) return;

        const prefersReduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const hasFinePointer =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(pointer: fine)').matches;

        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || 680;
        const isMobile = width < 768;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x050507);

        const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
        camera.position.set(0, 0, isMobile ? 8.2 : 6.8);

        const renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height, false);
        renderer.domElement.className = 'hero__webgl-canvas';
        container.appendChild(renderer.domElement);

        const webGroup = new THREE.Group();
        scene.add(webGroup);

        // Construção da teia geométrica radial/tensa em 3D (anéis concêntricos + meridianos + diagonais)
        const rings = isMobile ? 5 : 7;
        const spokes = isMobile ? 14 : 20;
        const nodes: WebNode[] = [];
        const edges: [number, number][] = [];

        // Centro
        nodes.push({ bx: 0, by: 0, bz: 0.4, phase: 0, isGold: true });

        for (let r = 1; r <= rings; r += 1) {
          const radius = r * (isMobile ? 0.85 : 0.92);
          const zDepth = -r * 0.26;
          for (let s = 0; s < spokes; s += 1) {
            const angle = (s / spokes) * Math.PI * 2 + (r % 2 === 0 ? Math.PI / spokes : 0);
            const bx = Math.cos(angle) * radius * 1.28;
            const by = Math.sin(angle) * radius * 0.88;
            const bz = zDepth + Math.sin(angle * 3 + r) * 0.18;
            nodes.push({
              bx,
              by,
              bz,
              phase: r * 0.55 + s * 0.35,
              isGold: (r + s) % 3 === 0,
            });
          }
        }

        const idxAt = (r: number, s: number) => 1 + (r - 1) * spokes + ((s + spokes) % spokes);

        for (let r = 1; r <= rings; r += 1) {
          for (let s = 0; s < spokes; s += 1) {
            const curr = idxAt(r, s);
            // Fio circunferencial (anel tenso)
            edges.push([curr, idxAt(r, s + 1)]);
            // Fio radial ligando ao anel interno ou ao centro
            if (r === 1) {
              edges.push([0, curr]);
            } else {
              edges.push([curr, idxAt(r - 1, s)]);
              // Fio diagonal sutil para formar malha geométrica facetada
              if (s % 2 === 0) {
                edges.push([curr, idxAt(r - 1, s + 1)]);
              }
            }
          }
        }

        const linePositions = new Float32Array(edges.length * 2 * 3);
        const lineColors = new Float32Array(edges.length * 2 * 3);
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
        lineGeo.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));

        const lineMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.42,
        });
        const webLines = new THREE.LineSegments(lineGeo, lineMat);
        webGroup.add(webLines);

        // Nós luminosos nos cruzamentos da teia
        const nodePositions = new Float32Array(nodes.length * 3);
        const nodeColors = new Float32Array(nodes.length * 3);
        const nodeGeo = new THREE.BufferGeometry();
        nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
        nodeGeo.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3));

        const nodeMat = new THREE.PointsMaterial({
          size: isMobile ? 0.045 : 0.042,
          vertexColors: true,
          transparent: true,
          opacity: 0.78,
        });
        const webNodes = new THREE.Points(nodeGeo, nodeMat);
        webGroup.add(webNodes);

        const goldColor = new THREE.Color(0xd9b864);
        const whiteColor = new THREE.Color(0xe6e6ea);
        const currentCoords = new Float32Array(nodes.length * 3);

        const updateWeb = (t: number) => {
          for (let i = 0; i < nodes.length; i += 1) {
            const n = nodes[i];
            const waveZ = Math.sin(t * 0.75 + n.phase) * 0.22;
            const waveX = Math.cos(t * 0.45 + n.phase) * 0.04;
            const waveY = Math.sin(t * 0.45 + n.phase) * 0.04;

            const x = n.bx + waveX;
            const y = n.by + waveY;
            const z = n.bz + waveZ;

            currentCoords[i * 3] = x;
            currentCoords[i * 3 + 1] = y;
            currentCoords[i * 3 + 2] = z;

            nodePositions[i * 3] = x;
            nodePositions[i * 3 + 1] = y;
            nodePositions[i * 3 + 2] = z;

            const pulse = 0.55 + 0.45 * Math.sin(t * 1.1 + n.phase);
            const c = n.isGold ? goldColor : whiteColor;
            nodeColors[i * 3] = c.r * pulse;
            nodeColors[i * 3 + 1] = c.g * pulse;
            nodeColors[i * 3 + 2] = c.b * pulse;
          }

          for (let e = 0; e < edges.length; e += 1) {
            const [a, b] = edges[e];
            const base = e * 6;

            linePositions[base] = currentCoords[a * 3];
            linePositions[base + 1] = currentCoords[a * 3 + 1];
            linePositions[base + 2] = currentCoords[a * 3 + 2];
            linePositions[base + 3] = currentCoords[b * 3];
            linePositions[base + 4] = currentCoords[b * 3 + 1];
            linePositions[base + 5] = currentCoords[b * 3 + 2];

            const shimmer = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 0.9 - (nodes[a].phase + nodes[b].phase) * 0.5));
            const ca = nodes[a].isGold ? goldColor : whiteColor;
            const cb = nodes[b].isGold ? goldColor : whiteColor;

            lineColors[base] = ca.r * shimmer;
            lineColors[base + 1] = ca.g * shimmer;
            lineColors[base + 2] = ca.b * shimmer;
            lineColors[base + 3] = cb.r * shimmer;
            lineColors[base + 4] = cb.g * shimmer;
            lineColors[base + 5] = cb.b * shimmer;
          }

          lineGeo.attributes.position.needsUpdate = true;
          lineGeo.attributes.color.needsUpdate = true;
          nodeGeo.attributes.position.needsUpdate = true;
          nodeGeo.attributes.color.needsUpdate = true;
        };

        let targetRx = -0.14;
        let targetRy = 0.06;
        let isVisible = !document.hidden;

        const onPointerMove = (e: PointerEvent) => {
          if (!hasFinePointer || prefersReduced) return;
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          targetRy = 0.06 + nx * 0.22;
          targetRx = -0.14 - ny * 0.16;
        };

        webGroup.rotation.set(targetRx, targetRy, 0);
        updateWeb(0);
        renderer.render(scene, camera);

        const clock = new THREE.Clock();

        const animate = () => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(animate);
          if (!isVisible) return;

          const t = clock.getElapsedTime();
          updateWeb(t);

          webGroup.rotation.z = Math.sin(t * 0.18) * 0.04;
          if (hasFinePointer) {
            webGroup.rotation.x += (targetRx - webGroup.rotation.x) * 0.04;
            webGroup.rotation.y += (targetRy - webGroup.rotation.y) * 0.04;
          }

          renderer.render(scene, camera);
        };

        if (!prefersReduced) {
          rafId = window.requestAnimationFrame(animate);
        }

        const handleResize = () => {
          if (!container) return;
          const w = container.clientWidth || window.innerWidth;
          const h = container.clientHeight || 680;
          camera.aspect = w / Math.max(1, h);
          camera.position.z = w < 768 ? 8.2 : 6.8;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
          if (prefersReduced) renderer.render(scene, camera);
        };

        const resizeObs = new ResizeObserver(handleResize);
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

        cleanupFn = () => {
          if (rafId) window.cancelAnimationFrame(rafId);
          resizeObs.disconnect();
          intersectObs.disconnect();
          document.removeEventListener('visibilitychange', onVisibility);
          window.removeEventListener('pointermove', onPointerMove);
          lineGeo.dispose();
          lineMat.dispose();
          nodeGeo.dispose();
          nodeMat.dispose();
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        };
      } catch {
        // Fallback silencioso para o fundo obsidiana CSS caso WebGL falhe
      }
    })();

    return () => {
      disposed = true;
      cleanupFn?.();
    };
  }, []);

  return <div ref={containerRef} className="hero__3d-canvas" aria-hidden="true" />;
}
