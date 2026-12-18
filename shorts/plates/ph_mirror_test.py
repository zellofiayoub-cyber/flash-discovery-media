import sys, math, bpy
sys.path.insert(0, '/home/claude/flash-discovery-media/shorts/tools'); import polyhaven as PH
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, 35
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'
PH.hdri_world('goegap', strength=1.0, rot_z=1.2)
def plane(name, size, mat, loc=(0,0,0), rot=(0,0,0)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=loc, rotation=rot); o = bpy.context.object; o.data.materials.append(mat); return o
plane('ground', 60, PH.pbr_material('aerial_sand', scale=0.5))
bpy.ops.mesh.primitive_cube_add(size=1, location=(-1.2, 1.0, 0.75)); w = bpy.context.object; w.scale = (2.4, 0.3, 1.5); w.data.materials.append(PH.pbr_material('brick_4', scale=1.5))
bpy.ops.mesh.primitive_cube_add(size=1, location=(1.3, 0.6, 0.4)); c = bpy.context.object; c.scale = (0.8, 0.8, 0.8); c.data.materials.append(PH.pbr_material('brown_planks_03', scale=2.0))
PH.model('ArmChair_01', x=0.2, y=0, z=0.3, yaw=0.3)
cam = bpy.data.cameras.new('c'); cam.lens = 24; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0.8, -4.2, 1.5); co.rotation_euler = (math.radians(80), 0, math.radians(5))
sc.render.filepath = sys.argv[-1]; bpy.ops.render.render(write_still=True)
