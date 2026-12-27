export const BUST_VERTEX_SHADER = /* glsl */ `
  attribute float aRand;
  attribute float aPart;
  attribute vec2 aShade;
  attribute float aLum;

  uniform float uTime;
  uniform float uAssemble;
  uniform float uSize;
  uniform float uGlint;
  uniform float uShine;
  uniform vec2 uHead;
  uniform vec3 uLight;
  uniform vec3 uRingCenter;
  uniform float uRingRadius;

  varying float vBright;
  varying float vAlpha;
  varying float vShine;
  varying float vGlint;
  varying float vLens;

  mat3 rotY(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(
      c, 0.0, -s,
      0.0, 1.0, 0.0,
      s, 0.0, c
    );
  }

  mat3 rotX(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat3(
      1.0, 0.0, 0.0,
      0.0, c, s,
      0.0, -s, c
    );
  }

  void main() {
    float head = smoothstep(-1.3, -0.6, position.y);
    mat3 rot = rotY(uHead.x * (0.25 + 0.75 * head)) * rotX(uHead.y * head);

    vec3 pivot = vec3(0.0, -1.0, 0.0);
    vec3 home = pivot + rot * (position - pivot);
    vec3 n = normalize(rot * normal);

    // Breathing
    vec3 breathed = home + n * (sin(uTime * 1.4 + aRand * 60.0) * 0.006);

    // Entrance from the loader ring
    float r2 = fract(sin(aRand * 91.7) * 43758.5453);
    float t = clamp((uAssemble - aRand * 0.45) / 0.55, 0.0, 1.0);
    float e = t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;

    float ang = aRand * 6.28318530718;
    float rr = uRingRadius * (1.0 + (r2 - 0.5) * 0.06);
    vec3 startPos = vec3(
      uRingCenter.x + sin(ang) * rr,
      uRingCenter.y + cos(ang) * rr,
      uRingCenter.z
    );
    vec3 arc = vec3(
      sin(aRand * 40.0 + uTime * 0.3),
      cos(aRand * 31.0),
      0.9 + r2 * 1.4
    ) * sin(e * 3.14159265359) * 0.45;
    vec3 pos = mix(startPos, breathed, e) + arc;

    // Light terms: focused spotlight + soft radial proximity glow around cursor
    vec3 worldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
    vec3 toLight = uLight - worldPos;
    float distSq = dot(toLight, toLight);
    vec2 toLightXY = uLight.xy - worldPos.xy;
    float xyDistSq = dot(toLightXY, toLightXY);
    float cursorPool = exp(-xyDistSq * 0.72);
    float lit = max(dot(n, normalize(toLight)), 0.0) / (1.0 + distSq * 0.35);
    float key = max(dot(n, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
    float facing = normalize(normalMatrix * n).z;
    float rim = pow(1.0 - abs(facing), 3.0);

    // Darker ambient resting state so the cursor light reveals the portrait dramatically
    float baseTone = mix(0.14, 0.78, pow(clamp(aLum, 0.0, 1.0), 0.85));
    float b = baseTone * (0.16 + key * 0.09 + rim * 0.09 + lit * 2.45 + cursorPool * 1.35);
    b *= mix(0.62, 1.0, smoothstep(-0.3, 0.25, facing));

    // Depth values: ridge & thin
    float ridge = aShade.x;
    float thin = aShade.y;
    b *= ridge > 0.0 ? (1.0 + ridge * 0.48) : (1.0 + ridge * 0.28);
    b += thin * (0.04 + key * 0.05 + cursorPool * 0.22);

    // Parts: 1 bust, 2 leaf, 3 glasses frame, 4 glasses lens
    float isLeaf = step(1.5, aPart) * step(aPart, 2.5);
    float isFrame = step(2.5, aPart) * step(aPart, 3.5);
    float isLens = step(3.5, aPart);
    float isNonBust = step(1.5, aPart);

    b *= mix(1.0, 0.9, isLeaf);
    b *= mix(1.0, 1.12, isFrame);
    b *= mix(1.0, 0.34, isLens);
    b *= 0.75 + r2 * 0.45;

    // Glint across glasses (measured on home x)
    float glint = isNonBust * smoothstep(0.09, 0.0, abs(position.x - uGlint));
    b += glint * 1.25;

    // Diagonal shine band once after assembly (measured on turned home position)
    float band = home.y - home.x * 0.5 - uShine;
    float shine = exp(-band * band * 4.0);
    b += shine * 1.3;

    vBright = b;
    vAlpha = mix(0.75, 1.0, e);
    vShine = shine;
    vGlint = max(glint, cursorPool * 0.65);
    vLens = isLens;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float depth = max(-mvPosition.z, 0.1);
    gl_PointSize = uSize * (0.38 + r2 * r2 * 1.05) * (1.0 + shine * 0.55 + cursorPool * 0.32) / depth;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const BUST_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uBlue;
  uniform vec3 uCream;

  varying float vBright;
  varying float vAlpha;
  varying float vShine;
  varying float vGlint;
  varying float vLens;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r2 = dot(d, d);
    if (r2 > 0.25) discard;

    float alpha = exp(-16.0 * r2) * vAlpha;

    vec3 ink = mix(uInk, uCream, vShine * 0.6);
    ink = mix(ink, uBlue, 0.6 * vLens);
    ink = mix(ink, uBlue, vGlint * 0.7);

    gl_FragColor = vec4(ink * vBright * alpha, 1.0);
  }
`;

export const LIGHT_VERTEX_SHADER = /* glsl */ `
  uniform float uSize;
  uniform float uOn;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float depth = max(-mvPosition.z, 0.1);
    gl_PointSize = uSize * uOn / depth;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const LIGHT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uOn;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    if (r > 1.0) discard;

    float core = smoothstep(0.14, 0.05, r);
    float glow = exp(-3.4 * r) * 0.38 + exp(-9.5 * r) * 0.65;
    vec3 limeTint = vec3(0.78, 1.0, 0.54);
    vec3 color = mix(limeTint * glow, vec3(1.0), core) * uOn;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const DUST_VERTEX_SHADER = /* glsl */ `
  attribute float aRand;

  uniform float uTime;
  uniform float uSize;

  varying float vRand;

  void main() {
    vRand = aRand;
    vec3 pos = position;

    float speed = 0.03 + aRand * 0.05;
    pos.y = mod(pos.y + uTime * speed + 6.0, 12.0) - 6.0;
    pos.x += sin(uTime * 0.2 + aRand * 40.0) * 0.15;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    float depth = max(-mvPosition.z, 0.1);
    gl_PointSize = uSize * (0.5 + aRand) / depth;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const DUST_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uInk;
  uniform float uOn;

  varying float vRand;

  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r2 = dot(d, d);
    if (r2 > 0.25) discard;

    float falloff = exp(-16.0 * r2);
    float bright = (0.1 + vRand * 0.18) * uOn;
    float alpha = falloff * bright;

    gl_FragColor = vec4(uInk * alpha, 1.0);
  }
`;
