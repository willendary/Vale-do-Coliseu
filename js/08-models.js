/* ============================================================
   Vale do Coliseu — 08-models.js
   Modelos 3D externos gratuitos (CC0) e texturas PBR reais,
   carregados de forma assíncrona por cima dos modelos
   procedurais: se um arquivo falhar, o procedural continua
   aparecendo e o jogo segue jogável (fallback).
   Fontes/licenças: assets/CREDITS.md
   No repositório GitHub: js/08-models.js
   ============================================================ */
"use strict";
(function(){
if(typeof THREE==="undefined"||!THREE.GLTFLoader)return;
/* weak/software GPUs: keep player, animals and PBR textures, skip the
   heavy bundles so the game never hangs (procedural fallback stays) */
var HEAVY=!LOW_POWER;
var MODEL_DIR="assets/models/",TEX_DIR="assets/textures/";
var loader=new THREE.GLTFLoader();
var cache={};
function loadGLB(name){
  if(cache[name])return cache[name];
  cache[name]=new Promise(function(resolve,reject){
    loader.load(MODEL_DIR+name,function(g){resolve(g)},undefined,function(e){reject(e)});
  });
  cache[name].catch(function(){});
  return cache[name];
}
function texLoader(){return new THREE.TextureLoader()}
function loadTex(file,repeat,srgb){
  return new Promise(function(resolve){
    texLoader().load(TEX_DIR+file,function(t){
      /* Re-upload through a canvas: canvas textures are the path
         proven to render on the player's iPhone (roofs, awnings,
         leaves), while the external JPEG textures came out black
         there. Same pixels, safer upload. */
      try{
        var img=t.image,c=document.createElement("canvas");
        c.width=img.naturalWidth||img.width;c.height=img.naturalHeight||img.height;
        c.getContext("2d").drawImage(img,0,0);
        t=new THREE.CanvasTexture(c);
      }catch(e){}
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      if(repeat)t.repeat.set(repeat[0],repeat[1]);
      if(srgb!==false)t.encoding=THREE.sRGBEncoding;
      try{t.anisotropy=Math.min(IS_TOUCH?4:8,renderer.capabilities.getMaxAnisotropy())}catch(e){}
      resolve(t);
    },undefined,function(){resolve(null)});
  });
}
/* Some CC0 models (horse, wolf, deer, sailboat) ship with flat
   colors and NO UVs at all, so a texture map alone would sample a
   single texel. Generate box-projected UVs from position+normal,
   then give every map-less material a procedural texture suited to
   its name (fur, hair, wood, canvas, metal). Nothing renders as a
   smooth flat color, and if a GLB texture ever fails the material
   still has a convincing surface. */
function ensureUVs(geo){
  if(!geo||!geo.attributes||!geo.attributes.position||geo.attributes.uv)return;
  var pos=geo.attributes.position,nor=geo.attributes.normal;
  geo.computeBoundingBox();
  var bb=geo.boundingBox,size=new THREE.Vector3();bb.getSize(size);
  var maxDim=Math.max(size.x,size.y,size.z)||1;
  var uvs=new Float32Array(pos.count*2);
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    var nx=nor?Math.abs(nor.getX(i)):0,ny=nor?Math.abs(nor.getY(i)):0,nz=nor?Math.abs(nor.getZ(i)):0;
    var u,v;
    if(nx>=ny&&nx>=nz){u=z;v=y}else if(ny>=nz){u=x;v=z}else{u=x;v=y}
    uvs[i*2]=u/maxDim*3;uvs[i*2+1]=v/maxDim*3;
  }
  geo.setAttribute("uv",new THREE.BufferAttribute(uvs,2));
}
function textureForMaterial(name){
  name=name||"";
  if(/hair|mane|tail/i.test(name))return furTex;
  if(/wood|boat|hull|trim/i.test(name))return woodTex;
  if(/sail|canvas|banner|cloth/i.test(name))return canvasTex;
  if(/steel|metal|iron|hoof|eye|nose/i.test(name))return metalTex;
  if(/leaf|leaves|pine|bush/i.test(name))return leafTex;
  if(/rock|stone|brick/i.test(name))return stoneTex;
  if(/glass/i.test(name))return glassTex;
  return furTex; /* animal coats and anything else organic */
}
function textureUntextured(root){
  root.traverse(function(o){
    if(!o.isMesh||!o.material)return;
    var mats=Array.isArray(o.material)?o.material:[o.material];
    var changed=false;
    var out=mats.map(function(m){
      if(!m||m.map)return m;
      if(m.transparent&&m.opacity<0.5)return m; /* window glass stays glass */
      var c=m.clone();
      c.map=textureForMaterial(c.name);
      c.bumpMap=c.map;c.bumpScale=0.035;
      /* flat GLB colors are dark; lift a touch so the texture reads */
      if(c.color)c.color.multiplyScalar(1.18);
      c.needsUpdate=true;changed=true;
      return c;
    });
    if(changed){
      o.material=Array.isArray(o.material)?out:out[0];
      ensureUVs(o.geometry);
    }
  });
}
function prep(root,shadow){
  textureUntextured(root);
  root.traverse(function(o){
    if(o.isMesh){
      o.castShadow=shadow!==false;o.receiveShadow=true;
    }
  });
  return root;
}
function combineScenes(gltf){
  if(gltf.__combined)return gltf.__combined;
  var g=new THREE.Group();
  (gltf.scenes||[gltf.scene]).forEach(function(s){
    if(!s)return;
    while(s.children.length)g.add(s.children[0]);
  });
  gltf.__combined=g;
  return g;
}
function findPiece(gltf,name){
  var found=null;
  (gltf.scenes||[gltf.scene]).forEach(function(s){
    if(found||!s)return;
    s.traverse(function(o){if(!found&&o.name===name)found=o});
  });
  return found;
}
function cloneStatic(node){
  var c=node.clone(true);return prep(c,false);
}
/* clone a skinned model, rebinding bones by name (SkeletonUtils equivalent) */
function cloneSkinned(source){
  var clone=source.clone(true);
  var srcMeshes=[],cloneMeshes=[],boneMap={};
  source.traverse(function(o){if(o.isSkinnedMesh)srcMeshes.push(o)});
  clone.traverse(function(o){
    if(o.isSkinnedMesh)cloneMeshes.push(o);
    if(o.isBone)boneMap[o.name]=o;
  });
  for(var i=0;i<srcMeshes.length;i++){
    var sm=srcMeshes[i],cm=cloneMeshes[i];
    if(!cm)continue;
    var bones=sm.skeleton.bones.map(function(b){return boneMap[b.name]||b});
    cm.bind(new THREE.Skeleton(bones,sm.skeleton.boneInverses),cm.matrixWorld);
  }
  return prep(clone);
}
function hideProcedural(group,keep){
  group.traverse(function(o){
    if(o.isMesh&&!(keep&&keep.indexOf(o)>=0))o.visible=false;
  });
}
/* animation controller with crossfade */
function makeAnim(root,clips){
  var mixer=new THREE.AnimationMixer(root),actions={};
  clips.forEach(function(c){actions[c.name]=mixer.clipAction(c)});
  var ctrl={mixer:mixer,actions:actions,current:null,
    play:function(name,opts){
      opts=opts||{};
      if(ctrl.current===name&&!opts.restart)return;
      var next=actions[name];if(!next)return;
      next.reset();
      next.setLoop(opts.once?THREE.LoopOnce:THREE.LoopRepeat,opts.once?1:Infinity);
      next.clampWhenFinished=!!opts.once;
      next.timeScale=opts.speed||1;
      next.enabled=true;
      if(ctrl.current&&actions[ctrl.current]&&ctrl.current!==name)
        next.crossFadeFrom(actions[ctrl.current],opts.fade===undefined?0.18:opts.fade,false);
      next.play();ctrl.current=name;
    },
    setSpeed:function(name,s){if(actions[name])actions[name].timeScale=s},
    update:function(dt){mixer.update(dt)}
  };
  return ctrl;
}
var animators=[]; /* {ctrl, update(dt)} */
function registerAnim(ctrl,updateFn,posFn){animators.push({ctrl:ctrl,update:updateFn,pos:posFn})}

/* ================= PBR textures (Poly Haven, CC0) =================
   Diffuse + bump only, NEVER a tangent-space normalMap: on the
   player's iPhone every material that received a normalMap
   (terrain, plaza, plaster walls, wood, dirt roads) rendered
   pure black in daylight, while bump-mapped surfaces (roofs,
   awnings, leaves) rendered fine. Bump gives the same relief
   read here and is cheaper on mobile GPUs. The *_nor.jpg files
   stay in assets/textures but are intentionally not loaded.
   Tints are bright (some >1 per channel) because several CC0
   diffuse maps are dark and the material color multiplies them;
   a dark tint on a dark map is what made roads/walls muddy. */
function applyPBR(matName,diffFile,repeat,extra,bumpScale){
  loadTex(diffFile,repeat).then(function(t){
    if(!t)return;
    var mats=Array.isArray(matName)?matName:[matName];
    mats.forEach(function(m){
      if(!m)return;
      m.map=t;
      m.normalMap=null;
      m.bumpMap=t;
      m.bumpScale=bumpScale===undefined?0.06:bumpScale;
      if(extra)extra(m);
      m.needsUpdate=true;
    });
  });
}
applyPBR(window.__terrain?window.__terrain.material:null,"grass_diff.jpg",[72,72],
  function(m){m.color=new THREE.Color(1.45,1.5,1.2)},0.05);
applyPBR(MAT.dirt,"dirt_diff.jpg",[1,1],
  function(m){m.color=new THREE.Color(1.85,1.7,1.5)},0.07);
applyPBR(MAT.stone,"stone_diff.jpg",[1,1],
  function(m){m.color=new THREE.Color(1.18,1.14,1.08)},0.09);
applyPBR(MAT.plaster,"plaster_diff.jpg",[1.6,1.2],
  function(m){m.color=new THREE.Color(1.12,1.05,0.92)},0.05);
applyPBR(MAT.wood,"wood_diff.jpg",[1,1],
  function(m){m.color=new THREE.Color(1.22,1.16,1.08)},0.06);
applyPBR(MAT.darkWood,"wood_diff.jpg",[1,1],
  function(m){m.color=new THREE.Color(0.78,0.66,0.54)},0.06);
applyPBR(MAT.roofRed,"roof_diff.jpg",[1.6,1.6],
  function(m){m.color=new THREE.Color(1.25,0.95,0.82)},0.06);
applyPBR(MAT.sand,"sand_diff.jpg",[10,10],
  function(m){m.color=new THREE.Color(1.65,1.58,1.42)},0.04);
applyPBR(MAT.rock,"stone_diff.jpg",[1.4,1.4],
  function(m){m.color=new THREE.Color(1.05,1.03,0.98)},0.12);
applyPBR(MAT.trunk,"bark_diff.jpg",[1.5,2.5],
  function(m){m.color=new THREE.Color(1.25,1.18,1.1)},0.1);
applyPBR(window.__plazaMat,"cobble_diff.jpg",[4.5,4.5],
  function(m){m.color=new THREE.Color(1.35,1.28,1.18)},0.08);

/* ================= Humans (Quaternius CC0) ================= */
var humanClips=null;
function outfitVariant(root,texFile){
  loadTex(texFile,[1,1]).then(function(t){
    if(!t)return;
    root.traverse(function(o){
      if(o.isMesh&&o.material&&/Peasant|Ranger/.test(o.material.name||"")){
        o.material=o.material.clone();o.material.map=t;o.material.needsUpdate=true;
      }
    });
  });
}
function tintByMaterial(root,pattern,color){
  root.traverse(function(o){
    if(o.isMesh&&o.material&&pattern.test(o.material.name||"")&&o.material.color){
      o.material=o.material.clone();o.material.color=new THREE.Color(color);}
  });
}
function attachHuman(rig,modelName,opts){
  opts=opts||{};
  return Promise.all([loadGLB(modelName),loadGLB("animations.glb")]).then(function(res){
    var src=combineScenes(res[0]);
    if(!humanClips)humanClips=res[1].animations;
    var model=cloneSkinned(src);
    model.scale.setScalar(opts.scale||1.06);
    if(opts.ry)model.rotation.y=opts.ry;
    (opts.hideMeshes||[]).forEach(function(n){
      model.traverse(function(o){if(o.name===n)o.visible=false});
    });
    if(opts.showOnlyMeshes){
      model.traverse(function(o){
        if(o.isMesh&&opts.showOnlyMeshes.indexOf(o.name)>=0)o.visible=true;
      });
    }
    if(opts.variant)outfitVariant(model,opts.variant);
    if(opts.skinTint)tintByMaterial(model,/Superhero/,opts.skinTint);
    if(opts.hairTint)tintByMaterial(model,/Hair/,opts.hairTint);
    hideProcedural(rig.group,[]);
    rig.group.add(model);
    var ctrl=makeAnim(model,humanClips);
    ctrl.play("Idle_Loop");
    rig.model=model;rig.anim=ctrl;
    return ctrl;
  }).catch(function(){return null});
}
function humanClipFor(speed,attacking){
  if(attacking)return "Sword_Attack";
  if(speed>7.6)return "Sprint_Loop";
  if(speed>3.4)return "Jog_Fwd_Loop";
  if(speed>0.35)return "Walk_Loop";
  return "Idle_Loop";
}
/* player */
attachHuman(playerRig,"hero.glb",{scale:1.07,hideMeshes:["Male_Ranger_Head_Hood"]}).then(function(ctrl){
  if(!ctrl)return;
  /* move weapons/shield to the model's hands */
  var handR=null,handL=null;
  playerRig.model.traverse(function(o){
    if(o.name==="hand_r")handR=o;
    if(o.name==="hand_l")handL=o;
  });
  if(HEAVY)loadGLB("props.glb").then(function(props){
    var sword=findPiece(props,"Sword_Bronze"),shield=findPiece(props,"Shield_Wooden");
    if(sword&&handR){
      var sw=cloneStatic(sword);sw.scale.setScalar(1.55);
      sw.position.set(0,0.02,0.02);sw.rotation.set(Math.PI/2.15,0,0);
      handR.add(sw);weaponSword.visible=false;
      playerRig.modelSword=sw;
    }
    if(shield&&handL){
      var sh=cloneStatic(shield);sh.scale.setScalar(1.7);
      sh.position.set(-0.06,0.02,0.1);sh.rotation.set(0,-Math.PI/2+0.25,0);
      handL.add(sh);playerShield.visible=false;
      playerRig.modelShield=sh;
    }
  }).catch(function(){});
  if(handR){
    [weaponSpear,weaponBow].forEach(function(w){
      w.position.set(0,0.02,0.02);handR.add(w);
    });
    weaponSpear.rotation.set(Math.PI/2.3,0,0);
    weaponBow.rotation.set(0.2,0,0);
  }
  [weaponSword,weaponSpear,weaponBow,playerShield].forEach(function(w){
    w.traverse(function(o){o.visible=true});
  });
  if(typeof setWeapon==="function")setWeapon(player.weapon);
  var lastAttack=0;
  registerAnim(ctrl,function(dt){
    var clip;
    if(player.mode==="horse"||player.mode==="boat")clip="Sitting_Idle_Loop";
    else if(typeof fishing!=="undefined"&&fishing.state!=="idle")
      clip=fishing.state==="casting"?"Interact":"PickUp_Table";
    else if(player.swimming&&player.mode==="foot")
      clip=player.speed>0.6?"Swim_Fwd_Loop":"Swim_Idle_Loop";
    else if(player.attackT>0&&player.weapon!=="bow")clip="Sword_Attack";
    else if(player.weapon==="bow"&&(player.combatTarget||player.attackT>0))clip="Pistol_Aim_Neutral";
    else if(player.blockT>0)clip="Sword_Idle";
    else if(!player.onGround&&player.mode==="foot")clip="Jump_Loop";
    else clip=humanClipFor(player.speed,false);
    var restart=clip==="Sword_Attack"&&player.attackT>lastAttack;
    lastAttack=player.attackT;
    ctrl.play(clip,{restart:restart,once:clip==="Sword_Attack"||clip==="Interact",
      speed:clip==="Sword_Attack"?2.1:1});
    if(playerRig.modelSword){playerRig.modelSword.visible=player.weapon==="sword";weaponSword.visible=false}
    if(playerRig.modelShield){playerRig.modelShield.visible=player.weapon!=="bow";playerShield.visible=false}
    /* procedural group pitch is for the old rig; swim clip is already horizontal */
    if(player.swimming&&player.mode==="foot")playerRig.group.rotation.x=player.diving?0.5:0.12;
  });
});
/* NPCs */
var skinTints=[0xffffff,0xe8c8a8,0xc89878,0x9a6a4a,0xf2d8bc];
var hairTints=[0xffffff,0x8a6a4a,0x4a3220,0x2a2018,0xb8b0a0,0x7a4a28];
if(HEAVY)npcs.forEach(function(npc,i){
  var female=/Marina|Lia|Ana|Rosa/.test(npc.name);
  var opts={scale:1.04+(i%3)*0.025,
    variant:i%3===1?"peasant2.jpg":(i%3===2?"peasant3.jpg":null),
    skinTint:skinTints[i%skinTints.length],
    hairTint:hairTints[i%hairTints.length]};
  if(female){
    opts.hideMeshes=[i%2?"Hair_Long":"Hair_Buns"];
    attachHuman(npc.rig,"woman.glb",opts).then(function(ctrl){
      if(ctrl)registerAnim(ctrl,function(){
        var pd=Math.hypot(player.x-npc.x,player.z-npc.z);
        ctrl.play(npc.speed>0.35?"Walk_Loop":(pd<4.5?"Idle_Talking_Loop":"Idle_Loop"));
      },function(){return npc});
    });
  }else{
    opts.hideMeshes=i%2?["Hair_SimpleParted"]:["Hair_Buzzed"];
    if(i%3!==0)opts.hideMeshes.push("Hair_Beard");
    attachHuman(npc.rig,"man.glb",opts).then(function(ctrl){
      if(ctrl)registerAnim(ctrl,function(){
        var pd=Math.hypot(player.x-npc.x,player.z-npc.z);
        ctrl.play(npc.speed>0.35?"Walk_Loop":(pd<4.5?"Idle_Talking_Loop":"Idle_Loop"));
      },function(){return npc});
    });
  }
});
/* fighters / bandits */
if(HEAVY)enemies.filter(function(e){return e.kind==="fighter"}).forEach(function(e,i){
  attachHuman(e.rig,"hero.glb",{scale:1.09,
    variant:i%2?"ranger2.jpg":"ranger3.jpg",
    skinTint:skinTints[(i+2)%skinTints.length],
    hairTint:hairTints[(i+1)%hairTints.length]}).then(function(ctrl){
    if(!ctrl)return;
    var handR=null,handL=null;
    e.rig.model.traverse(function(o){
      if(o.name==="hand_r")handR=o;
      if(o.name==="hand_l")handL=o;
    });
    if(HEAVY)loadGLB("props.glb").then(function(props){
      var sword=findPiece(props,"Sword_Bronze"),shield=findPiece(props,"Shield_Wooden");
      if(sword&&handR){var sw=cloneStatic(sword);sw.scale.setScalar(1.55);
        sw.position.set(0,0.02,0.02);sw.rotation.set(Math.PI/2.15,0,0);handR.add(sw)}
      if(shield&&handL){var sh=cloneStatic(shield);sh.scale.setScalar(1.7);
        sh.position.set(-0.06,0.02,0.1);sh.rotation.set(0,-Math.PI/2+0.25,0);handL.add(sh)}
    }).catch(function(){});
    var lastAttack=0;
    registerAnim(ctrl,function(){
      if(e.dead){e.rig.group.rotation.x=0;ctrl.play("Death01",{once:true});return}
      var attacking=e.attackT>0;
      var clip=humanClipFor(e.speed,attacking);
      if(!attacking&&e.state==="chase"&&e.speed<=0.35)clip="Sword_Idle";
      var restart=attacking&&e.attackT>lastAttack;
      lastAttack=e.attackT||0;
      ctrl.play(clip,{restart:restart,once:attacking,speed:attacking?2.1:1});
    },function(){return e});
  });
});

/* ================= Animals (Quaternius CC0 via Poly Pizza) ================= */
var animalConf={
  horse:{file:"horse.glb",scale:0.52,ry:0},
  wolf:{file:"wolf.glb",scale:0.46,ry:0},
  deer:{file:"deer.glb",scale:0.44,ry:0},
  sheep:{file:"sheep.glb",scale:0.78,ry:0},
  chicken:{file:"chicken.glb",scale:1.05,ry:0},
  boar:{file:"pig.glb",scale:0.85,ry:0}
};
function attachAnimal(rig,kind,opts){
  opts=opts||{};
  var conf=animalConf[kind];if(!conf)return Promise.resolve(null);
  if(!HEAVY&&kind!=="horse")return Promise.resolve(null);
  return loadGLB(conf.file).then(function(gltf){
    var model=cloneSkinned(combineScenes(gltf));
    model.scale.setScalar(conf.scale*(opts.scaleMul||1));
    model.rotation.y=conf.ry+(opts.ry||0);
    if(opts.tint)model.traverse(function(o){
      if(o.isMesh&&o.material&&o.material.color){
        o.material=o.material.clone();o.material.color.multiply(new THREE.Color(opts.tint));}
    });
    hideProcedural(rig.group,[]);
    rig.group.add(model);
    var ctrl=makeAnim(model,gltf.animations);
    ctrl.play("Idle");
    rig.model=model;rig.anim=ctrl;
    if(opts.onReady)opts.onReady(model,ctrl);
    return ctrl;
  }).catch(function(){return null});
}
function animalClip(ctrl,speed,attacking,dead,idleClip){
  if(dead){ctrl.play("Death",{once:true});return}
  if(attacking){ctrl.play(ctrl.actions["Attack"]?"Attack":"Headbutt",{once:true,restart:true,speed:1.6});return}
  if(speed>5.2&&ctrl.actions["Gallop"])ctrl.play("Gallop");
  else if(speed>3.2&&ctrl.actions["Run"])ctrl.play("Run");
  else if(speed>0.45&&ctrl.actions["Walk"])ctrl.play("Walk");
  else if(speed>0.45&&ctrl.actions["Run"])ctrl.play("Run");
  else ctrl.play(idleClip||"Idle");
}
/* rideable + decorative horses, with a saddle overlay */
function addSaddle(model){
  var saddle=new THREE.Group();
  var blanket=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.14,1.15),
    std({color:0xc23a30,map:fabricTex,bumpMap:fabricTex,bumpScale:.03,roughness:.96}));
  blanket.position.y=0;blanket.castShadow=true;saddle.add(blanket);
  var seat=new THREE.Mesh(new THREE.SphereGeometry(0.42,14,10),
    std({color:0x8a4632,map:leatherTex,bumpMap:leatherTex,bumpScale:.03,roughness:.88}));
  seat.scale.set(1.05,0.5,1.35);seat.position.y=0.14;seat.castShadow=true;saddle.add(seat);
  saddle.position.set(0,2.28,-0.1);
  model.parent.add(saddle);
  return saddle;
}
[horse].concat(decoHorses).forEach(function(h,i){
  attachAnimal(h,i===0?"horse":"horse",{scaleMul:i===0?1:0.94,
    tint:i===1?0x9a8878:(i===2?0xd8c8b0:null),
    onReady:function(model){addSaddle(model)}}).then(function(ctrl){
    if(!ctrl)return;
    registerAnim(ctrl,function(){
      h.group.rotation.x=0;
      animalClip(ctrl,h.speed,false,false,h.gait==="idle"&&h.grazeT<0?"Eating":"Idle");
      if(ctrl.current==="Gallop")ctrl.setSpeed("Gallop",0.75+clamp(h.speed/16,0,0.8));
      if(ctrl.current==="Walk")ctrl.setSpeed("Walk",0.7+clamp(h.speed/6,0,0.9));
    },function(){return h});
  });
});
enemies.filter(function(e){return e.kind!=="fighter"&&e.kind!=="bear"}).forEach(function(e){
  var opts={};
  if(e.kind==="boar")opts.tint=0x6a5138;
  attachAnimal(e.rig,e.kind,opts).then(function(ctrl){
    if(!ctrl)return;
    if(e.kind==="boar"){
      /* tusks on the head bone so the pig reads as a wild boar */
      var head=null;
      e.rig.model.traverse(function(o){if(/head/i.test(o.name)&&o.isBone&&!head)head=o});
      if(head)[-1,1].forEach(function(side){
        var tusk=new THREE.Mesh(new THREE.ConeGeometry(0.0004,0.0032,7),MAT.white);
        tusk.position.set(side*0.0016,-0.0012,0.0042);
        tusk.rotation.x=-0.7;tusk.rotation.z=side*0.3;
        head.add(tusk);
      });
    }
    var lastAttack=0;
    registerAnim(ctrl,function(){
      if(e.dead)e.rig.group.rotation.x=0;
      var attacking=e.attackT>0&&e.attackT>lastAttack;
      lastAttack=e.attackT||0;
      animalClip(ctrl,e.speed,attacking,e.dead,
        e.state==="idle"&&!e.wandering&&ctrl.actions["Eating"]?"Eating":
        (e.state==="idle"&&!e.wandering&&ctrl.actions["Idle_Eating"]?"Idle_Eating":
        (e.kind==="chicken"&&e.state==="idle"?"Idle_Peck":"Idle")));
      if(ctrl.current==="Gallop")ctrl.setSpeed("Gallop",0.8+clamp(e.speed/12,0,0.7));
    },function(){return e});
  });
});

/* bear: realistic textured model (no skeleton, so a procedural
   bob/sway sells the walk); procedural bear stays as fallback */
enemies.filter(function(e){return e.kind==="bear"}).forEach(function(e){
  loadGLB("bear.glb").then(function(gltf){
    var model=cloneStatic(combineScenes(gltf));
    model.scale.setScalar(1.28);
    model.position.y=0.86;
    hideProcedural(e.rig.group,[]);
    e.rig.group.add(model);
    e.rig.model=model;
    var baseY=0.86;
    registerAnim({update:function(){}},function(){
      if(e.dead){model.rotation.z=lerp(model.rotation.z,1.35,0.12);return}
      model.rotation.z=lerp(model.rotation.z,0,0.12);
      var sp=clamp(e.speed/4.6,0,1);
      model.position.y=baseY+Math.abs(Math.sin(e.phase*1.6))*0.09*sp;
      model.rotation.x=Math.sin(e.phase*1.6)*0.045*sp;
      model.rotation.y=Math.sin(e.phase*0.8)*0.05*sp;
    },function(){return e});
  }).catch(function(){});
});

/* ================= Props, village, nature ================= */
if(HEAVY)loadGLB("props.glb").then(function(props){
  /* barrels & crates everywhere */
  var barrel=findPiece(props,"Barrel"),barrelApples=findPiece(props,"Barrel_Apples"),
      crate=findPiece(props,"Crate_Wooden"),farmCrate=findPiece(props,"FarmCrate_Apple");
  propPlaceholders.forEach(function(g,i){
    var piece=null,scale=1,y=0;
    if(g.userData.propKind==="barrel"){
      piece=i%4===3?barrelApples:barrel;
      scale=(g.userData.propH||1)/0.9;y=-(g.userData.propH||1)/2;
    }else{
      piece=i%5===4?farmCrate:crate;
      scale=(g.userData.propSize||1)/0.9;y=-(g.userData.propSize||1)/2;
      if(piece===farmCrate){scale=(g.userData.propSize||1)/0.72;y=-(g.userData.propSize||1)/2}
    }
    if(!piece)return;
    var m=cloneStatic(piece);m.scale.setScalar(scale);m.position.y=y;
    m.rotation.y=(i*1.37)%6.28;
    g.children.forEach(function(c){c.visible=false});
    g.add(m);
  });
  /* market stalls */
  var stallPiece=findPiece(props,"Stall_Empty"),stallCart=findPiece(props,"Stall_Cart_Empty");
  stallPlaceholders.forEach(function(s,i){
    var piece=i%2?stallCart:stallPiece;if(!piece)return;
    var m=cloneStatic(piece);
    m.scale.set(2.05,1.12,2.05);m.rotation.y=Math.PI;
    if(piece===stallCart)m.position.x=1.2;
    s.group.add(m);
    s.group.children.forEach(function(c){if(c!==m)c.visible=false});
    /* keep a crate + barrel of goods beside it (already swapped above) */
  });
  /* lanterns on the existing posts */
  var lantern=findPiece(props,"Lantern_Wall");
  if(lantern)lampPlaceholders.forEach(function(l){
    var m=cloneStatic(lantern);
    m.scale.setScalar(0.85);m.position.set(0,3.55,-0.55);m.rotation.y=Math.PI;
    l.group.add(m);
    if(l.glass)l.glass.visible=false;
  });
  /* benches around the plaza + anvil at the forge */
  var bench=findPiece(props,"Bench");
  if(bench)[[-7,38,0.6],[7,38,-0.6],[-7,53,2.4],[7,53,-2.4]].forEach(function(b){
    var m=cloneStatic(bench);m.scale.setScalar(1.25);
    m.position.set(b[0],groundH(b[0],b[1]),b[1]);m.rotation.y=b[2];
    scene.add(m);
  });
  var anvil=findPiece(props,"Anvil_Log");
  if(anvil){
    var am=cloneStatic(anvil);am.scale.setScalar(1.35);
    am.position.set(13.8,groundH(13.8,21.5),21.5);am.rotation.y=0.7;
    scene.add(am);addCollider(13.8,21.5,0.8);
  }
}).catch(function(){});

if(HEAVY)loadGLB("village.glb").then(function(village){
  var pieces={};
  ["Wall_Plaster_Straight","Wall_Plaster_Window_Wide_Round","Wall_Plaster_Door_Round",
   "Wall_Plaster_WoodGrid","Wall_UnevenBrick_Straight","Wall_UnevenBrick_Window_Wide_Round",
   "Wall_UnevenBrick_Door_Round","Roof_Front_Brick4","Roof_Modular_RoundTiles",
   "Door_1_Round","Prop_Chimney","Prop_Wagon","Prop_WoodenFence_Single",
   "Prop_WoodenFence_Extension1"].forEach(function(n){pieces[n]=findPiece(village,n)});
  function addPiece(parent,name,x,y,z,ry,sx,sy,sz,rx){
    var p=pieces[name];if(!p)return null;
    var m=cloneStatic(p);
    m.position.set(x,y,z);m.rotation.y=ry||0;if(rx)m.rotation.x=rx;
    m.scale.set(sx||1,sy||1,sz||1);
    parent.add(m);return m;
  }
  /* houses assembled from modular walls + tiled roof */
  housePlaceholders.forEach(function(hs,hi){
    var g=hs.group,w=hs.w,d=hs.d,h=hs.h,roofH=hs.roofH;
    var brick=hi%3===2;
    var wallStraight=brick?"Wall_UnevenBrick_Straight":"Wall_Plaster_Straight";
    var wallWindow=brick?"Wall_UnevenBrick_Window_Wide_Round":"Wall_Plaster_Window_Wide_Round";
    var wallDoor=brick?"Wall_UnevenBrick_Door_Round":"Wall_Plaster_Door_Round";
    var sy=h/3.12;
    var built=new THREE.Group();g.add(built);
    function wallRun(len,ry,ox,oz,kinds){
      var n=Math.max(2,Math.round(len/2)),seg=len/n;
      for(var i=0;i<n;i++){
        var kind=kinds[Math.min(i,kinds.length-1)];
        var lx=-len/2+seg*(i+0.5);
        var wx=ox+Math.cos(ry)*lx,wz=oz-Math.sin(ry)*lx;
        addPiece(built,kind,wx,0.32,wz,ry,seg/2,sy,1);
      }
    }
    var frontKinds=[wallWindow,wallDoor,wallWindow];
    if(w>8.5)frontKinds=[wallStraight,wallWindow,wallDoor,wallWindow,wallStraight];
    wallRun(w,0,0,d/2,frontKinds);
    wallRun(w,Math.PI,0,-d/2,[wallStraight,"Wall_Plaster_WoodGrid",wallWindow,wallStraight]);
    wallRun(d,Math.PI/2,w/2,0,[wallWindow,wallStraight,wallWindow]);
    wallRun(d,-Math.PI/2,-w/2,0,[wallStraight,wallWindow,wallStraight]);
    /* door leaf in the doorway */
    addPiece(built,"Door_1_Round",-0.5,0.35,d/2+0.02,0,1,sy,1);
    /* gables + tiled roof slopes */
    [d/2,-d/2].forEach(function(gz){
      addPiece(built,"Roof_Front_Brick4",0,h+0.25,gz,gz>0?0:Math.PI,(w+0.6)/4.4,roofH/3.07,1);
    });
    var slopeLen=Math.hypot(w/2+0.85,roofH);
    var slopeAng=Math.atan2(roofH,w/2+0.85);
    [-1,1].forEach(function(side){
      var tiles=4;
      for(var i=0;i<tiles;i++){
        var tz=-d/2-0.4+(d+0.8)*(i+0.5)/tiles;
        var m=addPiece(built,"Roof_Modular_RoundTiles",
          side*(w/4+0.2),h+0.3+roofH/2,tz,Math.PI/2,1,1,1);
        if(m){
          m.scale.set((d+0.8)/tiles/0.66,1,slopeLen/2.26);
          m.rotation.set(0,Math.PI/2,side*slopeAng);
          m.position.x=side*(w/4+0.42);
          m.position.y=h+0.32+roofH/2;
        }
      }
    });
    /* chimney */
    addPiece(built,"Prop_Chimney",w*0.28,h+roofH*0.45,0,0,1,1.15,1);
    /* hide the procedural house, keep glowing windows */
    g.children.forEach(function(c){if(c!==built)c.visible=false});
    /* re-add simple glowing window panes in the openings */
    var wm=hs.windowMat;
    [[-w/4,h*0.58,d/2+0.14,0],[w/4,h*0.58,d/2+0.14,0],
     [w/2+0.14,h*0.58,0,Math.PI/2],[-w/2-0.14,h*0.58,0,-Math.PI/2]].forEach(function(p){
      var pane=new THREE.Mesh(new THREE.PlaneGeometry(0.95,1.25),wm);
      pane.position.set(p[0],p[1],p[2]);pane.rotation.y=p[3];
      built.add(pane);
    });
  });
  /* carts -> wagons */
  cartPlaceholders.forEach(function(c){
    var m=addPiece(c.group,"Prop_Wagon",0,0,1.1,Math.PI,1.55,1.55,1.55);
    if(!m)return;
    c.group.children.forEach(function(ch){if(ch!==m)ch.visible=false});
    if(c.withHay){
      var hay=new THREE.Mesh(new THREE.SphereGeometry(1.0,14,10),
        std({color:0xe8c86a,map:hayTex,bumpMap:hayTex,bumpScale:.06,roughness:1}));
      hay.scale.set(1.15,0.62,1.7);hay.position.set(0,2.15,-0.4);
      hay.castShadow=true;c.group.add(hay);
    }
  });
  /* farm fences */
  fenceGroups.forEach(function(f){
    var len=Math.hypot(f.x2-f.x1,f.z2-f.z1),n=Math.max(1,Math.round(len/2.05));
    var ang=Math.atan2(f.z2-f.z1,f.x2-f.x1);
    for(var i=0;i<n;i++){
      var t=(i+0.5)/n,x=lerp(f.x1,f.x2,t),z=lerp(f.z1,f.z2,t);
      var m=cloneStatic(pieces[i%2?"Prop_WoodenFence_Extension1":"Prop_WoodenFence_Single"]);
      m.position.set(x,terrainH(x,z),z);m.rotation.y=-ang;
      m.scale.set(len/n/2.05,1.35,1);
      scene.add(m);
    }
    f.group.visible=false;
  });
}).catch(function(){});

if(HEAVY)loadGLB("nature.glb").then(function(nature){
  var dummy=new THREE.Object3D();
  function instancedFrom(pieceName,spots,scaleFn){
    var piece=findPiece(nature,pieceName);if(!piece||!spots.length)return;
    piece.updateMatrixWorld(true);
    var meshes=[];
    piece.traverse(function(o){if(o.isMesh)meshes.push(o)});
    meshes.forEach(function(mesh){
      var im=new THREE.InstancedMesh(mesh.geometry,mesh.material,spots.length);
      spots.forEach(function(s,i){
        var sc=scaleFn(s);
        dummy.position.set(s.x,s.h-(s.yOff||0.2),s.z);
        dummy.rotation.set(s.rx||0,s.rot||0,s.rz||0);
        dummy.scale.set(sc[0],sc[1],sc[2]);
        dummy.updateMatrix();
        var m4=dummy.matrix.clone().multiply(mesh.matrixWorld);
        im.setMatrixAt(i,m4);
      });
      im.castShadow=false;im.receiveShadow=true;
      im.instanceMatrix.needsUpdate=true;
      scene.add(im);
    });
  }
  /* GLB trees near the places the player actually visits; the lighter
     procedural forest stays for the far woods (iPhone performance). */
  var nearPlaces=[[0,45,78],[95,68,58],[-78,128,64],[-140,26,54],[138,-48,58],[62,-105,52]];
  var glbTrees=treeSpots.filter(function(t,i){
    return i%2===0&&nearPlaces.some(function(p){return dist2(t.x,t.z,p[0],p[1])<p[2]*p[2]});
  });
  var treeVariants=["CommonTree_1","CommonTree_2","CommonTree_3"];
  var pineVariants=["Pine_1","Pine_2","Pine_3"];
  treeVariants.forEach(function(name,vi){
    var spots=glbTrees.filter(function(t,i){return !t.pine&&i%3===vi});
    instancedFrom(name,spots,function(t){var s=t.s*1.12;return [s,s,s]});
  });
  pineVariants.forEach(function(name,vi){
    var spots=glbTrees.filter(function(t,i){return t.pine&&i%3===vi});
    instancedFrom(name,spots,function(t){var s=t.s*1.12;return [s,s,s]});
  });
  ["Rock_Medium_1","Rock_Medium_2","Rock_Medium_3"].forEach(function(name,vi){
    var spots=rockSpots.filter(function(r,i){return i%3===vi});
    spots.forEach(function(r){r.rot=(r.x*1.7+r.z)%6.28;r.yOff=0.25*r.s});
    instancedFrom(name,spots,function(r){var s=r.s*0.72;return [s,s*0.85,s]});
  });
  if(window.__rocks)window.__rocks.visible=false;
  var bush=findPiece(nature,"Bush_Common");
  if(bush)bushSpots.forEach(function(b){
    var m=cloneStatic(bush);m.scale.setScalar(1.05);
    m.position.set(b.x,groundH(b.x,b.z),b.z);m.rotation.y=(b.x+b.z)%6.28;
    scene.add(m);
  });
}).catch(function(){});

/* sailboat hull (procedural sail/rudder/oars stay for animation) */
loadGLB("sailboat.glb").then(function(gltf){
  var hullNode=findPiece(gltf,"Boat");
  if(!hullNode)return;
  [boat].concat(decoBoats).forEach(function(b){
    var m=cloneStatic(hullNode);
    m.scale.set(7.6,7.6,7.6);
    m.position.set(0,-0.55,0);
    b.group.add(m);
    b.group.children.forEach(function(c){
      if(c!==m&&c!==b.sail&&c!==b.rudder&&b.oars.indexOf(c)<0&&c.position.y<1.4)c.visible=false;
    });
  });
}).catch(function(){});

/* main-loop hook (called from 07-environment-ui.js) */
window.updateModels=function(dt){
  for(var i=0;i<animators.length;i++){
    var a=animators[i];
    if(a.pos){
      var pp=a.pos();
      if(pp&&dist2(pp.x,pp.z,player.x,player.z)>8100)continue;
    }
    if(a.update)a.update(dt);
    a.ctrl.update(dt);
  }
};
})();
