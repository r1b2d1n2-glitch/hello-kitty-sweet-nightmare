"""Build seven editable, animated fan-made mascot models with Blender 4.3+.

Run: blender -b --factory-startup --python build_characters.py
Optional: -- --only hello_kitty --render

Original topology generated here; colors and silhouettes follow the official
2D reference pages recorded in SOURCE_NOTES.md. No official 3D assets used.
Blender: +Z up, -Y forward. GLB: +Y up, +Z forward. Units: meters.
"""
import bpy
import bmesh
import math
import json
import struct
import sys
from pathlib import Path
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = Path(ARGS[ARGS.index('--output-dir')+1]).expanduser().resolve() if '--output-dir' in ARGS else Path(__file__).resolve().parent
OUT.mkdir(parents=True,exist_ok=True)
(OUT / 'models').mkdir(exist_ok=True)
(OUT / 'models' / 'lod').mkdir(exist_ok=True)
(OUT / 'previews').mkdir(exist_ok=True)
ONLY = ARGS[ARGS.index('--only') + 1].split(',') if '--only' in ARGS else None
EXPORT_ONLY = ARGS[ARGS.index('--export-only')+1].split(',') if '--export-only' in ARGS else None
DO_RENDER = ('--render' in ARGS or ONLY is None) and '--no-render' not in ARGS

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for d in list(bpy.data.materials):
    bpy.data.materials.remove(d)

def srgb(c):
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def material(name, color, roughness=.49):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple(int(color[i:i+2],16)/255 for i in (0,2,4))
    linear = tuple(srgb(v) for v in c)
    m.diffuse_color = (*linear, 1)
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*linear,1)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = 0
    bsdf.inputs['Specular IOR Level'].default_value = .24
    return m

M = {
 'white':material('Warm porcelain white','FFFCF6',.46),
 'cream':material('Soft ivory face','FFFCF0',.51),
 'ink':material('Espresso facial details','271A19',.42),
 'red':material('Kitty classic red','EB4D60',.48),
 'blue':material('Kitty blue overalls','4F83B8',.59),
 'yellow':material('Kitty yellow nose','FFF27C',.45),
 'melo':material('Melody pastel hood','F0B7C7',.56),
 'bowblue':material('Melody powder blue bow','D3EEF5',.48),
 'caramel':material('Melody caramel details','BB8B54',.55),
 'kuromi':material('Kuromi charcoal hood','424047',.56),
 'skull':material('Kuromi candy pink','F1A5C8',.52),
 'pom':material('Purin custard yellow','FFF6A6',.58),
 'beret':material('Purin brown beret','62382D',.67),
 'brown':material('Purin chocolate details','5B3434',.55),
 'cinnablue':material('Cinnamon sky blue eyes','49BEE7',.43),
 'cheek':material('Blush pink','F4B5D0',.61),
 'cinnacheek':material('Cinnamon blush','F8D8E9',.61),
 'badtz':material('Badtz charcoal','292124',.53),
 'gold':material('Badtz lemon yellow','FFF17A',.50),
 'frog':material('Keroppi lime green','D5E343',.55),
 'stripe':material('Keroppi cherry stripes','E7193C',.57),
}

class Mascot:
    def __init__(self,slug,name):
        self.slug,self.name=slug,name
        self.collection=bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)
        self.parts=[]
        self.rig=None
        self.scale=1
        self.bone_spec={
          'Root':((0,0,0),(0,0,.15),None),
          'Body':((0,0,.26),(0,0,.75),'Root'),
          'Head':((0,0,.76),(0,0,1.25),'Body'),
          'Arm.L':((.29,0,.62),(.42,0,.38),'Body'),
          'Arm.R':((-.29,0,.62),(-.42,0,.38),'Body'),
          'Leg.L':((.15,0,.25),(.15,0,.07),'Root'),
          'Leg.R':((-.15,0,.25),(-.15,0,.07),'Root'),
          'Ear.L':((.28,0,1.2),(.42,0,1.55),'Head'),
          'Ear.R':((-.28,0,1.2),(-.42,0,1.55),'Head'),
          'Tail':((0,.14,.4),(0,.5,.5),'Body'),
        }

    def add(self,obj,name,mat,bone='Head'):
        obj.name=name
        for c in list(obj.users_collection): c.objects.unlink(obj)
        self.collection.objects.link(obj)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        if obj.type=='MESH':
            for p in obj.data.polygons:p.use_smooth=True
            if mat:obj.data.materials.append(M[mat] if isinstance(mat,str) else mat)
            if bone:
                g=obj.vertex_groups.new(name=bone)
                g.add(list(range(len(obj.data.vertices))),1,'REPLACE')
        obj.select_set(False)
        self.parts.append(obj)
        return obj

    def uv(self,name,loc,scale,mat,bone='Head',seg=40,rings=24):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=loc)
        o=bpy.context.object;o.scale=scale
        return self.add(o,name,mat,bone)

    def cube(self,name,loc,scale,mat,bone='Body',bevel=.04):
        bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
        o=bpy.context.object;o.scale=scale
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        b=o.modifiers.new('Soft manufactured edge','BEVEL');b.width=bevel;b.segments=4
        bpy.ops.object.modifier_apply(modifier=b.name)
        return self.add(o,name,mat,bone)

    def poly(self,name,pts,depth,y,mat,bone='Head',bevel=.025):
        n=len(pts)
        verts=[(x,y-depth/2,z) for x,z in pts]+[(x,y+depth/2,z) for x,z in pts]
        faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
        faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
        o=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active=o;o.select_set(True)
        if bevel:
            b=o.modifiers.new('Soft outline','BEVEL');b.width=bevel;b.segments=4
            bpy.ops.object.modifier_apply(modifier=b.name)
        return self.add(o,name,mat,bone)

    def tube(self,name,points,radius,mat,bone='Head',resolution=12):
        cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D'
        cu.resolution_u=resolution;cu.bevel_depth=radius;cu.bevel_resolution=3;cu.use_fill_caps=True
        sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
        for p,co in zip(sp.bezier_points,points):
            p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
        o=bpy.data.objects.new(name,cu);bpy.context.scene.collection.objects.link(o)
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        bpy.ops.object.convert(target='MESH')
        return self.add(bpy.context.object,name,mat,bone)

    def sweep(self,name,points,radii,depths,mat,bone='Head',around=24):
        """Smooth loft, with cross-section side axis in the XZ plane."""
        # Cubic Catmull-Rom interpolation through the hand-authored centerline.
        samples=[];rs=[];ds=[]
        for j in range(len(points)-1):
            p0=Vector(points[max(0,j-1)]);p1=Vector(points[j]);p2=Vector(points[j+1]);p3=Vector(points[min(len(points)-1,j+2)])
            for k in range(8):
                t=k/8;t2=t*t;t3=t2*t
                p=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t2+(-p0+3*p1-3*p2+p3)*t3)
                samples.append(p);rs.append(radii[j]*(1-t)+radii[j+1]*t);ds.append(depths[j]*(1-t)+depths[j+1]*t)
        samples.append(Vector(points[-1]));rs.append(radii[-1]);ds.append(depths[-1])
        verts=[]
        for j,p in enumerate(samples):
            tangent=(samples[min(len(samples)-1,j+1)]-samples[max(0,j-1)]).normalized()
            side=tangent.cross(Vector((0,1,0))).normalized()
            deep=side.cross(tangent).normalized()
            for k in range(around):
                a=k*2*math.pi/around
                v=p+side*(rs[j]*math.cos(a))+deep*(ds[j]*math.sin(a))
                verts.append(tuple(v))
        faces=[]
        for j in range(len(samples)-1):
            for k in range(around):
                faces.append((j*around+k,j*around+(k+1)%around,(j+1)*around+(k+1)%around,(j+1)*around+k))
        faces.extend([tuple(range(around-1,-1,-1)),tuple((len(samples)-1)*around+k for k in range(around))])
        me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
        bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
        o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
        return self.add(o,name,mat,bone)

    def body(self,name,profile,mat,bone='Body',segments=64):
        """Closed pear-shaped lathe with controlled silhouette."""
        verts=[]
        for z,rx,ry in profile:
            for k in range(segments):
                a=k*2*math.pi/segments;verts.append((math.cos(a)*rx,math.sin(a)*ry,z))
        faces=[]
        for j in range(len(profile)-1):
            for k in range(segments):faces.append((j*segments+k,j*segments+(k+1)%segments,(j+1)*segments+(k+1)%segments,(j+1)*segments+k))
        faces.extend([tuple(range(segments-1,-1,-1)),tuple((len(profile)-1)*segments+k for k in range(segments))])
        me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
        o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
        o=self.add(o,name,mat,bone)
        sub=o.modifiers.new('Silhouette refinement','SUBSURF');sub.levels=2;sub.render_levels=2
        bpy.context.view_layer.objects.active=o;o.select_set(True)
        bpy.ops.object.modifier_apply(modifier=sub.name);o.select_set(False)
        return o

    def patch(self,name,outline,center,radii,mat,bone='Head',offset=.012,surface_center=None):
        """Surface-following face patch on an ellipsoidal head, no billboard."""
        cx,cz=center;rx,ry,rz=radii
        sx,sz=surface_center if surface_center is not None else center
        coords=[(cx,0,cz)]
        rings=8;n=len(outline)
        for j in range(1,rings+1):
            r=j/rings
            for x,z in outline:
                xx=cx+x*r;zz=cz+z*r
                yy=-ry*math.sqrt(max(.05,1-((xx-sx)/rx)**2-((zz-sz)/rz)**2))-offset
                coords.append((xx,yy,zz))
        coords[0]=(cx,-ry*math.sqrt(max(.05,1-((cx-sx)/rx)**2-((cz-sz)/rz)**2))-offset,cz)
        faces=[]
        for k in range(n):faces.append((0,1+k,1+(k+1)%n))
        for j in range(rings-1):
            a=1+j*n;b=1+(j+1)*n
            for k in range(n):faces.append((a+k,b+k,b+(k+1)%n,a+(k+1)%n))
        me=bpy.data.meshes.new(name);me.from_pydata(coords,[],faces);me.update()
        bm=bmesh.new();bm.from_mesh(me)
        for f in bm.faces:
            if f.normal.y>0:f.normal_flip()
        bm.to_mesh(me);bm.free()
        o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
        return self.add(o,name,mat,bone)

    def bow(self,name,x,y,z,size,mat,bone='Head'):
        for side in (-1,1):
            p=self.uv(name+(' left loop' if side<0 else ' right loop'),(x+side*size*.63,y,z+side*size*.08),(size*.71,size*.31,size*.78),mat,bone,32,20)
            p.rotation_euler[1]=side*.43
        self.uv(name+' knot',(x,y-size*.19,z),(size*.40,size*.42,size*.40),mat,bone,32,20)

    def union(self,objects,name,bone='Head',voxel=.013):
        # Voxel fusion creates a continuous silhouette where ears meet a head.
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join();o=bpy.context.object;o.name=name
        self.parts=[x for x in self.parts if x not in objects]+[o]
        # Resolve all local transforms before remeshing.
        bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
        mod=o.modifiers.new('Continuous head silhouette','REMESH');mod.mode='VOXEL';mod.voxel_size=voxel;mod.use_smooth_shade=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        sm=o.modifiers.new('Silhouette softening','SMOOTH');sm.factor=.65;sm.iterations=3
        bpy.ops.object.modifier_apply(modifier=sm.name)
        dec=o.modifiers.new('Game mesh budget','DECIMATE');dec.ratio=.55
        bpy.ops.object.modifier_apply(modifier=dec.name)
        o.vertex_groups.clear();g=o.vertex_groups.new(name=bone);g.add(list(range(len(o.data.vertices))),1,'REPLACE')
        for f in o.data.polygons:f.use_smooth=True
        o.select_set(False)
        return o

    def finish(self,height=1.5):
        bpy.ops.object.select_all(action='DESELECT')
        for o in self.parts:o.select_set(True)
        bpy.context.view_layer.objects.active=self.parts[0]
        bpy.ops.object.join();mesh=bpy.context.object;mesh.name=self.slug+'_Mesh'
        bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        self.parts=[mesh]
        zs=[v.co.z for v in mesh.data.vertices];low=min(zs);high=max(zs)
        self.scale=height/(high-low)
        for v in mesh.data.vertices:
            v.co.z-=low;v.co*=self.scale
        # Mesh normals are refreshed explicitly after scale/merge.
        mesh.data.update()
        bpy.ops.object.select_all(action='DESELECT')
        arm=bpy.data.armatures.new(self.slug+'_Skeleton')
        rig=bpy.data.objects.new(self.slug+'_Rig',arm);self.collection.objects.link(rig)
        bpy.context.view_layer.objects.active=rig;rig.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        for name,(head,tail,parent) in self.bone_spec.items():
            b=arm.edit_bones.new(name)
            b.head=Vector((head[0],head[1],head[2]-low))*self.scale
            b.tail=Vector((tail[0],tail[1],tail[2]-low))*self.scale
            if parent:b.parent=arm.edit_bones[parent]
            b.use_deform=True
        bpy.ops.object.mode_set(mode='OBJECT')
        rig.show_in_front=True;rig.display_type='WIRE'
        mod=mesh.modifiers.new('Mascot skin','ARMATURE');mod.object=rig
        mesh.parent=rig
        self.rig=rig;self.mesh=mesh
        self.make_animation('Idle',3)
        self.make_animation('Walk',1)
        self.make_animation('LookAround',4)
        rig.animation_data.action=None
        for t in rig.animation_data.nla_tracks:t.mute=True
        bpy.context.scene.frame_set(1)
        for b in rig.pose.bones:
            b.location=(0,0,0);b.rotation_euler=(0,0,0);b.scale=(1,1,1)
        if EXPORT_ONLY is None or self.slug in EXPORT_ONLY or not (OUT/'models'/f'{self.slug}.glb').exists():
            self.export()
            self.export(lod=True)
        return self

    def make_animation(self,clip,duration):
        rig=self.rig;rig.animation_data_create()
        action=bpy.data.actions.new(self.slug+'_'+clip);rig.animation_data.action=action
        for b in rig.pose.bones:
            b.rotation_mode='XYZ';b.location=(0,0,0);b.rotation_euler=(0,0,0)
        fps=24;end=int(duration*fps)+1
        # Sampling every three frames keeps curves predictable after glTF bake.
        for f in sorted(set(list(range(1,end+1,3))+[end])):
            t=(f-1)/(end-1);phase=t*math.tau
            for b in rig.pose.bones:b.rotation_euler=(0,0,0);b.location=(0,0,0)
            root=rig.pose.bones['Root'];head=rig.pose.bones['Head'];body=rig.pose.bones['Body']
            if clip=='Idle':
                body.rotation_euler[0]=.012*math.sin(phase)
                head.rotation_euler[2]=.024*math.sin(phase)
                root.location[1]=.004*self.scale*(1-math.cos(phase))
                if self.slug=='cinnamoroll':root.location[1]=0
                rig.pose.bones['Arm.L'].rotation_euler[2]=.025*math.sin(phase)
                rig.pose.bones['Arm.R'].rotation_euler[2]=-.025*math.sin(phase)
                rig.pose.bones['Ear.L'].rotation_euler[1]=.018*math.sin(phase)
                rig.pose.bones['Ear.R'].rotation_euler[1]=-.018*math.sin(phase)
            elif clip=='Walk':
                # Bone local X axis is transverse; limbs swing in the YZ plane.
                swing=math.sin(phase)
                rig.pose.bones['Arm.L'].rotation_euler[0]=.42*swing
                rig.pose.bones['Arm.R'].rotation_euler[0]=-.42*swing
                rig.pose.bones['Leg.L'].rotation_euler[0]=-.36*swing
                rig.pose.bones['Leg.R'].rotation_euler[0]=.36*swing
                root.location[1]=.015*self.scale*(1-math.cos(phase*2))
                head.rotation_euler[2]=.035*swing
                body.rotation_euler[2]=-.035*swing
                rig.pose.bones['Ear.L'].rotation_euler[1]=.06*swing
                rig.pose.bones['Ear.R'].rotation_euler[1]=-.06*swing
            else:
                head.rotation_euler[1]=.33*math.sin(phase)
                head.rotation_euler[0]=.035*(1-math.cos(phase))
                body.rotation_euler[2]=-.045*math.sin(phase)
            rig.pose.bones['Tail'].rotation_euler[2]=.06*math.sin(phase)
            for b in rig.pose.bones:
                b.keyframe_insert(data_path='rotation_euler',frame=f,group=b.name)
                if b.name=='Root':b.keyframe_insert(data_path='location',frame=f,group=b.name)
        for curve in action.fcurves:
            for k in curve.keyframe_points:k.interpolation='BEZIER'
        track=rig.animation_data.nla_tracks.new();track.name=clip
        strip=track.strips.new(clip,1,action);strip.action_frame_start=1;strip.action_frame_end=end
        track.mute=True
        rig.animation_data.action=None

    def export(self,lod=False):
        bpy.ops.object.select_all(action='DESELECT')
        self.rig.select_set(True);self.mesh.select_set(True)
        bpy.context.view_layer.objects.active=self.rig
        # Tracks are exported independently; they remain muted in the source
        # scene until an animator selects a clip, avoiding simultaneous playback.
        props=bpy.ops.export_scene.gltf.get_rna_type().properties
        target=OUT/'models'/(('lod/'+self.slug+'_lod.glb') if lod else self.slug+'.glb')
        original_data=None
        if lod:
            original_data=self.mesh.data
            self.mesh.data=original_data.copy()
            self.mesh.data.calc_loop_triangles()
            decimate=self.mesh.modifiers.new('Web LOD 28k budget','DECIMATE')
            decimate.ratio=min(1,28000/max(1,len(self.mesh.data.loop_triangles)))
            decimate.use_collapse_triangulate=True
            # Bake the static reduction before the armature. Evaluating a live
            # decimator after skinning on every animation sample is expensive
            # and can alter topology between frames, which we explicitly avoid.
            bpy.context.view_layer.objects.active=self.mesh
            while list(self.mesh.modifiers).index(decimate)>0:
                bpy.ops.object.modifier_move_up(modifier=decimate.name)
            bpy.ops.object.modifier_apply(modifier=decimate.name)
        kwargs=dict(filepath=str(target),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_def_bones=True,export_materials='EXPORT')
        if 'export_force_sampling' in props:kwargs['export_force_sampling']=True
        if 'export_nla_strips' in props:kwargs['export_nla_strips']=True
        for t in self.rig.animation_data.nla_tracks:t.mute=False
        bpy.ops.export_scene.gltf(**kwargs)
        if original_data:
            reduced_data=self.mesh.data
            self.mesh.data=original_data
            bpy.data.meshes.remove(reduced_data)
        for t in self.rig.animation_data.nla_tracks:t.mute=True

def feet(c,mat='white',x=.15,z=.09,scale=(.15,.20,.10)):
    for sign,side in [(1,'L'),(-1,'R')]:c.uv('Rounded foot '+side,(sign*x,-.025,z),scale,mat,'Leg.'+side)

def hands(c,mat='white',x=.37,z=.43):
    for sign,side in [(1,'L'),(-1,'R')]:
        c.uv('Arm '+side,(sign*x,0,z+.10),(.10,.12,.19),mat,'Arm.'+side)
        c.uv('Mitten '+side,(sign*(x+.005),-.035,z),(.11,.12,.13),mat,'Arm.'+side)

def face_y(x,z,center=1.03,radii=(.49,.33,.36),offset=.014):
    rx,ry,rz=radii
    return -ry*math.sqrt(max(.04,1-(x/rx)**2-((z-center)/rz)**2))-offset

def hello_kitty():
    c=Mascot('hello_kitty','Hello Kitty')
    # Soft one-piece white head with integrated triangular ears.
    head=c.uv('Oval head',(0,0,1.04),(.49,.325,.355),'white','Head',64,36)
    ears=[]
    for sign in (-1,1):
        ears.append(c.poly('Ear',[(sign*.24,1.28),(sign*.44,1.47),(sign*.48,1.17)],.24,.015,'white','Head',.065))
    c.union([head]+ears,'Continuous white head','Head',.011)
    # Striped cotton shirt under a sculpted blue overall body.
    shirt=c.body('Shirt',[(.23,.20,.14),(.31,.29,.20),(.54,.30,.21),(.68,.23,.17),(.73,.14,.12)],'white')
    shirt.data.materials.append(M['red'])
    for p in shirt.data.polygons:
        z=sum(shirt.data.vertices[i].co.z for i in p.vertices)/len(p.vertices)
        if int((z-.23)/.055)%2==0:p.material_index=1
    c.body('Overall trousers',[(.13,.16,.14),(.22,.27,.20),(.41,.30,.22),(.50,.28,.22),(.53,.22,.18)],'blue')
    c.cube('Overall bib',(0,-.19,.53),(.34,.075,.28),'blue',bevel=.06)
    for sign in (-1,1):
        c.tube('Overall shoulder strap',[(sign*.17,-.22,.47),(sign*.18,-.21,.66),(sign*.17,-.09,.73),(sign*.18,.12,.65)],.043,'blue','Body')
        c.uv('Overall white button',(sign*.17,-.257,.57),(.029,.013,.029),'white','Body',24,16)
    feet(c)
    for sign,side in [(1,'L'),(-1,'R')]:
        sleeve=c.uv('Striped sleeve '+side,(sign*.31,.005,.60),(.135,.15,.17),'white','Arm.'+side)
        sleeve.data.materials.append(M['red'])
        for p in sleeve.data.polygons:
            z=sum(sleeve.data.vertices[i].co.z for i in p.vertices)/len(p.vertices)+sleeve.location.z
            if int(z/.055)%2==0:p.material_index=1
        c.uv('Hand '+side,(sign*.37,-.04,.43),(.105,.12,.135),'white','Arm.'+side)
    for x in (-.22,.22):
        y=face_y(x,1.02)
        c.uv('Black oval eye',(x,y,1.02),(.036,.024,.052),'ink','Head',32,20)
    c.uv('Yellow nose',(0,face_y(0,.955)-.005,.955),(.049,.024,.032),'yellow','Head',32,20)
    for sign in (-1,1):
        for k in (-1,0,1):
            zz=1.005+k*.082
            c.tube('Whisker',[(sign*.405,face_y(sign*.405,zz),zz),(sign*.51,-.24,zz+k*.015),(sign*.59,-.19,zz+k*.031)],.012,'ink','Head',8)
    c.bow('Red signature bow',.34,-.255,1.30,.145,'red')
    c.uv('Small tail',(0,.215,.30),(.10,.12,.10),'white','Tail')
    return c.finish()

def my_melody():
    c=Mascot('my_melody','My Melody')
    c.bone_spec['Head']=((0,0,.68),(0,0,1.18),'Body')
    c.bone_spec['Ear.L']=((.22,0,1.18),(.25,0,1.63),'Head')
    c.bone_spec['Ear.R']=((-.25,0,1.15),(-.55,0,1.44),'Head')
    c.body('White bunny body',[(.10,.14,.12),(.17,.27,.20),(.35,.29,.22),(.53,.22,.18),(.65,.14,.13)],'white')
    feet(c,x=.15,z=.09)
    hands(c,x=.29,z=.38)
    c.uv('Pink hood',(0,.02,.97),(.46,.31,.36),'melo')
    # White face follows the curved cap surface and keeps the lower oval opening.
    outline=[]
    for k in range(64):
        a=k*math.tau/64;outline.append((.375*math.cos(a),-.065+.245*math.sin(a)))
    c.patch('Ivory face opening',outline,(0,.97),(.46,.31,.36),'cream',offset=.015)
    c.sweep('Long sideways hood ear',[(-.24,.025,1.20),(-.43,.04,1.42),(-.69,.035,1.53),(-.82,.01,1.51)],[.12,.15,.13,.025],[.12,.13,.12,.02],'melo','Ear.R')
    c.sweep('Folded upright hood ear',[(.21,.04,1.20),(.23,.05,1.51),(.16,.015,1.72),(.025,-.065,1.66),(.045,-.13,1.53)],[.12,.155,.14,.12,.025],[.11,.12,.11,.09,.02],'melo','Ear.L')
    c.bow('Powder blue hood bow',-.285,-.235,1.265,.106,'bowblue')
    for x in (-.17,.17):
        c.uv('Caramel eye',(x,face_y(x,.925,.97,(.46,.31,.36),.022),.925),(.031,.020,.046),'caramel')
    c.uv('Tiny yellow nose',(0,-.328,.858),(.042,.018,.026),'yellow')
    c.tube('Gentle smile',[(-.042,-.312,.807),(0,-.328,.792),(.043,-.313,.813)],.009,'caramel')
    c.sweep('Hood neck scarf',[(-.29,-.10,.70),(-.17,-.20,.63),(0,-.225,.615),(.18,-.20,.64),(.29,-.10,.70)],[.04,.07,.07,.07,.04],[.035,.04,.045,.04,.035],'melo','Body')
    c.uv('Cotton tail',(0,.24,.25),(.105,.105,.105),'white','Tail')
    return c.finish()

def kuromi():
    c=Mascot('kuromi','Kuromi')
    c.body('White bunny body',[(.12,.17,.13),(.23,.25,.19),(.43,.235,.19),(.65,.15,.14)],'white')
    feet(c,x=.14,scale=(.145,.18,.10));hands(c,x=.29,z=.39)
    c.uv('Charcoal hood',(0,0,.99),(.47,.32,.38),'kuromi')
    out=[(0,.18),(.07,.20),(.15,.24),(.22,.24),(.29,.20),(.34,.13),(.37,.03),(.36,-.12),(.28,-.24),(.15,-.285),(0,-.30),(-.15,-.285),(-.28,-.24),(-.36,-.12),(-.37,.03),(-.34,.13),(-.29,.20),(-.22,.24),(-.15,.24),(-.07,.20)]
    # Refine the border before projecting: long planar chords can intersect the
    # darker head sphere when viewed at three quarters. The small backing makes
    # this a solid facial insert with a clean edge from every viewing direction.
    refined=[]
    for i in range(len(out)):
        p0=Vector(out[(i-1)%len(out)]);p1=Vector(out[i]);p2=Vector(out[(i+1)%len(out)]);p3=Vector(out[(i+2)%len(out)])
        for j in range(8):
            t=j/8;p=.5*((2*p1)+(-p0+p2)*t+(2*p0-5*p1+4*p2-p3)*t*t+(-p0+3*p1-3*p2+p3)*t*t*t)
            xx,zz=p.x,p.y-.07
            ell=(xx/.47)**2+(zz/.38)**2
            if ell>.985:
                f=math.sqrt(.985/ell);xx*=f;zz*=f
            refined.append((xx,zz+.07))
    face=c.patch('White face under jester hood',refined,(0,.92),(.47,.32,.38),'white',offset=.028,surface_center=(0,.99))
    solid=face.modifiers.new('Solid face backing','SOLIDIFY');solid.thickness=.035;solid.offset=-1
    bpy.context.view_layer.objects.active=face;face.select_set(True);bpy.ops.object.modifier_apply(modifier=solid.name);face.select_set(False)
    for sign,side in [(1,'L'),(-1,'R')]:
        c.poly('Jester ear '+side,[(sign*.24,1.23),(sign*.58,1.63),(sign*.50,1.19)],.16,.035,'kuromi','Ear.'+side,.035)
        c.uv('Black ear pompom '+side,(sign*.58,.035,1.64),(.055,.055,.055),'kuromi','Ear.'+side,28,18)
        # Slanted upper contour, large black pupil and a small lifted lash.
        eye=c.uv('Mischievous eye '+side,(sign*.205,-.315,.94),(.052,.026,.076),'ink')
        eye.rotation_euler[1]=sign*.22
        c.tube('Upper eyelid '+side,[(sign*.135,-.338,1.00),(sign*.205,-.329,1.018),(sign*.265,-.292,1.055)],.013,'ink')
        c.tube('Eyelash '+side,[(sign*.246,-.304,1.044),(sign*.279,-.280,1.073)],.009,'ink')
    c.uv('Pink nose',(0,-.345,.85),(.038,.02,.025),'skull')
    c.tube('Smile',[(-.045,-.327,.80),(0,-.342,.774),(.06,-.322,.805)],.011,'ink')
    c.uv('Pink tongue',(.018,-.34,.785),(.023,.011,.010),'skull')
    # Candy-pink skull, as geometry rather than a flat logo sticker.
    c.uv('Skull crown',(0,-.291,1.265),(.103,.027,.090),'skull')
    c.cube('Skull jaw',(0,-.303,1.203),(.091,.030,.058),'skull','Head',.013)
    for x in (-.052,.052):c.uv('Skull dark socket',(x,-.321,1.26),(.020,.010,.030),'kuromi','Head',24,16)
    for x in (-.018,.018):c.cube('Skull tooth separation',(x,-.322,1.194),(.008,.009,.022),'kuromi','Head',.002)
    # Four pointed collar tabs and contrasting pink pom-poms.
    for x,z in [(-.36,.62),(-.17,.52),(.17,.52),(.36,.62)]:
        c.poly('Jester collar point',[(x*.48,.74),(x+(-.075 if x<0 else .075),z+.025),(x,z),(x*.05,.70)],.10,-.01,'kuromi','Body',.018)
        c.uv('Pink collar pompom',(x,-.045,z),(.047,.046,.048),'skull','Body',28,16)
    c.tube('Devil tail',[(0,.16,.29),(.27,.29,.27),(.42,.28,.39),(.49,.25,.49)],.032,'kuromi','Tail')
    c.poly('Arrow tail tip',[(.41,.48),(.56,.55),(.535,.40)],.075,.25,'kuromi','Tail',.01)
    return c.finish()

def cinnamoroll():
    c=Mascot('cinnamoroll','Cinnamoroll')
    c.bone_spec['Head']=((0,0,.63),(0,0,1.13),'Body')
    c.bone_spec['Ear.L']=((.4,0,1.0),(.9,.02,.91),'Head')
    c.bone_spec['Ear.R']=((-.4,0,1.0),(-.9,.02,.91),'Head')
    c.body('Soft white puppy body',[(.08,.14,.13),(.18,.28,.22),(.38,.31,.23),(.59,.22,.18),(.68,.13,.13)],'white')
    feet(c,x=.17,z=.085,scale=(.13,.16,.10))
    hands(c,x=.275,z=.45)
    c.uv('Wide puppy head',(0,0,.95),(.48,.30,.31),'white','Head',64,32)
    for sign,side in [(1,'L'),(-1,'R')]:
        c.sweep('Long floppy ear '+side,[(sign*.37,.02,1.04),(sign*.63,.025,.985),(sign*.94,.04,.89),(sign*1.17,.055,.91),(sign*1.27,.06,.99)],[.11,.18,.20,.17,.018],[.10,.135,.13,.105,.018],'white','Ear.'+side)
        eye=c.uv('Sky blue eye '+side,(sign*.215,face_y(sign*.215,.97,.95,(.48,.3,.31),.015),.97),(.035,.021,.054),'cinnablue')
        eye.rotation_euler[1]=sign*.08
        c.uv('Pink cheek '+side,(sign*.295,face_y(sign*.295,.855,.95,(.48,.3,.31),.015),.855),(.087,.016,.045),'cinnacheek')
    c.tube('Cinnamon smile',[(-.068,-.300,.88),(-.078,-.308,.86),(-.048,-.315,.846),(0,-.319,.858),(.048,-.315,.846),(.078,-.308,.86),(.068,-.300,.88)],.009,'caramel')
    # Characteristic curled tail, clearly visible from the back and side.
    points=[]
    for i in range(36):
        a=i/35*math.pi*2.35
        radius=.18*(1-i/43)
        points.append((-.12+radius*math.cos(a),.28+radius*.55*math.sin(a),.34+radius*math.sin(a)))
    c.tube('Cinnamon roll tail',points,.062,'white','Tail',4)
    return c.finish(height=1.35)

def pompompurin():
    c=Mascot('pompompurin','Pompompurin')
    c.bone_spec['Head']=((0,0,.78),(0,0,1.16),'Body')
    c.bone_spec['Ear.L']=((.29,0,1.05),(.48,0,.81),'Head')
    c.bone_spec['Ear.R']=((-.29,0,1.05),(-.48,0,.81),'Head')
    body=c.body('Continuous custard silhouette',[(.08,.19,.16),(.12,.33,.24),(.29,.41,.29),(.53,.43,.30),(.77,.37,.27),(.96,.37,.27),(1.10,.29,.23),(1.20,.13,.12),(1.22,.03,.03)],'pom')
    group=body.vertex_groups.new(name='Head');base=body.vertex_groups['Body']
    for v in body.data.vertices:
        w=max(0,min(1,(v.co.z-.65)/.35));w=w*w*(3-2*w)
        if w>0:group.add([v.index],w,'REPLACE');base.add([v.index],1-w,'REPLACE')
    feet(c,'pom',x=.24,z=.09,scale=(.115,.17,.12))
    hands(c,'pom',x=.39,z=.43)
    for sign,side in [(1,'L'),(-1,'R')]:
        ear=c.uv('Soft closed floppy ear '+side,(sign*.45,.02,.93),(.125,.12,.265),'pom','Ear.'+side,48,28)
        ear.rotation_euler[1]=-sign*.55
        c.uv('Chocolate eye '+side,(sign*.18,-.251,.995),(.025,.018,.027),'brown','Head',28,18)
    c.poly('Soft triangular nose',[(-.029,.96),(.029,.96),(0,.925)],.032,-.276,'brown','Head',.009)
    c.tube('Muzzle center',[(0,-.286,.935),(0,-.296,.9)],.010,'brown')
    c.tube('Muzzle smile left',[(0,-.296,.9),(-.026,-.297,.873),(-.065,-.290,.88),(-.073,-.282,.907)],.010,'brown')
    c.tube('Muzzle smile right',[(0,-.296,.9),(.026,-.297,.873),(.065,-.290,.88),(.073,-.282,.907)],.010,'brown')
    c.uv('Brown beret brim',(0,.008,1.185),(.29,.245,.043),'beret')
    c.uv('Brown beret crown',(0,.012,1.227),(.255,.22,.078),'beret')
    c.tube('Beret stem',[(.01,.018,1.28),(.012,.019,1.325),(-.012,.025,1.343)],.020,'beret')
    c.uv('Little puppy tail',(0,.285,.37),(.105,.16,.11),'pom','Tail')
    return c.finish()

def badtz_maru():
    c=Mascot('badtz_maru','Badtz-Maru')
    c.bone_spec['Head']=((0,0,.69),(0,0,1.1),'Body')
    c.body('Penguin body',[(.10,.12,.12),(.20,.24,.20),(.38,.27,.22),(.58,.23,.19),(.73,.17,.14)],'badtz')
    c.uv('White belly',(0,-.195,.375),(.155,.045,.22),'white','Body')
    feet(c,'gold',x=.15,z=.065,scale=(.13,.21,.067))
    for sign,side in [(1,'L'),(-1,'R')]:
        wing=c.uv('Penguin flipper '+side,(sign*.28,.015,.49),(.13,.12,.225),'badtz','Arm.'+side)
        wing.rotation_euler[1]=sign*.34
    head=c.uv('Penguin head',(0,0,.99),(.43,.31,.37),'badtz','Head',56,32)
    spikes=[]
    for x,top in [(-.29,1.55),(-.10,1.59),(.105,1.57),(.29,1.47)]:
        spikes.append(c.poly('Swept head tuft',[(x-.13,1.22),(x+.015,top),(x+.125,1.25)],.20,.025,'badtz','Head',.045))
    c.union([head]+spikes,'Continuous spiky penguin head','Head',.012)
    # White half-lidded eyes are curved surface patches.
    for sign in (-1,1):
        ex=sign*.195;cz=1.005
        raw=[(-.155,.07),(-.08,.075),(0,.065),(.08,.07),(.155,.055),(.16,-.015),(.13,-.09),(.07,-.125),(0,-.14),(-.08,-.13),(-.14,-.08),(-.16,-.01)]
        # Use the eye's own patch center and the shared head surface center.
        c.patch('Half-lidded white eye',raw,(ex,cz),(.43,.31,.37),'white',offset=.015,surface_center=(0,.99))
        px=ex-sign*.01;pz=1.063
        c.uv('Small upper pupil',(px,face_y(px,pz,.99,(.43,.31,.37),.026),pz),(.032,.014,.025),'ink')
    c.poly('Yellow diamond beak',[(0,.98),(.092,.86),(0,.745),(-.092,.86)],.065,-.321,'gold','Head',.027)
    c.poly('Open beak interior',[(0,.926),(.041,.862),(0,.801),(-.041,.862)],.012,-.362,'ink','Head',.012)
    c.poly('Beak pale center',[(0,.896),(.019,.863),(0,.83),(-.019,.863)],.008,-.372,'white','Head',.008)
    c.sweep('Short penguin tail',[(0,.17,.28),(0,.35,.27),(0,.44,.33)],[.12,.085,.015],[.09,.07,.015],'badtz','Tail')
    return c.finish()

def keroppi():
    c=Mascot('keroppi','Keroppi')
    c.bone_spec['Head']=((0,0,.72),(0,0,1.20),'Body')
    c.bone_spec['Arm.L']=((.24,0,.56),(.43,0,.43),'Body')
    c.bone_spec['Arm.R']=((-.24,0,.56),(-.43,0,.43),'Body')
    shirt=c.body('Striped summer shirt',[(.23,.29,.20),(.28,.31,.215),(.48,.29,.21),(.62,.25,.17),(.69,.17,.14)],'white')
    shirt.data.materials.append(M['stripe'])
    # Stripes run vertically around the complete garment.
    for p in shirt.data.polygons:
        x=sum(shirt.data.vertices[i].co.x for i in p.vertices)/len(p.vertices)
        if int((x+.42)/.10)%2==0:p.material_index=1
    for sign,side in [(1,'L'),(-1,'R')]:
        c.uv('Frog foot '+side,(sign*.17,-.035,.105),(.155,.18,.095),'frog','Leg.'+side)
        for d in (-1,0,1):c.uv('Rounded toe '+side,(sign*.17+d*.071,-.145,.082),(.054,.078,.050),'frog','Leg.'+side,24,16)
        arm=c.uv('Frog arm '+side,(sign*.345,-.01,.47),(.14,.10,.08),'frog','Arm.'+side)
        arm.rotation_euler[1]=sign*.35
        for d in (-1,0,1):c.uv('Frog finger '+side,(sign*.44,-.015,.47+d*.043),(.06,.075,.035),'frog','Arm.'+side,24,16)
    c.uv('Green frog head',(0,0,.945),(.46,.28,.30),'frog','Head',64,32)
    for sign in (-1,1):
        c.uv('Green eye rim',(sign*.225,.015,1.20),(.25,.205,.28),'frog')
        c.uv('Large white eye',(sign*.225,-.035,1.214),(.231,.19,.255),'white')
        c.uv('Black round pupil',(sign*.17,-.218,1.21),(.066,.025,.073),'ink')
        c.uv('Pink frog cheek',(sign*.30,face_y(sign*.30,.92,.945,(.46,.28,.30),.014),.92),(.072,.016,.066),'cheek')
    c.tube('V-shaped frog smile',[(-.20,-.26,.84),(-.10,-.28,.778),(0,-.276,.738),(.10,-.28,.778),(.20,-.26,.84)],.018,'ink')
    c.bow('Black bow tie',0,-.221,.637,.067,'ink','Body')
    return c.finish()

BUILDERS=[hello_kitty,my_melody,kuromi,cinnamoroll,pompompurin,badtz_maru,keroppi]
mascots=[]
for builder in BUILDERS:
    if ONLY and builder.__name__ not in ONLY:continue
    c=builder();mascots.append(c)
    print('MODEL_READY',c.slug,flush=True)

def glb_json(path):
    data=path.read_bytes();length,kind=struct.unpack_from('<II',data,12)
    return json.loads(data[20:20+length])

manifest={'title':'Sweet Nightmare – Character Models','format':'glTF 2.0 binary','generator':'Blender 4.3.2 / build_characters.py','up_axis':'Y','forward_axis':'+Z','units':'meters','source':'Fan-made 3D interpretations of official 2D designs; not official models or exact replicas.','characters':[]}
for c in mascots:
    p=OUT/'models'/f'{c.slug}.glb';g=glb_json(p)
    tris=0
    for mesh in g.get('meshes',[]):
        for prim in mesh.get('primitives',[]):
            if 'indices' in prim:tris+=g['accessors'][prim['indices']]['count']//3
    bounds=[Vector(v.co) for v in c.mesh.data.vertices]
    dx=max(v.x for v in bounds)-min(v.x for v in bounds)
    dy=max(v.y for v in bounds)-min(v.y for v in bounds)
    dz=max(v.z for v in bounds)-min(v.z for v in bounds)
    lp=OUT/'models'/'lod'/f'{c.slug}_lod.glb';lg=glb_json(lp)
    lt=sum(lg['accessors'][p['indices']]['count']//3 for m in lg.get('meshes',[]) for p in m.get('primitives',[]) if 'indices' in p)
    manifest['characters'].append({'id':c.slug,'name':c.name,'file':f'models/{c.slug}.glb','bytes':p.stat().st_size,'triangles':tris,'lod':{'file':f'models/lod/{c.slug}_lod.glb','bytes':lp.stat().st_size,'triangles':lt},'material_count':len(g.get('materials',[])),'skin_count':len(g.get('skins',[])),'joints':len(g.get('skins',[{}])[0].get('joints',[])),'dimensions_m':{'width':round(dx,4),'height':round(dz,4),'depth':round(dy,4)},'animations':[{'name':a.get('name'),'duration_seconds':max(g['accessors'][s['input']].get('max',[0])[0] for s in a.get('samplers',[])),'channels':len(a.get('channels',[]))} for a in g.get('animations',[])]})
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')

# Studio scene: separate collections remain editable, assets themselves are
# exported at the origin before these display placements are applied.
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.25
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.62,.65,.69,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.65

def aim(o,point):o.rotation_euler=(Vector(point)-o.location).to_track_quat('-Z','Y').to_euler()
def area(name,loc,energy,size,target):
    d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;aim(o,target)

def text_obj(label,loc,size=.11):
    d=bpy.data.curves.new('Label '+label,'FONT');d.body=label;d.align_x='CENTER';d.size=size;d.extrude=.0001
    o=bpy.data.objects.new('Label '+label,d);scene.collection.objects.link(o);o.location=loc;o.rotation_euler=(math.pi/2,0,0)
    d.materials.append(M['ink'])

if len(mascots)==1:
    c=mascots[0];c.rig.location=(0,0,.02)
    cam_data=bpy.data.cameras.new('Studio camera');cam=bpy.data.objects.new('Studio camera',cam_data);scene.collection.objects.link(cam)
    cam.location=(2.7,-6.8,2.1);aim(cam,(0,0,.75));cam_data.type='ORTHO';cam_data.ortho_scale=2.15;scene.camera=cam
    scene.render.resolution_x=1000;scene.render.resolution_y=1000
else:
    positions={'hello_kitty':(-3.30,0,2.16),'my_melody':(-1.10,0,2.16),'kuromi':(1.10,0,2.16),'pompompurin':(3.30,0,2.16),'cinnamoroll':(-2.70,-.05,0),'badtz_maru':(0,-.05,0),'keroppi':(2.5,-.05,0)}
    for c in mascots:
        pos=positions[c.slug]
        c.rig.location=pos
        text_obj(c.name,(pos[0],-.38,pos[2]-.22),.135)
    cam_data=bpy.data.cameras.new('Studio camera');cam=bpy.data.objects.new('Studio camera',cam_data);scene.collection.objects.link(cam)
    cam.location=(0,-16,5.6);aim(cam,(0,0,1.90));cam_data.type='ORTHO';cam_data.ortho_scale=10.1;scene.camera=cam
    scene.render.resolution_x=2000;scene.render.resolution_y=1200
    text_obj('SWEET NIGHTMARE  /  PERSONAJES',(0,-.05,4.14),.125)
    text_obj('7 modelos GLB animados  ·  fuente editable en Blender',(0,-.05,-.51),.105)

floor_mat=material('Studio warm grey','E9E7E5',.72)
for c in mascots:
    p=c.rig.location
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=min(.64,max(.52,c.mesh.dimensions.x*.44)),depth=.065,location=(p.x,p.y,p.z-.04))
    pl=bpy.context.object;pl.name='Display plinth '+c.name;pl.data.materials.append(floor_mat)
    bevel=pl.modifiers.new('Rounded display edge','BEVEL');bevel.width=.025;bevel.segments=3
    for f in pl.data.polygons:f.use_smooth=True

# Large vertical backdrop prevents a horizon line in the contact sheet.
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,3,2),rotation=(math.pi/2,0,0));bpy.context.object.data.materials.append(floor_mat)
area('Large softbox',(-4,-6,8),900,6,(0,0,2))
area('Soft fill',(5,-4,4),600,5,(0,0,1.8))
area('Rim',(0,3,7),850,4,(0,0,1.8))
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Sweet_Nightmare_Characters.blend'),compress=True)
if DO_RENDER:
    scene.render.filepath=str(OUT/'previews'/(mascots[0].slug+'.png' if len(mascots)==1 else 'preview_modelos.png'))
    bpy.ops.render.render(write_still=True)
print('COMPLETE',json.dumps({'models':len(mascots),'manifest':str(OUT/'manifest.json')}),flush=True)
