# Flash Discovery style v3 - "3D print comic" (owner 12-05: a style of our own, more visual wow)
Status: style frames approved? -> pending owner review (studio/src/videos/stylelab, shorts/STYLE_GUIDE.md).

## Research it is built on
- Spider-Verse (AWN "Rewriting the visual rule book"; garagefarm/CGTrader Blender breakdown): halftone dots in the
  light falloff / rim, hatching in shadows, chromatic offset, accent ink lines.
- Blender Studio "Wing It!" shading notes: flat base colours, few simplified shadows, paper texture, outlines as a
  separate element.
- Classic references for character/drawing rules: Tom Bancroft "Creating Characters with Personality" (shape language:
  circle = friendly/comic, square = strong/reliable, triangle = sly/aggressive; silhouette first), Richard Williams
  "The Animator's Survival Kit" (arcs, overlap, contrapposto), Walt Stanchfield "Drawn to Life" (line of action),
  Marcos Mateu-Mestre "Framed Ink" (composition, depth layers), James Gurney "Color and Light" (warm light / cool shadow).
  Courses: Blender Studio "Stylized Character Workflow", CG Boost characters, Udemy stylized character courses.

## Rules
- Shading (print.ts): lit band = albedo x warm light; shadow band = albedo x violet-blue ink (never brown/black);
  hard terminator; halftone dots (9 px @1080 on a 45 deg screen) across the light falloff; hatching in deep shadow;
  hard warm rim on characters; paper grain + soft riso misregistration toward the edges (PrintPost).
- Lighting: one clear key direction per shot (side/three-quarter) so the terminator and halftone show; hemisphere
  fill x0.55; faces stay in the lit band.
- Characters (char3d.ts v3): body by role - strong (hero, broad V chest), round (comic/greedy, pear belly), slim
  (clerks, officials), pear (default); tapered limbs; shoulder caps; hands with three fingers + thumb; eyes with
  sclera, brown iris, pupil, two catch-lights and expression lids; 3D nose; shirt collar.
- Props: crafted (bevels, trims, turned parts, grain): fineTable() is the bar.
