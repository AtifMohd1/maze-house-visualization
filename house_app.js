/* ========================================================================
   COSC 3306 – Introduction to Computer Graphics
   Final Project: Architectural House Visualization (Three.js)

   Team members (edit with your names):
   • [Student 1]
   • [Student 2]
   • [Student 3]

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
//  HOUSE STRUCTURE
//  Coordinates: house centred near (0, 0, -4)
//  Width=14, Depth=12, Wall height=3.2
// ================================================================
const HX = 0, HZ = -4;   // house centre
const HW = 14, HD = 12, HH = 3.2;  // house Width, Depth, Height
const WT = 0.25;          // wall thickness

// ── Floor ────────────────────────────────────────────────────
makeBox(HW, 0.12, HD, matFloor, HX, 0.06, HZ);

// ── Ceiling ──────────────────────────────────────────────────
makeBox(HW, 0.12, HD, matCeiling, HX, HH + 0.06, HZ);

// ── Exterior Walls (brick) ────────────────────────────────────
// Front wall (with doorway gap and window openings)
// Left portion of front wall (left of door)
makeBox(5.0, HH, WT, matBrick, HX - 4.25, HH/2, HZ + HD/2);
// Right portion of front wall (right of door)
makeBox(5.0, HH, WT, matBrick, HX + 4.25, HH/2, HZ + HD/2);
// Door lintel above door gap
makeBox(2.0, 0.35, WT, matBrick, HX, HH - 0.175, HZ + HD/2);
// Window in front wall (left side) – using glass
makeBox(1.5, 1.2, WT * 0.5, matGlass, HX - 5.5, 1.8, HZ + HD/2);
// Window frame left
makeBox(1.7, 1.4, WT, matBrick, HX - 5.5, 1.8, HZ + HD/2);
makeBox(1.5, 1.2, WT * 0.5, matGlass, HX - 5.5, 1.8, HZ + HD/2);

// Back wall
makeBox(HW, HH, WT, matBrick, HX, HH/2, HZ - HD/2);

// Left wall (with window)
makeBox(WT, HH, HD, matBrick, HX - HW/2, HH/2, HZ);
// Right wall (with window)
makeBox(WT, HH, HD, matBrick, HX + HW/2, HH/2, HZ);

// Windows on side walls
[[HX - HW/2, 1.8, HZ - 2],[HX + HW/2, 1.8, HZ - 2]].forEach(([x,y,z]) => {
  makeBox(WT * 0.4, 1.2, 1.5, matGlass, x, y, z);
});

// ── Interior partition wall (divides living / bedroom) ────────
makeBox(WT, HH, 8, matWhite, HX + 1.5, HH/2, HZ - 2);
// Interior door gap (already open – leave a gap by offsetting wall segments)
// North half
makeBox(WT, HH, 3.5, matWhite, HX + 1.5, HH/2, HZ - 5.25);
// South half (with doorway gap)
makeBox(WT, HH, 2.5, matWhite, HX + 1.5, HH/2, HZ + 1.25);
makeBox(WT, 0.4, 1.2, matWhite, HX + 1.5, HH - 0.2, HZ - 0.4); // lintel

// ── Roof (triangular prism via CylinderGeometry with 3 sides) ─
// Gabled roof: two sloping panels + gable end walls
// Left slope
makeBox(8.0, 0.15, HD + 0.3, matRoof,
  HX - 3.2, HH + 1.5, HZ, 0, 0, -Math.PI/5.5);
// Right slope
makeBox(8.0, 0.15, HD + 0.3, matRoof,
  HX + 3.2, HH + 1.5, HZ, 0, 0, Math.PI/5.5);
// Ridge beam
makeBox(0.3, 0.25, HD + 0.3, matRoof, HX, HH + 2.58, HZ);
// Gable ends (triangles approximated with boxes)
makeBox(HW + 0.3, 0.15, WT, matBrick, HX, HH + 0.8, HZ + HD/2);
makeBox(HW + 0.3, 0.15, WT, matBrick, HX, HH + 0.8, HZ - HD/2);

// ── Front Door ───────────────────────────────────────────────
const doorMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.6 });
makeBox(0.06, 2.4, 1.1, doorMat, HX - 0.54, 1.2, HZ + HD/2 + 0.01);
makeBox(0.06, 2.4, 1.1, doorMat, HX + 0.54, 1.2, HZ + HD/2 + 0.01);
// Door handle
makeSphere(0.06, 8, 8,
  new THREE.MeshStandardMaterial({ color: 0xddaa44, roughness: 0.1, metalness: 0.9 }),
  HX + 0.54 - 0.12, 1.1, HZ + HD/2 + 0.1
);

// Doorstep
makeBox(2.5, 0.12, 0.6, matPath, HX, 0.06, HZ + HD/2 + 0.3);

// ── Chimney ──────────────────────────────────────────────────
makeBox(1.0, 2.0, 1.0, matBrick, HX - 3, HH + 1.5, HZ - HD/4);
makeBox(1.2, 0.15, 1.2, matDark, HX - 3, HH + 2.56, HZ - HD/4); // cap

// ================================================================
//  FURNITURE — Living Room (left side of house)
// ================================================================

// ── Sofa ─────────────────────────────────────────────────────
const sofaMat  = new THREE.MeshStandardMaterial({ color: 0x5b7fa6, roughness: 0.8 });
const sofaDark = new THREE.MeshStandardMaterial({ color: 0x3a5470, roughness: 0.8 });
// Seat
makeBox(3.2, 0.4, 1.0, sofaMat, HX - 3.5, 0.4, HZ + 3.0);
// Back
makeBox(3.2, 0.8, 0.2, sofaDark, HX - 3.5, 0.8, HZ + 3.5);
// Arms
makeBox(0.2, 0.6, 1.0, sofaDark, HX - 5.05, 0.5, HZ + 3.0);
makeBox(0.2, 0.6, 1.0, sofaDark, HX - 1.95, 0.5, HZ + 3.0);
// Cushions
makeBox(1.4, 0.18, 0.85, new THREE.MeshStandardMaterial({color:0x7aa0c8}), HX - 4.15, 0.61, HZ + 3.0);
makeBox(1.4, 0.18, 0.85, new THREE.MeshStandardMaterial({color:0x7aa0c8}), HX - 2.75, 0.61, HZ + 3.0);

// ── Coffee Table ──────────────────────────────────────────────
makeBox(1.8, 0.08, 0.9, matMarble, HX - 3.5, 0.5, HZ + 1.5);
// Legs
[[-4.3,1.1],[-2.7,1.1],[-4.3,1.9],[-2.7,1.9]].forEach(([x,z]) =>
  makeCyl(0.04, 0.04, 0.5, 6, matMetal, x, 0.26, z)
);

// ── Armchair ─────────────────────────────────────────────────
const chairMat = new THREE.MeshStandardMaterial({ color: 0xe8c86a, roughness: 0.8 });
makeBox(0.85, 0.35, 0.75, chairMat, HX - 5.8, 0.35, HZ + 1.2);
makeBox(0.85, 0.65, 0.12, chairMat, HX - 5.8, 0.65, HZ + 1.58);
makeBox(0.12, 0.55, 0.75, chairMat, HX - 6.2, 0.55, HZ + 1.2);
makeBox(0.12, 0.55, 0.75, chairMat, HX - 5.4, 0.55, HZ + 1.2);

// ── Floor Lamp ────────────────────────────────────────────────
makeCyl(0.04, 0.08, 1.8, 8, matMetal, HX - 5.5, 0.9, HZ + 3.8);
makeCyl(0.25, 0.18, 0.35, 12,
  new THREE.MeshStandardMaterial({color:0xfff8e8, emissive:0xffc060, emissiveIntensity:0.8}),
  HX - 5.5, 1.85, HZ + 3.8
);

// ── Bookshelf (against back wall) ────────────────────────────
makeBox(2.0, 2.8, 0.35, matOak, HX - 5.5, 1.4, HZ - 5.7);
// Shelves
[0.55, 1.1, 1.7, 2.3].forEach(sy =>
  makeBox(1.9, 0.06, 0.32, matOak, HX - 5.5, sy, HZ - 5.7)
);
// Books (colourful boxes)
const bookColors = [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad];
for (let b = 0; b < 5; b++) {
  makeBox(0.12, 0.34, 0.25,
    new THREE.MeshStandardMaterial({color: bookColors[b]}),
    HX - 6.1 + b * 0.3, 0.88, HZ - 5.7
  );
  makeBox(0.12, 0.34, 0.25,
    new THREE.MeshStandardMaterial({color: bookColors[(b+2)%5]}),
    HX - 6.1 + b * 0.3, 1.44, HZ - 5.7
  );
}

// ── Vase on coffee table ──────────────────────────────────────
makeCyl(0.09, 0.12, 0.28, 12,
  new THREE.MeshStandardMaterial({color:0x2c7bb6, roughness:0.3, metalness:0.1}),
  HX - 3.5, 0.68, HZ + 1.5
);
// Flower in vase
makeSphere(0.12, 8, 6,
  new THREE.MeshStandardMaterial({color:0xff6b6b}),
  HX - 3.5, 0.90, HZ + 1.5
);

// ── TV / Screen on wall ───────────────────────────────────────
makeBox(2.5, 1.4, 0.08,
  new THREE.MeshStandardMaterial({color:0x0a0a0a, roughness:0.2}),
  HX - 3.5, 1.8, HZ - 5.6
);
// Screen glow
makeBox(2.3, 1.2, 0.05,
  new THREE.MeshStandardMaterial({
    color:0x223355, emissive:0x112244, emissiveIntensity:0.8
  }),
  HX - 3.5, 1.8, HZ - 5.55
);

// ── Paintings on wall ─────────────────────────────────────────
[0, 1, 2].forEach((i) => {
  const tex = createPaintingTexture(i);
  makeBox(1.0, 0.75, 0.05,
    new THREE.MeshStandardMaterial({map: tex}),
    HX - 6.7, 2.0, HZ - 2 + i * 2.5
  );
  // Gold frame
  makeBox(1.12, 0.87, 0.03,
    new THREE.MeshStandardMaterial({color:0xc8960c, roughness:0.2, metalness:0.7}),
    HX - 6.72, 2.0, HZ - 2 + i * 2.5
  );
});

// ================================================================
//  FURNITURE — Kitchen / Dining (right side)
// ================================================================

// ── Dining Table ──────────────────────────────────────────────
makeBox(2.2, 0.08, 1.1, matMarble, HX + 4.5, 0.78, HZ + 2.0);
// Table legs
[[3.5,1.5],[5.5,1.5],[3.5,2.5],[5.5,2.5]].forEach(([x,z]) =>
  makeCyl(0.05, 0.05, 0.78, 6, matOak, x, 0.39, z)
);

// ── Dining Chairs (4 around table) ───────────────────────────
const dChairColors = [0xd35400, 0xe67e22, 0xd35400, 0xe67e22];
[[4.5,0.8],[4.5,3.2],[3.2,2.0],[5.8,2.0]].forEach(([x,z], i) => {
  const dc = new THREE.MeshStandardMaterial({color: dChairColors[i], roughness:0.7});
  makeBox(0.55, 0.06, 0.55, dc, x, 0.46, z);
  makeBox(0.55, 0.6, 0.06, dc, x, 0.76, z + (i<2? 0.25*(i===0?1:-1): 0));
  [[x-0.22, z-0.22],[x+0.22, z-0.22],[x-0.22, z+0.22],[x+0.22, z+0.22]].forEach(([lx,lz]) =>
    makeCyl(0.025, 0.025, 0.46, 6, matOak, lx, 0.23, lz)
  );
});

// ── Kitchen Counter ───────────────────────────────────────────
makeBox(5.0, 0.1, 0.7, matMarble, HX + 4.2, 0.95, HZ - 4.5);
makeBox(5.0, 0.92, 0.7,
  new THREE.MeshStandardMaterial({color:0xfafafa, roughness:0.8}),
  HX + 4.2, 0.46, HZ - 4.5
);
// Upper cabinets
makeBox(5.0, 0.8, 0.4,
  new THREE.MeshStandardMaterial({color:0xf5f0e8, roughness:0.7}),
  HX + 4.2, 2.4, HZ - 4.7
);
// Sink (dark box cutout look)
makeBox(0.6, 0.08, 0.45,
  new THREE.MeshStandardMaterial({color:0xbbbbcc, roughness:0.2, metalness:0.7}),
  HX + 5.5, 0.97, HZ - 4.5
);
// Faucet
makeCyl(0.025, 0.025, 0.25, 6, matMetal, HX + 5.5, 1.12, HZ - 4.25);
makeBox(0.18, 0.025, 0.025, matMetal, HX + 5.5, 1.25, HZ - 4.33);

// ── Refrigerator ──────────────────────────────────────────────
makeBox(0.8, 1.85, 0.7,
  new THREE.MeshStandardMaterial({color:0xd0d0d8, roughness:0.3, metalness:0.5}),
  HX + 6.4, 0.93, HZ - 4.7
);

// ── Overhead kitchen lamp ─────────────────────────────────────
makeCyl(0.28, 0.22, 0.2, 10,
  new THREE.MeshStandardMaterial({color:0xffffff, emissive:0xffffcc, emissiveIntensity:0.6}),
  HX + 4, 2.85, HZ - 3.5
);

// ================================================================
//  BEDROOM (right of partition wall, far section)
// ================================================================

// ── Bed ───────────────────────────────────────────────────────
// Bed frame
makeBox(2.0, 0.2, 2.8, matOak, HX + 4.5, 0.15, HZ - 3.5);
// Mattress
makeBox(1.9, 0.35, 2.6,
  new THREE.MeshStandardMaterial({color:0xfafafa, roughness:1}),
  HX + 4.5, 0.48, HZ - 3.5
);
// Headboard
makeBox(2.0, 0.9, 0.12, matOak, HX + 4.5, 0.6, HZ - 4.85);
// Pillow
makeBox(0.7, 0.14, 0.55,
  new THREE.MeshStandardMaterial({color:0xe8e0f0, roughness:0.95}),
  HX + 3.9, 0.72, HZ - 4.55
);
makeBox(0.7, 0.14, 0.55,
  new THREE.MeshStandardMaterial({color:0xf0e8e8, roughness:0.95}),
  HX + 5.1, 0.72, HZ - 4.55
);
// Duvet
makeBox(1.8, 0.18, 1.8,
  new THREE.MeshStandardMaterial({color:0xb5cfe0, roughness:1}),
  HX + 4.5, 0.68, HZ - 2.8
);

// ── Bedside Table ─────────────────────────────────────────────
makeBox(0.55, 0.6, 0.45, matOak, HX + 5.8, 0.3, HZ - 4.5);
makeBox(0.6, 0.06, 0.5, matOak, HX + 5.8, 0.63, HZ - 4.5);
// Bedside lamp
makeCyl(0.06, 0.06, 0.4, 8, matMetal, HX + 5.8, 0.85, HZ - 4.5);
makeCyl(0.18, 0.12, 0.22, 10,
  new THREE.MeshStandardMaterial({color:0xfff5e0, emissive:0xffcc80, emissiveIntensity:0.7}),
  HX + 5.8, 1.07, HZ - 4.5
);

// ── Wardrobe ──────────────────────────────────────────────────
makeBox(2.2, 2.5, 0.6, matOak, HX + 4.5, 1.25, HZ - 5.65);
// Wardrobe handles
makeCyl(0.03, 0.03, 0.3, 6, matMetal, HX + 3.65, 1.4, HZ - 5.37, Math.PI/2, 0, 0);
makeCyl(0.03, 0.03, 0.3, 6, matMetal, HX + 5.35, 1.4, HZ - 5.37, Math.PI/2, 0, 0);

// ── Mirror ────────────────────────────────────────────────────
makeBox(0.04, 1.2, 0.7, matGlass, HX + 6.8, 1.5, HZ - 3.2);
makeBox(0.02, 1.3, 0.8,
  new THREE.MeshStandardMaterial({color:0x8B6914, roughness:0.3, metalness:0.5}),
  HX + 6.82, 1.5, HZ - 3.2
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
const camDir  = new THREE.Vector3();

function updateCamera(dt) {
  if (!sceneActive) return;

  const speed = keys['ShiftLeft'] || keys['ShiftRight'] ? 6.0 : 2.8;

  camera.rotation.order = 'YXZ';
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;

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

  // Keep eye height at 1.7m
  camera.position.y = 1.7;
  // Clamp within a wide boundary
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
