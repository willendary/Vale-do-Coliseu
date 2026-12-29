/* ============================================================
   Vale do Coliseu — 03-characters.js
   Personagens e animais realistas 3D, sem blocos quadrados:
   humanos com proporções naturais, rosto, cabelo, roupas e
   membros articulados (ombro/cotovelo/mão, quadril/joelho/pé),
   animações de andar/correr/atacar; jogador, armas e escudo;
   cavalo com andaduras; lobos, javalis, ursos, cervos, ovelhas
   e galinhas; bandidos, lutadores do coliseu e moradores.
   No repositório GitHub: js/03-characters.js
   ============================================================ */
"use strict";
/* ============ Characters ============ */
function nameSprite(text,color){
  var c=document.createElement("canvas");c.width=320;c.height=72;
  var g=c.getContext("2d");
  g.font="800 34px 'Segoe UI',sans-serif";g.textAlign="center";
  g.lineWidth=7;g.strokeStyle="rgba(20,14,8,.9)";
  g.strokeText(text,160,44);g.fillStyle=color||"#ffeec4";g.fillText(text,160,44);
  var tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;
  var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,opacity:.88,depthWrite:false}));
  sp.scale.set(3.15,0.71,1);return sp;
}
function makeHuman(opts){
  opts=opts||{};
  var g=new THREE.Group();
  var shirt=std({color:opts.shirt||0x2f6fd0,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.92});
  var pants=std({color:opts.pants||0x5b4636,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.96});
  var skinTones=[0xf2c49b,0xe8b58c,0xd99e72,0xb87a52,0x8a5a3d];
  var skin=std({color:opts.skin||skinTones[Math.floor(Math.random()*skinTones.length)],roughness:.72});
  var hairM=std({color:opts.hair||0x4a3220,map:furTex,bumpMap:furTex,bumpScale:.03,roughness:.96});
  var darkM=std({color:0x241a12,roughness:.55});
  var leather=std({color:0x5d4030,map:leatherTex,bumpMap:leatherTex,bumpScale:.03,roughness:.9});
  var build=opts.build||(opts.armor?1.1:(opts.skirt?0.94:(opts.beard?1.06:1)));
  var hairStyle=opts.hairStyle||(opts.skirt?"long":(opts.beard?"short":choice(["short","messy","buzz","short"])));

  /* hips, belt and pouch */
  var hips=new THREE.Group();hips.position.y=1.0;g.add(hips);
  hips.add(ellip(0.30,opts.skirt?std({color:opts.skirt,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.96}):pants,0,0,0,1.06*build,0.74,0.8));
  var belt=ringMesh(0.285,0.045,leather,0,0.05,0);belt.scale.set(1.08*build,0.84,1);hips.add(belt);
  hips.add(ellip(0.055,MAT.gold,0,0.05,0.245,1.25,0.85,0.4,true));
  var pouch=ellip(0.15,std({color:0x7d5636,map:leatherTex,bumpMap:leatherTex,bumpScale:.03,roughness:.95}),0.34*build,-0.14,-0.1,0.85,1.1,0.7);
  pouch.rotation.z=-0.18;hips.add(pouch);

  /* tunic hem or skirt, swaying as cloth */
  var hem=new THREE.Group();hem.position.y=1.04;g.add(hem);
  if(opts.skirt){
    var skirt=flareMesh(0.27,0.54,0.82,std({color:opts.skirt,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.96}),0,-0.38,0);
    skirt.scale.set(build,1,0.88);hem.add(skirt);
    var waist=ringMesh(0.27,0.04,shirt,0,0.02,0);waist.scale.set(build,0.86,1);hem.add(waist);
  }else{
    var tunic=flareMesh(0.30,0.42,0.36,shirt,0,-0.15,0);
    tunic.scale.set(1.12*build,1,0.8);hem.add(tunic);
  }

  /* torso: tapered chest and shoulders on a waist pivot */
  var torso=new THREE.Group();torso.position.y=1.02;g.add(torso);
  var chest=capsuleMesh(0.30,0.74,opts.armor?MAT.iron:shirt,0,0.34,0);
  chest.scale.set(1.16*build,1,0.76);torso.add(chest);
  torso.add(ellip(0.30,opts.armor?MAT.iron:shirt,0,0.62,0,1.38*build,0.62,0.78));
  var collar=ringMesh(0.155,0.045,opts.armor?MAT.iron:shirt,0,0.73,0.01);
  collar.rotation.x=Math.PI/2-0.25;torso.add(collar);
  if(opts.apron){
    torso.add(ellip(0.30,std({color:0xe2d8be,map:canvasTex,bumpMap:canvasTex,bumpScale:.02,roughness:1}),0,0.27,0.16,0.98*build,1.3,0.34));
    var strap=ringMesh(0.17,0.028,std({color:0xc4b494,map:canvasTex,roughness:1}),0,0.66,0.05);
    strap.rotation.x=Math.PI/2-0.5;torso.add(strap);
  }else if(!opts.armor){
    [0.52,0.37,0.22].forEach(function(by){
      torso.add(ellip(0.028,leather,0,by,0.232,1,1,0.5,true));
    });
  }
  if(opts.armor){
    torso.add(ellip(0.19,MAT.iron,-0.45*build,0.64,0,1.15,0.78,1.05));
    torso.add(ellip(0.19,MAT.iron,0.45*build,0.64,0,1.15,0.78,1.05));
    var fauld=flareMesh(0.31,0.42,0.3,MAT.iron,0,-0.02,0);
    fauld.scale.set(1.14*build,1,0.8);torso.add(fauld);
  }

  /* head with a simple, readable face */
  var headG=new THREE.Group();headG.position.y=0.78;torso.add(headG);
  headG.add(capsuleMesh(0.095,0.24,skin,0,-0.03,0));
  headG.add(ellip(0.265,skin,0,0.26,0,0.92,1.08,0.97));
  headG.add(ellip(0.19,skin,0,0.10,0.05,0.88,0.78,0.9));
  headG.add(ellip(0.045,skin,0,0.22,0.255,0.75,1.3,0.9,true));
  [-1,1].forEach(function(side){
    headG.add(ellip(0.031,darkM,side*0.093,0.305,0.232,1,1.3,0.55,true));
    var brow=capsuleMesh(0.016,0.095,hairM,side*0.096,0.382,0.238);
    brow.rotation.z=Math.PI/2-side*0.14;brow.castShadow=false;headG.add(brow);
    headG.add(ellip(0.056,skin,side*0.243,0.25,0,0.45,0.88,0.66,true));
    if(opts.skirt)headG.add(ellip(0.052,std({color:0xd98a72,roughness:.8,transparent:true,opacity:.5}),
      side*0.15,0.185,0.2,1,0.65,0.35,true));
  });
  var mouth=new THREE.Mesh(new THREE.TorusGeometry(0.055,0.012,6,14,Math.PI),
    std({color:0x8a4a3d,roughness:.7}));
  mouth.position.set(0,0.125,0.232);mouth.rotation.z=Math.PI;mouth.rotation.x=-0.15;headG.add(mouth);
  if(opts.beard){
    headG.add(ellip(0.20,hairM,0,0.0,0.09,0.98,1.22,0.88));
    var stache=capsuleMesh(0.034,0.17,hairM,0,0.148,0.235);
    stache.rotation.z=Math.PI/2;stache.scale.z=0.6;headG.add(stache);
  }
  /* hair: cap following the skull, long hair down the back */
  var hairCap=new THREE.Mesh(
    new THREE.SphereGeometry(0.282,18,13,0,Math.PI*2,0,Math.PI*(hairStyle==="buzz"?0.46:0.58)),hairM);
  hairCap.position.set(0,0.30,-0.025);hairCap.scale.set(0.95,1.04,1.0);
  hairCap.rotation.x=-0.38;hairCap.castShadow=true;headG.add(hairCap);
  if(hairStyle==="messy"){
    headG.add(ellip(0.11,hairM,-0.1,0.52,0.05,1.2,0.7,1));
    headG.add(ellip(0.1,hairM,0.09,0.55,-0.02,1.1,0.75,1));
    headG.add(ellip(0.09,hairM,0,0.5,0.16,1.25,0.65,0.9));
  }
  var hairFlap=new THREE.Group();hairFlap.position.set(0,0.44,-0.2);headG.add(hairFlap);
  if(hairStyle==="long"){
    hairFlap.add(ellip(0.24,hairM,0,-0.34,-0.06,1.02,1.85,0.52));
    [-1,1].forEach(function(side){
      var lock=capsuleMesh(0.065,0.52,hairM,side*0.24,-0.3,0.1);
      lock.rotation.z=side*0.1;hairFlap.add(lock);
    });
  }else if(hairStyle!=="buzz"){
    hairFlap.add(ellip(0.22,hairM,0,-0.16,-0.05,1.02,1.05,0.5));
  }
  if(opts.hat==="straw"){
    headG.add(cyl(0.47,0.5,0.045,MAT.roofStraw,0,0.47,0,20));
    headG.add(ellip(0.27,MAT.roofStraw,0,0.49,0,1,0.66,1));
    var band=ringMesh(0.265,0.035,std({color:0x9a6a36,map:leatherTex,roughness:.9}),0,0.47,0);headG.add(band);
  }else if(opts.hat==="cap"){
    headG.add(ellip(0.288,shirt,0,0.40,-0.01,0.98,0.7,1.02));
    headG.add(ellip(0.20,shirt,0,0.40,0.34,1.28,0.16,1.18));
  }else if(opts.hat==="helmet"){
    headG.add(ellip(0.30,MAT.iron,0,0.36,-0.01,1,0.95,1.03));
    var hbrim=ringMesh(0.29,0.035,MAT.iron,0,0.33,0);hbrim.scale.set(1,0.96,1);headG.add(hbrim);
    headG.add(ellip(0.16,std({color:0xc23a30,map:furTex,bumpMap:furTex,bumpScale:.04,roughness:.92}),0,0.66,0,0.3,1,2.15));
    headG.add(capsuleMesh(0.034,0.24,MAT.iron,0,0.19,0.27));
  }

  /* articulated arms: shoulder, elbow, hand */
  function makeArm(side){
    var shoulder=new THREE.Group();
    shoulder.position.set(side*0.43*build,0.58,0);torso.add(shoulder);
    shoulder.add(ellip(0.148,opts.armor?MAT.iron:shirt,0,-0.02,0,1,1.12,1));
    shoulder.add(capsuleMesh(0.112,0.44,shirt,0,-0.20,0));
    var fore=new THREE.Group();fore.position.y=-0.40;shoulder.add(fore);
    fore.add(ellip(0.098,skin,0,0,0,1,1,1,true));
    var cuff=ringMesh(0.104,0.036,shirt,0,-0.045,0);fore.add(cuff);
    fore.add(capsuleMesh(0.09,0.42,skin,0,-0.19,0));
    fore.add(ellip(0.104,skin,0,-0.43,0.01,0.82,1.2,0.5));
    fore.add(ellip(0.04,skin,-side*0.075,-0.41,0.05,0.7,1.25,0.7,true));
    shoulder.rotation.z=side*0.09;
    return {shoulder:shoulder,fore:fore};
  }
  var aL=makeArm(-1),aR=makeArm(1);

  /* articulated legs: hip, knee, boot */
  function makeLeg(side){
    var hip=new THREE.Group();hip.position.set(side*0.175,0.98,0);g.add(hip);
    hip.add(capsuleMesh(0.145,0.5,pants,0,-0.23,0));
    var shin=new THREE.Group();shin.position.y=-0.46;hip.add(shin);
    shin.add(ellip(0.12,pants,0,0,0.01,1,1,1,true));
    shin.add(capsuleMesh(0.11,0.46,pants,0,-0.21,0));
    var cuff=ringMesh(0.112,0.032,pants,0,-0.39,0);shin.add(cuff);
    shin.add(ellip(0.135,leather,0,-0.445,0.07,0.88,0.58,1.72));
    shin.add(ellip(0.11,leather,0,-0.46,0.23,0.96,0.5,1,true));
    return {hip:hip,shin:shin};
  }
  var lL=makeLeg(-1),lR=makeLeg(1);
  var scale=opts.scale||1;g.scale.set(scale,scale,scale);
  return {group:g,armL:aL.shoulder,armR:aR.shoulder,foreL:aL.fore,foreR:aR.fore,
    handL:aL.fore,handR:aR.fore,legL:lL.hip,legR:lR.hip,shinL:lL.shin,shinR:lR.shin,
    head:headG,torso:torso,hips:hips,hem:hem,hairFlap:hairFlap,
    phase:rand(0,6),scale:scale,attackSide:1,build:build};
}
function animateHuman(h,speed,dt,attackT){
  h.phase+=dt*(2.1+speed*1.5);
  var moveF=clamp(speed/5,0,1),runF=clamp((speed-5.5)/4.5,0,1);
  var swing=Math.sin(h.phase)*(0.14+0.52*moveF+0.14*runF);
  var idleSway=Math.sin(h.phase*0.5)*0.035*(1-moveF);
  h.legL.rotation.x=swing;h.legR.rotation.x=-swing;
  h.shinL.rotation.x=0.06+moveF*(0.3+0.85*runF)*Math.max(0,Math.cos(h.phase));
  h.shinR.rotation.x=0.06+moveF*(0.3+0.85*runF)*Math.max(0,-Math.cos(h.phase));
  h.armL.rotation.x=-swing*0.82+idleSway;
  h.armL.rotation.z=0.09+Math.sin(h.phase)*0.05*moveF;
  h.foreL.rotation.x=-(0.3+0.55*runF+0.22*moveF*Math.max(0,-Math.sin(h.phase)));
  h.foreL.rotation.z=0.06;
  if(attackT>0){
    var t=1-attackT/0.34,arc=Math.sin(t*Math.PI),side=h.attackSide||1;
    h.armR.rotation.x=-2.55*arc+0.35*(1-arc);
    h.armR.rotation.z=-0.8*arc*side;
    h.foreR.rotation.x=-(1.15*(1-arc)+0.06*arc);
    h.foreR.rotation.z=-0.15*arc*side;
    h.armL.rotation.x=0.55*arc;h.foreL.rotation.x=-(0.45+0.55*arc);
    h.legL.rotation.x=0.3*arc;h.legR.rotation.x=-0.42*arc;
    h.shinL.rotation.x=0.35*arc;h.shinR.rotation.x=0.18*arc;
    h.torso.rotation.y=0.6*arc*side;h.torso.rotation.x=0.24*arc;
    h.head.rotation.y=-0.3*arc*side;h.head.rotation.x=0.08*arc;
  }else{
    h.armR.rotation.x=swing*0.82-idleSway;
    h.armR.rotation.z=-0.09;
    h.foreR.rotation.x=-(0.3+0.55*runF+0.22*moveF*Math.max(0,Math.sin(h.phase)));
    h.foreR.rotation.z=-0.06;
    h.torso.rotation.y=Math.sin(h.phase)*0.1*moveF;
    h.torso.rotation.x=0.04*moveF+0.17*runF;
    h.head.rotation.y=Math.sin(h.phase*0.32)*0.14*(1-moveF);
    h.head.rotation.x=-0.1*runF+Math.sin(h.phase*2)*0.028*moveF;
  }
  var bob=Math.abs(Math.sin(h.phase))*0.045*moveF;
  h.torso.position.y=1.02+bob;
  if(h.hips)h.hips.position.y=1.0+bob*0.7;
  h.torso.scale.y=1+Math.sin(h.phase*0.55)*0.014*(1-moveF*0.6);
  if(h.hem){
    h.hem.rotation.x=-runF*0.42+Math.sin(h.phase)*0.1*moveF;
    h.hem.rotation.z=Math.sin(h.phase*0.5)*0.07*moveF+idleSway*0.6;
  }
  if(h.hairFlap)h.hairFlap.rotation.x=0.1+runF*0.5+Math.abs(Math.sin(h.phase))*0.18*moveF;
}
function makeSword(){
  var g=new THREE.Group();
  g.add(box(0.09,1.25,0.2,MAT.iron,0,0.85,0));
  var tip=cone(0.14,0.34,MAT.iron,0,1.62,0,4);tip.scale.z=0.45;g.add(tip);
  g.add(box(0.09,0.14,0.62,MAT.gold,0,0.2,0));
  g.add(cyl(0.06,0.06,0.34,MAT.darkWood,0,0,0,7));
  return g;
}
function makeSpear(){
  var g=new THREE.Group();
  g.add(cyl(0.045,0.045,2.7,MAT.darkWood,0,0.9,0,7));
  var tip=cone(0.13,0.55,MAT.iron,0,2.5,0,8);g.add(tip);
  return g;
}
function makeBow(){
  var g=new THREE.Group();
  var curve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,-0.85,0),new THREE.Vector3(0,-0.45,0.3),
    new THREE.Vector3(0,0,0.42),new THREE.Vector3(0,0.45,0.3),new THREE.Vector3(0,0.85,0)
  ]);
  var bowMesh=new THREE.Mesh(new THREE.TubeGeometry(curve,14,0.05,6),MAT.darkWood);
  bowMesh.castShadow=true;g.add(bowMesh);
  var stringGeo=new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(0,-0.85,0),new THREE.Vector3(0,0,0),new THREE.Vector3(0,0.85,0)]);
  var stringLine=new THREE.Line(stringGeo,new THREE.LineBasicMaterial({color:0xf4ead2}));
  g.add(stringLine);g.userData.string=stringLine;
  return g;
}
function makeShield(color){
  var g=new THREE.Group();
  var body=cyl(0.52,0.52,0.1,std({color:color||0x8a5a2b,map:woodTex,roughness:.85}),0,0,0,18);
  body.rotation.x=Math.PI/2;g.add(body);
  var rim=new THREE.Mesh(new THREE.TorusGeometry(0.52,0.055,7,20),MAT.iron);g.add(rim);
  g.add(sph(0.17,MAT.iron,0,0,0.09,1,1,0.6));
  return g;
}
/* player */
var player={
  x:4,z:58,y:0,heading:Math.PI,speed:0,vy:0,onGround:true,
  hp:100,maxHp:100,food:86,stam:100,coins:25,
  inv:{wood:0,stone:0,fruit:2,herb:0,fish:0,meal:0},
  weapon:"sword",swordLvl:1,attackCd:0,attackT:0,invuln:0,
  target:null,mode:"foot",swimming:false,walkPhase:0,
  diving:false,air:100,wetT:0,stepAcc:0,footAcc:0,lungeT:0,lungeX:0,lungeZ:0,
  blockT:0,combo:1,mountT:0,wasSwimming:false
};
var playerRig=makeHuman({shirt:0x2e6b4f,pants:0x4a3a28,hair:0x33241a,hat:"cap",skin:0xe8b58c,hairStyle:"short",build:1.02});
scene.add(playerRig.group);
var playerClothMats=[];
playerRig.group.traverse(function(o){
  if(o.isMesh&&o.material&&o.material.color){
    o.material=o.material.clone();
    playerClothMats.push({mat:o.material,dry:o.material.color.clone()});
  }
});
function applyWetLook(f){
  playerClothMats.forEach(function(c){
    c.mat.color.copy(c.dry).multiplyScalar(1-0.36*f);
  });
}
var weaponSword=makeSword(),weaponSpear=makeSpear(),weaponBow=makeBow();
[weaponSword,weaponSpear,weaponBow].forEach(function(w){
  w.position.set(0,-0.44,0.06);w.rotation.x=Math.PI/2.4;playerRig.handR.add(w);
});
weaponBow.rotation.x=0.3;
var playerShield=makeShield(0x2e6b4f);
playerShield.position.set(-0.14,-0.42,0.2);playerShield.rotation.y=-0.5;
playerRig.handL.add(playerShield);
var slashArc=new THREE.Mesh(
  new THREE.RingGeometry(1.15,2.35,20,1,-0.5,1.9),
  new THREE.MeshBasicMaterial({color:0xfff3d8,transparent:true,opacity:0,
    side:THREE.DoubleSide,depthWrite:false}));
slashArc.position.set(0,1.45,0.55);slashArc.rotation.x=-0.35;slashArc.renderOrder=4;
playerRig.group.add(slashArc);
var aimGeo=new THREE.BufferGeometry();
aimGeo.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(20*3),3));
var aimLine=new THREE.Line(aimGeo,new THREE.LineDashedMaterial({
  color:0xffd98a,dashSize:0.55,gapSize:0.4,transparent:true,opacity:0.9,depthWrite:false}));
aimLine.frustumCulled=false;aimLine.visible=false;aimLine.renderOrder=4;
scene.add(aimLine);
function updateAimLine(){
  var foe=player.combatTarget;
  if(player.weapon!=="bow"||!foe||foe.dead||state!=="playing"){aimLine.visible=false;return}
  var d=Math.hypot(foe.x-player.x,foe.z-player.z);
  if(d>30){aimLine.visible=false;return}
  aimLine.visible=true;
  var fx=Math.sin(player.heading),fz=Math.cos(player.heading);
  var px=player.x+fx*0.7,py=player.y+1.65,pz=player.z+fz*0.7;
  var vx=fx*38,vy=2.2,vz=fz*38,pos=aimGeo.attributes.position;
  for(var i=0;i<20;i++){
    pos.setXYZ(i,px,py,pz);
    var step=0.085;vy-=9.5*step;px+=vx*step;py+=vy*step;pz+=vz*step;
    if(py<groundH(px,pz))py=groundH(px,pz);
  }
  pos.needsUpdate=true;
  aimLine.computeLineDistances();
}
function setWeapon(w){
  player.weapon=w;
  weaponSword.visible=w==="sword";weaponSpear.visible=w==="spear";weaponBow.visible=w==="bow";
  playerShield.visible=w!=="bow";
  var names={sword:"⚔️ Espada"+(player.swordLvl>1?" reforçada":""),bow:"🏹 Arco e flecha",spear:"🔱 Lança"};
  $("weaponRow").firstChild.textContent=names[w]+" · ";
  $("weaponBtn").textContent="Arma: "+{sword:"Espada",bow:"Arco",spear:"Lança"}[w];
}
/* horse */
function makeHorse(x,z,color){
  var g=new THREE.Group();
  var coat=std({color:color,map:furTex,bumpMap:furTex,bumpScale:.03,roughness:.82});
  var coatLight=std({color:new THREE.Color(color).multiplyScalar(1.18).getHex(),map:furTex,bumpMap:furTex,bumpScale:.03,roughness:.85});
  var dark=std({color:0x3a2a1e,map:furTex,bumpMap:furTex,bumpScale:.04,roughness:.96});
  /* rounded barrel body with chest and rump */
  g.add(ellip(1,coat,0,1.58,0,0.62,0.64,1.42));
  g.add(ellip(0.62,coat,0,1.52,0.92,0.92,1,1));
  g.add(ellip(0.64,coat,0,1.6,-0.98,0.94,1,1.02));
  g.add(ellip(0.72,coatLight,0,1.34,-0.05,0.78,0.72,1.5));
  /* neck and head on pivots, muzzle, eyes, ears */
  var neck=new THREE.Group();neck.position.set(0,1.78,1.02);neck.rotation.x=0.62;g.add(neck);
  var neckMesh=capsuleMesh(0.34,1.3,coat,0,0.48,0);neckMesh.scale.z=0.82;neck.add(neckMesh);
  var mane=new THREE.Group();neck.add(mane);
  for(var mi=0;mi<6;mi++){
    var tuft=ellip(0.2,dark,0,0.98-mi*0.19,-0.3-mi*0.012,0.34,1.25,0.72);
    tuft.rotation.x=0.24;mane.add(tuft);
  }
  var head=new THREE.Group();head.position.set(0,1.08,0.08);head.rotation.x=-0.22;neck.add(head);
  head.add(ellip(0.34,coat,0,0,0.24,0.78,0.86,1.5));
  head.add(ellip(0.24,coatLight,0,-0.13,0.78,0.86,0.8,1.3));
  head.add(ellip(0.15,dark,0,0.34,-0.02,0.75,0.85,1.15));
  [-1,1].forEach(function(side){
    head.add(ellip(0.045,std({color:0x1c1410,roughness:.4}),side*0.235,0.13,0.44,0.65,1,1,true));
    head.add(ellip(0.04,dark,side*0.1,-0.18,1.05,1,0.8,0.6,true));
    var ear=capsuleMesh(0.075,0.34,coat,side*0.16,0.44,-0.06);
    ear.rotation.z=-side*0.22;ear.scale.z=0.62;head.add(ear);
    head.add(ellip(0.045,coatLight,side*0.16,0.44,0.0,0.55,1.15,0.35,true));
  });
  var bridle=ringMesh(0.21,0.028,std({color:0x4a3220,roughness:.9}),0,-0.1,0.8);
  bridle.scale.set(0.92,1,1);head.add(bridle);
  /* flowing tail on a pivot */
  var tail=new THREE.Group();tail.position.set(0,1.88,-1.42);tail.rotation.x=-0.32;g.add(tail);
  var tailMesh=capsuleMesh(0.13,1.3,dark,0,-0.58,0);tailMesh.scale.x=0.72;tail.add(tailMesh);
  tail.add(ellip(0.16,dark,0,-1.22,0,0.72,1.35,0.72));
  /* saddle over a blanket, girth strap around the barrel */
  g.add(ellip(0.62,std({color:0xc23a30,map:fabricTex,bumpMap:fabricTex,bumpScale:.03,roughness:.96}),0,2.06,-0.08,1.08,0.3,1.22));
  g.add(ellip(0.5,std({color:0x8a4632,map:leatherTex,bumpMap:leatherTex,bumpScale:.03,roughness:.88}),0,2.2,-0.08,1.02,0.44,1.28));
  g.add(ellip(0.13,std({color:0x5d2c1e,roughness:.88}),0,2.38,0.42,1,0.85,1));
  g.add(ellip(0.15,std({color:0x5d2c1e,roughness:.88}),0,2.4,-0.58,1.15,0.95,0.85));
  var girth=new THREE.Mesh(new THREE.TorusGeometry(0.65,0.045,8,24),
    std({color:0x4a3220,roughness:.9}));
  girth.position.set(0,1.56,-0.02);girth.scale.set(0.98,1.04,1);girth.castShadow=true;g.add(girth);
  /* articulated legs: upper, cannon and hoof */
  var legs=[];
  [[-0.36,0.92],[0.36,0.92],[-0.36,-0.92],[0.36,-0.92]].forEach(function(pp){
    var pivot=new THREE.Group();pivot.position.set(pp[0],1.42,pp[1]);
    pivot.add(ellip(0.21,coat,0,-0.08,0,0.9,1.3,1.05));
    pivot.add(capsuleMesh(0.155,0.8,coat,0,-0.36,0));
    var lower=new THREE.Group();lower.position.y=-0.68;pivot.add(lower);
    lower.add(ellip(0.125,coat,0,0,0,1,1,1,true));
    lower.add(capsuleMesh(0.105,0.72,coat,0,-0.33,0));
    lower.add(ellip(0.14,dark,0,-0.68,0.035,1,0.62,1.28));
    pivot.userData.lower=lower;
    g.add(pivot);legs.push(pivot);
  });
  g.position.set(x,groundH(x,z),z);scene.add(g);
  return {group:g,legs:legs,neck:neck,head:head,tail:tail,mane:mane,
    x:x,z:z,heading:rand(0,6.28),phase:0,speed:0,gait:"idle",grazeT:rand(2,6)};
}
var horse=makeHorse(20,74,0x7a4f2c);
var decoHorses=[makeHorse(98,44,0x4a3a30),makeHorse(92,40,0xb8a88e)];
decoHorses[0].group.rotation.y=1.2;decoHorses[1].group.rotation.y=-0.6;
var reinGeo=new THREE.BufferGeometry();
reinGeo.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(6*3),3));
var reins=new THREE.Line(reinGeo,new THREE.LineBasicMaterial({color:0x3a2a1a}));
reins.frustumCulled=false;reins.visible=false;scene.add(reins);
function updateReins(){
  if(player.mode!=="horse"){reins.visible=false;return}
  reins.visible=true;
  var fx=Math.sin(horse.heading),fz=Math.cos(horse.heading);
  var rx=Math.cos(horse.heading),rz=-Math.sin(horse.heading);
  var pos=reinGeo.attributes.position;
  [-0.34,0.34].forEach(function(side,i){
    var hx=player.x+fx*0.55+rx*side,hz=player.z+fz*0.55+rz*side;
    var bx=horse.x+fx*2.35+rx*side*0.7,bz=horse.z+fz*2.35+rz*side*0.7;
    var by=horse.group.position.y+2.45;
    pos.setXYZ(i*3,hx,player.y+1.05,hz);
    pos.setXYZ(i*3+1,(hx+bx)/2,Math.min(player.y+1.05,by)-0.32,(hz+bz)/2);
    pos.setXYZ(i*3+2,bx,by,bz);
  });
  pos.needsUpdate=true;
}
function animateHorse(h,dt,ridden){
  var sp=h.speed;
  h.gait=sp<0.6?"idle":(sp<5.5?"walk":(sp<11.5?"trot":"gallop"));
  var freq=h.gait==="gallop"?2.5:(h.gait==="trot"?3.4:2.1);
  h.phase+=dt*freq*(0.4+clamp(sp/9,0,1.5));
  var amp=clamp(sp/8,0,1.15);
  var ph=h.phase;
  if(h.gait==="gallop"){
    h.legs[0].rotation.x=Math.sin(ph)*1.0*amp;
    h.legs[1].rotation.x=Math.sin(ph+0.35)*1.0*amp;
    h.legs[2].rotation.x=Math.sin(ph+Math.PI)*1.0*amp;
    h.legs[3].rotation.x=Math.sin(ph+Math.PI+0.35)*1.0*amp;
    h.group.rotation.x=Math.sin(ph+0.7)*0.075*amp;
  }else if(h.gait==="trot"){
    h.legs[0].rotation.x=Math.sin(ph)*0.8*amp;
    h.legs[3].rotation.x=Math.sin(ph)*0.8*amp;
    h.legs[1].rotation.x=-Math.sin(ph)*0.8*amp;
    h.legs[2].rotation.x=-Math.sin(ph)*0.8*amp;
    h.group.rotation.x=0;
  }else if(h.gait==="walk"){
    h.legs[0].rotation.x=Math.sin(ph)*0.55*amp;
    h.legs[3].rotation.x=Math.sin(ph+Math.PI*0.5)*0.55*amp;
    h.legs[1].rotation.x=Math.sin(ph+Math.PI)*0.55*amp;
    h.legs[2].rotation.x=Math.sin(ph+Math.PI*1.5)*0.55*amp;
    h.group.rotation.x=0;
  }else{
    h.legs.forEach(function(l){l.rotation.x*=0.85});
    h.group.rotation.x=0;
  }
  var bob=h.gait==="gallop"?Math.abs(Math.sin(ph))*0.17:
    (h.gait==="trot"?Math.abs(Math.sin(ph))*0.09:Math.abs(Math.sin(ph*2))*0.035);
  h.group.position.y=groundH(h.x,h.z)+bob*amp;
  h.grazeT-=dt;
  if(h.grazeT<-4)h.grazeT=rand(3,8);
  var grazing=!ridden&&h.gait==="idle"&&h.grazeT<0;
  var headPitch=grazing?0.95:(h.gait==="gallop"?Math.sin(ph+1.2)*0.16:
    (h.gait==="walk"?Math.sin(ph*2)*0.07:Math.sin(ph)*0.05));
  h.neck.rotation.x=lerp(h.neck.rotation.x,0.62+headPitch,clamp(dt*4,0,1));
  h.head.rotation.x=lerp(h.head.rotation.x,-0.22+headPitch*0.65,clamp(dt*4,0,1));
  h.tail.rotation.z=Math.sin(elapsed*2.3+h.phase)*0.42;
  h.tail.rotation.x=-0.32-clamp(sp/16,0,1)*0.6;
  h.mane.rotation.z=Math.sin(elapsed*3.1+h.phase)*0.08*(0.4+amp);
  h.legs.forEach(function(leg,i){
    var hind=i>1;
    var bend=0.04+clamp(-leg.rotation.x,0,1.1)*(hind?0.55:0.8)
      +(h.gait==="gallop"?Math.max(0,Math.cos(h.phase+(hind?Math.PI:0)))*0.5*amp:0);
    leg.userData.lower.rotation.x=lerp(leg.userData.lower.rotation.x,bend,clamp(dt*14,0,1));
  });
}
/* animals */
function makeAnimal(kind){
  var conf={
    wolf:{body:0x6a6f78,belly:0x9aa0a8,s:1,hp:42,speed:6.4,dmg:9,name:"lobo"},
    boar:{body:0x5d4630,belly:0x7a5c40,s:0.92,hp:58,speed:5.2,dmg:12,name:"javali"},
    bear:{body:0x5a4030,belly:0x7a5c46,s:1.55,hp:150,speed:4.6,dmg:20,name:"urso"},
    deer:{body:0xa87a52,belly:0xd8c0a0,s:1.05,hp:34,speed:7.4,dmg:0,name:"cervo"},
    sheep:{body:0xf0ead8,belly:0xd8d0bc,s:0.78,hp:24,speed:3.4,dmg:0,name:"ovelha"},
    chicken:{body:0xf4f0e6,belly:0xe0d8c4,s:0.34,hp:8,speed:2.6,dmg:0,name:"galinha"}
  }[kind];
  var g=new THREE.Group(),coat=std({color:conf.body,map:furTex,bumpMap:furTex,bumpScale:.045,roughness:.95}),
    belly=std({color:conf.belly,map:furTex,bumpMap:furTex,bumpScale:.04,roughness:.95}),
    darkM=std({color:0x241c16,roughness:.5});
  var bulk=kind==="bear"?1.22:(kind==="boar"?1.12:(kind==="wolf"?0.88:1));
  var bodyY=kind==="chicken"?1.02:0.97;
  /* rounded body, chest, rump and belly */
  g.add(ellip(0.85,coat,0,bodyY,0,0.74*bulk,0.74,1.28));
  g.add(ellip(0.55,coat,0,bodyY-0.04,0.68,0.86*bulk,0.95,0.95));
  g.add(ellip(0.57,coat,0,bodyY+0.03,-0.66,0.9*bulk,0.98,0.95));
  g.add(ellip(0.68,belly,0,bodyY-0.3,-0.02,0.72*bulk,0.66,1.3));
  if(kind==="sheep")for(var i=0;i<9;i++)
    g.add(ellip(0.4,coat,rand(-0.42,0.42),rand(1.02,1.42),rand(-0.72,0.72),1,0.92,1));
  if(kind==="boar")for(var bI=0;bI<5;bI++)
    g.add(ellip(0.16,coat,0,1.62-bI*0.05,0.55-bI*0.3,0.42,1.15,0.9));
  if(kind==="chicken")[-1,1].forEach(function(side){
    var wing=ellip(0.42,belly,side*0.58,1.02,-0.08,0.34,0.85,1.35);
    wing.rotation.z=side*0.22;g.add(wing);
  });
  /* neck and head with muzzle, eyes and ears */
  var neck=new THREE.Group();
  neck.position.set(0,kind==="deer"?1.32:(kind==="chicken"?1.28:1.14),
    kind==="chicken"?0.72:0.86);
  neck.rotation.x=kind==="deer"?0.5:(kind==="chicken"?0.25:0.35);g.add(neck);
  var neckMesh=capsuleMesh(kind==="bear"?0.4:0.3,kind==="deer"?0.95:0.66,coat,0,0.24,0);
  neckMesh.scale.z=0.85;neck.add(neckMesh);
  var headG=new THREE.Group();
  headG.position.set(0,kind==="deer"?0.72:(kind==="chicken"?0.5:0.48),0.1);
  headG.rotation.x=kind==="deer"?-0.42:-0.28;neck.add(headG);
  var headR=kind==="chicken"?0.34:(kind==="bear"?0.46:0.4);
  headG.add(ellip(headR,coat,0,0,0.1,0.86,0.88,1.05));
  if(kind==="sheep")for(var sI=0;sI<4;sI++)
    headG.add(ellip(0.2,coat,rand(-0.2,0.2),0.34,rand(-0.12,0.14)));
  var muzzleLen=kind==="wolf"?1.55:(kind==="bear"?1.05:(kind==="deer"?1.35:1.15));
  if(kind!=="chicken"){
    headG.add(ellip(0.26,belly,0,-0.14,0.48,0.82,0.74,muzzleLen));
    headG.add(ellip(0.1,darkM,0,-0.08,0.48+0.26*muzzleLen,1.05,0.8,0.7,true));
    if(kind==="boar"){
      var snout=cyl(0.2,0.22,0.16,std({color:0x9a7460,roughness:.85}),0,-0.13,0.72,14);
      snout.rotation.x=Math.PI/2;headG.add(snout);
    }
  }
  [-1,1].forEach(function(side){
    headG.add(ellip(0.042,darkM,side*headR*0.62,0.1,0.34,0.65,1,1,true));
    if(kind==="wolf"||kind==="deer"){
      var ear=capsuleMesh(0.09,0.36,coat,side*0.24,0.44,-0.06);
      ear.rotation.z=-side*0.28;ear.scale.z=0.55;headG.add(ear);
      headG.add(ellip(0.05,belly,side*0.24,0.44,0.0,0.6,1.2,0.35,true));
    }else if(kind==="bear"||kind==="boar"||kind==="sheep"){
      headG.add(ellip(0.13,coat,side*0.3,0.36,-0.04,0.85,1,0.55));
      headG.add(ellip(0.07,belly,side*0.3,0.36,0.03,0.7,0.9,0.35,true));
    }
    if(kind==="boar"){
      var tusk=capsuleMesh(0.045,0.36,MAT.white,side*0.24,-0.22,0.6);
      tusk.rotation.x=-0.75;tusk.rotation.z=side*0.25;headG.add(tusk);
    }
    if(kind==="deer"){
      var antMat=std({color:0xd4bc96,map:woodTex,bumpMap:woodTex,bumpScale:.03,roughness:.9});
      var ant=capsuleMesh(0.04,0.9,antMat,side*0.3,0.82,-0.14);
      ant.rotation.z=-side*0.48;ant.rotation.x=0.22;headG.add(ant);
      var ant2=capsuleMesh(0.032,0.55,antMat,side*0.52,1.02,0.02);
      ant2.rotation.z=-side*1.05;headG.add(ant2);
      var ant3=capsuleMesh(0.028,0.42,antMat,side*0.42,0.72,0.12);
      ant3.rotation.x=-0.8;ant3.rotation.z=-side*0.4;headG.add(ant3);
    }
  });
  if(kind==="chicken"){
    var beak=cone(0.14,0.4,std({color:0xe8a33d,roughness:.8}),0,-0.04,0.52,10);
    beak.rotation.x=Math.PI/2;headG.add(beak);
    headG.add(ellip(0.15,std({color:0xd93b3b,roughness:.8}),0,0.36,0.08,0.5,1.05,1.15));
    headG.add(ellip(0.1,std({color:0xd93b3b,roughness:.8}),0,-0.3,0.3,0.55,1.15,0.8));
  }
  /* tail on a pivot: bushy for wolf, tufted for deer, feathers for chicken */
  var tail=new THREE.Group();tail.position.set(0,bodyY+0.28,-1.02);
  tail.rotation.x=kind==="chicken"?-2.25:(kind==="deer"?-1.15:-0.6);g.add(tail);
  if(kind==="chicken"){
    [-0.32,0,0.32].forEach(function(off){
      var feather=ellip(0.17,coat,off*0.7,-0.42,0,0.5,1.9,0.85);
      feather.rotation.z=off;tail.add(feather);
    });
  }else{
    var tailMesh=capsuleMesh(kind==="wolf"?0.15:0.1,kind==="wolf"?0.95:0.62,coat,0,-0.34,0);
    tailMesh.scale.x=0.78;tail.add(tailMesh);
    tail.add(ellip(kind==="deer"?0.14:0.12,kind==="deer"?MAT.white:coat,0,-0.68,0,0.8,1.25,0.8));
  }
  /* articulated legs with paws or hooves */
  var legs=[],legMat=kind==="sheep"?std({color:0x4a4038,roughness:.95}):
    (kind==="chicken"?std({color:0xe8a33d,roughness:.85}):coat);
  [[-0.34,0.6],[0.34,0.6],[-0.34,-0.6],[0.34,-0.6]].forEach(function(pp){
    var pivot=new THREE.Group();pivot.position.set(pp[0]*bulk,0.84,pp[1]);
    pivot.add(ellip(kind==="chicken"?0.13:0.19,legMat,0,-0.1,0,0.9,1.35,1.05));
    pivot.add(capsuleMesh(kind==="chicken"?0.06:0.13,0.52,legMat,0,-0.28,0));
    var lower=new THREE.Group();lower.position.y=-0.46;pivot.add(lower);
    lower.add(capsuleMesh(kind==="chicken"?0.045:0.095,0.44,legMat,0,-0.2,0));
    if(kind==="chicken"){
      [-0.5,0,0.5].forEach(function(off){
        var toe=capsuleMesh(0.032,0.3,legMat,off*0.22,-0.42,0.14);
        toe.rotation.x=Math.PI/2;toe.rotation.y=off;lower.add(toe);
      });
    }else{
      lower.add(ellip(0.125,kind==="deer"||kind==="sheep"?darkM:legMat,
        0,-0.4,0.05,0.95,0.62,1.35));
    }
    pivot.userData.lower=lower;
    g.add(pivot);legs.push(pivot);
  });
  g.scale.set(conf.s,conf.s,conf.s);
  return {group:g,legs:legs,head:headG,neck:neck,tail:tail,conf:conf};
}
function spawnAnimal(kind,x,z,hostile){
  var rig=makeAnimal(kind);
  rig.group.position.set(x,groundH(x,z),z);scene.add(rig.group);
  var e={kind:kind,rig:rig,x:x,z:z,homeX:x,homeZ:z,heading:rand(0,6.28),
    hp:rig.conf.hp,maxHp:rig.conf.hp,speed:0,phase:rand(0,6),
    hostile:!!hostile,state:"idle",stateT:rand(1,3),atkCd:0,flash:0,dead:false,respawnT:0,
    name:rig.conf.name,dmg:rig.conf.dmg,maxSpeed:rig.conf.speed};
  enemies.push(e);return e;
}
function spawnFighter(x,z,name,shirt,armor,skill){
  var rig=makeHuman({shirt:shirt,pants:0x3a3a42,hair:0x2a2018,hat:armor?"helmet":null,armor:armor,beard:Math.random()<0.5,scale:1.04});
  rig.group.position.set(x,groundH(x,z),z);scene.add(rig.group);
  var sw=makeSword();sw.position.set(0,-0.44,0.06);sw.rotation.x=Math.PI/2.4;rig.handR.add(sw);
  var sh=makeShield(shirt);sh.position.set(-0.14,-0.42,0.2);sh.rotation.y=-0.5;rig.handL.add(sh);
  var label=nameSprite(name,"#ffb0a0");label.position.y=2.68;rig.group.add(label);
  var e={kind:"fighter",rig:rig,x:x,z:z,homeX:x,homeZ:z,heading:rand(0,6.28),
    hp:70+skill*26,maxHp:70+skill*26,speed:0,phase:rand(0,6),hostile:true,
    state:"idle",stateT:rand(1,2),atkCd:0,flash:0,dead:false,respawnT:0,
    name:name,dmg:9+skill*3.5,maxSpeed:4.6+skill*0.5,attackT:0,arena:false,skill:skill};
  enemies.push(e);return e;
}
/* wildlife & dangers */
[[-52,-70],[-70,-105],[-38,-120],[150,95],[132,140],[-105,40]].forEach(function(p){spawnAnimal("wolf",p[0],p[1],true)});
[[36,128],[58,108],[-30,168],[118,150],[-96,84],[64,-34]].forEach(function(p){spawnAnimal("boar",p[0],p[1],true)});
spawnAnimal("bear",-18,-168,true);
spawnAnimal("bear",196,-96,true);
[[24,118],[-44,138],[84,128],[130,60],[-70,-40]].forEach(function(p){spawnAnimal("deer",p[0],p[1],false)});
[[100,40],[104,44],[96,46],[112,42]].forEach(function(p){spawnAnimal("sheep",p[0],p[1],false)});
[[84,60],[90,64],[80,66]].forEach(function(p){spawnAnimal("chicken",p[0],p[1],false)});
spawnFighter(-44,18,"Bandido Ruy",0x5a3a3a,false,0);
spawnFighter(-50,10,"Bandido Léo",0x3a4a3a,false,0);
spawnFighter(56,-16,"Assaltante Vera",0x4a3a5a,false,1);
/* hp bars for enemies */
enemies.forEach(function(e){
  var bg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x1a1410,transparent:true,opacity:.75,depthWrite:false}));
  bg.scale.set(1.7,0.24,1);bg.position.y=e.kind==="fighter"?2.48:2.1*(e.rig.conf?e.rig.conf.s:1);
  var fg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x79b657,transparent:true,opacity:.95,depthWrite:false}));
  fg.scale.set(1.6,0.16,1);fg.position.y=bg.position.y;fg.position.z=0.01;
  bg.visible=fg.visible=false;
  e.rig.group.add(bg);e.rig.group.add(fg);e.hpBg=bg;e.hpFg=fg;
});
/* ============ NPCs ============ */
function spawnNPC(name,role,x,z,opts,lines){
  var rig=makeHuman(opts);
  rig.group.position.set(x,groundH(x,z),z);scene.add(rig.group);
  var label=nameSprite(name+" · "+role);label.position.y=2.66;rig.group.add(label);
  var npc={name:name,role:role,rig:rig,x:x,z:z,homeX:x,homeZ:z,heading:rand(0,6.28),
    tx:x,tz:z,stateT:rand(2,6),speed:0,lines:lines,lineIdx:0,wanderR:opts.wanderR||9};
  npcs.push(npc);
  addInteract(x,z,3.4,"<b>E</b> falar com "+name,function(){talkNPC(npc)}).npc=npc;
  return npc;
}
var marina=spawnNPC("Marina","mercadora",-6,42,{shirt:0xb85a7a,pants:0x6a4a5a,hair:0x5a3320,skirt:0x8a4a6a,wanderR:5},
  ["Frutas frescas, ervas e o melhor preço do vale!","O coliseu lota no fim de semana. Já pensou em lutar lá?","Se for pescar no lago, leva paciência e volta com peixe pra mim."]);
var rafael=spawnNPC("Rafael","ferreiro",13,21,{shirt:0x5a4a42,pants:0x3a3230,hair:0x201812,beard:true,apron:true,wanderR:4},
  ["Espada cega não corta nem pão. Traz moedas e pedras que eu reforço a tua.","Pedra boa tu acha batendo nas rochas por aí.","O castelo encomendou vinte ferraduras. Vinte!"]);
var tomas=spawnNPC("Tomás","fazendeiro",92,62,{shirt:0x7a8a3d,pants:0x5b4636,hair:0x6a5a42,hat:"straw",wanderR:14},
  ["A colheita tá bonita esse ano, graças à chuva na hora certa.","Javali anda fuçando minha cerca. Se vir um, espanta ele pra mim.","O moinho range, mas nunca para. Igual a mim."]);
var lia=spawnNPC("Lia","pescadora",-142,30,{shirt:0x2f8a9e,pants:0x3a4a52,hair:0x201812,hat:"cap",wanderR:7},
  ["O oceano tá calmo hoje. Bom dia pra velejar até as ilhas.","Peixe bom é peixe fresco: fisgou, cozinhou na fogueira.","Cuidado com as pedras perto do farol."]);
var padre=spawnNPC("Seu Jorge","prefeito",3,70,{shirt:0x3d4a6b,pants:0x2e2e38,hair:0xb8b0a0,beard:true,wanderR:8},
  ["Bem-vindo à Vila do Vale! O mapa (M) mostra tudo: castelo, porto, coliseu...","Quem vence o torneio do coliseu leva 100 moedas e a fama.","Dizem que tem um baú antigo na ilha do farol velho."]);
var beto=spawnNPC("Beto","treinador do coliseu",-78,102,{shirt:0xb8322a,pants:0x3a3230,hair:0x181210,beard:true,wanderR:6},
  ["Quer lutar no coliseu? Fala comigo e entra na arena. Três lutadores, um campeão.","Espada, lança ou arco: na arena, quem cansa primeiro perde.","A torcida adora um bom combate. Não decepciona!"]);
var ana=spawnNPC("Ana","camponesa",-14,58,{shirt:0xe8a33d,pants:0x7a5a3d,hair:0x7a4a28,skirt:0xa86a3d,wanderR:12},
  ["Colhi maçãs hoje cedo. Bate nos arbustos com frutinhas que tu acha também.","À noite as lamparinas da vila acendem. Fica tão bonito...","Meu irmão foi pro castelo virar guarda."]);
var guardNPC=spawnNPC("Capitão Rui","guarda do castelo",132,-24,{shirt:0x2f6fd0,pants:0x3a3a42,hair:0x33241a,hat:"helmet",armor:true,wanderR:7},
  ["O castelo protege o vale inteiro. Daqui dá pra ver até o oceano.","Bandidos têm atacado as estradas. Fica de olho, viajante.","A vista da cachoeira lá do norte vale a viagem."]);
spawnNPC("Dona Rosa","padeira",16,48,{shirt:0xf2e3c8,pants:0x8a6a52,hair:0x9a8a7a,apron:true,skirt:0xb08a6a,wanderR:6},
  ["Pão quentinho todo dia! Comer bem mantém a fome longe.","Se a fome apertar, come uma fruta ou cozinha um peixe."]);
spawnNPC("Pedro","lenhador",-34,74,{shirt:0x6b4a2c,pants:0x4a3a28,hair:0x2a1c12,beard:true,wanderR:12},
  ["Madeira boa é bater no tronco das árvores. Cinco toras e tu monta um acampamento.","A floresta do norte tem lobo. Leva a espada."]);
