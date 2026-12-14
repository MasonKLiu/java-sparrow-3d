"""
Generates a contract-compliant starter Blender file (assets/raw/sparrow_raw.blend)
with Mesh_Body, Mesh_Beak, Mesh_Eyes, Mesh_Legs, vg_fluff vertex group,
Mochi_Puff / Eye_Close shape keys, packed base texture, and Idle/Hop/Peck/Mochi actions.

Usage:
  npm run assets:starter
"""

import argparse
import os
import sys

import bpy


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Create starter Java Sparrow .blend")
    parser.add_argument("--out", default="assets/raw/sparrow_raw.blend")
    return parser.parse_args(argv)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name: str, rgba: tuple[float, float, float, float], with_texture: bool = False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        if with_texture:
            img = bpy.data.images.new(name=f"{name}_Albedo", width=256, height=256, alpha=False)
            pixels = [rgba[0], rgba[1], rgba[2], 1.0] * (256 * 256)
            img.pixels.foreach_set(pixels)
            img.pack()
            tex_node = mat.node_tree.nodes.new("ShaderNodeTexImage")
            tex_node.image = img
            mat.node_tree.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def create_starter_bird() -> bpy.types.Object:
    # Create root empty so animations can drive all meshes together
    root = bpy.data.objects.new("JavaSparrow_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Mesh_Body
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.14, location=(0, 0, 0.22))
    body = bpy.context.active_object
    body.name = "Mesh_Body"
    body.data.name = "Mesh_Body"
    body.scale = (0.95, 1.25, 0.92)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    body.data.materials.append(make_material("Mat_Body", (0.97, 0.96, 0.94, 1.0), with_texture=True))
    body.parent = root

    # Add vg_fluff vertex group on lower/chest vertices
    vg = body.vertex_groups.new(name="vg_fluff")
    chest_verts = [v.index for v in body.data.vertices if v.co.z < 0.02]
    if chest_verts:
        vg.add(chest_verts, 0.8, "REPLACE")

    # Add required Shape Keys: Basis, Mochi_Puff, Eye_Close
    body.shape_key_add(name="Basis", from_mix=False)
    mochi_key = body.shape_key_add(name="Mochi_Puff", from_mix=False)
    for v_idx, pt in enumerate(mochi_key.data):
        co = body.data.vertices[v_idx].co
        pt.co = (co.x * 1.22, co.y * 1.12, co.z * 0.82)
    body.shape_key_add(name="Eye_Close", from_mix=False)

    # 2. Mesh_Beak
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.042, depth=0.09, location=(0, 0.21, 0.27))
    beak = bpy.context.active_object
    beak.name = "Mesh_Beak"
    beak.data.name = "Mesh_Beak"
    beak.rotation_euler = (-1.5708, 0, 0)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    beak.data.materials.append(make_material("Mat_Beak", (0.95, 0.48, 0.55, 1.0)))
    beak.parent = root

    # 3. Mesh_Eyes
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.016, location=(0.07, 0.14, 0.30))
    eye_r = bpy.context.active_object
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.016, location=(-0.07, 0.14, 0.30))
    eye_l = bpy.context.active_object
    bpy.ops.object.select_all(action="DESELECT")
    eye_r.select_set(True)
    eye_l.select_set(True)
    bpy.context.view_layer.objects.active = eye_r
    bpy.ops.object.join()
    eyes = bpy.context.active_object
    eyes.name = "Mesh_Eyes"
    eyes.data.name = "Mesh_Eyes"
    eyes.data.materials.append(make_material("Mat_Eyes", (0.03, 0.03, 0.04, 1.0)))
    eyes.parent = root

    # 4. Mesh_Legs
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.008, depth=0.12, location=(0.045, 0, 0.06))
    leg_r = bpy.context.active_object
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.008, depth=0.12, location=(-0.045, 0, 0.06))
    leg_l = bpy.context.active_object
    bpy.ops.object.select_all(action="DESELECT")
    leg_r.select_set(True)
    leg_l.select_set(True)
    bpy.context.view_layer.objects.active = leg_r
    bpy.ops.object.join()
    legs = bpy.context.active_object
    legs.name = "Mesh_Legs"
    legs.data.name = "Mesh_Legs"
    legs.data.materials.append(make_material("Mat_Legs", (0.91, 0.58, 0.61, 1.0)))
    legs.parent = root

    # Create 4 required NLA animation clips on root: Idle, Hop, Peck, Mochi
    root.animation_data_create()
    clips = {
        "Idle": [(1, (0, 0, 0), (0, 0, 0)), (15, (0, 0, 0.006), (0, 0.06, 0)), (30, (0, 0, 0), (0, 0, 0))],
        "Hop": [(1, (0, 0, 0), (0, 0, 0)), (8, (0, 0, 0.06), (0.08, 0, 0)), (16, (0, 0, 0), (0, 0, 0))],
        "Peck": [(1, (0, 0, 0), (0, 0, 0)), (8, (0, 0, -0.02), (0.45, 0, 0)), (16, (0, 0, 0), (0, 0, 0))],
        "Mochi": [(1, (0, 0, -0.03), (0, 0, 0)), (20, (0, 0, -0.035), (0, 0, 0)), (40, (0, 0, -0.03), (0, 0, 0))],
    }

    for clip_name, keyframes in clips.items():
        action = bpy.data.actions.new(name=clip_name)
        root.animation_data.action = action
        for frame, loc, rot in keyframes:
            root.location = loc
            root.rotation_euler = rot
            root.keyframe_insert(data_path="location", frame=frame)
            root.keyframe_insert(data_path="rotation_euler", frame=frame)
        track = root.animation_data.nla_tracks.new()
        track.name = clip_name
        track.strips.new(clip_name, 1, action)

    root.animation_data.action = None
    return root


def main() -> None:
    args = parse_args()
    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    clear_scene()
    create_starter_bird()
    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"[create_starter_blend] Saved starter blend -> {out_path}")


if __name__ == "__main__":
    main()
