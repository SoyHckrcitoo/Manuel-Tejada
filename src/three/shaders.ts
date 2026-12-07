export const WAVE_FIELD_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uDispersion;
  uniform float uScroll;
  uniform vec2 uPointer;

  varying float vElevation;
  varying float vRadial;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float dist = length(pos.xz);
    vRadial = dist;

    float pointerDist = length(pos.xz - vec2(uPointer.x * 4.5, -uPointer.y * 4.5));
    float pointerRipple = exp(-pointerDist * 0.45) * sin(pointerDist * 3.0 - uTime * 4.0) * 0.25;

    float waveA = sin(pos.x * 1.15 + uTime * 1.1 + uScroll * 1.6) * cos(pos.z * 1.05 - uTime * 0.9 - uScroll * 0.8);
    float waveB = sin(dist * 2.1 - uTime * 1.8) * 0.5;
    float elev = (waveA * 0.28 + waveB * 0.16 + pointerRipple) * (0.35 + uEnergy * 1.35 + uDispersion * 0.65);

    pos.y += elev + uScroll * -0.06 * smoothstep(2.0, 9.5, dist);
    vElevation = elev;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const WAVE_FIELD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uEnergy;
  uniform float uModeWeight;

  varying float vElevation;
  varying float vRadial;
  varying vec2 vUv;

  void main() {
    float ridge = smoothstep(0.08, 0.42, abs(vElevation));
    float gridLineX = smoothstep(0.96, 1.0, abs(sin(vUv.x * 64.0)));
    float gridLineY = smoothstep(0.96, 1.0, abs(sin(vUv.y * 64.0)));
    float grid = max(gridLineX, gridLineY) * 0.22;

    vec3 baseColor = vec3(0.03, 0.032, 0.04);
    vec3 steelColor = vec3(0.28, 0.31, 0.37);
    vec3 crimsonColor = vec3(0.85, 0.17, 0.17);

    vec3 col = mix(baseColor, steelColor, ridge * 0.55 + grid);
    col = mix(col, crimsonColor, smoothstep(0.24, 0.65, vElevation + uEnergy * 0.28) * (0.45 + 0.55 * uModeWeight));

    float edgeFade = 1.0 - smoothstep(4.2, 11.5, vRadial);
    float alpha = clamp((0.28 + ridge * 0.45 + grid) * edgeFade * uModeWeight, 0.0, 0.88);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(col, alpha);
  }
`;

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uDispersion;
  uniform float uScroll;
  uniform float uPixelRatio;
  uniform vec2 uPointer;

  attribute float aPhase;
  attribute float aSize;
  attribute float aAccent;

  varying float vAccent;
  varying float vAlpha;

  void main() {
    vAccent = aAccent;
    vec3 pos = position;

    float angle = uTime * (0.14 + aPhase * 0.08) + uScroll * (0.25 + aPhase * 0.35);
    float cs = cos(angle);
    float sn = sin(angle);
    vec2 rotated = vec2(pos.x * cs - pos.z * sn, pos.x * sn + pos.z * cs);
    float depthFactor = mix(-0.45, 0.75, aPhase);
    pos.x = rotated.x * (1.0 + uDispersion * 0.35) + uPointer.x * depthFactor * 0.65;
    pos.z = rotated.y * (1.0 + uDispersion * 0.35) - uPointer.y * depthFactor * 0.35;
    pos.y += sin(uTime * 1.4 + aPhase * 6.2831) * (0.18 + uEnergy * 0.55)
      + uScroll * (-0.32 + aPhase * 0.72)
      + uPointer.y * depthFactor * 0.42;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float distScale = clamp(12.0 / max(1.5, -mvPosition.z), 0.5, 4.0);
    gl_PointSize = aSize * uPixelRatio * distScale * (1.0 + uEnergy * 0.8);
    vAlpha = clamp(0.32 + uEnergy * 0.55, 0.25, 0.92);
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying float vAccent;
  varying float vAlpha;

  void main() {
    vec2 d = gl_PointCoord - vec2(0.5);
    float r = length(d);
    if (r > 0.5) discard;

    float core = smoothstep(0.5, 0.05, r);
    vec3 silver = vec3(0.84, 0.86, 0.90);
    vec3 crimson = vec3(0.86, 0.18, 0.18);
    vec3 col = mix(silver, crimson, vAccent);

    gl_FragColor = vec4(col, core * vAlpha);
  }
`;
