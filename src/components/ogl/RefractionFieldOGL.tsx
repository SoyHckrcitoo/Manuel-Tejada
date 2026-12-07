import { Mesh, Program, Renderer, Triangle } from 'ogl';
import React, { useEffect, useRef, useState } from 'react';
import { usePointerParallax } from '../../context/PointerParallaxContext';

interface RefractionFieldOGLProps {
  audioEnergyRef: React.MutableRefObject<number>;
  className?: string;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec2 uv;
  attribute vec2 position;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uEnergy;
  uniform vec2 uPointer;
  uniform vec2 uResolution;
  varying vec2 vUv;

  float waveBand(vec2 p, float freq, float speed, float phase) {
    return sin(p.x * freq + uTime * speed + phase) * cos(p.y * (freq * 0.45) - uTime * speed * 0.7);
  }

  void main() {
    vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
    vec2 st = (vUv - 0.5) * aspect;
    vec2 ptr = uPointer * aspect * 0.45;

    float d = length(st - ptr);
    float ripple = exp(-d * 3.4) * sin(d * 18.0 - uTime * 3.2) * (0.28 + uEnergy * 0.85);

    float f1 = waveBand(st + ripple * 0.14, 5.2, 0.85, 0.0);
    float f2 = waveBand(st.yx - ripple * 0.1, 7.6, -0.62, 1.4);
    float interference = (f1 * 0.55 + f2 * 0.45) + ripple * 0.7;

    // Sharp contour striations calibrated for deep obsidian + crimson light
    float ribbon = smoothstep(0.42, 0.92, abs(sin(interference * 4.4)));
    float fineLines = smoothstep(0.955, 0.995, abs(sin(interference * 14.0)));

    vec3 obsidian = vec3(0.024, 0.025, 0.032);
    vec3 slateWash = vec3(0.085, 0.098, 0.145) * (0.35 + 0.65 * (0.5 + 0.5 * f1));
    vec3 crimsonGlow = vec3(0.851, 0.169, 0.169) * (ribbon * (0.28 + uEnergy * 0.72));
    vec3 silverHairline = vec3(0.92, 0.92, 0.95) * (fineLines * (0.22 + uEnergy * 0.36));

    float vignette = smoothstep(1.15, 0.18, length(st));
    vec3 color = (obsidian + slateWash * 0.48 + crimsonGlow + silverHairline) * vignette;

    gl_FragColor = vec4(color, 1.0);
  }
`;

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|mesa/i.test(renderer)) {
        return true;
      }
    }
    const baseRenderer = String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|software/i.test(baseRenderer);
  } catch {
    return false;
  }
}

export function RefractionFieldOGL({
  audioEnergyRef,
  className = '',
}: RefractionFieldOGLProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { pointerRef } = usePointerParallax();
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: Renderer | null = null;
    try {
      renderer = new Renderer({
        dpr: Math.min(window.devicePixelRatio || 1, 1.75),
        alpha: false,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const gl = renderer.gl;
    if (!gl) {
      setFallbackActive(true);
      return;
    }

    const isSoftwareGl = detectSoftwareGl(gl);
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    gl.canvas.setAttribute('data-testid', 'refraction-ogl-canvas');
    gl.canvas.style.width = '100%';
    gl.canvas.style.height = '100%';
    gl.canvas.style.display = 'block';
    container.appendChild(gl.canvas);

    const geometry = new Triangle(gl);
    const program = new Program(gl, {
      vertex: VERTEX_SHADER,
      fragment: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0.18 },
        uPointer: { value: [0, 0] },
        uResolution: {
          value: [
            Math.max(1, container.clientWidth),
            Math.max(1, container.clientHeight),
          ],
        },
      },
    });
    const mesh = new Mesh(gl, { geometry, program });

    const resize = () => {
      if (!renderer || !container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setSize(w, h);
      program.uniforms.uResolution.value = [w, h];
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    let rafId = 0;
    let inView = true;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      if (!renderer) return;
      const elapsed = (nowMs - startMs) * 0.001;
      program.uniforms.uTime.value = prefersReduced || isSoftwareGl ? 1.45 : elapsed;
      program.uniforms.uEnergy.value = audioEnergyRef.current || 0.16;
      program.uniforms.uPointer.value = [
        pointerRef.current.x,
        pointerRef.current.y,
      ];
      renderer.render({ scene: mesh });
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              if (visible === inView) return;
              inView = visible;
              if (inView && !prefersReduced && !isSoftwareGl) {
                rafId = requestAnimationFrame(loop);
              }
            },
            { threshold: 0.05 },
          )
        : null;
    observer?.observe(container);

    const loop = (nowMs: number) => {
      drawFrame(nowMs);
      if (prefersReduced || isSoftwareGl || !inView) {
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    // Draw initial frame immediately; on software WebGL or reduced motion keep static single frame so CPU stays idle.
    drawFrame(performance.now());
    if (!prefersReduced && !isSoftwareGl) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Safe cleanup if context already lost
      }
      if (gl.canvas.parentNode === container) {
        container.removeChild(gl.canvas);
      }
    };
  }, [audioEnergyRef, pointerRef]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-[#060608] ${className}`}
    >
      {fallbackActive && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_45%,rgba(217,43,43,0.28),transparent_62%)]"
        />
      )}
    </div>
  );
}
