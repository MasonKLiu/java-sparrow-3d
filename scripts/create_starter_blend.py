"""
Generates an anatomical, ARMATURE-RIGGED Java Sparrow Blender file
(assets/raw/sparrow_raw.blend) with real skeletal deformation and 4 pose-bone clips:
  - Armature_Sparrow: Pelvis, Spine, Chest, Neck, Head, Beak_Upper, Beak_Lower,
    Wing_L, Wing_R, Tail, Leg_L, Leg_R
  - Smooth organic body silhouette (bmesh-sculpted teardrop torso + neck + head +
    tapered folded wings + layered fan tail) with seamless bilateral side-profile UVs
  - Curved conical upper & lower finch beak (Mesh_Beak) weighted to Beak_Upper/Lower
  - Glossy black eyes + raised fleshy pink eye-rings (Mesh_Eyes) weighted to Head
  - Slender bent-ankle legs with 3 front toes + 1 back hallux (Mesh_Legs) weighted to Leg_L/R
  - Vertex group 'vg_fluff' strictly on lower belly flanks (never on head/crown)
  - Shape Keys: Basis, Mochi_Puff, Eye_Close
  - Pose-Bone NLA Animation Clips: Idle, Hop, Peck, Mochi

Usage:
  npm run assets:starter
"""

import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Create rigged anatomical Java Sparrow .blend")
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


def create_armature() -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("Armature_Sparrow")
    arm_obj = bpy.data.objects.new("Armature_Sparrow", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name: str, head: tuple[float, float, float], tail: tuple[float, float, float], parent=None, connected=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent is not None:
            b.parent = parent
            b.use_connect = connected
        return b

    pelvis = add_bone("Pelvis", (0.0, 0.02, 0.165), (0.0, 0.00, 0.215))
    spine = add_bone("Spine", (0.0, 0.00, 0.215), (0.0, -0.04, 0.265), pelvis, True)
    chest = add_bone("Chest", (0.0, -0.04, 0.265), (0.0, -0.075, 0.295), spine, True)
    neck = add_bone("Neck", (0.0, -0.075, 0.295), (0.0, -0.095, 0.325), chest, True)
    head = add_bone("Head", (0.0, -0.095, 0.325), (0.0, -0.115, 0.385), neck, True)

    add_bone("Beak_Upper", (0.0, -0.155, 0.312), (0.0, -0.235, 0.304), head, False)
    add_bone("Beak_Lower", (0.0, -0.152, 0.296), (0.0, -0.222, 0.290), head, False)

    add_bone("Wing_L", (-0.075, -0.015, 0.235), (-0.095, 0.115, 0.185), chest, False)
    add_bone("Wing_R", (0.075, -0.015, 0.235), (0.095, 0.115, 0.185), chest, False)

    add_bone("Tail", (0.0, 0.125, 0.165), (0.0, 0.275, 0.125), pelvis, False)

    add_bone("Leg_L", (-0.042, 0.015, 0.125), (-0.042, 0.005, 0.010), pelvis, False)
    add_bone("Leg_R", (0.042, 0.015, 0.125), (0.042, 0.005, 0.010), pelvis, False)

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def attach_armature(obj: bpy.types.Object, arm_obj: bpy.types.Object) -> None:
    obj.parent = arm_obj
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj


def assign_single_bone_weight(obj: bpy.types.Object, bone_name: str) -> None:
    vg = obj.vertex_groups.new(name=bone_name)
    all_verts = [v.index for v in obj.data.vertices]
    if all_verts:
        vg.add(all_verts, 1.0, "REPLACE")


def create_lofted_body_mesh() -> bpy.types.Object:
    """
    Create a single organic, continuous Java Sparrow torso + neck + head mesh
    via cross-sectional lofting so there are zero harsh sphere intersections!
    """
    bm = bmesh.new()

    # Cross-sections from lower rump/back (+Y) sweeping smoothly to plump breast, neck, and round crown (-Y, +Z)
    # Each tuple: (center_y, center_z, radius_x, radius_z_top, radius_z_bot)
    rings_spec = [
        (0.155, 0.165, 0.022, 0.016, 0.016),  # tail root
        (0.125, 0.175, 0.058, 0.044, 0.044),  # rear rump
        (0.075, 0.190, 0.092, 0.074, 0.076),  # mid-back / belly
        (0.015, 0.205, 0.112, 0.088, 0.098),  # plump chest & round belly
        (-0.045, 0.235, 0.102, 0.084, 0.086), # upper breast / shoulder
        (-0.080, 0.278, 0.084, 0.074, 0.068), # smooth full finch neck
        (-0.098, 0.318, 0.084, 0.074, 0.064), # head / plump cheeks
        (-0.125, 0.326, 0.064, 0.056, 0.048), # face / forehead
        (-0.154, 0.314, 0.036, 0.030, 0.026), # beak base
    ]

    segs = 24
    ring_verts: list[list[bmesh.types.BMVert]] = []

    for cy, cz, rx, rzt, rzb in rings_spec:
        ring = []
        for i in range(segs):
            theta = (2.0 * math.pi * i) / segs
            x = math.cos(theta) * rx
            s = math.sin(theta)
            dz = s * (rzt if s >= 0 else rzb)
            # Slight organic tuck on top crown / cheek fullness
            ring.append(bm.verts.new((x, cy, cz + dz)))
        ring_verts.append(ring)

    # Bridge consecutive rings
    for r in range(len(ring_verts) - 1):
        r0 = ring_verts[r]
        r1 = ring_verts[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))

    # Cap tail root & beak base smoothly
    tail_cap = bm.verts.new((0.0, 0.172, 0.163))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((ring_verts[0][ni], ring_verts[0][i], tail_cap))

    front_cap = bm.verts.new((0.0, -0.168, 0.308))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((ring_verts[-1][i], ring_verts[-1][ni], front_cap))

    # Add sculpted folded wings (sleek curved almond shells hugging the sides)
    for side in (-1, 1):
        wing_rings = [
            (side * 0.088, -0.025, 0.245, 0.018, 0.032),
            (side * 0.108, 0.020, 0.228, 0.024, 0.054),
            (side * 0.102, 0.075, 0.205, 0.020, 0.048),
            (side * 0.076, 0.130, 0.184, 0.013, 0.030),
            (side * 0.042, 0.172, 0.170, 0.007, 0.014),
        ]
        w_segs = 12
        w_verts: list[list[bmesh.types.BMVert]] = []
        for wx, wy, wz, wrx, wrz in wing_rings:
            ring = []
            for i in range(w_segs):
                theta = (2.0 * math.pi * i) / w_segs
                dx = math.cos(theta) * wrx
                dz = math.sin(theta) * wrz
                ring.append(bm.verts.new((wx + dx, wy, wz + dz)))
            w_verts.append(ring)
        for r in range(len(w_verts) - 1):
            for i in range(w_segs):
                ni = (i + 1) % w_segs
                bm.faces.new((w_verts[r][i], w_verts[r][ni], w_verts[r + 1][ni], w_verts[r + 1][i]))
        tip = bm.verts.new((side * 0.032, 0.188, 0.165))
        for i in range(w_segs):
            ni = (i + 1) % w_segs
            bm.faces.new((w_verts[-1][i], w_verts[-1][ni], tip))

    # Add layered sleek fan tail (3 overlapping slender feathers)
    for feather_idx, (fx, f_angle, flen) in enumerate(
        [(-0.016, -0.08, 0.135), (0.0, 0.0, 0.148), (0.016, 0.08, 0.135)]
    ):
        y0, z0 = 0.140, 0.164 + (0.002 if feather_idx == 1 else 0.0)
        y1 = y0 + flen
        z1 = z0 - 0.036
        w0, w1, thick = 0.014, 0.019, 0.004
        x1 = fx + math.sin(f_angle) * flen
        v0 = bm.verts.new((fx - w0, y0, z0 + thick))
        v1 = bm.verts.new((fx + w0, y0, z0 + thick))
        v2 = bm.verts.new((x1 + w1, y1, z1 + thick * 0.5))
        v3 = bm.verts.new((x1 - w1, y1, z1 + thick * 0.5))
        v4 = bm.verts.new((fx - w0, y0, z0 - thick))
        v5 = bm.verts.new((fx + w0, y0, z0 - thick))
        v6 = bm.verts.new((x1 + w1, y1, z1 - thick * 0.5))
        v7 = bm.verts.new((x1 - w1, y1, z1 - thick * 0.5))
        bm.faces.new((v0, v1, v2, v3))
        bm.faces.new((v7, v6, v5, v4))
        bm.faces.new((v0, v4, v5, v1))
        bm.faces.new((v1, v5, v6, v2))
        bm.faces.new((v2, v6, v7, v3))
        bm.faces.new((v3, v7, v4, v0))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("Mesh_Body")
    bm.to_mesh(mesh)
    bm.free()

    body = bpy.data.objects.new("Mesh_Body", mesh)
    bpy.context.collection.objects.link(body)

    # Apply 1 level of Catmull-Clark Subdivision for silky-smooth organic bird curves
    bpy.context.view_layer.objects.active = body
    subsurf = body.modifiers.new(name="Subsurf", type="SUBSURF")
    subsurf.levels = 1
    subsurf.render_levels = 1
    bpy.ops.object.modifier_apply(modifier=subsurf.name)

    set_smooth(body)
    return body


def apply_body_uv(obj: bpy.types.Object) -> None:
    """Seamless bilateral side-profile UV (u: face 0 -> tail 1, v: belly 0 -> crown 1)."""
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


def assign_body_bone_weights(body: bpy.types.Object) -> None:
    """Smooth analytical skinning weights for Pelvis, Spine, Chest, Neck, Head, Wing_L/R, Tail."""
    bone_names = ["Pelvis", "Spine", "Chest", "Neck", "Head", "Wing_L", "Wing_R", "Tail"]
    groups = {name: body.vertex_groups.new(name=name) for name in bone_names}

    for v in body.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        weights = {name: 0.0 for name in bone_names}

        if y > 0.145 and abs(x) < 0.045:
            # Tail feathers
            t = min(1.0, max(0.0, (y - 0.145) / 0.05))
            weights["Tail"] = t
            weights["Pelvis"] = 1.0 - t
        elif abs(x) > 0.072 and -0.03 < y < 0.19 and 0.15 < z < 0.28:
            # Folded wings
            wing_key = "Wing_L" if x < 0 else "Wing_R"
            weights[wing_key] = 0.85
            weights["Chest"] = 0.15
        elif z >= 0.305 or y < -0.105:
            # Head
            t = min(1.0, max(0.0, (z - 0.285) / 0.04))
            weights["Head"] = max(0.75, t)
            weights["Neck"] = 1.0 - weights["Head"]
        elif z >= 0.265:
            # Neck transition
            t = min(1.0, max(0.0, (z - 0.265) / 0.04))
            weights["Neck"] = t
            weights["Chest"] = 1.0 - t
        elif y < -0.01:
            # Chest
            weights["Chest"] = 0.75
            weights["Spine"] = 0.25
        elif y < 0.07:
            # Spine
            weights["Spine"] = 0.65
            weights["Pelvis"] = 0.35
        else:
            weights["Pelvis"] = 1.0

        total = sum(weights.values()) or 1.0
        for name, w in weights.items():
            if w > 0.001:
                groups[name].add([v.index], w / total, "REPLACE")


def build_body(arm_obj: bpy.types.Object) -> bpy.types.Object:
    body = create_lofted_body_mesh()
    apply_body_uv(body)

    default_tex = os.path.abspath("public/textures/morph_white.webp")
    body.data.materials.append(
        make_material("Mat_Body", (0.98, 0.97, 0.95, 1.0), roughness=0.78, texture_path=default_tex)
    )

    assign_body_bone_weights(body)
    attach_armature(body, arm_obj)

    # Strict lower-belly vg_fluff (NEVER on head/crown!)
    vg_fluff = body.vertex_groups.new(name="vg_fluff")
    fluff_verts = [
        v.index
        for v in body.data.vertices
        if 0.115 < v.co.z < 0.175 and -0.05 < v.co.y < 0.08
    ]
    if fluff_verts:
        vg_fluff.add(fluff_verts, 0.85, "REPLACE")

    # Shape Keys: Basis, Mochi_Puff, Eye_Close
    body.shape_key_add(name="Basis", from_mix=False)
    mochi_key = body.shape_key_add(name="Mochi_Puff", from_mix=False)
    for v_idx, pt in enumerate(mochi_key.data):
        co = body.data.vertices[v_idx].co
        if co.z < 0.27:
            pt.co = Vector((co.x * 1.24, co.y * 1.08, co.z * 0.80 + 0.018))
        else:
            pt.co = Vector((co.x * 1.06, co.y * 1.02, co.z - 0.036))

    eye_close_key = body.shape_key_add(name="Eye_Close", from_mix=False)
    for v_idx, pt in enumerate(eye_close_key.data):
        co = body.data.vertices[v_idx].co
        if co.z > 0.27 and abs(co.x) > 0.05:
            pt.co = Vector((co.x * 1.05, co.y, co.z + 0.004))
        else:
            pt.co = co.copy()

    return body


def build_beak(arm_obj: bpy.types.Object) -> bpy.types.Object:
    """Organic curved conical Java Sparrow finch bill (upper + lower mandibles)."""
    bm = bmesh.new()

    def add_mandible(rings, group_tag):
        segs = 14
        r_verts = []
        for cy, cz, rx, rz in rings:
            ring = []
            for i in range(segs):
                theta = (2.0 * math.pi * i) / segs
                v = bm.verts.new((math.cos(theta) * rx, cy, cz + math.sin(theta) * rz))
                ring.append(v)
            r_verts.append(ring)
        for r in range(len(r_verts) - 1):
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r_verts[r][i], r_verts[r][ni], r_verts[r + 1][ni], r_verts[r + 1][i]))
        tip_y = rings[-1][0] - 0.012
        tip_z = rings[-1][1] - 0.002
        tip = bm.verts.new((0.0, tip_y, tip_z))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r_verts[-1][i], r_verts[-1][ni], tip))
        return group_tag

    # Upper mandible (gently arched culmen)
    add_mandible(
        [
            (-0.150, 0.314, 0.034, 0.026),
            (-0.175, 0.315, 0.027, 0.021),
            (-0.202, 0.311, 0.017, 0.014),
            (-0.226, 0.304, 0.007, 0.006),
        ],
        "Beak_Upper",
    )
    upper_count = len(bm.verts)

    # Lower mandible
    add_mandible(
        [
            (-0.150, 0.296, 0.029, 0.017),
            (-0.174, 0.295, 0.022, 0.014),
            (-0.198, 0.295, 0.013, 0.009),
            (-0.218, 0.296, 0.005, 0.004),
        ],
        "Beak_Lower",
    )

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Mesh_Beak")
    bm.to_mesh(mesh)
    bm.free()

    beak = bpy.data.objects.new("Mesh_Beak", mesh)
    bpy.context.collection.objects.link(beak)
    set_smooth(beak)
    beak.data.materials.append(
        make_material("Mat_Beak", (0.94, 0.45, 0.54, 1.0), roughness=0.28)
    )

    vg_u = beak.vertex_groups.new(name="Beak_Upper")
    vg_l = beak.vertex_groups.new(name="Beak_Lower")
    vg_u.add(list(range(0, upper_count)), 1.0, "REPLACE")
    vg_l.add(list(range(upper_count, len(mesh.vertices))), 1.0, "REPLACE")
    attach_armature(beak, arm_obj)
    return beak


def build_eyes(arm_obj: bpy.types.Object) -> bpy.types.Object:
    mat_pupil = make_material("Mat_EyePupil", (0.02, 0.02, 0.03, 1.0), roughness=0.05)
    mat_ring = make_material("Mat_EyeRing", (0.92, 0.32, 0.42, 1.0), roughness=0.38)

    parts: list[bpy.types.Object] = []
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=14, ring_count=10, radius=0.0135, location=(side * 0.058, -0.116, 0.318)
        )
        pupil = bpy.context.active_object
        pupil.data.materials.append(mat_pupil)
        parts.append(pupil)

        bpy.ops.mesh.primitive_torus_add(
            major_segments=18,
            minor_segments=8,
            major_radius=0.015,
            minor_radius=0.0036,
            location=(side * 0.057, -0.115, 0.318),
        )
        ring = bpy.context.active_object
        ring.rotation_euler = (0, math.pi / 2, side * -0.35)
        ring.data.materials.append(mat_ring)
        parts.append(ring)

    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    eyes = bpy.context.active_object
    eyes.name = "Mesh_Eyes"
    eyes.data.name = "Mesh_Eyes"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    set_smooth(eyes)

    assign_single_bone_weight(eyes, "Head")
    attach_armature(eyes, arm_obj)
    return eyes


def build_legs(arm_obj: bpy.types.Object) -> bpy.types.Object:
    parts: list[bpy.types.Object] = []
    for side in (-1, 1):
        x = side * 0.042
        # Upper tibia / ankle angle
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=0.0068, depth=0.065, location=(x, 0.022, 0.105)
        )
        tibia = bpy.context.active_object
        tibia.rotation_euler = (-0.28, 0, 0)
        parts.append(tibia)

        # Lower tarsus
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=0.0056, depth=0.075, location=(x, 0.014, 0.042)
        )
        tarsus = bpy.context.active_object
        tarsus.rotation_euler = (0.18, 0, 0)
        parts.append(tarsus)

        # 3 slender front toes (-Y) + 1 rear hallux (+Y)
        for toe_angle, toe_len in ((0.0, 0.052), (-0.36, 0.042), (0.36, 0.042)):
            dx = math.sin(toe_angle) * (toe_len * 0.5)
            dy = -math.cos(toe_angle) * (toe_len * 0.5)
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=6, radius=0.0033, depth=toe_len, location=(x + dx, 0.006 + dy, 0.004)
            )
            toe = bpy.context.active_object
            toe.rotation_euler = (math.pi / 2, 0, -toe_angle)
            parts.append(toe)

        bpy.ops.mesh.primitive_cylinder_add(
            vertices=6, radius=0.0033, depth=0.036, location=(x, 0.024, 0.004)
        )
        back_toe = bpy.context.active_object
        back_toe.rotation_euler = (math.pi / 2, 0, 0)
        parts.append(back_toe)

    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    legs = bpy.context.active_object
    legs.name = "Mesh_Legs"
    legs.data.name = "Mesh_Legs"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    set_smooth(legs)
    legs.data.materials.append(
        make_material("Mat_Legs", (0.91, 0.57, 0.61, 1.0), roughness=0.56)
    )

    vg_l = legs.vertex_groups.new(name="Leg_L")
    vg_r = legs.vertex_groups.new(name="Leg_R")
    for v in legs.data.vertices:
        if v.co.x < 0:
            vg_l.add([v.index], 1.0, "REPLACE")
        else:
            vg_r.add([v.index], 1.0, "REPLACE")
    attach_armature(legs, arm_obj)
    return legs


def build_skeletal_animations(arm_obj: bpy.types.Object) -> None:
    """Create 4 lifelike pose-bone skeletal animations: Idle, Hop, Peck, Mochi."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    arm_obj.animation_data_create()

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)

    def key_pose(frame: int, bone_poses: dict[str, tuple[tuple[float, float, float] | None, tuple[float, float, float] | None]]):
        reset_pose()
        for bname, (loc, rot) in bone_poses.items():
            pb = arm_obj.pose.bones.get(bname)
            if not pb:
                continue
            if loc is not None:
                pb.location = loc
            if rot is not None:
                pb.rotation_euler = rot
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="location", frame=frame)
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)

    clips = {
        "Idle": [
            (1, {}),
            (18, {
                "Chest": (None, (0.04, 0.0, 0.0)),
                "Neck": (None, (0.04, 0.0, 0.14)),
                "Head": (None, (-0.05, 0.18, 0.12)),
                "Tail": (None, (-0.06, 0.0, 0.0)),
            }),
            (38, {
                "Chest": (None, (-0.02, 0.0, 0.0)),
                "Neck": (None, (0.02, 0.0, -0.12)),
                "Head": (None, (0.04, -0.16, -0.10)),
                "Beak_Lower": (None, (0.14, 0.0, 0.0)),
                "Tail": (None, (0.05, 0.0, 0.0)),
            }),
            (56, {}),
        ],
        "Hop": [
            (1, {
                "Pelvis": ((0.0, -0.015, 0.0), (0.10, 0.0, 0.0)),
                "Head": (None, (-0.08, 0.0, 0.0)),
            }),
            (6, {
                "Pelvis": ((0.0, 0.068, 0.0), (-0.12, 0.0, 0.0)),
                "Wing_L": (None, (0.0, 0.25, -0.35)),
                "Wing_R": (None, (0.0, -0.25, 0.35)),
                "Tail": (None, (-0.22, 0.0, 0.0)),
                "Leg_L": (None, (0.35, 0.0, 0.0)),
                "Leg_R": (None, (0.35, 0.0, 0.0)),
            }),
            (12, {
                "Pelvis": ((0.0, -0.012, 0.0), (0.08, 0.0, 0.0)),
                "Tail": (None, (0.12, 0.0, 0.0)),
            }),
            (16, {}),
        ],
        "Peck": [
            (1, {}),
            (6, {
                "Spine": (None, (0.38, 0.0, 0.0)),
                "Neck": (None, (0.42, 0.0, 0.0)),
                "Head": (None, (0.32, 0.0, 0.0)),
                "Beak_Lower": (None, (0.28, 0.0, 0.0)),
                "Tail": (None, (-0.32, 0.0, 0.0)),
            }),
            (10, {
                "Spine": (None, (0.24, 0.0, 0.0)),
                "Neck": (None, (0.22, 0.0, 0.0)),
                "Head": (None, (0.18, 0.0, 0.0)),
                "Beak_Lower": (None, (0.04, 0.0, 0.0)),
                "Tail": (None, (-0.18, 0.0, 0.0)),
            }),
            (14, {
                "Spine": (None, (0.40, 0.0, 0.0)),
                "Neck": (None, (0.44, 0.0, 0.0)),
                "Head": (None, (0.34, 0.0, 0.0)),
                "Beak_Lower": (None, (0.26, 0.0, 0.0)),
                "Tail": (None, (-0.34, 0.0, 0.0)),
            }),
            (22, {}),
        ],
        "Mochi": [
            (1, {
                "Spine": (None, (0.08, 0.0, 0.0)),
                "Neck": (None, (-0.10, 0.0, 0.0)),
                "Head": (None, (0.06, 0.05, 0.0)),
                "Wing_L": (None, (0.0, 0.0, -0.08)),
                "Wing_R": (None, (0.0, 0.0, 0.08)),
            }),
            (20, {
                "Spine": (None, (0.10, 0.0, 0.0)),
                "Neck": (None, (-0.12, 0.0, 0.0)),
                "Head": (None, (0.08, -0.05, 0.0)),
                "Wing_L": (None, (0.0, 0.0, -0.10)),
                "Wing_R": (None, (0.0, 0.0, 0.10)),
            }),
            (40, {
                "Spine": (None, (0.08, 0.0, 0.0)),
                "Neck": (None, (-0.10, 0.0, 0.0)),
                "Head": (None, (0.06, 0.05, 0.0)),
                "Wing_L": (None, (0.0, 0.0, -0.08)),
                "Wing_R": (None, (0.0, 0.0, 0.08)),
            }),
        ],
    }

    for clip_name, frames in clips.items():
        action = bpy.data.actions.new(name=clip_name)
        arm_obj.animation_data.action = action
        for frame, bone_poses in frames:
            key_pose(frame, bone_poses)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        track.strips.new(clip_name, 1, action)

    reset_pose()
    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")


def main() -> None:
    args = parse_args()
    out_path = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    clear_scene()

    arm_obj = create_armature()
    build_body(arm_obj)
    build_beak(arm_obj)
    build_eyes(arm_obj)
    build_legs(arm_obj)
    build_skeletal_animations(arm_obj)

    bpy.ops.wm.save_as_mainfile(filepath=out_path)
    print(f"[create_starter_blend] Saved rigged anatomical Java Sparrow -> {out_path}")


if __name__ == "__main__":
    main()
