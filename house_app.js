/* ========================================================================
   COSC 3306 – Introduction to Computer Graphics
   Final Project: Architectural House Visualization (Three.js)

   Team members 
   • Atifuddin Mohammed
   • Abdul Rafay 
   • Bensin Paul
   • Yash

   POV-Ray textures (submit with project):
   • povray_floor_texture.pov  → render to textures/floor_texture.png (optional)
   • povray_brick_texture.pov → render to textures/brick_texture.png (optional)
   If those PNGs exist next to this HTML, uncomment loadPovRayTextures() in init.

   Requirements checklist:
   • Primitives: Box, Plane, Cylinder, Sphere, Cone, Torus, custom shaders
   • Lighting: sun (Directional), indoor lamps (Point/Spot), Hemisphere
   • First-person exploration (WASD + mouse)
   • Textures: canvas fallbacks match POV-Ray intent; optional PNG swap
   • Custom GLSL: skydome + water (two shader programs)
   • Skydome: large inverted sphere
   • Animation: garden fountain / waterfall particles
   ======================================================================== */

// ── Scene, Camera, Renderer ──────────────────────────────────
const scene    = new THREE.Scene();
scene.fog      = new THREE.FogExp2(0x87ceeb, 0.018);  // mild outdoor fog

const camera   = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 500);
camera.position.set(0, 1.7, 10);   // start outside, eye-height 1.7m

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
renderer.outputEncoding    = THREE.sRGBEncoding;
renderer.toneMapping       = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

// ── Clock & FPS ──────────────────────────────────────────────
const clock   = new THREE.Clock();
let   fps     = 0, fpsCount = 0, fpsTimer = 0;
const statEl  = document.getElementById('stats');

// ================================================================
//  PROCEDURAL TEXTURE GENERATORS
//  These simulate what the POV-Ray renders would produce.
//  In a real submission you would load the actual .png files
//  rendered by POV-Ray and replace these canvas textures.
// ================================================================

/**
 * createWoodFloorTexture()
 * Simulates the POV-Ray hardwood floor render (povray_floor_texture.pov).
 * Draws wood grain plank lines on a canvas, used as a THREE.Texture.
 */
function createWoodFloorTexture(size = 512) {
  const c   = document.createElement('canvas');
  c.width   = c.height = size;
  const ctx = c.getContext('2d');

  // Background warm oak base
  ctx.fillStyle = '#8B5E3C';
  ctx.fillRect(0, 0, size, size);

  // Draw plank rows (simulate grain)
  const plankH = size / 10;
  for (let row = 0; row < 10; row++) {
    const y0 = row * plankH;

    // Each plank gets a slightly different brown hue
    const lightness = 38 + (row % 3) * 6;
    const grad = ctx.createLinearGradient(0, y0, size, y0 + plankH);
    grad.addColorStop(0,   `hsl(25,55%,${lightness}%)`);
    grad.addColorStop(0.3, `hsl(28,60%,${lightness + 10}%)`);
    grad.addColorStop(0.7, `hsl(22,52%,${lightness + 4}%)`);
    grad.addColorStop(1,   `hsl(25,55%,${lightness}%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, size, plankH - 2);

    // Wood grain lines inside each plank
    ctx.strokeStyle = `hsla(20,40%,${lightness - 12}%,0.35)`;
    ctx.lineWidth   = 1;
    for (let g = 0; g < 14; g++) {
      const gx = (g / 14) * size;
      ctx.beginPath();
      for (let px = 0; px < size; px += 4) {
        const wy = y0 + plankH * 0.5 + Math.sin(px * 0.04 + g) * (plankH * 0.2);
        px === 0 ? ctx.moveTo(gx + px, wy) : ctx.lineTo(gx + px, wy);
      }
      ctx.stroke();
    }

    // Mortar / gap line
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(0, y0 + plankH - 2, size, 2);

    // Staggered end joint (alternating every other row)
    const jx = row % 2 === 0 ? size * 0.35 : size * 0.65;
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(jx - 1, y0, 2, plankH - 2);
  }

  // Light varnish sheen overlay
  const sheen = ctx.createRadialGradient(size/2, size/2, 0, size/2, size/2, size*0.7);
  sheen.addColorStop(0,   'rgba(255,220,160,0.08)');
  sheen.addColorStop(1,   'rgba(0,0,0,0.15)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * createBrickTexture()
 * Simulates the POV-Ray brick wall render (povray_brick_texture.pov).
 * Draws individual bricks with mortar lines on a canvas.
 */
function createBrickTexture(size = 512) {
  const c   = document.createElement('canvas');
  c.width   = c.height = size;
  const ctx = c.getContext('2d');

  // Mortar background
  ctx.fillStyle = '#8a8070';
  ctx.fillRect(0, 0, size, size);

  const bW    = size / 4;      // brick width in pixels
  const bH    = size / 12;     // brick height in pixels
  const mortar= 3;             // mortar gap in pixels
  const rows  = 12;
  const cols  = 5;

  const brickColors = [
    '#a03020', '#8c2818', '#b04030', '#982820', '#7a2010'
  ];

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : bW / 2;
    const y0     = row * bH + mortar / 2;

    for (let col = -1; col <= cols; col++) {
      const x0 = col * bW + offset + mortar / 2;
      const w  = bW - mortar;
      const h  = bH - mortar;
      const baseColor = brickColors[(row * 3 + col * 7 + 17) % brickColors.length];

      // Brick base color
      ctx.fillStyle = baseColor;
      ctx.fillRect(x0, y0, w, h);

      // Horizontal fired-clay streaks
      const streaks = 6;
      for (let s = 0; s < streaks; s++) {
        const sy = y0 + (s / streaks) * h;
        const alpha = 0.08 + Math.random() * 0.10;
        const lighter = s % 2 === 0;
        ctx.fillStyle = lighter
          ? `rgba(255,200,170,${alpha})`
          : `rgba(0,0,0,${alpha})`;
        ctx.fillRect(x0, sy, w, h / streaks);
      }

      // Surface noise (rough fired-clay)
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth   = 0.5;
      for (let n = 0; n < 8; n++) {
        ctx.beginPath();
        ctx.arc(
          x0 + Math.random() * w,
          y0 + Math.random() * h,
          Math.random() * 3 + 1, 0, Math.PI * 2
        );
        ctx.stroke();
      }

      // Subtle edge shadow (3D look)
      const edgeGrad = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
      edgeGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
      edgeGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(x0, y0, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/** Simple solid-color canvas texture */
function solidTex(color, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Marble-like texture for countertop */
function createMarbleTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8e4de';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(160,150,140,${0.1 + Math.random()*0.2})`;
    ctx.lineWidth   = Math.random() * 2 + 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.random()*size, Math.random()*size);
    for (let j = 0; j < 6; j++) {
      ctx.bezierCurveTo(
        Math.random()*size, Math.random()*size,
        Math.random()*size, Math.random()*size,
        Math.random()*size, Math.random()*size
      );
    }
    ctx.stroke();
  }
  return new THREE.CanvasTexture(c);
}

/** Painting canvas texture */
function createPaintingTexture(idx, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const palettes = [
    ['#1a1a2e','#16213e','#0f3460','#e94560'],
    ['#2d6a4f','#40916c','#74c69d','#d8f3dc'],
    ['#f72585','#7209b7','#3a0ca3','#4361ee'],
  ];
  const pal = palettes[idx % palettes.length];
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = pal[Math.floor(Math.random()*pal.length)];
    ctx.globalAlpha = 0.3 + Math.random()*0.5;
    ctx.beginPath();
    ctx.arc(Math.random()*size, Math.random()*size, Math.random()*30+5, 0, Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return new THREE.CanvasTexture(c);
}

// ── Pre-build textures ────────────────────────────────────────
const woodFloorTex = createWoodFloorTexture(512);
const brickTex     = createBrickTexture(512);
const marbleTex    = createMarbleTexture(256);

// ── Common Materials ──────────────────────────────────────────
const matFloor = new THREE.MeshStandardMaterial({
  map: woodFloorTex, roughness: 0.35, metalness: 0.0
});
const matBrick = new THREE.MeshStandardMaterial({
  map: brickTex, roughness: 0.80, metalness: 0.0
});
const matCeiling = new THREE.MeshStandardMaterial({
  color: 0xf0ece4, roughness: 0.9
});
const matGlass = new THREE.MeshStandardMaterial({
  color: 0x99ddff, roughness: 0.05, metalness: 0.1,
  transparent: true, opacity: 0.35, side: THREE.DoubleSide
});
const matWhite = new THREE.MeshStandardMaterial({ color: 0xfafafa, roughness: 0.8 });
const matDark  = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
const matOak   = new THREE.MeshStandardMaterial({
  map: woodFloorTex, roughness: 0.55
});
const matMarble = new THREE.MeshStandardMaterial({
  map: marbleTex, roughness: 0.15, metalness: 0.05
});
const matGrass = new THREE.MeshStandardMaterial({ color: 0x4a7c59, roughness: 0.9 });
const matGarden= new THREE.MeshStandardMaterial({ color: 0x3d6b42, roughness: 1.0 });
const matMetal = new THREE.MeshStandardMaterial({
  color: 0xbbbbbb, roughness: 0.2, metalness: 0.9
});
const matRoof  = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.7 });
const matPath  = new THREE.MeshStandardMaterial({ color: 0xb0a090, roughness: 0.9 });

/** If you render povray_*.pov to PNGs, place them in textures/ to replace canvas maps. */
(function loadPovRayTexturesIfPresent() {
  const loader = new THREE.TextureLoader();
  loader.load(
    'textures/floor_texture.png',
    function (tex) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(4, 4);
      matFloor.map = tex;
      matFloor.needsUpdate = true;
      matOak.map = tex;
      matOak.needsUpdate = true;
    },
    undefined,
    function () { /* optional file missing — canvas textures stay */ }
  );
  loader.load(
    'textures/brick_texture.png',
    function (tex) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.encoding = THREE.sRGBEncoding;
      tex.repeat.set(3, 2);
      matBrick.map = tex;
      matBrick.needsUpdate = true;
    },
    undefined,
    function () { }
  );
})();

// ================================================================
//  LIGHTING
// ================================================================

/** 1. Ambient (sky fill) */
const ambLight = new THREE.AmbientLight(0x7090b0, 0.55);
scene.add(ambLight);

/** 2. Sunlight – DirectionalLight (external) */
const sunLight = new THREE.DirectionalLight(0xfff5d6, 2.2);
sunLight.position.set(25, 40, 20);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near   = 1;
sunLight.shadow.camera.far    = 120;
sunLight.shadow.camera.left   = -30;
sunLight.shadow.camera.right  =  30;
sunLight.shadow.camera.top    =  30;
sunLight.shadow.camera.bottom = -30;
sunLight.shadow.bias          = -0.001;
scene.add(sunLight);

/** 3. Internal lamp 1 – living room PointLight */
const lampLiving = new THREE.PointLight(0xffe8c0, 1.8, 12);
lampLiving.position.set(-3, 2.6, -2);
lampLiving.castShadow = true;
lampLiving.shadow.mapSize.set(512, 512);
scene.add(lampLiving);

/** 4. Internal lamp 2 – kitchen PointLight */
const lampKitchen = new THREE.PointLight(0xfff0d0, 1.5, 10);
lampKitchen.position.set(4, 2.6, -3);
lampKitchen.castShadow = true;
scene.add(lampKitchen);

/** 5. SpotLight – bedroom reading lamp */
const lampBed = new THREE.SpotLight(0xffd580, 1.2, 8, Math.PI/5, 0.4);
lampBed.position.set(5, 2.4, 2);
lampBed.target.position.set(5, 0, 2);
scene.add(lampBed, lampBed.target);

/** 6. Garden point light (patio lantern blue-tint) */
const lampGarden = new THREE.PointLight(0xa0c8ff, 1.0, 9);
lampGarden.position.set(-8, 1.5, 6);
scene.add(lampGarden);

/** 7. Hemisphere light (sky / ground) */
const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x3a5f3a, 0.6);
scene.add(hemiLight);

// ================================================================
//  SKYDOME  (Requirement: skydome/skybox)
//  A large sphere (inverted) with a custom GLSL gradient shader
//  blending from deep blue at the top to warm horizon at the bottom.
// ================================================================

const skyVertexShader = `
  // Skydome vertex shader: passes normalised Y position to fragment
  varying vec3 vWorldPos;
  void main() {
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragmentShader = `
  // Skydome fragment shader: vertical gradient sky colour
  varying vec3 vWorldPos;

  uniform float uTime;       // animated for subtle cloud shift

  // Simple sky gradient
  vec3 skyColor(float t) {
    // t=1 = zenith (top), t=0 = horizon
    vec3 zenith   = vec3(0.10, 0.30, 0.70);   // deep blue
    vec3 mid      = vec3(0.45, 0.65, 0.90);   // mid sky blue
    vec3 horizon  = vec3(0.85, 0.75, 0.60);   // warm horizon
    if (t > 0.5)
      return mix(mid, zenith,   (t - 0.5) * 2.0);
    else
      return mix(horizon, mid,   t * 2.0);
  }

  // Pseudo-random
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  // Simple 2D noise for wispy clouds
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);
    float a = hash(i);
    float b = hash(i + vec2(1,0));
    float c = hash(i + vec2(0,1));
    float d = hash(i + vec2(1,1));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
  }

  void main() {
    // Normalised height: -1 (ground) to +1 (zenith)
    float t = clamp((vWorldPos.y + 10.0) / 110.0, 0.0, 1.0);
    vec3  sky = skyColor(t);

    // Add subtle cloud layer using layered noise
    if (t > 0.25) {
      vec2  uv    = vWorldPos.xz / (vWorldPos.y + 15.0);
      float cloud = noise(uv * 2.5 + uTime * 0.01)
                  * noise(uv * 5.0 + uTime * 0.015);
      cloud = smoothstep(0.3, 0.7, cloud) * 0.55 * ((t - 0.25) / 0.75);
      sky   = mix(sky, vec3(1.0, 1.0, 1.0), cloud);
    }

    // Subtle sun glow toward sunlight direction (25, 40, 20 normalised)
    vec3  sunDir  = normalize(vec3(25.0, 40.0, 20.0));
    vec3  viewDir = normalize(vWorldPos);
    float sun     = pow(max(dot(viewDir, sunDir), 0.0), 80.0);
    sky += vec3(1.0, 0.9, 0.6) * sun * 0.6;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

const skyUniforms = { uTime: { value: 0 } };

const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(250, 32, 16),
  new THREE.ShaderMaterial({
    vertexShader:   skyVertexShader,
    fragmentShader: skyFragmentShader,
    uniforms:       skyUniforms,
    side:           THREE.BackSide,    // render inside of sphere
    depthWrite:     false,
  })
);
scene.add(skyDome);

// ================================================================
//  CUSTOM SHADER  (Requirement: at least one shader)
//  A water/shimmer shader applied to the fountain pool surface.
// ================================================================

const waterVertexShader = `
  // Water surface shader – vertex stage
  // Displaces vertices with sine waves to simulate ripples
  uniform float uTime;
  varying vec2  vUV;
  varying float vElevation;

  void main() {
    vUV = uv;
    vec4 modelPos = modelMatrix * vec4(position, 1.0);

    // Two overlapping wave trains
    float wave1 = sin(modelPos.x * 4.0 + uTime * 2.5) * 0.04;
    float wave2 = sin(modelPos.z * 3.5 + uTime * 2.0) * 0.03;
    float wave3 = sin((modelPos.x + modelPos.z) * 2.5 + uTime * 3.0) * 0.02;

    modelPos.y += wave1 + wave2 + wave3;
    vElevation  = wave1 + wave2 + wave3;

    gl_Position = projectionMatrix * viewMatrix * modelPos;
  }
`;

const waterFragmentShader = `
  // Water surface shader – fragment stage
  // Tints based on elevation and adds specular-like highlight
  uniform float uTime;
  varying vec2  vUV;
  varying float vElevation;

  void main() {
    // Base water colour
    vec3 shallowColor = vec3(0.30, 0.65, 0.80);
    vec3 deepColor    = vec3(0.10, 0.30, 0.55);

    // Mix depth by UV distance from centre
    float depth = length(vUV - 0.5) * 2.0;
    vec3  water = mix(deepColor, shallowColor, depth * 0.6 + 0.2);

    // Elevation-based highlight (wave crests appear lighter)
    water += vec3(vElevation * 3.5);

    // Animated caustic shimmer
    float shimmer = sin(vUV.x * 40.0 + uTime * 5.0)
                  * sin(vUV.y * 40.0 + uTime * 4.0);
    shimmer = max(shimmer, 0.0) * 0.12;
    water  += vec3(shimmer);

    gl_FragColor = vec4(water, 0.82);   // semi-transparent
  }
`;

const waterUniforms   = { uTime: { value: 0 } };
const waterMaterial   = new THREE.ShaderMaterial({
  vertexShader:   waterVertexShader,
  fragmentShader: waterFragmentShader,
  uniforms:       waterUniforms,
  transparent:    true,
  side:           THREE.DoubleSide,
});

// ================================================================
//  HELPER FUNCTIONS
// ================================================================

/** Create a box mesh, cast & receive shadows, add to scene */
function makeBox(w, h, d, mat, x, y, z, rx=0, ry=0, rz=0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** Create a cylinder mesh (optional rotation in radians) */
function makeCyl(rt, rb, h, seg, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}

/** Create a sphere */
function makeSphere(r, ws, hs, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}

// ================================================================
//  GROUND & GARDEN
// ================================================================

// Ground plane (lawn + driveway area)
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  matGrass
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Stone path from front door to camera start
const pathMat = matPath;
for (let i = 0; i < 6; i++) {
  const step = makeBox(1.0, 0.05, 0.7, pathMat, 0, 0.02, 8 - i * 1.5);
}

// Garden flower bed (left side)
makeBox(6, 0.15, 3, matGarden, -10, 0.05, 5);
// Flower cylinders (vases as flowers)
const flowerColors = [0xe74c3c, 0xf39c12, 0x9b59b6, 0xe91e63];
for (let i = 0; i < 8; i++) {
  const fc = flowerColors[i % flowerColors.length];
  const fm = new THREE.MeshStandardMaterial({ color: fc });
  const stem = makeCyl(0.04, 0.04, 0.5, 6,
    new THREE.MeshStandardMaterial({ color: 0x2d8a2d }),
    -12 + i * 0.8, 0.28, 5 + (i % 3) * 0.6
  );
  makeSphere(0.12, 8, 8, fm, -12 + i * 0.8, 0.60, 5 + (i % 3) * 0.6);
}

// Decorative bushes (spheres)
const bushMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 1 });
[[-7, 0, 3.5],[-7, 0, 6],[7, 0, 3.5],[7, 0, 6]].forEach(([x,y,z]) => {
  makeSphere(0.65, 10, 8, bushMat, x, 0.65, z);
});

// Trees (trunk + canopy)
function makeTree(x, z) {
  makeCyl(0.18, 0.22, 2.0, 8,
    new THREE.MeshStandardMaterial({ color: 0x5c3d2e }),
    x, 1.0, z
  );
  makeSphere(1.1, 12, 10,
    new THREE.MeshStandardMaterial({ color: 0x2d7a3a, roughness: 1 }),
    x, 2.7, z
  );
}
makeTree(-14, -4);
makeTree(-16,  2);
makeTree( 14, -4);
makeTree( 15,  3);

// ================================================================
//  HOUSE STRUCTURE — round hut (closed conical roof)
//  Walls = ONE partial cylinder (continuous ring, no gaps except door wedge).
//  Cylinder xz = (r*sin(θ), r*cos(θ)): θ=0 is +Z (door). Old π/2 convention was wrong.
//  Cone base sits exactly at y = HH (top of wall cylinder).
// ================================================================
const HX = 0;
const HZ = -4;
const HR = 6.2;
const HH = 3.25;
const WT = 0.26;

function hutX(r, th) {
  return HX + r * Math.sin(th);
}
function hutZ(r, th) {
  return HZ + r * Math.cos(th);
}

const doorGap = 0.85;
const wallThetaStart = doorGap / 2;
const wallThetaLen = Math.PI * 2 - doorGap;

/*
 * Curved wall: use FrontSide + BackSide meshes (same geometry). A single
 * FrontSide cylinder culls the inner surface when viewed from inside / through
 * the door, which looks like random holes or “see-through” walls. BackSide
 * draws those triangles; together they match a proper cut-out opening.
 */
const wallGeo = new THREE.CylinderGeometry(HR, HR, HH, 72, 1, true, wallThetaStart, wallThetaLen);
const matHutBrickFront = matBrick.clone();
matHutBrickFront.side = THREE.FrontSide;
matHutBrickFront.polygonOffset = true;
matHutBrickFront.polygonOffsetFactor = 1;
matHutBrickFront.polygonOffsetUnits = 1;
const matHutBrickBack = matBrick.clone();
matHutBrickBack.side = THREE.BackSide;
matHutBrickBack.polygonOffset = true;
matHutBrickBack.polygonOffsetFactor = 1;
matHutBrickBack.polygonOffsetUnits = 1;

// ── Floor (disc, flush with inner wall) ─────────────────────
const hutFloor = new THREE.Mesh(
  new THREE.CylinderGeometry(HR - 0.08, HR - 0.08, 0.12, 56),
  matFloor
);
hutFloor.position.set(HX, 0.06, HZ);
hutFloor.receiveShadow = true;
scene.add(hutFloor);

// ── Curved wall (two draw passes: no DoubleSide lighting quirks) ──
const hutWallsFront = new THREE.Mesh(wallGeo, matHutBrickFront);
hutWallsFront.position.set(HX, HH / 2, HZ);
hutWallsFront.castShadow = true;
hutWallsFront.receiveShadow = true;
scene.add(hutWallsFront);

const hutWallsBack = new THREE.Mesh(wallGeo, matHutBrickBack);
hutWallsBack.position.set(HX, HH / 2, HZ);
hutWallsBack.castShadow = true;
hutWallsBack.receiveShadow = true;
scene.add(hutWallsBack);

// ── Doorway frame (fills the angular gap edges so the opening reads as a cut-out) ──
const matDoorFrame = new THREE.MeshStandardMaterial({
  color: 0x3a2e26,
  roughness: 0.85,
  metalness: 0.05,
  side: THREE.DoubleSide
});
(function doorFrameTrims() {
  const thEdgeL = -doorGap / 2;
  const thEdgeR = doorGap / 2;
  const frameThick = 0.14;
  const frameDepth = 0.42;
  [thEdgeL, thEdgeR].forEach(function (th) {
    const xm = Math.sin(th) * (HR - frameDepth * 0.5);
    const zm = Math.cos(th) * (HR - frameDepth * 0.5);
    makeBox(frameThick, HH * 0.98, frameDepth, matDoorFrame, HX + xm, HH / 2, HZ + zm, 0, th, 0);
  });
})();

// ── Door lintel (beam across top of opening, follows curve chord) ──
const lintelW = 2 * HR * Math.sin(doorGap / 2) * 1.05;
makeBox(lintelW, 0.36, WT + 0.12, matBrick, HX, HH - 0.12, HZ + HR * 0.985);

// ── Windows (glass) — angles on cylinder away from door wedge ──
(function hutWindows() {
  const winAngles = [Math.PI, Math.PI / 2 + 0.2];
  winAngles.forEach(function (th) {
    const xr = HR * Math.sin(th);
    const zr = HR * Math.cos(th);
    makeBox(1.05, 1.0, 0.12, matGlass, HX + xr * 0.99, 1.75, HZ + zr * 0.99, 0, th, 0);
  });
})();

// ── Interior divider (short wall; DoubleSide so curved-room views don’t cull it) ──
const matDivider = matWhite.clone();
matDivider.side = THREE.DoubleSide;
makeBox(WT * 0.9, HH * 0.72, 7.2, matDivider, HX + 1.2, HH * 0.36, HZ - 1.8);

// ── Conical roof: base radius matches wall HR, slight overhang only ──
const roofH = 4.2;
const roofOverhang = 1.04;
const matRoofHut = matRoof.clone();
matRoofHut.side = THREE.DoubleSide;
const hutRoof = new THREE.Mesh(
  new THREE.ConeGeometry(HR * roofOverhang, roofH, 48),
  matRoofHut
);
/* ConeGeometry: centred vertically; base at y = -roofH/2, apex at +roofH/2 in local space. */
hutRoof.position.set(HX, HH + roofH / 2, HZ);
hutRoof.castShadow = true;
hutRoof.receiveShadow = true;
scene.add(hutRoof);

// ── Door jambs (edges of wedge at θ ≈ ± doorGap/2) ───────────
const doorMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.6 });
const thL = -doorGap / 2 + 0.06;
const thR = doorGap / 2 - 0.06;
const doorHalfW = 0.48;
[thL, thR].forEach(function (th) {
  const xc = HR * Math.sin(th) * 0.992;
  const zc = HR * Math.cos(th) * 0.992;
  makeBox(0.09, 2.32, doorHalfW * 2, doorMat, HX + xc, 1.16, HZ + zc, 0, th, 0);
});
makeSphere(
  0.055,
  8,
  8,
  new THREE.MeshStandardMaterial({ color: 0xddaa44, roughness: 0.1, metalness: 0.9 }),
  HX + HR * Math.sin(thR) * 0.88,
  1.1,
  HZ + HR * Math.cos(thR) * 0.88
);
makeBox(lintelW * 0.92, 0.12, 0.75, matPath, HX, 0.06, HZ + HR + 0.28);

// ── Chimney (θ ≈ π, −Z side of hut) ───────────────────────────
makeBox(0.75, 1.85, 0.75, matBrick, hutX(HR * 0.78, Math.PI + 0.15), HH + 1.55, hutZ(HR * 0.78, Math.PI + 0.15));
makeBox(0.9, 0.14, 0.9, matDark, hutX(HR * 0.78, Math.PI + 0.15), HH + 2.45, hutZ(HR * 0.78, Math.PI + 0.15));

// Move interior lights to match round layout (declared earlier in file)
lampLiving.position.set(hutX(3.5, Math.PI), 2.6, hutZ(3.5, Math.PI));
lampKitchen.position.set(hutX(3.6, 1.05), 2.6, hutZ(3.6, 1.05));
lampBed.position.set(hutX(2.5, 2.35), 2.4, hutZ(2.5, 2.35));
lampBed.target.position.set(hutX(2.5, 2.35), 0, hutZ(2.5, 2.35));

// ================================================================
//  FURNITURE — inside hut (polar coords; keep r < HR − 0.35)
// ================================================================
const T_BACK = Math.PI;
const T_DINE = 1.08;
const T_BED = 2.35;

// ── Sofa (opposite door, θ = π) ───────────────────────────────
const sofaMat  = new THREE.MeshStandardMaterial({ color: 0x5b7fa6, roughness: 0.8 });
const sofaDark = new THREE.MeshStandardMaterial({ color: 0x3a5470, roughness: 0.8 });

const T_BIG = T_BACK + 0.30; // move big sofa left (reduces overlap with partition region)
const rBig = 3.25;

// Small sofa (side cushions): move a bit back.
const T_SMALL = T_BACK + 0.30; // keep left-shift consistent so side cushions don't hit partition
const rSmall = 3.55;           // more back (more negative z) while still inside

// Place boxes with local X offsets along the hut tangent direction.
// With hut param: x=r*sinθ, z=r*cosθ, the tangent unit direction equals (cosθ, -sinθ).
function sofaXY(r, th, dxLocal) {
  return {
    x: hutX(r, th) + dxLocal * Math.cos(th),
    z: hutZ(r, th) - dxLocal * Math.sin(th)
  };
}

// Big sofa main blocks (no local X offsets)
makeBox(3.2, 0.4, 1.0, sofaMat, hutX(rBig, T_BIG), 0.4, hutZ(rBig, T_BIG), 0, T_BIG, 0);
makeBox(3.2, 0.8, 0.2, sofaDark, hutX(rBig + 0.32, T_BIG), 0.8, hutZ(rBig + 0.32, T_BIG), 0, T_BIG, 0);

// Side cushions (small sofa pieces) with local X offsets ±1.55
const sideOff = 1.55;
const pL = sofaXY(rSmall, T_SMALL, -sideOff);
const pR = sofaXY(rSmall, T_SMALL, +sideOff);
makeBox(0.2, 0.6, 1.0, sofaDark, pL.x, 0.5, pL.z, 0, T_SMALL, 0);
makeBox(0.2, 0.6, 1.0, sofaDark, pR.x, 0.5, pR.z, 0, T_SMALL, 0);

// Top cushions (still "big" sofa visual) with local X offsets ±0.75
const topOff = 0.75;
const pTL = sofaXY(rBig, T_BIG, -topOff);
const pTR = sofaXY(rBig, T_BIG, +topOff);
makeBox(1.4, 0.18, 0.85, new THREE.MeshStandardMaterial({ color: 0x7aa0c8 }), pTL.x, 0.61, pTL.z, 0, T_BIG, 0);
makeBox(1.4, 0.18, 0.85, new THREE.MeshStandardMaterial({ color: 0x7aa0c8 }), pTR.x, 0.61, pTR.z, 0, T_BIG, 0);

// ── Coffee table (closer to door) ─────────────────────────────
const rCoffee = 2.45;
const cx = hutX(rCoffee, T_BACK);
const cz = hutZ(rCoffee, T_BACK);
makeBox(1.8, 0.08, 0.9, matMarble, cx, 0.5, cz);
[[-0.85,-0.38],[0.85,-0.38],[-0.85,0.38],[0.85,0.38]].forEach(function (o) {
  makeCyl(0.04, 0.04, 0.5, 6, matMetal, cx + o[0], 0.26, cz + o[1]);
});

// ── Armchair ─────────────────────────────────────────────────
const chairMat = new THREE.MeshStandardMaterial({ color: 0xe8c86a, roughness: 0.8 });
const T_CHAIR = T_BACK + 0.42;
const rChair = 4.0;
const ax = hutX(rChair, T_CHAIR);
const az = hutZ(rChair, T_CHAIR);
makeBox(0.85, 0.35, 0.75, chairMat, ax, 0.35, az);
makeBox(0.85, 0.65, 0.12, chairMat, ax, 0.65, az + 0.32);
makeBox(0.12, 0.55, 0.75, chairMat, ax - 0.42, 0.55, az);
makeBox(0.12, 0.55, 0.75, chairMat, ax + 0.42, 0.55, az);

// ── Floor lamp ────────────────────────────────────────────────
const T_LAMP = T_BACK - 0.32;
const rLamp = 3.95;
makeCyl(0.04, 0.08, 1.8, 8, matMetal, hutX(rLamp, T_LAMP), 0.9, hutZ(rLamp, T_LAMP));
makeCyl(0.25, 0.18, 0.35, 12,
  new THREE.MeshStandardMaterial({color:0xfff8e8, emissive:0xffc060, emissiveIntensity:0.8}),
  hutX(rLamp, T_LAMP), 1.85, hutZ(rLamp, T_LAMP)
);

// ── Bookshelf (back wall) ─────────────────────────────────────
const rBook = 5.25;
const bx = hutX(rBook, T_BACK);
const bz = hutZ(rBook, T_BACK);
makeBox(2.0, 2.8, 0.35, matOak, bx, 1.4, bz);
[0.55, 1.1, 1.7, 2.3].forEach(function (sy) {
  makeBox(1.9, 0.06, 0.32, matOak, bx, sy, bz);
});
const bookColors = [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad];
for (let b = 0; b < 5; b++) {
  makeBox(0.12, 0.34, 0.25,
    new THREE.MeshStandardMaterial({color: bookColors[b]}),
    bx - 0.75 + b * 0.3, 0.88, bz
  );
  makeBox(0.12, 0.34, 0.25,
    new THREE.MeshStandardMaterial({color: bookColors[(b+2)%5]}),
    bx - 0.75 + b * 0.3, 1.44, bz
  );
}

// ── Vase on coffee table ──────────────────────────────────────
makeCyl(0.09, 0.12, 0.28, 12,
  new THREE.MeshStandardMaterial({color:0x2c7bb6, roughness:0.3, metalness:0.1}),
  cx, 0.68, cz
);
makeSphere(0.12, 8, 6,
  new THREE.MeshStandardMaterial({color:0xff6b6b}),
  cx, 0.90, cz
);

// ── TV (θ = π, −Z wall; Three.js: x=sin θ, z=cos θ) ───────────
(function tvOnHutWall() {
  const inset = 0.1;
  const r = HR - inset;
  const th = Math.PI;
  const xr = r * Math.sin(th);
  const zr = r * Math.cos(th);
  const matTv = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.2, side: THREE.DoubleSide });
  const matTvGlow = new THREE.MeshStandardMaterial({
    color: 0x223355,
    emissive: 0x112244,
    emissiveIntensity: 0.8,
    side: THREE.DoubleSide
  });
  makeBox(2.5, 1.4, 0.08, matTv, HX + xr, 1.8, HZ + zr, 0, th, 0);
  makeBox(2.3, 1.2, 0.05, matTvGlow, HX + xr * 1.004, 1.8, HZ + zr * 1.004, 0, th, 0);
})();

// ── Paintings (arc around back wall) ──────────────────────────
(function paintingsOnHutWall() {
  const inset = 0.09;
  const r = HR - inset;
  [Math.PI - 0.38, Math.PI, Math.PI + 0.38].forEach(function (th, i) {
    const xr = r * Math.sin(th);
    const zr = r * Math.cos(th);
    const tex = createPaintingTexture(i);
    makeBox(1.0, 0.75, 0.05,
      new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }),
      HX + xr, 2.0, HZ + zr, 0, th, 0
    );
    makeBox(1.12, 0.87, 0.03,
      new THREE.MeshStandardMaterial({
        color: 0xc8960c,
        roughness: 0.2,
        metalness: 0.7,
        side: THREE.DoubleSide
      }),
      HX + xr * 1.006, 2.0, HZ + zr * 1.006, 0, th, 0
    );
  });
})();

// ================================================================
//  Kitchen / dining (θ ~ 1.0 rad, away from door θ≈0)
// ================================================================
const rDine = 3.75;
const tx = hutX(rDine, T_DINE);
const tz = hutZ(rDine, T_DINE);
makeBox(2.0, 0.08, 1.0, matMarble, tx, 0.78, tz);
[[-0.75,-0.42],[0.75,-0.42],[-0.75,0.42],[0.75,0.42]].forEach(function (o) {
  makeCyl(0.05, 0.05, 0.78, 6, matOak, tx + o[0], 0.39, tz + o[1]);
});

const dChairColors = [0xd35400, 0xe67e22, 0xd35400, 0xe67e22];
const chairRs = [3.15, 3.15, 4.35, 4.35];
const chairTs = [T_DINE - 0.22, T_DINE + 0.22, T_DINE - 0.18, T_DINE + 0.18];
chairRs.forEach(function (rr, i) {
  const dc = new THREE.MeshStandardMaterial({color: dChairColors[i], roughness:0.7});
  const qx = hutX(rr, chairTs[i]);
  const qz = hutZ(rr, chairTs[i]);
  makeBox(0.52, 0.06, 0.52, dc, qx, 0.46, qz);
  makeBox(0.52, 0.55, 0.06, dc, qx, 0.74, qz + (i < 2 ? (i === 0 ? 0.22 : -0.22) : 0));
  [[-0.2,-0.2],[0.2,-0.2],[-0.2,0.2],[0.2,0.2]].forEach(function (o) {
    makeCyl(0.025, 0.025, 0.46, 6, matOak, qx + o[0], 0.23, qz + o[1]);
  });
});

const rKit = 4.95;
const kx = hutX(rKit, T_DINE + 0.08);
const kz = hutZ(rKit, T_DINE + 0.08);
makeBox(3.2, 0.1, 0.65, matMarble, kx, 0.95, kz);
makeBox(3.2, 0.88, 0.65,
  new THREE.MeshStandardMaterial({color:0xfafafa, roughness:0.8}),
  kx, 0.46, kz
);
makeBox(3.0, 0.75, 0.38,
  new THREE.MeshStandardMaterial({color:0xf5f0e8, roughness:0.7}),
  kx, 2.35, kz - 0.12
);
makeBox(0.55, 0.08, 0.42,
  new THREE.MeshStandardMaterial({color:0xbbbbcc, roughness:0.2, metalness:0.7}),
  kx + 0.9, 0.97, kz
);
makeCyl(0.025, 0.025, 0.25, 6, matMetal, kx + 0.9, 1.12, kz + 0.28);
makeBox(0.18, 0.025, 0.025, matMetal, kx + 0.9, 1.25, kz + 0.2);

makeBox(0.75, 1.8, 0.65,
  new THREE.MeshStandardMaterial({color:0xd0d0d8, roughness:0.3, metalness:0.5}),
  hutX(5.1, T_DINE - 0.15), 0.9, hutZ(5.1, T_DINE - 0.15)
);

makeCyl(0.28, 0.22, 0.2, 10,
  new THREE.MeshStandardMaterial({color:0xffffff, emissive:0xffffcc, emissiveIntensity:0.6}),
  hutX(4.2, T_DINE), 2.85, hutZ(4.2, T_DINE)
);

// ================================================================
//  Bedroom (polar; θ = T_BED, keep r < HR − 0.4)
// ================================================================
const rBed = 3.35;
const bedCx = hutX(rBed, T_BED);
const bedCz = hutZ(rBed, T_BED);
makeBox(1.85, 0.2, 2.45, matOak, bedCx, 0.15, bedCz);
makeBox(1.75, 0.32, 2.35,
  new THREE.MeshStandardMaterial({color:0xfafafa, roughness:1}),
  bedCx, 0.46, bedCz
);
const hbZ = bedCz - 1.22;
makeBox(1.85, 0.85, 0.12, matOak, bedCx, 0.58, hbZ);
makeBox(0.65, 0.12, 0.5,
  new THREE.MeshStandardMaterial({color:0xe8e0f0, roughness:0.95}),
  bedCx - 0.48, 0.7, hbZ + 0.35
);
makeBox(0.65, 0.12, 0.5,
  new THREE.MeshStandardMaterial({color:0xf0e8e8, roughness:0.95}),
  bedCx + 0.48, 0.7, hbZ + 0.35
);
makeBox(1.65, 0.16, 1.55,
  new THREE.MeshStandardMaterial({color:0xb5cfe0, roughness:1}),
  bedCx, 0.66, bedCz + 0.35
);

const sideX = bedCx + 1.15;
const sideZ = bedCz - 0.15;
makeBox(0.5, 0.58, 0.42, matOak, sideX, 0.29, sideZ);
makeBox(0.55, 0.06, 0.48, matOak, sideX, 0.61, sideZ);
makeCyl(0.06, 0.06, 0.38, 8, matMetal, sideX, 0.82, sideZ);
makeCyl(0.16, 0.11, 0.2, 10,
  new THREE.MeshStandardMaterial({color:0xfff5e0, emissive:0xffcc80, emissiveIntensity:0.7}),
  sideX, 1.03, sideZ
);

const rWard = 5.05;
const wx = hutX(rWard, T_BED);
const wz = hutZ(rWard, T_BED);
const cB = Math.cos(T_BED);
const sB = Math.sin(T_BED);
makeBox(1.9, 2.4, 0.52, matOak, wx, 1.22, wz, 0, T_BED, 0);
makeCyl(0.03, 0.03, 0.28, 6, matMetal, wx + 0.52 * cB, 1.36, wz - 0.52 * sB, Math.PI / 2, T_BED, 0);
makeCyl(0.03, 0.03, 0.28, 6, matMetal, wx - 0.52 * cB, 1.36, wz + 0.52 * sB, Math.PI / 2, T_BED, 0);

const thMir = T_BED - 0.55;
const mirR = HR - 0.12;
const mirX = mirR * Math.sin(thMir);
const mirZ = mirR * Math.cos(thMir);
makeBox(0.04, 1.15, 0.62, matGlass, HX + mirX * 0.99, 1.48, HZ + mirZ * 0.99, 0, thMir, 0);
makeBox(0.02, 1.25, 0.72,
  new THREE.MeshStandardMaterial({color:0x8B6914, roughness:0.3, metalness:0.5}),
  HX + mirX * 0.985, 1.48, HZ + mirZ * 0.985, 0, thMir, 0
);

// ================================================================
//  GARDEN & FOUNTAIN (animated waterfall – Requirement: animation)
// ================================================================

// Fountain basin
makeCyl(1.4, 1.6, 0.4, 24, matPath, -8, 0.2, 8);

// Fountain pedestal
makeCyl(0.25, 0.3, 0.9, 12, matPath, -8, 0.65, 8);

// Water shader pool on top of basin
const waterPool = new THREE.Mesh(
  new THREE.CircleGeometry(1.3, 32),
  waterMaterial
);
waterPool.rotation.x = -Math.PI / 2;
waterPool.position.set(-8, 0.42, 8);
scene.add(waterPool);

// Fountain spout
makeCyl(0.06, 0.06, 0.5, 8, matMetal, -8, 1.15, 8);

// Waterfall particles – stored for animation
const waterfallParticles = [];
const particleMat = new THREE.MeshBasicMaterial({
  color: 0x88ccff, transparent: true, opacity: 0.6
});
for (let i = 0; i < 40; i++) {
  const p = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 4, 4),
    particleMat
  );
  // Random angle and phase
  p.userData.angle  = Math.random() * Math.PI * 2;
  p.userData.phase  = Math.random() * Math.PI * 2;
  p.userData.speed  = 0.8 + Math.random() * 0.6;
  p.userData.radius = 0.1 + Math.random() * 0.5;
  scene.add(p);
  waterfallParticles.push(p);
}

// ── Patio (stone slabs behind house entrance) ─────────────────
makeBox(6, 0.08, 4, matPath, -8, 0.04, 6.5);

// ── Garden bench ─────────────────────────────────────────────
makeBox(1.5, 0.08, 0.5, matOak, -8, 0.55, 4.5);
makeCyl(0.04, 0.04, 0.5, 6, matOak, -8.6, 0.28, 4.5);
makeCyl(0.04, 0.04, 0.5, 6, matOak, -7.4, 0.28, 4.5);
makeBox(1.5, 0.08, 0.1, matOak, -8, 0.7, 4.74);  // backrest

// ── Extra primitives (course requirement: varied geometry types) ──
// Torus — metal garden decor ring
const torusGarden = new THREE.Mesh(
  new THREE.TorusGeometry(0.4, 0.05, 10, 28),
  matMetal
);
torusGarden.position.set(-6.2, 0.45, 6.5);
torusGarden.rotation.x = Math.PI / 2;
torusGarden.castShadow = true;
torusGarden.receiveShadow = true;
scene.add(torusGarden);

// Cone — small boundary marker near path
const coneMark = new THREE.Mesh(
  new THREE.ConeGeometry(0.22, 0.55, 10),
  new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.95 })
);
coneMark.position.set(-5.4, 0.28, 7.1);
coneMark.castShadow = true;
scene.add(coneMark);

// ================================================================
//  FIRST-PERSON CONTROLLER
//  The scene UI appears immediately on Start (does not wait on pointer lock).
//  Pointer lock is requested after; if it fails, hold left-click and drag on
//  the canvas to look around. ESC releases the mouse cursor only.
// ================================================================
const keys = {};
let yaw = 0;
let pitch = 0;
let sceneActive = false;
let pointerLocked = false;
let lookDrag = false;

const lockEl = document.getElementById('lockscreen');
const hudEl = document.getElementById('hud');
const canvasEl = renderer.domElement;

function applyLook(dx, dy) {
  yaw -= dx * 0.002;
  pitch -= dy * 0.002;
  pitch = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, pitch));
}

function showSceneUI() {
  if (sceneActive) return;
  sceneActive = true;
  lockEl.style.display = 'none';
  hudEl.style.display = 'block';
}

function isLockScreenVisible() {
  return getComputedStyle(lockEl).display !== 'none';
}

function startExperience() {
  if (sceneActive) return;
  showSceneUI();
  try {
    if (canvasEl.requestPointerLock) {
      const ret = canvasEl.requestPointerLock();
      if (ret != null && typeof ret.then === 'function') {
        ret.catch(function () { /* keep drag-to-look */ });
      }
    }
  } catch (err) { /* drag-to-look */ }
}

document.getElementById('btn-enter').addEventListener('click', function (e) {
  e.stopPropagation();
  startExperience();
});
lockEl.addEventListener('click', function () {
  startExperience();
});

function onKeyDown(e) {
  keys[e.code] = true;
  const isEnter =
    e.key === 'Enter' ||
    e.code === 'Enter' ||
    e.code === 'NumpadEnter';
  if (isEnter && isLockScreenVisible()) {
    e.preventDefault();
    startExperience();
  }
}
window.addEventListener('keydown', onKeyDown, true);

document.addEventListener('keyup', function (e) {
  keys[e.code] = false;
});

document.addEventListener('mousemove', function (e) {
  if (!sceneActive) return;
  if (pointerLocked) {
    applyLook(e.movementX, e.movementY);
  } else if (lookDrag && (e.buttons & 1)) {
    applyLook(e.movementX, e.movementY);
  }
});

canvasEl.addEventListener('mousedown', function (e) {
  if (sceneActive && !pointerLocked && e.button === 0) lookDrag = true;
});
window.addEventListener('mouseup', function () {
  lookDrag = false;
});
window.addEventListener('blur', function () {
  lookDrag = false;
});

document.addEventListener('pointerlockchange', function () {
  pointerLocked = document.pointerLockElement === canvasEl;
});

window.startExperience = startExperience;
window.enterScene = startExperience;

requestAnimationFrame(function () {
  lockEl.focus({ preventScroll: true });
});

// Camera move direction helpers
const moveDir = new THREE.Vector3();
const camDir = new THREE.Vector3();
const prevCamXZ = new THREE.Vector3();

/** Door wedge centered at θ = 0 (+Z), same as CylinderGeometry start gap. */
function isInDoorGap(theta) {
  let a = theta;
  const twoPi = Math.PI * 2;
  while (a > Math.PI) a -= twoPi;
  while (a < -Math.PI) a += twoPi;
  return Math.abs(a) < doorGap / 2;
}

/**
 * Horizontal collision with the round hut shell (same HR / doorGap as geometry).
 * Door wedge: no radial block so you can walk through the opening.
 */
const PLAYER_COLLISION_R = 0.42;

function resolveHutWallXZ(pos, prev) {
  const dx = pos.x - HX;
  const dz = pos.z - HZ;
  const d = Math.hypot(dx, dz);
  const theta = Math.atan2(dx, dz);
  if (isInDoorGap(theta)) return;

  const R_IN = HR - PLAYER_COLLISION_R;
  const R_OUT = HR + PLAYER_COLLISION_R;
  const pd = Math.hypot(prev.x - HX, prev.z - HZ);

  if (d > R_IN && d < R_OUT) {
    if (pd <= HR) {
      const s = R_IN / d;
      pos.x = HX + dx * s;
      pos.z = HZ + dz * s;
    } else {
      const s = R_OUT / d;
      pos.x = HX + dx * s;
      pos.z = HZ + dz * s;
    }
  }
}

/** Interior partition wall (same placement as makeBox divider). */
const PART_CX = HX + 1.2;
const PART_HALF_W = WT * 0.45;
const PART_HALF_D = 3.6;
const PART_Z = HZ - 1.8;

function resolvePartitionXZ(pos) {
  const minX = PART_CX - PART_HALF_W - PLAYER_COLLISION_R;
  const maxX = PART_CX + PART_HALF_W + PLAYER_COLLISION_R;
  const minZ = PART_Z - PART_HALF_D - PLAYER_COLLISION_R;
  const maxZ = PART_Z + PART_HALF_D + PLAYER_COLLISION_R;
  if (pos.x < minX || pos.x > maxX || pos.z < minZ || pos.z > maxZ) return;
  const dl = pos.x - minX;
  const dr = maxX - pos.x;
  const db = pos.z - minZ;
  const df = maxZ - pos.z;
  const m = Math.min(dl, dr, db, df);
  if (m === dl) pos.x = minX;
  else if (m === dr) pos.x = maxX;
  else if (m === db) pos.z = minZ;
  else pos.z = maxZ;
}

function updateCamera(dt) {
  if (!sceneActive) return;

  const speed = keys['ShiftLeft'] || keys['ShiftRight'] ? 6.0 : 2.8;

  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

  prevCamXZ.set(camera.position.x, 0, camera.position.z);

  moveDir.set(0, 0, 0);
  if (keys['KeyW'] || keys['ArrowUp'])    moveDir.z -= 1;
  if (keys['KeyS'] || keys['ArrowDown'])  moveDir.z += 1;
  if (keys['KeyA'] || keys['ArrowLeft'])  moveDir.x -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) moveDir.x += 1;

  if (moveDir.length() > 0) {
    moveDir.normalize();
    camera.getWorldDirection(camDir);
    camDir.y = 0;
    camDir.normalize();

    const right = new THREE.Vector3();
    right.crossVectors(camDir, new THREE.Vector3(0, 1, 0));

    camera.position.addScaledVector(camDir, -moveDir.z * speed * dt);
    camera.position.addScaledVector(right,   moveDir.x * speed * dt);
  }

  resolveHutWallXZ(camera.position, prevCamXZ);
  resolvePartitionXZ(camera.position);

  camera.position.y = 1.7;
  camera.position.x = Math.max(-22, Math.min(22, camera.position.x));
  camera.position.z = Math.max(-16, Math.min(15, camera.position.z));
}

// ================================================================
//  WINDOW RESIZE
// ================================================================
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ================================================================
//  ANIMATION LOOP
// ================================================================
let prevTime = performance.now();

function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  const dt  = Math.min((now - prevTime) / 1000, 0.1);
  prevTime  = now;

  const elapsed = clock.getElapsedTime();

  // ── Update shader uniforms ────────────────────────────────
  skyUniforms.uTime.value   = elapsed;
  waterUniforms.uTime.value = elapsed;

  // ── Animate waterfall particles ───────────────────────────
  waterfallParticles.forEach((p, i) => {
    const t    = (elapsed * p.userData.speed + p.userData.phase) % 2;
    // Rises from top of spout, then falls outward
    const rise = t < 0.4 ? t / 0.4 : 1;
    const fall = t > 0.4 ? (t - 0.4) / 1.6 : 0;
    p.position.set(
      -8 + Math.cos(p.userData.angle) * p.userData.radius * fall * 1.3,
       1.4 + rise * 0.6 - fall * fall * 1.2,
       8 + Math.sin(p.userData.angle) * p.userData.radius * fall * 1.3
    );
    // Fade as it falls
    p.material.opacity = 0.6 * (1 - fall * 0.8);
  });

  // ── Lamp flicker (very subtle) ────────────────────────────
  lampLiving.intensity  = 1.8 + Math.sin(elapsed * 7.3) * 0.04;
  lampKitchen.intensity = 1.5 + Math.sin(elapsed * 5.7) * 0.03;

  // ── First-person movement ─────────────────────────────────
  updateCamera(dt);

  // ── FPS counter ───────────────────────────────────────────
  fpsCount++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    fps      = Math.round(fpsCount / fpsTimer);
    fpsCount = 0;
    fpsTimer = 0;
    statEl.textContent = `FPS: ${fps}`;
  }

  renderer.render(scene, camera);
}

animate();
