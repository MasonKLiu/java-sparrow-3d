"""
Headless Blender pipeline for Java Sparrow 3D asset preparation.

Usage:
  blender --background assets/raw/sparrow_raw.blend --python scripts/process_bird.py -- --out assets/build/sparrow_raw.glb

Pre-flight guarantees:
  1. Blender 3.x & 4.x+ compatible glTF export flags (export_vertex_color vs export_colors).
  2. Never runs Decimate or transform_apply on meshes with Shape Keys; exports with export_apply=False.
  3. Normalizes bird height to 0.45m and grounds feet at Z=0.
  4. Ensures Mochi_Puff and Eye_Close shape keys exist on Mesh_Body.
  5. Generates Mesh_FeatherCards along vertex group 'vg_fluff' when present.
"""

import argparse
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector


TARGET_HEIGHT_M = 0.45
MAX_TRIS_NO_SHAPEKEYS = 6000
REQUIRED_SHAPE_KEYS = ("Mochi_Puff", "Eye_Close")


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []

    parser = argparse.ArgumentParser(description="Process Java Sparrow Blender asset")
    parser.add_argument(
        "--out",
        required=True,
        help="Output path for intermediate uncompressed GLB",
    )
    return parser.parse_args(argv)


def get_mesh_objects() -> list[bpy.types.Object]:
    return [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]


def has_shape_keys(obj: bpy.types.Object) -> bool:
    return bool(obj.data and getattr(obj.data, "shape_keys", None))


def compute_scene_bounds(meshes: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    min_co = Vector((math.inf, math.inf, math.inf))
    max_co = Vector((-math.inf, -math.inf, -math.inf))

    for obj in meshes:
        for corner in obj.bound_box:
            world_pt = obj.matrix_world @ Vector(corner)
            min_co.x = min(min_co.x, world_pt.x)
            min_co.y = min(min_co.y, world_pt.y)
            min_co.z = min(min_co.z, world_pt.z)
            max_co.x = max(max_co.x, world_pt.x)
            max_co.y = max(max_co.y, world_pt.y)
            max_co.z = max(max_co.z, world_pt.z)

    return min_co, max_co


def normalize_scale_and_ground(meshes: list[bpy.types.Object]) -> None:
    if not meshes:
        return

    min_co, max_co = compute_scene_bounds(meshes)
    height = max_co.z - min_co.z
    if height <= 1e-5:
        return

    scale_factor = TARGET_HEIGHT_M / height
    center_x = (min_co.x + max_co.x) * 0.5
    center_y = (min_co.y + max_co.y) * 0.5

    # Move/scale top-level roots only so rigs and shape-key meshes stay intact
    roots = [
        obj
        for obj in bpy.context.scene.objects
        if obj.parent is None and obj.type in {"ARMATURE", "MESH", "EMPTY"}
    ]
    for root in roots:
        root.location.x = (root.location.x - center_x) * scale_factor
        root.location.y = (root.location.y - center_y) * scale_factor
        root.location.z = (root.location.z - min_co.z) * scale_factor
        root.scale = tuple(s * scale_factor for s in root.scale)

    bpy.context.view_layer.update()

    # Apply transforms ONLY to meshes without shape keys and without armature parent
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        if has_shape_keys(obj) or obj.parent is not None:
            continue
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        obj.select_set(False)


def decimate_safe_meshes(meshes: list[bpy.types.Object]) -> None:
    for obj in meshes:
        if has_shape_keys(obj):
            print(f"[process_bird] Skip Decimate on '{obj.name}' (has Shape Keys)")
            continue

        tri_count = sum(max(0, len(poly.vertices) - 2) for poly in obj.data.polygons)
        if tri_count <= MAX_TRIS_NO_SHAPEKEYS:
            continue

        ratio = max(0.15, min(1.0, MAX_TRIS_NO_SHAPEKEYS / float(tri_count)))
        mod = obj.modifiers.new(name="AutoDecimate", type="DECIMATE")
        mod.ratio = ratio
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        print(
            f"[process_bird] Decimated '{obj.name}' from {tri_count} tris (ratio={ratio:.2f})"
        )


def ensure_shape_keys() -> None:
    body = bpy.data.objects.get("Mesh_Body")
    if body is None or body.type != "MESH":
        return

    if body.data.shape_keys is None:
        body.shape_key_add(name="Basis", from_mix=False)

    existing = {k.name for k in body.data.shape_keys.key_blocks}
    for key_name in REQUIRED_SHAPE_KEYS:
        if key_name not in existing:
            body.shape_key_add(name=key_name, from_mix=False)
            print(f"[process_bird] Added missing shape key '{key_name}' to Mesh_Body")


def generate_feather_cards() -> None:
    body = bpy.data.objects.get("Mesh_Body")
    if body is None or body.type != "MESH":
        return
    if bpy.data.objects.get("Mesh_FeatherCards") is not None:
        return

    vg = body.vertex_groups.get("vg_fluff")
    if vg is None:
        return

    verts: list[tuple[float, float, float]] = []
    faces: list[tuple[int, int, int, int]] = []
    uvs: list[tuple[float, float]] = []

    card_w = 0.013
    card_h = 0.017
    sampled = 0

    for v in body.data.vertices:
        weight = 0.0
        for g in v.groups:
            if g.group == vg.index:
                weight = g.weight
                break
        if weight < 0.35:
            continue
        sampled += 1
        if sampled % 4 != 0:
            continue

        normal = v.normal.normalized()
        tangent = normal.cross(Vector((0.0, 0.0, 1.0)))
        if tangent.length < 1e-4:
            tangent = Vector((1.0, 0.0, 0.0))
        tangent.normalize()
        bitangent = normal.cross(tangent).normalized()

        base = v.co + normal * 0.001
        idx = len(verts)
        verts.extend(
            [
                tuple(base - tangent * (card_w * 0.5)),
                tuple(base + tangent * (card_w * 0.5)),
                tuple(base + tangent * (card_w * 0.5) - bitangent * card_h + normal * 0.002),
                tuple(base - tangent * (card_w * 0.5) - bitangent * card_h + normal * 0.002),
            ]
        )
        faces.append((idx, idx + 1, idx + 2, idx + 3))
        uvs.extend([(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)])

    if not faces:
        return

    mesh = bpy.data.meshes.new("Mesh_FeatherCards")
    mesh.from_pydata(verts, [], faces)
    mesh.update()

    uv_layer = mesh.uv_layers.new(name="UVMap")
    for loop_idx, uv in enumerate(uvs):
        if loop_idx < len(uv_layer.data):
            uv_layer.data[loop_idx].uv = uv

    card_obj = bpy.data.objects.new("Mesh_FeatherCards", mesh)
    if body.parent is not None:
        card_obj.parent = body.parent
        card_obj.matrix_local = Matrix(body.matrix_local)
        if body.parent.type == "ARMATURE":
            vg_pelvis = card_obj.vertex_groups.new(name="Pelvis")
            vg_pelvis.add(list(range(len(verts))), 1.0, "REPLACE")
            arm_mod = card_obj.modifiers.new(name="Armature", type="ARMATURE")
            arm_mod.object = body.parent
    else:
        card_obj.matrix_world = Matrix(body.matrix_world)

    # Attach soft feathered alpha-cutout material so cards look like fluffy feather tips
    mat = bpy.data.materials.new(name="Mat_FeatherCards")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        img = bpy.data.images.new(name="FeatherCard_RGBA", width=64, height=64, alpha=True)
        pixels = []
        for py in range(64):
            v = py / 63.0
            for px in range(64):
                u = (px / 63.0) * 2.0 - 1.0
                # Soft teardrop feather silhouette
                width_at_v = math.sin(max(0.0, min(1.0, v)) * math.pi) * 0.78
                dist = abs(u) / max(0.08, width_at_v)
                alpha = max(0.0, min(1.0, 1.0 - dist * dist)) if 0.05 < v < 0.96 else 0.0
                pixels.extend([0.97, 0.96, 0.94, alpha])
        img.pixels.foreach_set(pixels)
        img.pack()
        tex_node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        tex_node.image = img
        mat.node_tree.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
        mat.node_tree.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Roughness"].default_value = 0.82
    card_obj.data.materials.append(mat)

    bpy.context.collection.objects.link(card_obj)
    print(f"[process_bird] Generated Mesh_FeatherCards with {len(faces)} feathered quads")


def export_glb(out_path: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

    kwargs = {
        "filepath": out_path,
        "export_format": "GLB",
        "export_apply": False,  # Pre-flight Rule 2: preserve Shape Keys
        "export_morph": True,
        "export_morph_normal": True,
        "export_animations": True,
        "export_skins": True,
        "export_texcoords": True,
        "export_normals": True,
    }

    # Pre-flight Rule 1: Blender 4.x+ vertex color parameter compatibility
    if bpy.app.version >= (4, 0, 0):
        kwargs["export_vertex_color"] = "ACTIVE"
    else:
        kwargs["export_colors"] = True

    bpy.ops.export_scene.gltf(**kwargs)
    print(f"[process_bird] Exported GLB -> {out_path}")


def main() -> None:
    args = parse_args()
    meshes = get_mesh_objects()
    normalize_scale_and_ground(meshes)
    decimate_safe_meshes(meshes)
    ensure_shape_keys()
    generate_feather_cards()
    export_glb(args.out)


if __name__ == "__main__":
    main()
