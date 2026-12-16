"""
Generates an anatomical, contract-compliant Java Sparrow Blender file
(assets/raw/sparrow_raw.blend) ready for sculpting/painting or direct export:
  - Facing -Y in Blender so glTF (+Y up) exports facing +Z toward the camera
  - Smooth-shaded Mesh_Body (pear torso + neck + head + folded wings + tail)
    with equirectangular UVs aligned to public/textures/morph_*.webp
  - Independent Mesh_Beak (upper & lower curved finch bill)
  - Independent Mesh_Eyes (glossy black spheres + raised fleshy pink eye-rings)
  - Independent Mesh_Legs (clean 3-front-toe + 1-back-toe finch feet)
  - Vertex group 'vg_fluff' on chest/belly for automatic Mesh_FeatherCards
  - Shape Keys: Basis, Mochi_Puff, Eye_Close
  - NLA Animation Clips: Idle, Hop, Peck, Mochi

Usage:
  npm run assets:starter
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Vector


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Create anatomical Java Sparrow .blend")
    parser.add_argument("--out", default="assets/raw/sparrow_raw.blend")
    return parser.parse_args(argv)


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def make_material(
    name: str,
    rgba: tuple[float, float, float, float],
    roughness: float = 0.78,
    texture_path: str | None = None,
):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        if texture_path and os.path.exists(texture_path):
            img = bpy.data.images.load(texture_path)
            img.pack()
            tex_node = mat.node_tree.nodes.new("ShaderNodeTexImage")
            tex_node.image = img
            mat.node_tree.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def join_objects(objs: list[bpy.types.Object], name: str) -> bpy.types.Object:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    result = bpy.context.active_object
    result.name = name
    result.data.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    set_smooth(result)
    return result


def apply_equirectangular_uv(obj: bpy.types.Object) -> None:
    """
    Seamless bilateral side-profile UV projection (zero back/front UV seam):
      u = 0 at front/face (-Y min) -> u = 1 at tail tip (+Y max)
      v = 0 at lower belly (Z min) -> v = 1 at top of crown (Z max)
    """
    mesh = obj.data
    if not mesh.uv_layers:
        mesh.uv_layers.new(name="UVMap")
    uv_layer = mesh.uv_layers.active.data

    ys = [v.co.y for v in mesh.vertices]
    zs = [v.co.z for v in mesh.vertices]
    y_min, y_max = min(ys), max(ys)
    z_min, z_max = min(zs), max(zs)
    y_span = max(1e-5, y_max - y_min)
    z_span = max(1e-5, z_max - z_min)

    for poly in mesh.polygons:
        for loop_idx in poly.loop_indices:
            v = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
            u = (v.y - y_min) / y_span
            v_coord = (v.z - z_min) / z_span
            uv_layer[loop_idx].uv = (u, v_coord)


def build_body(root: bpy.types.Object) -> bpy.types.Object:
    parts: list[bpy.types.Object] = []

    # Pear-shaped torso (slightly tilted upward toward -Y front)
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=24, ring_count=16, radius=0.125, location=(0, 0.01, 0.195)
    )
    torso = bpy.context.active_object
    torso.scale = (0.94, 1.32, 0.96)
    torso.rotation_euler = (-0.22, 0, 0)
    parts.append(torso)

    # Round head nestled smoothly on chest/neck (-Y front, +Z up)
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=22, ring_count=16, radius=0.088, location=(0, -0.095, 0.305)
    )
    head = bpy.context.active_object
    head.scale = (0.96, 1.04, 0.96)
    parts.append(head)

    # Folded left & right wings hugging the sides
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=16, ring_count=12, radius=0.095, location=(side * 0.092, 0.03, 0.205)
        )
        wing = bpy.context.active_object
        wing.scale = (0.36, 1.28, 0.66)
        wing.rotation_euler = (-0.24, side * 0.14, side * -0.1)
        parts.append(wing)

    # Sleek tapered tail pointing toward +Y back-down
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.21, 0.155))
    tail = bpy.context.active_object
    tail.scale = (0.056, 0.165, 0.013)
    tail.rotation_euler = (-0.28, 0, 0)
    parts.append(tail)

    body = join_objects(parts, "Mesh_Body")
    apply_equirectangular_uv(body)

    # Attach default white morph WebP texture if present
    default_tex = os.path.abspath("public/textures/morph_white.webp")
    body.data.materials.append(
        make_material("Mat_Body", (0.98, 0.97, 0.95, 1.0), roughness=0.78, texture_path=default_tex)
    )
    body.parent = root

    # Vertex group vg_fluff on chest/belly for feather cards
    vg = body.vertex_groups.new(name="vg_fluff")
    fluff_verts = [
        v.index
        for v in body.data.vertices
        if 0.10 < v.co.z < 0.23 and v.co.y < 0.08
    ]
    if fluff_verts:
        vg.add(fluff_verts, 0.85, "REPLACE")

    # Shape Keys: Basis, Mochi_Puff, Eye_Close
    body.shape_key_add(name="Basis", from_mix=False)
    mochi_key = body.shape_key_add(name="Mochi_Puff", from_mix=False)
    for v_idx, pt in enumerate(mochi_key.data):
        co = body.data.vertices[v_idx].co
        # Squash vertically & puff horizontally into a cozy Java Sparrow mochi loaf
        if co.z < 0.27:
            pt.co = Vector((co.x * 1.24, co.y * 1.12, co.z * 0.78 + 0.015))
        else:
            pt.co = Vector((co.x * 1.08, co.y * 1.03, co.z - 0.048))

    eye_close_key = body.shape_key_add(name="Eye_Close", from_mix=False)
    for v_idx, pt in enumerate(eye_close_key.data):
        co = body.data.vertices[v_idx].co
        # Subtle happy cheek puff when squinting
        if co.z > 0.24 and abs(co.x) > 0.05:
            pt.co = Vector((co.x * 1.05, co.y, co.z + 0.004))
        else:
            pt.co = co.copy()

    return body


def build_beak(root: bpy.types.Object) -> bpy.types.Object:
    # Thick conical Java Sparrow finch bill (upper + lower mandibles pointing toward -Y)
    bpy.ops.mesh.primitive_cone_add(
        vertices=16, radius1=0.041, radius2=0.004, depth=0.092, location=(0, -0.202, 0.304)
    )
    upper = bpy.context.active_object
    upper.rotation_euler = (math.pi / 2 + 0.08, 0, 0)
    upper.scale = (0.95, 1.0, 0.78)

    bpy.ops.mesh.primitive_cone_add(
        vertices=14, radius1=0.034, radius2=0.004, depth=0.078, location=(0, -0.194, 0.289)
    )
    lower = bpy.context.active_object
    lower.rotation_euler = (math.pi / 2 - 0.06, 0, 0)
    lower.scale = (0.88, 1.0, 0.58)

    beak = join_objects([upper, lower], "Mesh_Beak")
    beak.data.materials.append(
        make_material("Mat_Beak", (0.94, 0.47, 0.55, 1.0), roughness=0.30)
    )
    beak.parent = root
    return beak


def build_eyes(root: bpy.types.Object) -> bpy.types.Object:
    mat_pupil = make_material("Mat_EyePupil", (0.02, 0.02, 0.03, 1.0), roughness=0.05)
    mat_ring = make_material("Mat_EyeRing", (0.92, 0.34, 0.44, 1.0), roughness=0.40)

    parts: list[bpy.types.Object] = []
    for side in (-1, 1):
        # Glossy black eyeball sphere
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=14, ring_count=10, radius=0.0155, location=(side * 0.072, -0.132, 0.322)
        )
        pupil = bpy.context.active_object
        pupil.data.materials.append(mat_pupil)
        parts.append(pupil)

        # Raised fleshy pink eye-ring torus
        bpy.ops.mesh.primitive_torus_add(
            major_segments=18,
            minor_segments=8,
            major_radius=0.0175,
            minor_radius=0.0045,
            location=(side * 0.071, -0.131, 0.322),
        )
        ring = bpy.context.active_object
        ring.rotation_euler = (0, math.pi / 2, side * -0.35)
        ring.data.materials.append(mat_ring)
        parts.append(ring)

    eyes = join_objects(parts, "Mesh_Eyes")
    eyes.parent = root
    return eyes


def build_legs(root: bpy.types.Object) -> bpy.types.Object:
    parts: list[bpy.types.Object] = []
    for side in (-1, 1):
        x = side * 0.044
        # Tarsus (leg shaft)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=0.0065, depth=0.115, location=(x, 0.005, 0.062)
        )
        parts.append(bpy.context.active_object)

        # 3 front toes pointing toward -Y
        for toe_angle, toe_len in ((0.0, 0.052), (-0.36, 0.042), (0.36, 0.042)):
            dx = math.sin(toe_angle) * (toe_len * 0.5)
            dy = -math.cos(toe_angle) * (toe_len * 0.5)
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=6,
                radius=0.0036,
                depth=toe_len,
                location=(x + dx, 0.005 + dy, 0.005),
            )
            toe = bpy.context.active_object
            toe.rotation_euler = (math.pi / 2, 0, -toe_angle)
            parts.append(toe)

        # 1 back toe (hallux) pointing toward +Y
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=6, radius=0.0036, depth=0.036, location=(x, 0.023, 0.005)
        )
        back_toe = bpy.context.active_object
        back_toe.rotation_euler = (math.pi / 2, 0, 0)
        parts.append(back_toe)

    legs = join_objects(parts, "Mesh_Legs")
    legs.data.materials.append(
        make_material("Mat_Legs", (0.91, 0.58, 0.62, 1.0), roughness=0.58)
    )
    legs.parent = root
    return legs


def build_animations(root: bpy.types.Object) -> None:
    root.animation_data_create()
    clips = {
        "Idle": [
            (1, (0, 0, 0), (0, 0, 0)),
            (16, (0, 0, 0.005), (0.03, 0.08, 0)),
            (32, (0, 0, 0), (0, -0.06, 0)),
            (48, (0, 0, 0), (0, 0, 0)),
        ],
        "Hop": [
            (1, (0, 0, 0), (0.04, 0, 0)),
            (6, (0, 0, 0.068), (-0.1, 0, 0)),
            (12, (0, 0, 0), (0.06, 0, 0)),
            (16, (0, 0, 0), (0, 0, 0)),
        ],
        "Peck": [
            (1, (0, 0, 0), (0, 0, 0)),
            (6, (0, -0.02, -0.015), (-0.52, 0, 0)),
            (10, (0, -0.015, -0.01), (-0.35, 0, 0)),
            (14, (0, -0.02, -0.015), (-0.54, 0, 0)),
            (20, (0, 0, 0), (0, 0, 0)),
        ],
        "Mochi": [
            (1, (0, 0, 0), (0.03, 0, 0)),
            (20, (0, 0, -0.004), (0.04, 0, 0)),
            (40, (0, 0, 0), (0.03, 0, 0)),
        ],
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


def main() -> None:
    args = parse_args()
    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    clear_scene()

    root = bpy.data.objects.new("JavaSparrow_Root", None)
    bpy.context.collection.objects.link(root)

    build_body(root)
    build_beak(root)
    build_eyes(root)
    build_legs(root)
    build_animations(root)

    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"[create_starter_blend] Saved anatomical Java Sparrow -> {out_path}")


if __name__ == "__main__":
    main()
