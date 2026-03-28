COSC 3306 — Optional textures folder
====================================

Render your original POV-Ray scenes to PNGs and place them here:

  floor_texture.png   — from povray_floor_texture.pov (512×512 or 1024×1024)
  brick_texture.png   — from povray_brick_texture.pov (512×512 or 1024×1024)

If these files are missing, house_app.js uses built-in canvas textures that match
the look of the POV-Ray designs for reliable in-browser demos.

How to render (example, POV-Ray 3.7+):
  povray +W512 +H512 +Ofloor_texture.png povray_floor_texture.pov
  povray +W512 +H512 +Obrick_texture.png povray_brick_texture.pov

(Adjust paths if your .pov files live in the project root.)
