import { AdditiveBlending, DoubleSide, ShaderMaterial, Vector2, Vector3 } from 'three';

// All light in the building is baked, so every material here writes the stored
// colour straight to the screen. Nothing is lit at run time.

export const rgb = (hex) => {
  const value = parseInt(hex.slice(1), 16);
  return new Vector3((value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
};

// One clock for everything that moves.
export const shared = {
  uTime: { value: 0 },
};

const DITHER = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  vec3 dither(vec3 c) { return c + (hash(gl_FragCoord.xy) - .5) / 160.; }
`;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

// Until its texture arrives a surface shows one flat colour, then fades over.
export function bakedMaterial(flat) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: null }, uReady: { value: 0 }, uFlat: { value: rgb(flat) } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uReady; uniform vec3 uFlat; varying vec2 vUv;
      ${DITHER}
      void main() {
        vec3 c = mix(uFlat, texture2D(map, vUv).rgb, uReady);
        gl_FragColor = vec4(dither(c), 1.);
      }
    `,
  });
}

// The city model: white until the scan passes, then coloured by land use.
export function cityMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      map: { value: null }, uReady: { value: 0 }, uFlat: { value: rgb('#dfe6e6') }, uScan: { value: -1 },
      uHome: { value: rgb('#f0a33c') }, uShop: { value: rgb('#1f8b91') }, uWork: { value: rgb('#8b4f9f') }, uPark: { value: rgb('#7cb46a') },
    },
    vertexShader: /* glsl */ `
      attribute float kind; varying vec2 vUv; varying float vKind; varying vec3 vPos;
      void main() {
        vUv = uv; vKind = kind; vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uReady, uScan; uniform vec3 uFlat, uHome, uShop, uWork, uPark;
      varying vec2 vUv; varying float vKind; varying vec3 vPos;
      ${DITHER}
      void main() {
        vec3 c = mix(uFlat, texture2D(map, vUv).rgb, uReady);
        vec3 tint = vKind < .5 ? vec3(1.) : vKind < 1.5 ? uHome : vKind < 2.5 ? uShop : vKind < 3.5 ? uWork : uPark;
        float edge = uScan - (vPos.x + 6.6) / 13.2;
        float on = smoothstep(0., .015, edge);
        c = mix(c, c * mix(vec3(1.), tint, .92) + tint * .06, on * step(.5, vKind));
        c += vec3(1., .86, .5) * smoothstep(.02, 0., abs(edge)) * step(-.5, uScan) * .55;
        gl_FragColor = vec4(dither(c), 1.);
      }
    `,
  });
}

// A screen that gives its own light.
export function screenMaterial(flat = '#0b0d10') {
  return new ShaderMaterial({
    uniforms: { map: { value: null }, uReady: { value: 0 }, uFlat: { value: rgb(flat) } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uReady; uniform vec3 uFlat; varying vec2 vUv;
      void main() { gl_FragColor = vec4(mix(uFlat, texture2D(map, vUv).rgb, uReady), 1.); }
    `,
  });
}

// A see-through sheet: one layer of a taken-apart interface.
export function layerMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { map: { value: null }, uReady: { value: 0 }, uSize: { value: new Vector2(1, 1) }, uRadius: { value: 0.1 }, uSheet: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform float uReady, uRadius, uSheet; uniform vec2 uSize; varying vec2 vUv;
      void main() {
        vec2 q = abs((vUv - .5) * uSize) - uSize * .5 + uRadius;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRadius;
        float inside = smoothstep(.006, -.006, d);
        float rim = smoothstep(.016, .004, abs(d + .008));
        vec4 t = texture2D(map, vUv) * uReady;
        float sheet = uSheet * (.055 + rim * .55) * inside;
        float a = t.a + sheet * (1. - t.a);
        vec3 c = (t.rgb * t.a + vec3(.86, .84, 1.) * sheet * (1. - t.a)) / max(a, .001);
        gl_FragColor = vec4(c, a * inside);
      }
    `,
  });
}

// The painted outline an inspector draws round a defect. It draws itself on.
export function markMaterial(color) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uColor: { value: rgb(color) }, uDraw: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float along; varying float vAlong;
      void main() { vAlong = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uDraw; varying float vAlong;
      void main() {
        // along: 0..1 on the outline, 2 on the filled inside
        if (vAlong < 1.5) { if (vAlong > uDraw) discard; gl_FragColor = vec4(uColor, 1.); }
        else gl_FragColor = vec4(uColor, .2 * smoothstep(.8, 1., uDraw));
      }
    `,
  });
}

// Pinholes in the dark walls. Daylight behind them reads as stars.
export function starMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: shared.uTime, uScale: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float size; attribute float phase; uniform float uTime, uScale; varying float vGlow;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vGlow = .62 + .38 * sin(uTime * (.5 + phase) + phase * 40.);
        gl_PointSize = max(size * uScale / -mv.z, 1.4);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        float a = smoothstep(1., 0., d); a = a * a * .55 + smoothstep(.42, .2, d);
        gl_FragColor = vec4(vec3(1., .95, .86) * a * vGlow, 1.);
      }
    `,
  });
}

// Soft contact shadow under things that move.
export function shadowMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: /* glsl */ `
      uniform float uAlpha; varying vec2 vUv;
      void main() { float d = length(vUv - .5) * 2.; gl_FragColor = vec4(.06, .03, .1, uAlpha * smoothstep(1., .15, d) * .6); }
    `,
  });
}

export function waterMaterial(reflection) {
  return new ShaderMaterial({
    uniforms: { uTime: shared.uTime, uReflect: { value: reflection }, uView: { value: new Vector2(1, 1) }, uDeep: { value: rgb('#07343a') }, uCalm: { value: new Vector2(-1, 0) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uReflect; uniform vec2 uView, uCalm; uniform vec3 uDeep; uniform float uTime; varying vec3 vWorld;
      ${DITHER}
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float swell(vec2 p) {
        return noise(p * vec2(.55, 1.6) + vec2(uTime * .12, uTime * .22)) * .6 + noise(p * vec2(1.7, 4.6) - vec2(uTime * .18, uTime * .1)) * .28;
      }
      void main() {
        vec3 eye = cameraPosition - vWorld; float dist = length(eye); eye /= dist;
        float e = .06; float h = swell(vWorld.xz);
        vec2 slope = vec2(swell(vWorld.xz + vec2(e, 0.)) - h, swell(vWorld.xz + vec2(0., e)) - h) / e;
        vec2 at = gl_FragCoord.xy / uView + slope * vec2(.010, .020) * clamp(9. / dist, .25, 1.);
        vec3 mirror = texture2D(uReflect, clamp(at, .001, .999)).rgb;
        float facing = clamp(eye.y + slope.y * .03, 0., 1.);
        float fresnel = .08 + .84 * pow(1. - facing, 4.5);
        // Words stand on the near water of phones, so it turns still and dark there.
        fresnel *= smoothstep(uCalm.x, uCalm.y, gl_FragCoord.y / uView.y);
        gl_FragColor = vec4(dither(mix(uDeep, mirror, fresnel)), 1.);
      }
    `,
  });
}

export function seaMaterial() {
  return new ShaderMaterial({
    uniforms: { uTime: shared.uTime, uNear: { value: rgb('#1d5d70') }, uFar: { value: rgb('#a9c3c8') } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uNear, uFar; uniform float uTime; varying vec3 vWorld;
      ${DITHER}
      void main() {
        float d = length(vWorld.xz - cameraPosition.xz);
        float haze = 1. - exp(-d / 420.);
        float wave = sin(vWorld.x * .35 + uTime * .5 + sin(vWorld.z * .22)) * sin(vWorld.z * 1.1 + uTime * .8) * exp(-d / 140.);
        gl_FragColor = vec4(dither(mix(uNear, uFar, haze) + wave * .022), 1.);
      }
    `,
  });
}

export function skyMaterial() {
  return new ShaderMaterial({
    side: DoubleSide, depthWrite: false, depthTest: false,
    uniforms: { uLow: { value: rgb('#c9cfcf') }, uMid: { value: rgb('#a3bbc9') }, uTop: { value: rgb('#5f93b5') } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLow, uMid, uTop; varying vec3 vDir;
      ${DITHER}
      void main() {
        float y = normalize(vDir).y;
        vec3 c = mix(uLow, uMid, smoothstep(0., .26, y)); c = mix(c, uTop, smoothstep(.2, .9, y));
        gl_FragColor = vec4(dither(c), 1.);
      }
    `,
  });
}
