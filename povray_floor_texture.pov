// ============================================================
// POV-Ray Source Code: Hardwood Floor Texture
// Course: COSC 3306 – Introduction to Computer Graphics
// Description: Generates a ray-traced hardwood floor texture
//              with realistic wood grain, planks, and shading.
//              Render at 512x512 or 1024x1024 and save as
//              floor_texture.png for use in Three.js.
// ============================================================

#version 3.7;
global_settings { assumed_gamma 1.0 }

// ── Camera ──────────────────────────────────────────────────
// Top-down orthographic-like view to capture the flat texture
camera {
  orthographic
  location  <0, 10, 0>       // directly above the floor plane
  look_at   <0,  0, 0>
  right     x * 10            // width of capture region
  up        z * 10            // height of capture region
}

// ── Lighting ────────────────────────────────────────────────
// Soft area light to give gentle shading without harsh shadows
light_source {
  <5, 15, -5>
  color rgb <1.0, 0.95, 0.85>   // warm sunlight tint
  area_light
    <2, 0, 0>, <0, 0, 2>        // 2×2 area light
    4, 4                         // 4×4 sample grid
  adaptive 1
  jitter
}

// Gentle fill light from opposite side to reduce harsh shadows
light_source {
  <-5, 12, 5>
  color rgb <0.4, 0.4, 0.5>
}

// ── Wood Grain Macro ────────────────────────────────────────
// Defines a single wood-plank finish using wood pigment pattern
#macro WoodPlank(DarkColor, LightColor, Turbulence, Rings)
  texture {
    pigment {
      wood
      color_map {
        [0.00  color DarkColor ]
        [0.30  color LightColor]
        [0.60  color DarkColor ]
        [0.85  color LightColor]
        [1.00  color DarkColor ]
      }
      turbulence Turbulence     // controls grain waviness
      lambda     2.0
      omega      0.5
      octaves    6
      scale      <0.15, 1, Rings>  // stretch rings along plank
      rotate     y * 90            // orient grain along X axis
    }
    finish {
      ambient    0.15
      diffuse    0.75
      specular   0.25
      roughness  0.08
      reflection { 0.05 }        // slight floor sheen
    }
    normal {
      bumps 0.04                 // subtle surface micro-bumps
      scale 0.05
    }
  }
#end

// ── Floor Plane ─────────────────────────────────────────────
// The main floor rendered as a flat box (thin slab)
// Plank rows are simulated via alternating textures tiled in Z
plane {
  y, 0                           // horizontal plane at y=0

  // Primary hardwood finish – rich oak tones
  texture {
    pigment {
      wood
      color_map {
        [0.00  color rgb <0.28, 0.16, 0.06>]   // dark walnut
        [0.20  color rgb <0.55, 0.33, 0.13>]   // mid oak
        [0.45  color rgb <0.72, 0.50, 0.25>]   // light oak
        [0.65  color rgb <0.55, 0.33, 0.13>]   // mid oak
        [0.85  color rgb <0.35, 0.20, 0.08>]   // dark walnut
        [1.00  color rgb <0.28, 0.16, 0.06>]   // dark walnut
      }
      turbulence 0.08
      lambda     2.5
      omega      0.45
      octaves    7
      // Scale to produce ~10 plank-widths across the texture
      scale      <0.9, 1.0, 0.12>
      rotate     y * 90
    }
    finish {
      ambient    0.12
      diffuse    0.80
      specular   0.30
      roughness  0.06
      reflection { 0.08 fresnel on }
      conserve_energy
    }
    // Cross-grain micro-bumps for realism
    normal {
      wood 0.06
      scale      <0.9, 1.0, 0.12>
      rotate     y * 90
      turbulence 0.05
    }
  }
}

// ── Plank Gap Lines ─────────────────────────────────────────
// Thin dark boxes simulating the gaps between planks
// Spaced every 1.0 unit in the Z direction (10 planks visible)
#declare GapColor = rgb <0.10, 0.06, 0.02>;
#declare GapWidth = 0.02;
#declare PlankSpacing = 1.0;
#declare GapCount = 10;

#declare i = 0;
#while (i <= GapCount)
  box {
    <-5, -0.01, (i * PlankSpacing) - 5 - GapWidth/2>,
    < 5,  0.01, (i * PlankSpacing) - 5 + GapWidth/2>
    pigment { color GapColor }
    finish  { ambient 0.05 diffuse 0.5 }
  }
  #declare i = i + 1;
#end

// ── Staggered End Joints ────────────────────────────────────
// Vertical gap lines offset every other plank row for realism
#declare j = 0;
#while (j < GapCount)
  // Even rows: joint at x = -1.5
  box {
    <-1.5 - GapWidth/2, -0.01, (j * PlankSpacing) - 5>,
    <-1.5 + GapWidth/2,  0.01, (j * PlankSpacing) - 5 + PlankSpacing>
    pigment { color GapColor }
    finish  { ambient 0.05 diffuse 0.5 }
  }
  // Odd rows: joint at x = +1.5
  box {
    < 1.5 - GapWidth/2, -0.01, ((j+1) * PlankSpacing) - 5>,
    < 1.5 + GapWidth/2,  0.01, ((j+1) * PlankSpacing) - 5 + PlankSpacing>
    pigment { color GapColor }
    finish  { ambient 0.05 diffuse 0.5 }
  }
  #declare j = j + 2;
#end

// ── Background ──────────────────────────────────────────────
background { color rgb <0.05, 0.03, 0.01> }
