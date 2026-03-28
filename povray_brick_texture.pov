// ============================================================
// POV-Ray Source Code: Brick Wall Texture
// Course: COSC 3306 – Introduction to Computer Graphics
// Description: Generates a ray-traced exterior brick wall
//              texture with mortar lines, individual brick
//              color variation, and realistic surface normals.
//              Render at 512x512 or 1024x1024 and save as
//              brick_texture.png for use in Three.js.
// ============================================================

#version 3.7;
global_settings { assumed_gamma 1.0 }

// ── Camera ──────────────────────────────────────────────────
// Orthographic front-facing view to capture the flat wall texture
camera {
  orthographic
  location  <0, 0, 10>          // in front of the wall (Z axis)
  look_at   <0, 0,  0>
  right     x * 10
  up        y * 10
}

// ── Lighting ────────────────────────────────────────────────
// Main directional light (simulates sun at upper-left angle)
light_source {
  <-8, 12, 15>
  color rgb <1.0, 0.97, 0.90>    // near-white warm daylight
  area_light
    <3, 0, 0>, <0, 3, 0>
    5, 5
  adaptive 1
  jitter
}

// Soft ambient fill to recover shadow detail
light_source {
  <8, -4, 10>
  color rgb <0.30, 0.32, 0.38>   // cool blue-grey fill
}

// ── Mortar Background ────────────────────────────────────────
// The mortar fills the whole plane; bricks are placed on top
plane {
  z, 0
  texture {
    pigment {
      // Granular noise for rough mortar appearance
      granite
      color_map {
        [0.0  color rgb <0.72, 0.70, 0.68>]   // light mortar
        [0.5  color rgb <0.60, 0.58, 0.56>]   // mid mortar
        [1.0  color rgb <0.50, 0.48, 0.46>]   // dark mortar
      }
      scale 0.08
    }
    finish {
      ambient  0.10
      diffuse  0.70
      specular 0.05
      roughness 0.30
    }
    normal {
      granite 0.10     // subtle roughness in mortar
      scale   0.08
    }
  }
}

// ── Brick Macro ─────────────────────────────────────────────
// Renders one brick at position (BX, BY, 0) with given color
// BW = brick width, BH = brick height, depth = 3D extrusion
#macro Brick(BX, BY, BaseColor, Variation)
  #local BW    = 2.20;           // brick width  in world units
  #local BH    = 0.85;           // brick height in world units
  #local BD    = 0.30;           // brick depth  (extrusion)
  #local Mortar = 0.10;          // mortar gap half-width

  #local FaceColor = BaseColor + rgb Variation;
  // Clamp to avoid negative color components
  #local FaceColor = <max(FaceColor.red,0), max(FaceColor.green,0), max(FaceColor.blue,0)>;

  box {
    <BX - BW/2 + Mortar,  BY - BH/2 + Mortar, -BD>,
    <BX + BW/2 - Mortar,  BY + BH/2 - Mortar,  0.01>

    texture {
      // Brick face: streaked pigment for fired-clay look
      pigment {
        wood                        // repurpose wood rings as clay streaks
        color_map {
          [0.0  color FaceColor * 0.80]
          [0.3  color FaceColor       ]
          [0.6  color FaceColor * 0.90]
          [0.8  color FaceColor * 1.05]
          [1.0  color FaceColor * 0.85]
        }
        turbulence 0.04
        lambda     1.8
        omega      0.6
        octaves    4
        scale      <BW * 0.6, BH * 0.4, 1>
        rotate     z * 90            // streaks run horizontally
      }
      finish {
        ambient   0.12
        diffuse   0.78
        specular  0.08
        roughness 0.20
        reflection { 0.02 }
      }
      // Surface normal: bumpy fired-clay texture
      normal {
        bumps 0.15
        scale 0.12
        turbulence 0.30
      }
    }
  }
#end

// ── Brick Layout ─────────────────────────────────────────────
// Running-bond pattern: each row offset by half a brick width
// Colors cycle through five earthy red/orange/brown shades

#declare Colors = array[5] {
  rgb <0.70, 0.28, 0.18>,   // classic red
  rgb <0.62, 0.24, 0.14>,   // dark red
  rgb <0.75, 0.38, 0.22>,   // terracotta
  rgb <0.68, 0.30, 0.16>,   // medium red
  rgb <0.58, 0.22, 0.12>    // deep red-brown
}

#declare BW       = 2.30;    // full brick pitch (width + mortar)
#declare BH       = 0.95;    // full brick pitch (height + mortar)
#declare RowCount = 11;      // number of rows visible
#declare ColCount =  5;      // number of columns per row

#declare row = 0;
#while (row < RowCount)
  // Even rows: no offset | Odd rows: offset by half brick width
  #declare offset = mod(row, 2) * (BW / 2);

  #declare col = 0;
  #while (col < ColCount + 1)
    // Random-ish color and brightness variation per brick
    #declare cIdx = mod(row * 3 + col * 7, 5);
    #declare Var  = (mod(row * col + col, 7) - 3) * 0.025;

    Brick(
      col * BW - (ColCount * BW / 2) + offset,
      row * BH - (RowCount * BH / 2),
      Colors[cIdx],
      <Var, Var * 0.5, Var * 0.3>
    )
    #declare col = col + 1;
  #end
  #declare row = row + 1;
#end

// ── Background ──────────────────────────────────────────────
background { color rgb <0.55, 0.50, 0.48> }   // mortar-tone bg
