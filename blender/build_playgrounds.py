"""Conceptual apparatus, not field/density/trajectory or engineering predictions.

Render with native Blender and Cycles CPU. Render cases sequentially.
The lighting and optical finish do not represent computed plasma emission.
"""
import json
import math
import os
import sys
from pathlib import Path
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0,str(Path(__file__).resolve().parent))
from render_manifest import merge_assets

ROOT=Path.cwd(); OUT=Path(os.environ.get('RENDER_OUTPUT',str(ROOT/'web-assets/renders'))); EDIT=Path(os.environ.get('RENDER_EDITABLE',str(ROOT/'render-editable')))
OUT.mkdir(parents=True,exist_ok=True); EDIT.mkdir(exist_ok=True)
SIZE=int(os.environ.get('RENDER_WIDTH','1600'))
SAMPLES=int(os.environ.get('RENDER_SAMPLES','192'))
ASSETS={}


def material(name,color,metal=.7,rough=.27):
    m=bpy.data.materials.new(name);m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF')
    s.inputs['Base Color'].default_value=(*color,1)
    s.inputs['Metallic'].default_value=metal;s.inputs['Roughness'].default_value=rough
    if metal>=.6:
        nodes=m.node_tree.nodes;links=m.node_tree.links
        texture=nodes.new('ShaderNodeTexNoise');texture.inputs['Scale'].default_value=1100
        texture.inputs['Detail'].default_value=2
        coords=nodes.new('ShaderNodeTexCoord');links.new(coords.outputs['Object'],texture.inputs['Vector'])
        finish=nodes.new('ShaderNodeMapRange')
        finish.inputs['From Min'].default_value=0;finish.inputs['From Max'].default_value=1
        finish.inputs['To Min'].default_value=rough*.75;finish.inputs['To Max'].default_value=rough*1.25
        links.new(texture.outputs['Fac'],finish.inputs['Value']);links.new(finish.outputs['Result'],s.inputs['Roughness'])
        bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.12
        bump.inputs['Distance'].default_value=.00006
        links.new(texture.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],s.inputs['Normal'])
    return m


def finish(obj,name,mat,bevel=.012):
    obj.name=name;obj.data.materials.append(mat)
    if hasattr(obj.data,'polygons'):
        for p in obj.data.polygons:p.use_smooth=True
        if bevel:
            if bpy.app.version < (4,1,0):obj.data.use_auto_smooth=True
            mod=obj.modifiers.new('Machined edges','BEVEL');mod.width=bevel;mod.segments=3
            obj.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
    return obj


def box(name,loc,size,mat,bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object
    o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,name,mat,bevel)


def cylinder(name,loc,radius,depth,mat,axis=(1,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=radius,depth=depth,location=loc)
    o=bpy.context.object;o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    return finish(o,name,mat)


def ring(name,x,outer,inner,depth,mat,arc=math.tau):
    count=64;verts=[]
    for xx in [x-depth/2,x+depth/2]:
        for r in [outer,inner]:
            for i in range(count+1):
                a=math.pi+arc*i/count;verts.append((xx,r*math.cos(a),r*math.sin(a)))
    stride=count+1;faces=[]
    for i in range(count):
        faces.extend([(i,i+1,2*stride+i+1,2*stride+i),
                      (stride+i+1,stride+i,3*stride+i,3*stride+i+1),
                      (i+1,i,stride+i,stride+i+1),
                      (2*stride+i,2*stride+i+1,3*stride+i+1,3*stride+i)])
    if arc<math.tau:faces.extend([(0,2*stride,3*stride,stride),(count,stride+count,3*stride+count,2*stride+count)])
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    return finish(obj,name,mat,.006)


def pipe(name,points,mat,radius=.025):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.bevel_depth=radius;curve.bevel_resolution=3
    spline=curve.splines.new('POLY');spline.points.add(len(points)-1)
    for p,co in zip(spline.points,points):p.co=(*co,1)
    obj=bpy.data.objects.new(name,curve);bpy.context.collection.objects.link(obj);obj.data.materials.append(mat)


def reset():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    bpy.data.orphans_purge(do_recursive=True)
    global steel,copper,dark,ceramic,lit,teal
    steel=material('Illustrative brushed metal - alloy unspecified',(.34,.39,.40),.85,.24)
    copper=material('Illustrative copper coil conductor',(.49,.21,.10),.9,.23)
    dark=material('Illustrative dark housing finish',(.035,.043,.046),.65,.29)
    ceramic=material('Illustrative electrical ceramic',(.72,.69,.59),.05,.3)
    lit=material('Conceptual LiT layer - optical appearance illustrative',(.50,.39,.22),.35,.36)
    teal=material('Illustrative cooling hardware finish',(.14,.27,.24),.65,.26)


def studio(scale=7.2,look=(0,0,-.1),camera=(-5.5,-9,4.8),floor=-1.15):
    scene=bpy.context.scene
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=0
    # Narrow softboxes draw long reflections across the machined edges.
    for loc,energy,size,height,colour in [
        ((1,3,5),2400,5,.45,(.82,.90,1)),
        ((-3,-4,4),400,4,.65,(1,.98,.94)),
        ((4,-1,.4),850,3,.7,(1,.56,.25)),
    ]:
        bpy.ops.object.light_add(type='AREA',location=loc);light=bpy.context.object
        light.data.energy=energy;light.data.shape='RECTANGLE';light.data.size=size;light.data.size_y=height
        light.data.color=colour
        light.rotation_euler=(Vector(look)-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add(location=camera);cam=bpy.context.object
    cam.rotation_euler=(Vector(look)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO';cam.data.ortho_scale=scale;scene.camera=cam
    scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=SAMPLES
    scene.cycles.use_denoising=True;scene.render.use_persistent_data=False
    scene.render.threads_mode='FIXED';scene.render.threads=2
    scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=-.3
    scene.render.resolution_x=SIZE;scene.render.resolution_y=round(SIZE*9/16);scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
    bpy.context.view_layer.update()


def save(mode,title,caption,anchors):
    scene=bpy.context.scene;scene.render.filepath=str(OUT/(mode+'.png'))
    bpy.ops.wm.save_as_mainfile(filepath=str(EDIT/(mode+'.blend')))
    bpy.ops.render.render(write_still=True)
    scene.render.image_settings.file_format='WEBP';scene.render.image_settings.quality=92
    bpy.data.images['Render Result'].save_render(str(OUT/(mode+'.webp')),scene=scene)
    scene.render.image_settings.file_format='PNG'
    hotspots=[]
    for ident,label,point in anchors:
        p=world_to_camera_view(scene,scene.camera,Vector(point))
        hotspots.append({'id':ident,'label':label,'xPct':round(100*p.x,2),'yPct':round(100*(1-p.y),2)})
    ASSETS[mode]={'image':f'/renders/{mode}.webp','png':f'/renders/{mode}.png','title':title,'caption':caption,'hotspots':hotspots}
    # A separate detail view keeps the overview's component labels aligned.
    camera=scene.camera;original_matrix=camera.matrix_world.copy()
    original_scale=camera.data.ortho_scale
    focus=Vector(anchors[1][2])
    backward=camera.rotation_euler.to_quaternion() @ Vector((0,0,1))
    camera.data.type='PERSP';camera.data.lens=65
    camera.location=focus+backward*original_scale*.65
    camera.rotation_euler=(focus-camera.location).to_track_quat('-Z','Y').to_euler()
    camera.data.dof.use_dof=True;camera.data.dof.focus_distance=(focus-camera.location).length
    camera.data.dof.aperture_fstop=9
    scene.render.filepath=str(OUT/(mode+'-detail.png'))
    bpy.ops.render.render(write_still=True)
    scene.render.image_settings.file_format='WEBP'
    bpy.data.images['Render Result'].save_render(str(OUT/(mode+'-detail.webp')),scene=scene)
    scene.render.image_settings.file_format='PNG'
    camera.data.type='ORTHO';camera.data.dof.use_dof=False;camera.matrix_world=original_matrix



def feet(xs):
    for x in xs:
        box('Support saddle',(x,0,-.68),(.23,1.0,.13),steel)
        for y in [-.38,.38]:
            box('Support upright',(x,y,-.88),(.15,.15,.4),dark)
            cylinder('Isolation foot',(x,y,-1.08),.10,.09,dark,(0,0,1))


def glow(name,colour,strength,halo=False):
    """Illustrative beam glow. It marks where the beam runs; it is not computed emission."""
    m=bpy.data.materials.new(name);m.use_nodes=True;nodes=m.node_tree.nodes;links=m.node_tree.links
    nodes.clear();out=nodes.new('ShaderNodeOutputMaterial');em=nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value=(*colour,1);em.inputs['Strength'].default_value=strength
    if halo:
        mix=nodes.new('ShaderNodeMixShader');tr=nodes.new('ShaderNodeBsdfTransparent')
        lw=nodes.new('ShaderNodeLayerWeight');lw.inputs['Blend'].default_value=.35
        # Face-on the halo glows; at grazing angles it fades out, so it reads as a soft column.
        links.new(lw.outputs['Facing'],mix.inputs['Fac']);links.new(em.outputs['Emission'],mix.inputs[1])
        links.new(tr.outputs['BSDF'],mix.inputs[2]);links.new(mix.outputs['Shader'],out.inputs['Surface'])
    else:
        links.new(em.outputs['Emission'],out.inputs['Surface'])
    return m


def bolt_circle(name,x,radius,count,mat,length=.07,size=.022):
    for i in range(count):
        a=i*math.tau/count;cylinder(name,(x,radius*math.cos(a),radius*math.sin(a)),size,length,mat)


def stand(x,top,width=.55):
    box('Beamline stand cradle',(x,0,top-.05),(.22,width,.1),steel)
    for y in [-width*.36,width*.36]:
        box('Beamline stand post',(x,y,(top-.1-1.02)/2),(.12,.12,top-.1+1.02),dark)
    box('Beamline stand foot',(x,0,-1.06),(.42,width+.2,.06),dark)


def beam_target():
    """A compact D-T beam-target source laid out as one vacuum beamline:
    RF ion source, graded acceleration column, focusing drift tube and a target chamber
    with a LiT layer on a water-cooled copper backing. Upper halves are cut away."""
    reset()
    beam_colour=(.06,.58,.83)
    core=glow('Illustrative beam core',beam_colour,9)
    halo=glow('Illustrative beam halo',beam_colour,1.1,halo=True)
    spot=glow('Illustrative reaction glow',(.3,.75,1),8)
    glass=bpy.data.materials.new('Viewport glass');glass.use_nodes=True
    g=glass.node_tree.nodes.get('Principled BSDF');g.inputs['Transmission Weight'].default_value=1;g.inputs['Roughness'].default_value=.04
    g.inputs['Base Color'].default_value=(.8,.92,1,1)
    backing=material('Illustrative copper target backing',(.55,.25,.12),.95,.18)

    # 1  RF ion source
    sx=-2.75
    ring('Cutaway source chamber',sx,.50,.45,1.0,steel,math.pi)
    ring('Ceramic RF discharge tube',sx,.31,.27,.86,ceramic,math.pi)
    for i in range(9):ring('RF antenna winding',sx-.40+i*.1,.40,.35,.045,copper,math.pi)
    ring('Source back plate',sx-.52,.50,.0001,.05,steel)
    ring('Source flange',sx+.53,.58,.20,.07,steel);bolt_circle('Flange bolt',sx+.53,.535,16,steel)
    cylinder('Deuterium gas feed',(sx-.25,0,-.75),.05,.5,steel,(0,0,1))
    cylinder('RF feedthrough',(sx+.15,-.62,-.25),.055,.34,ceramic,(0,1,0))

    # 2  Graded acceleration column: ceramic insulators between steel grading rings
    c0,c1=-2.16,-.74;n=7
    for i in range(n+1):
        x=c0+(c1-c0)*i/n
        ring('Grading ring',x,.50,.36,.05,steel)
        ring('Acceleration electrode',x,.34,.07,.025,steel,math.pi)
        if i<n:
            for k in range(3):
                ring('Corrugated ceramic insulator',x+(c1-c0)/n*(.25+.25*k),.46 if k!=1 else .43,.38,.055,ceramic,math.pi)
    ring('Column exit flange',c1+.06,.58,.17,.07,steel);bolt_circle('Flange bolt',c1+.06,.535,16,steel)

    # 3  Drift tube with two focusing solenoids
    d0,d1=-.66,1.05
    ring('Cutaway drift tube',(d0+d1)/2,.19,.165,d1-d0,steel,math.pi)
    for x in [-.18,.55]:
        ring('Focusing solenoid former',x,.36,.21,.30,dark,math.pi)
        for i in range(6):ring('Focusing solenoid winding',x-.125+i*.05,.39,.31,.035,copper,math.pi)
    ring('Drift flange',d1-.03,.34,.16,.06,steel);bolt_circle('Flange bolt',d1-.03,.29,12,steel,.06,.018)

    # 4  Target chamber, LiT on cooled copper
    tx=1.62
    ring('Cutaway target chamber',tx,.66,.61,1.1,steel,math.pi)
    ring('Chamber entrance plate',d1+.03,.66,.16,.06,steel)
    ring('Chamber back flange',tx+.58,.74,.0001,.07,steel);bolt_circle('Flange bolt',tx+.58,.69,20,steel)
    face=tx+.18
    ring('Copper target backing',face+.09,.44,.0001,.16,backing)
    ring('LiT layer - exaggerated thickness',face-.008,.40,.0001,.018,lit)
    for z in [-.2,.2]:
        cylinder('Coolant line',(tx+.75,0,z),.04,.35,teal)
        pipe('Coolant loop',[(tx+.92,0,z),(tx+1.0,0,z),(tx+1.0,0,-1.02)],teal,.04)
    cylinder('Viewport neck',(tx-.15,-.66,-.15),.13,.22,steel,(0,1,0))
    ring_vp=cylinder('Viewport window',(tx-.15,-.78,-.15),.10,.02,glass,(0,1,0))
    cylinder('Pump port',(tx-.1,0,-.85),.16,.5,steel,(0,0,1))
    ring('Pump flange',0,.24,.14,.05,steel)
    bpy.context.object.location=(tx-.1,0,-1.0);bpy.context.object.rotation_euler=(0,math.pi/2,0)

    # 5  Beam: from the extraction electrode to the LiT face, plus the reaction spot
    bx0,bx1=sx+.35,face-.02
    cylinder('Illustrative beam core',((bx0+bx1)/2,0,0),.012,bx1-bx0,core)
    cylinder('Illustrative beam halo',((bx0+bx1)/2,0,0),.045,bx1-bx0,halo)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.06,location=(face-.03,0,0),segments=32,ring_count=16)
    finish(bpy.context.object,'Illustrative reaction region',spot,0)
    bpy.ops.object.light_add(type='POINT',location=(face-.25,0,.05));l=bpy.context.object
    l.data.energy=12;l.data.color=(.45,.8,1);l.data.shadow_soft_size=.15

    for x,top in [(sx,-.5),(-1.45,-.5),(.2,-.39),(tx,-.66)]:stand(x,top)
    studio(scale=7.0,look=(-.3,0,-.2),camera=(-5.0,-8.6,4.6))
    save('beam-target','Compact beam–target source','Conceptual beamline: RF ion source, graded acceleration column, focusing drift tube and a LiT layer on a cooled copper backing. Upper halves cut away; layer thickness exaggerated; beam glow is illustrative. Unspecified alloys and dimensions are assumptions.',[
      ('rf-source','RF ion source',(sx,0,.0)),('accelerator','Acceleration column',((c0+c1)/2,0,-.1)),
      ('beam','Beam path - vacuum space',(.2,0,0)),('target','LiT target',(face,-.2,.15)),
      ('substrate','Cooled substrate',(face+.1,.25,-.2)),('neutrons','Reaction region',(face-.03,0,0))])


def gyro():
    reset();ring('Cutaway gyro chamber',0,1.1,1.04,2.3,steel,math.pi)
    for x in [-1.2,1.2]:
        ring('End flange',x,1.23,1.03,.10,steel,math.pi)
        ring('Field-coil former',x,1.34,1.24,.28,dark,math.pi)
        for i in range(6):ring('Axial-field coil conductor',x+(i-2.5)*.04,1.39,1.31,.028,copper,math.pi)
    o=ring('Transverse source body',0,.24,.13,.60,dark)
    o.rotation_euler.z=math.pi/2;o.location=(0,-1.35,.4)
    o=ring('Transverse source ceramic break',0,.25,.13,.10,ceramic)
    o.rotation_euler.z=math.pi/2;o.location=(0,-1.0,.4)
    box('Transverse injection slit',(0,-.59,.4),(.50,.045,.10),steel)
    for z in [.10,-.25,-.60]:
        box('Gyro-plane segmented collector',(0,-.59,z),(.55,.045,.14),lit)
    for x in [-.90,.90]:
        box('Gyro chamber support',(x,0,-1.21),(.24,1.3,.18),dark)
        for y in [-.50,.50]:cylinder('Support foot',(x,y,-1.37),.11,.16,steel,(0,0,1))
    studio(scale=6.0,look=(0,-.1,-.1),floor=-1.54)
    save('gyro','Gyro-orbit separation','Conceptual transverse injection across an axial magnetic field, with segmented collectors in the gyro plane. Hardware only; no calculated orbit or field is embedded. All apparatus dimensions and optical finishes are illustrative.',[
      ('source','Transverse ion source',(0,-1.40,.55)),('coils','Axial field coils',(-1.20,.85,-.42)),
      ('vessel','Vacuum chamber',(.65,-.7,-.67)),('electrodes','Injection slit',(0,-.59,.4)),
      ('collectors','Segmented gyro-plane collectors',(0,-.59,-.43))])


def axial(mode):
    reset();ring('Cutaway vacuum column',0,.57,.52,3.9,steel,math.pi)
    for x in [-1.99,1.99]:
        ring('Vacuum flange',x,.69,.50,.10,steel)
        for i in range(16):
            a=i*math.tau/16;cylinder('Flange fastener',(x,.62*math.cos(a),.62*math.sin(a)),.018,.13,steel)
    for x in [-1.3,-.45,.45,1.3]:
        ring('Solenoid former',x,.74,.63,.34,dark,math.pi)
        for i in range(6):ring('Exposed solenoid copper',x+(i-2.5)*.044,.79,.69,.032,copper,math.pi)
    ring('Source body',-2.30,.30,.16,.50,dark)
    ring('Source ceramic break',-2.03,.31,.16,.07,ceramic)
    if mode=='centrifuge':
        cylinder('Conducting arc cathode',(-2.18,0,0),.095,.55,steel)
        ring('Arc anode',-1.84,.43,.16,.09,copper)
    elif mode in ['rotating','doublewell']:
        for side in [-1,1]:
            for i in range(5):
                ring('Independently biased annular electrode',side*1.85,.115+i*.085,.055+i*.085,.035,lit)
                ring('Annular ceramic spacer',side*1.89,.115+i*.085,.055+i*.085,.025,ceramic)
    else:
        box('Source slit',(-1.88,-.31,.02),(.04,.12,.40),steel)
        box('Radial collector rail',(1.87,-.26,.02),(.06,.19,.88),lit)
    if mode=='icr':
        for y in [-.42,.42]:
            box('RF electrode segment',(0,y,.15),(1.95,.06,.16),copper)
            pipe('RF feed',[(0,y,.16),(0,y*1.9,.16),(0,y*1.9,-.74)],copper,.018)
    cylinder('Diagnostic port',(.72,.59,0),.09,.28,steel,(0,1,0))
    feet([-1.18,1.18]);studio(scale=6.8)
    titles={'gyro':'Gyro-orbit separation','icr':'Resonant ion heating','centrifuge':'Rotating plasma centrifuge','rotating':'Uniform-field rotating filter','doublewell':'Shaped-potential double-well filter'}
    save(mode,titles[mode],'Conceptual apparatus for the selected mechanism. Static hardware illustration: no calculated density, field or trajectory is embedded; source, electrodes and collection geometry are illustrative.',[
      ('source','Ion source',(-2.3,0,.19)),('coils','Axial field coils',(-.45,.64,-.12)),
      ('vessel','Vacuum column',(.3,-.35,-.40)),('electrodes','Drive / bias region',(-1.72,-.25,.17)),
      ('collectors','Collection / downstream region',(1.9,-.32,.19))])


def curved():
    reset();center=Vector((-1.3,.8,0));R=1.8;verts=[];nu=64;nv=32
    for r in [.29,.34]:
        for i in range(nu+1):
            u=-math.pi/2+math.pi/2*i/nu
            for j in range(nv+1):
                v=math.pi+math.pi*j/nv;verts.append(tuple(center+Vector(((R+r*math.cos(v))*math.cos(u),(R+r*math.cos(v))*math.sin(u),r*math.sin(v)))))
    faces=[];stride=nv+1;side=(nu+1)*stride
    for k in [0,side]:
        for i in range(nu):
            for j in range(nv):
                a=k+i*stride+j;face=(a,a+1,a+stride+1,a+stride)
                faces.append(face if k==0 else tuple(reversed(face)))
    mesh=bpy.data.meshes.new('Bent cutaway channel');mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new('Bent cutaway channel',mesh);bpy.context.collection.objects.link(obj);finish(obj,obj.name,steel)
    for i in range(8):
        u=-math.pi/2+math.pi/2*i/7;loc=center+Vector((R*math.cos(u),R*math.sin(u),0))
        bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=12,location=loc,major_radius=.40,minor_radius=.035)
        bpy.context.object.rotation_euler=Vector((-math.sin(u),math.cos(u),0)).to_track_quat('Z','Y').to_euler();finish(bpy.context.object,'Guide magnet conductor',copper,0)
    # The inlet ends on the bend's entrance plane, tangent to its centreline.
    entrance=center+Vector((0,-R,0));source_depth=.5
    ring('Source inlet',entrance.x-source_depth/2,.29,.12,source_depth,dark).location.y=entrance.y
    cylinder('Exit collector',(.5,1.13,0),.37,.06,lit,(0,1,0))
    box('Curved guide support',(-.2,-.1,-.66),(3.2,2.7,.14),dark);studio(scale=5.8,look=(-.5,-.1,-.1))
    save('curved','Curved magnetic guide','Conceptual bent magnetic guide and source/collector. No self-generated electric field or calculated drift track is drawn; the solver remains a guiding-centre diagnostic.',[
      ('source','Slit source',(entrance.x-source_depth/2,entrance.y,.1)),('coils','Guide magnets',(.2,-.05,.22)),
      ('vessel','Curved vacuum channel',(-.1,-.65,-.15)),('collectors','Collector',(.5,1.13,.20))])


def blanket():
    reset();R=2.0
    layers=[('W armor',.43,.49,steel),('Inner V4Cr4Ti structure',.49,.57,dark),('Hg-Li multiplier',.57,.87,lit),('Outer V4Cr4Ti structure',.87,.93,dark),('FLiBe blanket',.93,1.18,teal),('Eurofer97 tank',1.18,1.24,steel)]
    for name,rin,rout,mat in layers:
        verts=[];nu=96;nv=48;arc=math.pi*1.5
        for r in [rin,rout]:
            for i in range(nu+1):
                u=arc*i/nu
                for j in range(nv):
                    v=math.tau*j/nv;verts.append(((R+r*math.cos(v))*math.cos(u),(R+r*math.cos(v))*math.sin(u),r*math.sin(v)))
        stride=(nu+1)*nv;faces=[]
        for k in [0,stride]:
            for i in range(nu):
                for j in range(nv):
                    a=k+i*nv+j;b=k+i*nv+(j+1)%nv;face=(a,b,b+nv,a+nv)
                    faces.append(face if k==0 else tuple(reversed(face)))
        for i in [0,nu]:
            for j in range(nv):
                a=i*nv+j;b=i*nv+(j+1)%nv;face=(a,b,b+stride,a+stride)
                faces.append(tuple(reversed(face)) if i==0 else face)
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);finish(o,name,mat,.003)
    studio(scale=8.8,look=(0,0,-.1),camera=(6,-8,6),floor=-1.3)
    save('blanket','Future power-plant blanket concept','Separate alchemy-paper concept, not the compact source. Paper-model material sequence with both inner/outer V-alloy walls. Relative radial layers only; not to scale, no neutronics/depletion result. Empty core denotes the plasma region; optical finishes are illustrative.',[
      ('plasma','Plasma source region',(2,0,0)),('armor','Tungsten armor',(2,0,.46)),
      ('structure','V4Cr4Ti structure',(1.47,0,0)),('multiplier','Hg-Li multiplier',(2,0,-.72)),
      ('breeder','FLiBe region',(3.06,0,0)),('tank','Eurofer97 tank',(2,0,1.21))])


modes=os.environ.get('RENDER_MODES','beam-target,gyro,icr,curved,centrifuge,rotating,doublewell,blanket').split(',')
for mode in modes:
    if mode=='beam-target':beam_target()
    elif mode=='gyro':gyro()
    elif mode=='curved':curved()
    elif mode=='blanket':blanket()
    else:axial(mode)
if 'doublewell' in ASSETS:ASSETS['doublewell-dynamics']={**ASSETS['doublewell'],'title':'Collisional double-well apparatus'}
previous=ROOT/'web-assets/renders/manifest.json'
if previous.exists():
    ASSETS=merge_assets(json.loads(previous.read_text())['assets'],ASSETS)
(OUT/'manifest.json').write_text(json.dumps({'schemaVersion':'mass-spinner-apparatus-v1','renderEngine':'Blender Cycles CPU','hardwareOnly':True,'assets':ASSETS},indent=2)+'\n')
