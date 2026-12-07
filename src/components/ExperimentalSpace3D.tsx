import { ChevronDown, ChevronUp, Disc3 } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { useSmoothScroll } from '../context/SmoothScrollContext';
import { MOTION_DURATION, MOTION_EASE } from '../shared/motionSystem';
import { computeNormalizedElementProgress } from '../shared/releaseLogic';
import {
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
  WAVE_FIELD_FRAGMENT_SHADER,
  WAVE_FIELD_VERTEX_SHADER,
} from '../three/shaders';
import { EqualizerBars, SegmentedControl } from './ui/MotionPrimitives';

type SculptureMode = 'monolith' | 'fluid' | 'lattice' | 'chamber';
type CameraPreset = 'orbital' | 'close' | 'zenith' | 'horizon';

const _vec3 = new THREE.Vector3();
const _targetVec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export default function ExperimentalSpace3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { audioEnergyRef, isPlaying, currentItem } = useAudioPlayer();
  const { subscribeScroll, capability } = useSmoothScroll();

  const [mode, setMode] = useState<SculptureMode>('monolith');
  const [preset, setPreset] = useState<CameraPreset>('orbital');
  const [expansion, setExpansion] = useState(0.28);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [pulseCount, setPulseCount] = useState(0);

  const prefersReduced = Boolean(useReducedMotion());
  const modeRef = useRef<SculptureMode>(mode);
  const presetRef = useRef<CameraPreset>(preset);
  const expansionRef = useRef<number>(expansion);
  const manualTransitionRef = useRef<boolean>(false);
  const userOrbitedRef = useRef<boolean>(false);
  const pulseBoostRef = useRef<number>(0);
  const scrollModRef = useRef<number>(0);
  const scrollProgressRef = useRef<number>(0.5);
  const parallaxMultRef = useRef<number>(capability.parallaxMultiplier);
  const allowPointerRef = useRef<boolean>(capability.allowPointerTilt);

  useEffect(() => {
    parallaxMultRef.current = capability.parallaxMultiplier;
    allowPointerRef.current = capability.allowPointerTilt;
  }, [capability.parallaxMultiplier, capability.allowPointerTilt]);

  useEffect(() => {
    if (modeRef.current !== mode) {
      pulseBoostRef.current = Math.max(pulseBoostRef.current, 0.55);
    }
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    presetRef.current = preset;
    manualTransitionRef.current = true;
    userOrbitedRef.current = false;
  }, [preset]);

  useEffect(() => {
    expansionRef.current = expansion;
  }, [expansion]);

  // Lenis-synchronized scroll elevation & orbital camera progress
  useEffect(() => {
    return subscribeScroll(() => {
      const el = mountRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
      scrollModRef.current = Math.max(-1, Math.min(1, centerNorm));
      scrollProgressRef.current = computeNormalizedElementProgress(
        rect.top,
        rect.height,
        vh,
      );
    });
  }, [subscribeScroll]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setControlsCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 580;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060607);
    scene.fog = new THREE.FogExp2(0x060607, 0.044);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 2.35, 7.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.minDistance = 4.0;
    controls.maxDistance = 13.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.target.set(0, 1.25, 0);

    controls.addEventListener('start', () => {
      manualTransitionRef.current = false;
      userOrbitedRef.current = true;
    });

    // Studio lighting rig
    const hemi = new THREE.HemisphereLight(0x8e9fbc, 0x161418, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffeed8, 1.9);
    keyLight.position.set(5, 8.5, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd92b2b, 3.8, 20, 1.5);
    rimLight.position.set(-4.2, 3.4, -3.6);
    scene.add(rimLight);

    const accentSpot = new THREE.PointLight(0xdbeafe, 2.2, 16, 1.5);
    accentSpot.position.set(4.0, 4.0, -4.0);
    scene.add(accentSpot);

    // Procedural brushed titanium bump texture
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 256;
    bumpCanvas.height = 256;
    const bCtx = bumpCanvas.getContext('2d');
    if (bCtx) {
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 2) {
        const v = 110 + Math.floor(Math.sin(y * 0.35) * 28);
        bCtx.fillStyle = `rgb(${v},${v},${v})`;
        bCtx.fillRect(0, y, 256, 1);
      }
    }
    const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
    bumpTexture.wrapS = THREE.RepeatWrapping;
    bumpTexture.wrapT = THREE.RepeatWrapping;
    bumpTexture.repeat.set(4, 2);

    // Acoustic Stage Floor + Polar Harmonic Grid
    const floorGeo = new THREE.CircleGeometry(15, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0d,
      roughness: 0.78,
      metalness: 0.2,
      bumpMap: bumpTexture,
      bumpScale: 0.02,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = !isSoftwareGl;
    scene.add(floorMesh);

    const polarGrid = new THREE.PolarGridHelper(9.5, 12, 6, 64, 0x2c2c34, 0x18181f);
    polarGrid.position.y = 0.022;
    scene.add(polarGrid);

    const shadowDiscGeo = new THREE.CircleGeometry(2.3, 48);
    const shadowDiscMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    scene.add(shadowDisc);

    // Shader-driven Phase Wave Horizon Plane (prominent in 'fluid' & 'chamber')
    const wavePlaneGeo = new THREE.PlaneGeometry(18, 18, 64, 64);
    wavePlaneGeo.rotateX(-Math.PI / 2);
    const waveUniforms = {
      uTime: { value: 0 },
      uEnergy: { value: 0.2 },
      uDispersion: { value: 0.28 },
      uScroll: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uModeWeight: { value: 0.25 },
    };
    const wavePlaneMat = new THREE.ShaderMaterial({
      uniforms: waveUniforms,
      vertexShader: WAVE_FIELD_VERTEX_SHADER,
      fragmentShader: WAVE_FIELD_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wavePlane = new THREE.Mesh(wavePlaneGeo, wavePlaneMat);
    wavePlane.position.y = 0.08;
    scene.add(wavePlane);

    // Composite Harmonic Sculpture Group
    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    const darkBasaltMat = new THREE.MeshStandardMaterial({
      color: 0x15151a,
      roughness: 0.85,
      metalness: 0.14,
      bumpMap: bumpTexture,
      bumpScale: 0.03,
    });
    const brushedTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: 0xbac0ca,
      roughness: 0.2,
      metalness: 0.92,
      anisotropy: 0.8,
      clearcoat: 0.45,
    });
    const crimsonAccentMat = new THREE.MeshStandardMaterial({
      color: 0xd92b2b,
      emissive: 0x8f1515,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.6,
    });
    const glassCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1a22,
      roughness: 0.1,
      metalness: 0.15,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1,
      ior: 1.65,
      thickness: 1.2,
      clearcoat: 1.0,
    });

    // 1. Stepped octagonal plinth base
    const octShape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = 1.65;
      if (i === 0) octShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else octShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    octShape.closePath();
    const plinthGeo = new THREE.ExtrudeGeometry(octShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    plinthGeo.rotateX(-Math.PI / 2);
    const plinthMesh = new THREE.Mesh(plinthGeo, darkBasaltMat);
    plinthMesh.castShadow = !isSoftwareGl;
    plinthMesh.receiveShadow = !isSoftwareGl;
    sculptureGroup.add(plinthMesh);

    // 2. Plinth metallic collar ring
    const collarGeo = new THREE.TorusGeometry(1.25, 0.045, 16, 48);
    const collarMesh = new THREE.Mesh(collarGeo, brushedTitaniumMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 0.26;
    sculptureGroup.add(collarMesh);

    // 3. Fluted acoustic spindle core
    const lathePts = [
      new THREE.Vector2(0.0, 0.28),
      new THREE.Vector2(0.45, 0.34),
      new THREE.Vector2(0.28, 0.85),
      new THREE.Vector2(0.56, 1.35),
      new THREE.Vector2(0.22, 1.85),
      new THREE.Vector2(0.38, 2.2),
      new THREE.Vector2(0.0, 2.45),
    ];
    const spindleGeo = new THREE.LatheGeometry(lathePts, 32);
    const spindleMesh = new THREE.Mesh(spindleGeo, brushedTitaniumMat);
    spindleMesh.castShadow = !isSoftwareGl;
    sculptureGroup.add(spindleMesh);

    // 4. Ferrofluid Harmonic Membrane Core (GLSL displaced)
    const membraneGeo = new THREE.IcosahedronGeometry(0.82, 4);
    const membraneMat = new THREE.MeshPhysicalMaterial({
      color: 0x20222a,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.85,
    });
    membraneMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uEnergy = { value: 0.2 };
      shader.uniforms.uFluidScale = { value: 1.0 };
      membraneMat.userData.shader = shader;
      shader.vertexShader =
        'uniform float uTime;\nuniform float uEnergy;\nuniform float uFluidScale;\n' +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float wave = sin(position.x * 4.8 + uTime * 2.3) * cos(position.y * 4.5 - uTime * 1.8) * sin(position.z * 4.2 + uTime);
        transformed += normal * wave * (0.09 + uEnergy * 0.28) * uFluidScale;
        `,
      );
    };
    const membraneMesh = new THREE.Mesh(membraneGeo, membraneMat);
    membraneMesh.position.y = 1.48;
    membraneMesh.castShadow = !isSoftwareGl;
    sculptureGroup.add(membraneMesh);

    // 5. Outer optical glass resonator shell
    const shellGeo = new THREE.OctahedronGeometry(1.16, 1);
    const shellMesh = new THREE.Mesh(shellGeo, glassCoreMat);
    shellMesh.position.y = 1.48;
    shellMesh.renderOrder = 2;
    sculptureGroup.add(shellMesh);

    // 6 & 7. Counter-rotating gimbal rings
    const outerGimbalGeo = new THREE.TorusGeometry(1.56, 0.034, 16, 64);
    const outerGimbal = new THREE.Mesh(outerGimbalGeo, brushedTitaniumMat);
    outerGimbal.position.y = 1.48;
    sculptureGroup.add(outerGimbal);

    const innerGimbalGeo = new THREE.TorusGeometry(1.26, 0.024, 14, 64);
    const innerGimbal = new THREE.Mesh(innerGimbalGeo, crimsonAccentMat);
    innerGimbal.position.y = 1.48;
    sculptureGroup.add(innerGimbal);

    // 8. Acoustic orbital conduit
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 32; i++) {
      const t = (i / 32) * Math.PI * 2;
      curvePts.push(
        new THREE.Vector3(
          Math.cos(t) * 1.92,
          1.48 + Math.sin(t * 3) * 0.3,
          Math.sin(t) * 1.92,
        ),
      );
    }
    const conduitCurve = new THREE.CatmullRomCurve3(curvePts, true);
    const conduitGeo = new THREE.TubeGeometry(conduitCurve, 64, 0.02, 8, true);
    const conduitMesh = new THREE.Mesh(conduitGeo, brushedTitaniumMat);
    sculptureGroup.add(conduitMesh);

    // 9. Brutalist Chamber Perimeter Monoliths (featured in 'chamber' & subtle outer frame)
    const pillarGeo = new THREE.BoxGeometry(0.42, 3.6, 0.42);
    const pillarCount = 8;
    const pillars = new THREE.InstancedMesh(pillarGeo, darkBasaltMat, pillarCount);
    pillars.frustumCulled = false;
    scene.add(pillars);

    // 10. Instanced Resonance Needles / Frequency Lattice
    const isNarrow = width < 768;
    const needleCount = isSoftwareGl || isNarrow ? 96 : 192;
    const needleGeo = new THREE.BoxGeometry(0.032, 0.45, 0.032);
    const needleMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce4,
      roughness: 0.32,
      metalness: 0.86,
    });
    const needles = new THREE.InstancedMesh(needleGeo, needleMat, needleCount);
    needles.frustumCulled = false;
    for (let i = 0; i < needleCount; i++) {
      _color.setHex(i % 8 === 0 ? 0xd92b2b : 0xa4a9b6);
      needles.setColorAt(i, _color);
    }
    if (needles.instanceColor) needles.instanceColor.needsUpdate = true;
    scene.add(needles);

    // 11. Custom Shader Particle Cloud
    const particleCount = isSoftwareGl || isNarrow ? 240 : 520;
    const particleGeo = new THREE.BufferGeometry();
    const pPositions = new Float32Array(particleCount * 3);
    const pPhases = new Float32Array(particleCount);
    const pSizes = new Float32Array(particleCount);
    const pAccents = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const theta = (i / particleCount) * Math.PI * 2 * 5.0;
      const radius = 2.0 + ((i * 7919) % 100) / 22.0;
      pPositions[i * 3] = Math.cos(theta) * radius;
      pPositions[i * 3 + 1] = 0.45 + (((i * 3571) % 100) / 100) * 3.1;
      pPositions[i * 3 + 2] = Math.sin(theta) * radius;
      pPhases[i] = ((i * 104729) % 100) / 100;
      pSizes[i] = 2.2 + ((i * 2971) % 10) * 0.28;
      pAccents[i] = i % 6 === 0 ? 1.0 : 0.0;
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhases, 1));
    particleGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizes, 1));
    particleGeo.setAttribute('aAccent', new THREE.BufferAttribute(pAccents, 1));

    const particleUniforms = {
      uTime: { value: 0 },
      uEnergy: { value: 0.2 },
      uDispersion: { value: 0.28 },
      uScroll: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uPointer: { value: new THREE.Vector2(0, 0) },
    };
    const particleMat = new THREE.ShaderMaterial({
      uniforms: particleUniforms,
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Invisible raycast proxy sphere for interactive click/tap impulse
    const proxyGeo = new THREE.SphereGeometry(1.9, 16, 16);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
    proxyMesh.position.y = 1.48;
    proxyMesh.layers.set(1);
    scene.add(proxyMesh);

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    const targetPointer = new THREE.Vector2();

    const onPointerMove = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      targetPointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      targetPointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(proxyMesh, false);
      if (hits.length > 0) {
        pulseBoostRef.current = 1.0;
        setPulseCount((c) => c + 1);
      }
    };

    const onPointerLeave = () => {
      targetPointer.set(0, 0);
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;
    let frameId = 0;
    let smoothedExpansion = expansionRef.current;
    let smoothedEnergy = 0;
    let smoothedScroll = 0;
    let smoothedWaveWeight = 0.25;

    const getCameraPresetTarget = (p: CameraPreset) => {
      if (p === 'close') return { x: 2.4, y: 1.55, z: 4.3 };
      if (p === 'zenith') return { x: 0.0, y: 6.6, z: 3.3 };
      if (p === 'horizon') return { x: -3.8, y: 0.85, z: 6.4 };
      return { x: 0.0, y: 2.35, z: 7.8 };
    };

    const updateScene = (delta: number, elapsed: number) => {
      const activeMode = modeRef.current;
      const pMult = prefersReducedMotion ? 0 : parallaxMultRef.current;
      const pTiltEnabled = !prefersReducedMotion && allowPointerRef.current;

      const energy = Math.min(
        1,
        audioEnergyRef.current + pulseBoostRef.current * 0.8,
      );
      pulseBoostRef.current = THREE.MathUtils.damp(
        pulseBoostRef.current,
        0,
        3.2,
        delta,
      );
      smoothedEnergy = THREE.MathUtils.damp(smoothedEnergy, energy, 8, delta);
      smoothedExpansion = THREE.MathUtils.damp(
        smoothedExpansion,
        expansionRef.current,
        6,
        delta,
      );
      smoothedScroll = THREE.MathUtils.damp(
        smoothedScroll,
        scrollModRef.current,
        5,
        delta,
      );

      waveUniforms.uPointer.value.x = THREE.MathUtils.damp(
        waveUniforms.uPointer.value.x,
        pTiltEnabled ? targetPointer.x : 0,
        6,
        delta,
      );
      waveUniforms.uPointer.value.y = THREE.MathUtils.damp(
        waveUniforms.uPointer.value.y,
        pTiltEnabled ? targetPointer.y : 0,
        6,
        delta,
      );

      const targetWaveWeight =
        activeMode === 'fluid'
          ? 0.95
          : activeMode === 'chamber'
            ? 0.65
            : activeMode === 'lattice'
              ? 0.2
              : 0.35;
      smoothedWaveWeight = THREE.MathUtils.damp(
        smoothedWaveWeight,
        targetWaveWeight,
        5,
        delta,
      );

      const effectiveScroll = smoothedScroll * pMult;
      waveUniforms.uTime.value = elapsed;
      waveUniforms.uEnergy.value = smoothedEnergy;
      waveUniforms.uDispersion.value = smoothedExpansion;
      waveUniforms.uScroll.value = effectiveScroll;
      waveUniforms.uModeWeight.value = smoothedWaveWeight;

      particleUniforms.uTime.value = elapsed;
      particleUniforms.uEnergy.value = smoothedEnergy;
      particleUniforms.uDispersion.value = smoothedExpansion;
      particleUniforms.uScroll.value = effectiveScroll;
      particleUniforms.uPointer.value.copy(waveUniforms.uPointer.value);

      if (membraneMat.userData.shader) {
        membraneMat.userData.shader.uniforms.uTime.value = elapsed;
        membraneMat.userData.shader.uniforms.uEnergy.value = smoothedEnergy;
        membraneMat.userData.shader.uniforms.uFluidScale.value =
          activeMode === 'fluid' ? 1.65 : activeMode === 'chamber' ? 0.95 : 1.0;
      }

      const spread = 1 + smoothedExpansion * 0.6 + smoothedEnergy * 0.18;
      const ptrX = waveUniforms.uPointer.value.x;
      const ptrY = waveUniforms.uPointer.value.y;

      // Layered 3D depth parallax across nested sculptural rings & background pillars
      sculptureGroup.position.y = effectiveScroll * -0.18 + ptrY * 0.08;
      sculptureGroup.position.x = THREE.MathUtils.damp(
        sculptureGroup.position.x,
        pTiltEnabled ? ptrX * 0.14 : 0,
        5,
        delta,
      );
      sculptureGroup.rotation.x = THREE.MathUtils.damp(
        sculptureGroup.rotation.x,
        pTiltEnabled ? -ptrY * 0.09 : 0,
        5,
        delta,
      );
      sculptureGroup.rotation.y = THREE.MathUtils.damp(
        sculptureGroup.rotation.y,
        pTiltEnabled ? ptrX * 0.16 : 0,
        5,
        delta,
      );

      outerGimbal.position.y = 1.48 + effectiveScroll * -0.18;
      outerGimbal.rotation.x = elapsed * 0.28 + ptrY * 0.34;
      outerGimbal.rotation.y = elapsed * 0.42 + ptrX * 0.34;
      outerGimbal.scale.setScalar(
        activeMode === 'fluid' ? spread * 1.15 : spread,
      );

      innerGimbal.position.y = 1.48 + effectiveScroll * -0.34 + ptrY * 0.1;
      innerGimbal.rotation.x = -ptrY * 0.22;
      innerGimbal.rotation.y = -elapsed * 0.62 - ptrX * 0.24;
      innerGimbal.rotation.z = elapsed * 0.35;
      innerGimbal.scale.setScalar(0.95 + smoothedExpansion * 0.35);

      shellMesh.position.y = 1.48 + effectiveScroll * -0.12;
      shellMesh.rotation.y = -elapsed * 0.2 + ptrX * 0.18;
      shellMesh.rotation.x = Math.sin(elapsed * 0.3) * 0.25 - ptrY * 0.18;
      shellMesh.scale.setScalar(1 + smoothedExpansion * 0.45);
      shellMesh.visible = activeMode !== 'lattice' && activeMode !== 'fluid';

      membraneMesh.rotation.y = elapsed * 0.12 + ptrX * 0.2;
      membraneMesh.scale.setScalar(
        activeMode === 'fluid'
          ? 1.28 + smoothedEnergy * 0.2
          : 1.0 + smoothedEnergy * 0.12,
      );

      conduitMesh.position.y = effectiveScroll * -0.24;
      conduitMesh.rotation.y = elapsed * 0.18 + ptrX * 0.1;
      conduitMesh.rotation.x = -ptrY * 0.08;
      conduitMesh.scale.setScalar(1 + smoothedExpansion * 0.3);

      spindleMesh.rotation.y = elapsed * 0.15 + ptrX * 0.12;
      crimsonAccentMat.emissiveIntensity = 0.8 + smoothedEnergy * 2.0;
      rimLight.intensity = 3.2 + smoothedEnergy * 4.8;
      rimLight.position.x = -4.2 + ptrX * 2.1;
      rimLight.position.y = 3.4 + ptrY * 0.9;
      accentSpot.position.x = 4.0 - ptrX * 1.8;
      accentSpot.position.y = 4.0 + ptrY * 1.4;

      // Architectural Chamber Monolith Pillars (background parallax counter-shift)
      const pillarScaleY = activeMode === 'chamber' ? 1.0 : activeMode === 'lattice' ? 0.45 : 0.001;
      const pillarRadius = activeMode === 'chamber' ? 4.4 + smoothedExpansion * 1.1 : 5.4;
      for (let i = 0; i < pillarCount; i++) {
        const angle = (i / pillarCount) * Math.PI * 2 + elapsed * 0.04;
        const hMod = 0.8 + Math.sin(angle * 2 + elapsed * 0.8) * 0.2 + smoothedEnergy * 0.3;
        _dummy.position.set(
          Math.cos(angle) * pillarRadius - ptrX * 0.22,
          1.8 * pillarScaleY * hMod + effectiveScroll * 0.14 - ptrY * 0.12,
          Math.sin(angle) * pillarRadius,
        );
        _dummy.rotation.set(0, -angle, 0);
        _dummy.scale.set(1, Math.max(0.001, pillarScaleY * hMod), 1);
        _dummy.updateMatrix();
        pillars.setMatrixAt(i, _dummy.matrix);
      }
      pillars.instanceMatrix.needsUpdate = true;

      // Radial resonance needles / lattice bars
      for (let i = 0; i < needleCount; i++) {
        const angle = (i / needleCount) * Math.PI * 2;
        const ring =
          activeMode === 'lattice'
            ? i % 3 === 0
              ? 2.2
              : i % 3 === 1
                ? 3.1
                : 4.0
            : i % 2 === 0
              ? 2.85
              : 3.75;
        const radius = ring + smoothedExpansion * 1.1;
        const harmonic =
          activeMode === 'fluid'
            ? Math.sin(angle * 3 + elapsed * 2.2)
            : activeMode === 'lattice'
              ? Math.cos(angle * 12 - elapsed * 1.9)
              : activeMode === 'chamber'
                ? Math.sin(angle * 8 - elapsed * 1.6)
                : Math.sin(angle * 4 + elapsed * 1.5);
        const hScale =
          0.35 +
          Math.abs(harmonic) * (0.65 + smoothedEnergy * 2.1) +
          smoothedExpansion * 0.45;

        const yPos =
          activeMode === 'lattice'
            ? 1.15 + harmonic * (0.55 + smoothedExpansion * 0.4)
            : 0.22 * hScale + 0.03;

        _dummy.position.set(
          Math.cos(angle) * radius,
          yPos,
          Math.sin(angle) * radius,
        );
        _dummy.rotation.set(0, -angle, harmonic * 0.16 * smoothedExpansion);
        _dummy.scale.set(1, hScale, 1);
        _dummy.updateMatrix();
        needles.setMatrixAt(i, _dummy.matrix);
      }
      needles.instanceMatrix.needsUpdate = true;

      if (manualTransitionRef.current) {
        const tgt = getCameraPresetTarget(presetRef.current);
        _targetVec3.set(tgt.x, tgt.y, tgt.z);
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetVec3.x,
          4.5,
          delta,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetVec3.y,
          4.5,
          delta,
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetVec3.z,
          4.5,
          delta,
        );
        _vec3.copy(camera.position).sub(_targetVec3);
        if (_vec3.lengthSq() < 0.002) {
          manualTransitionRef.current = false;
        }
      } else if (!userOrbitedRef.current && !prefersReducedMotion) {
        const baseTgt = getCameraPresetTarget(presetRef.current);
        const scrollShift = (scrollProgressRef.current - 0.5) * pMult;
        const ptrX = pTiltEnabled ? waveUniforms.uPointer.value.x * 0.55 : 0;
        const ptrY = pTiltEnabled ? waveUniforms.uPointer.value.y * 0.35 : 0;
        const arcX = baseTgt.x + Math.sin(scrollShift * 0.9) * 1.55 + ptrX;
        const arcY = Math.max(0.75, baseTgt.y + scrollShift * 1.05 + ptrY);
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          arcX,
          3.2,
          delta,
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          arcY,
          3.2,
          delta,
        );

        const targetFov = 46 - Math.abs(scrollShift) * 2.4;
        if (Math.abs(camera.fov - targetFov) > 0.02) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4, delta);
          camera.updateProjectionMatrix();
        }
      }

      controls.update();
    };

    const afterDrawDelay = 240;
    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, afterDrawDelay);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 10);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, afterDrawDelay);
        }
      };
      frameId = window.setTimeout(poll, 10);
    }

    const initRect = container.getBoundingClientRect();
    let inView =
      initRect.top < (window.innerHeight || 900) && initRect.bottom > 0;
    const tick = () => {
      if (!inView && !manualTransitionRef.current) {
        return;
      }
      const nowMs = performance.now();
      const delta = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      updateScene(delta, elapsed);
      renderer.render(scene, camera);

      if (prefersReducedMotion && !manualTransitionRef.current) {
        return;
      }
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((e) => e.isIntersecting);
              if (visible === inView) return;
              inView = visible;
              if (inView && !prefersReducedMotion) {
                cancelAnimationFrame(frameId);
                clearTimeout(frameId);
                lastTimeMs = performance.now();
                tick();
              }
            },
            { threshold: 0.02 },
          )
        : null;
    visibilityObserver?.observe(container);

    // Draw initial frame immediately so first paint is ready, then continue only if visible
    updateScene(0.016, 0.5);
    renderer.render(scene, camera);
    if (inView && !prefersReducedMotion) {
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 580;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (prefersReducedMotion || !inView) {
        renderer.render(scene, camera);
      }
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      visibilityObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      shadowDiscGeo.dispose();
      shadowDiscMat.dispose();
      wavePlaneGeo.dispose();
      wavePlaneMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      plinthGeo.dispose();
      collarGeo.dispose();
      spindleGeo.dispose();
      membraneGeo.dispose();
      shellGeo.dispose();
      outerGimbalGeo.dispose();
      innerGimbalGeo.dispose();
      conduitGeo.dispose();
      pillarGeo.dispose();
      needleGeo.dispose();
      proxyGeo.dispose();
      darkBasaltMat.dispose();
      brushedTitaniumMat.dispose();
      crimsonAccentMat.dispose();
      glassCoreMat.dispose();
      membraneMat.dispose();
      needleMat.dispose();
      proxyMat.dispose();
      bumpTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [audioEnergyRef]);

  return (
    <div
      className="relative w-full h-[540px] sm:h-[640px] border border-white/10 bg-[#060607] overflow-hidden"
      data-testid="threejs-space"
      data-mode={mode}
      data-preset={preset}
      data-pulses={pulseCount}
    >
      {/* Dedicated WebGL Mount */}
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive Three.js Spatial Environment"
      />

      {webglFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0A0A0D] p-8 text-center">
          <img
            src="/src/assets/images/visual_study_refraction_1796161877214.jpg"
            alt="Acoustic refraction installation fallback"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="relative z-10 max-w-md">
            <Disc3 className="w-8 h-8 mx-auto mb-3 text-[#D92B2B]" aria-hidden="true" />
            <p className="font-display text-xl text-white mb-2">
              Harmonic Monolith — Exhibition Plate
            </p>
            <p className="text-sm text-[#9898A2]">
              WebGL acceleration is unavailable on this browser. Spatial
              environment rendered as a static plate.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Minimal Spec Label (zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 z-10 px-3.5 py-2 bg-[#0D0D10]/90 border border-white/10">
        <p className="font-mono-tabular text-xs text-[#EAEAEA] flex items-center gap-2">
          {isPlaying && currentItem && (
            <EqualizerBars active bars={3} />
          )}
          <span>
            Spatial Field · {mode}
            {isPlaying && currentItem
              ? ` · Reactive: ${currentItem.track.title}`
              : ' · Drag to orbit · Click core to pulse'}
          </span>
        </p>
      </div>

      {/* Collapsible Bottom Control Dock (Zero backdrop-blur) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(980px,94vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((v) => !v)}
          aria-expanded={!controlsCollapsed}
          className="ui-press inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-tabular bg-[#0D0D10]/95 border border-b-0 border-white/15 text-[#EAEAEA] hover:text-white cursor-pointer whitespace-nowrap"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        <AnimatePresence initial={false}>
          {!controlsCollapsed && (
            <motion.div
              key="space-3d-controls"
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: 12 }}
              transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASE.expoOut }}
              className="w-full bg-[#0D0D10]/95 border border-white/15 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 sm:gap-4"
            >
              {/* 4 Distinct Spatial Environments */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-xs text-[#9898A2]">
                  Space
                </span>
                <SegmentedControl
                  layoutId="space-3d-mode"
                  ariaLabel="3D spatial environment mode"
                  size="sm"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { id: 'monolith', label: 'Monolith' },
                    { id: 'fluid', label: 'Fluid' },
                    { id: 'lattice', label: 'Lattice' },
                    { id: 'chamber', label: 'Chamber' },
                  ]}
                />
              </div>

              {/* Dispersion Slider */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="three-expansion-slider"
                  className="font-mono-tabular text-xs text-[#9898A2] whitespace-nowrap"
                >
                  Dispersion
                </label>
                <input
                  id="three-expansion-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={expansion}
                  onChange={(e) => setExpansion(Number(e.target.value))}
                  className="mt-range w-20 sm:w-28 accent-[#D92B2B] cursor-pointer"
                />
              </div>

              {/* 4 Camera Presets */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-tabular text-xs text-[#9898A2]">
                  Camera
                </span>
                <SegmentedControl
                  layoutId="space-3d-preset"
                  ariaLabel="3D camera preset"
                  size="sm"
                  value={preset}
                  onChange={setPreset}
                  options={[
                    { id: 'orbital', label: 'Orbital' },
                    { id: 'close', label: 'Close' },
                    { id: 'zenith', label: 'Zenith' },
                    { id: 'horizon', label: 'Horizon' },
                  ]}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
