/* ============================================================
   Vale do Coliseu — 02-world.js
   Mundo: terreno, água, estradas, praça e fonte; construções
   (casas, barracas, lamparinas, forja, fazenda, moinho,
   castelo, coliseu, porto, farol, barcos, pontes, cachoeira,
   baú, carroças); natureza instanciada (árvores com galhos e
   copa volumétrica, pedras, grama, flores, arbustos, nuvens,
   neblina, vaga-lumes, pássaros) e fogueiras.
   No repositório GitHub: js/02-world.js
   ============================================================ */
"use strict";
/* ============ Terrain ============ */
(function buildTerrain(){
  var SIZE=680,SEG=IS_TOUCH?112:138;
  var geo=new THREE.PlaneGeometry(SIZE,SIZE,SEG,SEG);
  geo.rotateX(-Math.PI/2);
  var pos=geo.attributes.position,colors=[];
  /* vertex colors multiply the grass texture, so keep them bright:
     dark vertex tint x dark diffuse = black-looking ground */
  var cGrass=new THREE.Color(0xa9cf7e),cGrass2=new THREE.Color(0x8fbc5e),cForest=new THREE.Color(0x67964c),
      cSand=new THREE.Color(0xf0dcab),cRock=new THREE.Color(0xa8a49a),cSnow=new THREE.Color(0xf2f5f8),
      cBed=new THREE.Color(0xb3a075),cField=new THREE.Color(0xc2cc72),tmp=new THREE.Color();
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i),z=pos.getZ(i),h=terrainH(x,z);
    pos.setY(i,h);
    var n=hash(Math.floor(x/7),Math.floor(z/7));
    tmp.copy(cGrass).lerp(cGrass2,n);
    if(dist2(x,z,-60,-90)<4900||dist2(x,z,150,120)<3600)tmp.lerp(cForest,0.55);
    if(dist2(x,z,95,68)<1600)tmp.lerp(cField,0.4);
    var slope=Math.abs(terrainH(x+3,z)-h)+Math.abs(terrainH(x,z+3)-h);
    if(h<1.15)tmp.lerp(cSand,smooth(1.15,0.55,h));
    if(h<0.1)tmp.lerp(cBed,smooth(0.1,-2,h));
    if(slope>1.5)tmp.lerp(cRock,smooth(1.5,3.4,slope));
    if(h>17)tmp.lerp(cRock,smooth(17,21,h)*0.7);
    if(h>23)tmp.lerp(cSnow,smooth(23,27,h));
    if(riverDist(x,z)<7)tmp.lerp(cSand,0.45);
    colors.push(tmp.r,tmp.g,tmp.b);
  }
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  var ground=new THREE.Mesh(geo,std({map:grassTex,vertexColors:true,roughness:1}));
  ground.receiveShadow=true;ground.name="terrain";
  scene.add(ground);window.__terrain=ground;
  /* ocean + lake */
  var ocean=new THREE.Mesh(new THREE.PlaneGeometry(900,900),MAT.water);
  ocean.rotation.x=-Math.PI/2;ocean.position.y=0.35;ocean.receiveShadow=true;scene.add(ocean);
  var lake=new THREE.Mesh(new THREE.CircleGeometry(1,40),MAT.water.clone());
  lake.material.map=waterTex.clone();lake.material.map.repeat.set(7,7);lake.material.map.needsUpdate=true;
  lake.rotation.x=-Math.PI/2;lake.scale.set(LAKE.rx,LAKE.rz,1);
  lake.position.set(LAKE.x,1.02,LAKE.z);lake.receiveShadow=true;scene.add(lake);
  window.__lake=lake;
})();
/* river ribbon */
function ribbon(points,width,yOff,mat,uvScale){
  var pts=[];
  for(var i=0;i<points.length-1;i++){
    var a=points[i],b=points[i+1],len=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(2,Math.ceil(len/4));
    for(var s=0;s<steps;s++)pts.push([lerp(a[0],b[0],s/steps),lerp(a[1],b[1],s/steps)]);
  }
  pts.push(points[points.length-1]);
  var verts=[],uvs=[],idx=[],distAcc=0;
  for(var j=0;j<pts.length;j++){
    var p=pts[j],q=pts[Math.min(j+1,pts.length-1)],pr=pts[Math.max(j-1,0)];
    var dx=q[0]-pr[0],dz=q[1]-pr[1],dl=Math.hypot(dx,dz)||1;dx/=dl;dz/=dl;
    if(j>0)distAcc+=Math.hypot(p[0]-pts[j-1][0],p[1]-pts[j-1][1]);
    var nx=-dz,nz=dx,hw=width/2;
    var x1=p[0]+nx*hw,z1=p[1]+nz*hw,x2=p[0]-nx*hw,z2=p[1]-nz*hw;
    verts.push(x1,terrainH(x1,z1)+yOff,z1,x2,terrainH(x2,z2)+yOff,z2);
    uvs.push(0,distAcc/(uvScale||8),1,distAcc/(uvScale||8));
    if(j>0){var b0=(j-1)*2;idx.push(b0,b0+1,b0+2,b0+1,b0+3,b0+2)}
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  var m=new THREE.Mesh(geo,mat);m.receiveShadow=true;scene.add(m);return m;
}
ribbon(RIVER,8.5,0.55,MAT.water,7);
var ROADS=[
  [[0,45],[-35,82],[-62,108],[-76,120]],
  [[0,45],[42,55],[78,62],[95,66]],
  [[0,45],[24,2],[40,-28],[48,-44],[80,-48],[112,-48],[128,-48]],
  [[0,45],[-40,20],[-75,-8],[-108,6],[-132,20],[-144,25]],
  [[0,45],[18,8],[30,-30],[44,-72],[52,-96]],
  [[0,45],[8,95],[22,150],[30,205]],
  [[95,66],[120,105],[140,150]]
];
ROADS.forEach(function(r){ribbon(r,5.4,0.09,MAT.dirt,6)});
/* animated foam where the ocean meets the sand, and around the lake shore */
(function(){
  var coast=[];
  for(var z=-262;z<=262;z+=16){
    var found=null;
    for(var x=-196;x<=-118;x+=2){
      if(terrainH(x,z)>0.42){found=x;break}
    }
    if(found!==null)coast.push([found-1.5,z]);
  }
  if(coast.length>4){
    var foamMat=new THREE.MeshBasicMaterial({map:foamTex,transparent:true,opacity:.5,depthWrite:false});
    window.__foamCoast=ribbon(coast,4.2,0.34,foamMat,5);
    window.__foamCoast.renderOrder=2;
  }
  var ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.045,6,64),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.32,depthWrite:false}));
  ring.rotation.x=Math.PI/2;ring.scale.set(LAKE.rx-0.8,LAKE.rz-0.8,1);
  ring.position.set(LAKE.x,1.07,LAKE.z);ring.renderOrder=2;scene.add(ring);
  window.__lakeFoam=ring;
})();
/* plaza */
(function(){
  var plazaMat=MAT.stone.clone();
  plazaMat.map=stoneTex.clone();plazaMat.map.repeat.set(7,7);plazaMat.map.needsUpdate=true;
  plazaMat.bumpMap=plazaMat.map;
  var plaza=new THREE.Mesh(new THREE.CircleGeometry(15,28),plazaMat);
  plaza.rotation.x=-Math.PI/2;plaza.position.set(0,terrainH(0,45)+0.1,45);plaza.receiveShadow=true;scene.add(plaza);window.__plazaMat=plaza.material;
  /* fountain */
  var g=new THREE.Group(),gy=terrainH(0,45);
  g.add(cyl(3.4,3.8,1.1,MAT.stone,0,0.55,0,18));
  var fw=new THREE.Mesh(new THREE.CircleGeometry(3.1,22),MAT.water);
  fw.rotation.x=-Math.PI/2;fw.position.y=1.05;g.add(fw);
  g.add(cyl(0.35,0.5,2.6,MAT.stone,0,1.8,0,10));
  g.add(cyl(1.5,1.1,0.45,MAT.stone,0,3.1,0,14));
  var jet=cyl(0.09,0.16,1.7,new THREE.MeshPhongMaterial({color:0xbfe6ff,transparent:true,opacity:.75}),0,4.1,0,8);
  jet.castShadow=false;g.add(jet);g.userData.jet=jet;
  g.position.set(0,gy,45);scene.add(g);window.__fountain=g;
  addCollider(0,45,4.1);
})();
/* ============ Buildings ============ */
function roofPrism(w,h,d,mat){
  var shape=new THREE.Shape();
  shape.moveTo(-w/2,0);shape.lineTo(w/2,0);shape.lineTo(0,h);shape.closePath();
  var geo=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false});
  geo.translate(0,0,-d/2);
  var uv=geo.attributes.uv;
  for(var i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*0.35,uv.getY(i)*0.35);
  var m=new THREE.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;return m;
}
var windowMats=[];
var housePlaceholders=[],stallPlaceholders=[],lampPlaceholders=[],cartPlaceholders=[],fenceGroups=[];
function house(x,z,ry,w,d,h,roofMat,wallMat){
  var g=new THREE.Group(),gy=terrainH(x,z);
  var roofH=Math.max(2.2,w*0.42);
  /* stone foundation and plastered walls with timber framing */
  g.add(box(w+0.5,0.7,d+0.5,MAT.stone,0,0.3,0));
  g.add(box(w,h,d,wallMat||MAT.plaster,0,h/2+0.35,0));
  [[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2]].forEach(function(c){
    g.add(box(0.34,h,0.34,MAT.darkWood,c[0],h/2+0.35,c[1]));
  });
  g.add(box(w+0.24,0.34,0.24,MAT.darkWood,0,h+0.18,d/2+0.04));
  g.add(box(w+0.24,0.3,0.24,MAT.darkWood,0,0.78,d/2+0.04));
  var roof=roofPrism(w+1.7,roofH,d+1.7,roofMat);
  roof.position.y=h+0.3;g.add(roof);
  var ridge=cyl(0.17,0.17,d+1.85,MAT.darkWood,0,h+0.3+roofH+0.02,0,9);
  ridge.rotation.x=Math.PI/2;g.add(ridge);
  /* plank door with arched frame, iron handle and stone step */
  var doorFrame=box(1.55,2.62,0.14,MAT.darkWood,0,1.62,d/2+0.05);g.add(doorFrame);
  g.add(box(1.22,2.34,0.18,std({color:0x6b4a2c,map:woodTex,roughness:.92}),0,1.52,d/2+0.1));
  [-0.4,0,0.4].forEach(function(px){
    g.add(box(0.07,2.3,0.05,MAT.darkWood,px,1.52,d/2+0.2));
  });
  var arch=new THREE.Mesh(new THREE.TorusGeometry(0.78,0.13,8,18,Math.PI),MAT.darkWood);
  arch.position.set(0,2.9,d/2+0.08);arch.castShadow=true;g.add(arch);
  var knob=ellip(0.09,MAT.iron,0.42,1.5,d/2+0.26,1,1,0.7,true);g.add(knob);
  g.add(box(2.0,0.28,0.95,MAT.stone,0,0.2,d/2+0.55));
  /* framed windows: glass, mullions, shutters, sill and flower box */
  var wm=MAT.windowGlow.clone();windowMats.push(wm);
  function windowUnit(wx,wy,wz,side){
    var u=new THREE.Group();u.position.set(wx,wy,wz);u.rotation.y=side||0;
    u.add(box(1.3,1.42,0.13,MAT.darkWood,0,0,0));
    u.add(box(1.06,1.18,0.16,wm,0,0,0.02));
    u.add(box(0.08,1.18,0.05,MAT.darkWood,0,0,0.12));
    u.add(box(1.06,0.08,0.05,MAT.darkWood,0,0,0.12));
    [-1,1].forEach(function(sd){
      var shutter=box(0.52,1.34,0.07,std({color:0x4a6b4f,map:woodTex,roughness:.92}),
        sd*0.94,0,0.03);
      shutter.rotation.y=-sd*0.16;u.add(shutter);
    });
    u.add(box(1.5,0.14,0.34,MAT.stone,0,-0.8,0.1));
    u.add(box(1.25,0.26,0.3,MAT.darkWood,0,-0.62,0.18));
    for(var f=0;f<4;f++){
      var fl=ellip(0.11,std({color:choice([0xd95f6b,0xe8a33d,0xf2e3c8]),roughness:.8}),
        -0.45+f*0.3,-0.42,0.2,1,0.85,1,true);
      u.add(fl);
    }
    g.add(u);
  }
  [-w/4-0.5,w/4+0.5].forEach(function(wx){
    if(Math.abs(wx)>1.35)windowUnit(wx,h*0.62+0.35,d/2+0.06,0);
  });
  windowUnit(w/2+0.06,h*0.62+0.35,0,Math.PI/2);
  windowUnit(-w/2-0.06,h*0.62+0.35,-d*0.18,-Math.PI/2);
  /* stone chimney with cap and clay pot */
  var chimY=h+0.3+roofH*0.62;
  g.add(box(0.85,2.3,0.85,MAT.stone,w*0.28,chimY,0));
  g.add(box(1.1,0.24,1.1,MAT.stone,w*0.28,chimY+1.22,0));
  g.add(cyl(0.3,0.38,0.62,std({color:0xa85f3d,roughness:.9}),w*0.28,chimY+1.62,0,12));
  g.position.set(x,gy-0.15,z);g.rotation.y=ry;scene.add(g);
  addCollider(x,z,Math.max(w,d)*0.58);
  housePlaceholders.push({group:g,x:x,z:z,ry:ry,w:w,d:d,h:h,roofH:roofH,roofMat:roofMat,wallMat:wallMat,windowMat:wm});
  return g;
}
function stall(x,z,ry,color){
  var g=new THREE.Group(),gy=terrainH(x,z);
  g.add(box(3.6,1.05,1.7,MAT.wood,0,0.55,0));
  g.add(box(3.75,0.16,1.85,MAT.darkWood,0,1.12,0));
  [-1.2,0,1.2].forEach(function(px){g.add(box(0.14,0.95,0.06,MAT.darkWood,px,0.55,0.87))});
  [[-1.7,-0.75],[1.7,-0.75],[-1.7,0.75],[1.7,0.75]].forEach(function(p){
    g.add(cyl(0.09,0.09,2.7,MAT.darkWood,p[0],1.35,p[1],7));
  });
  var awnMat=std({color:color,map:canvasTex,bumpMap:canvasTex,bumpScale:.02,roughness:.9});
  for(var i=0;i<4;i++){
    var stripe=box(1.02,0.08,2.5,i%2?std({color:0xf4ead2,map:canvasTex,roughness:.92}):awnMat,-1.53+i*1.02,2.78,0);
    stripe.rotation.x=0.16;g.add(stripe);
  }
  /* goods */
  for(var j=0;j<4;j++){
    var gm=std({color:choice([0xd93b3b,0xe8a33d,0x79b657,0xf2d06b,0x9c5aa8]),roughness:.7});
    g.add(sph(0.24,gm,rand(-1.5,1.5),1.28,rand(-0.55,0.55)));
  }
  var crate=makeCrate(0.92);crate.position.set(-2.4,0.46,0.4);crate.rotation.y=0.4;g.add(crate);
  var barrel=makeBarrel(0.46,1.0);barrel.position.set(2.4,0.5,0.3);g.add(barrel);
  [-1.15,1.15].forEach(function(bx){
    var basket=cyl(0.52,0.4,0.55,std({color:0xb08c52,map:woodTex,roughness:1}),bx,1.32,0.42,12);
    g.add(basket);
    for(var bi=0;bi<3;bi++)g.add(ellip(0.17,std({color:choice([0xd93b3b,0xe8a33d,0xf2d06b]),roughness:.65}),
      bx+rand(-0.25,0.25),1.66,0.42+rand(-0.2,0.2),1,0.92,1,true));
  });
  g.position.set(x,gy,z);g.rotation.y=ry;scene.add(g);
  addCollider(x,z,2.1);stallPlaceholders.push({group:g,x:x,z:z,ry:ry,color:color});return g;
}
function lamp(x,z){
  var g=new THREE.Group(),gy=terrainH(x,z);
  var ironM=std({color:0x403a34,map:metalTex,bumpMap:metalTex,bumpScale:.02,roughness:.55,metalness:.55});
  g.add(cyl(0.34,0.46,0.5,MAT.stone,0,0.25,0,12));
  g.add(cyl(0.07,0.11,3.5,ironM,0,2.0,0,9));
  g.add(ellip(0.13,ironM,0,1.15,0,1,1.5,1,true));
  var glass=cyl(0.3,0.36,0.72,std({color:0xffe2a0,emissive:0x000000,roughness:.35,transparent:true,opacity:.92}),0,3.95,0,8);
  glass.castShadow=false;g.add(glass);
  var bulb=ellip(0.17,std({color:0xffe9b8,emissive:0x000000,roughness:.4}),0,3.95,0,1,1.35,1,true);
  bulb.castShadow=false;g.add(bulb);
  [3.56,4.34].forEach(function(ry){
    var ring=ringMesh(0.37,0.045,ironM,0,ry,0);g.add(ring);
  });
  for(var i=0;i<4;i++){
    var a=i*Math.PI/2+Math.PI/4;
    g.add(cyl(0.03,0.03,0.8,ironM,Math.cos(a)*0.34,3.95,Math.sin(a)*0.34,6));
  }
  g.add(cone(0.58,0.55,ironM,0,4.62,0,10));
  g.add(ellip(0.09,ironM,0,4.98,0,1,1.3,1,true));
  window.__lampCount=(window.__lampCount||0)+1;
  var light;
  if(window.__lampCount<=2){light=new THREE.PointLight(0xffc978,0,17,1.6);light.position.y=3.95;g.add(light)}
  else light={intensity:0};
  g.position.set(x,gy,z);scene.add(g);
  lampPlaceholders.push({group:g,x:x,z:z,bulb:bulb,glass:glass});
  (window.__lamps=window.__lamps||[]).push({bulb:bulb,light:light});
  addCollider(x,z,0.45);return g;
}
/* --- Village --- */
house(-16,30,0.5,8,7,4.6,MAT.roofRed);
house(15,28,-0.6,9,7,5.2,MAT.roofBlue);
house(-20,52,1.35,8,8,4.8,MAT.roofRed);
house(19,55,-1.5,8,7,4.4,MAT.roofStraw);
house(-13,66,0.15,7,6,4.2,MAT.roofBlue);
house(13,68,-0.2,7,6,4.2,MAT.roofRed);
house(-27,40,1.1,7,6,4.0,MAT.roofStraw);
house(27,42,-1.2,7,6,4.4,MAT.roofRed);
house(-8,20,0.1,8,7,4.6,MAT.roofBlue);      /* inn */
house(9,18,-0.15,9,7,4.8,MAT.roofRed);      /* blacksmith */
house(0,78,Math.PI,10,8,5.6,MAT.roofBlue);  /* town hall */
stall(-8,40,0.4,0xb8322a);stall(8,39,-0.4,0x2f6fd0);stall(-9,51,1.2,0x3f7d3a);stall(9,52,-1.2,0xe8a33d);
/* blacksmith forge */
(function(){
  var g=new THREE.Group(),gy=terrainH(16,18);
  g.add(box(2.6,1.5,2.0,MAT.stone,0,0.75,0));
  var fire=sph(0.75,std({color:0xff8a2a,emissive:0xcc5500,emissiveIntensity:1.4}),0,1.65,0,1,0.55,1);
  fire.castShadow=false;g.add(fire);window.__forgeFire=fire;
  g.add(cyl(0.4,0.5,3.4,MAT.stone,0.8,3.2,-0.5,9));
  g.add(cyl(0.42,0.5,0.55,MAT.darkWood,-2.2,0.28,0.6,11));
  g.add(ellip(0.42,MAT.iron,-2.2,0.72,0.6,1.5,0.55,0.75));
  var horn=cone(0.24,0.85,MAT.iron,-1.35,0.78,0.6,10);
  horn.rotation.z=-Math.PI/2;g.add(horn);
  g.add(box(0.55,0.34,0.62,MAT.iron,-2.75,0.78,0.6));
  var fl=new THREE.PointLight(0xff9a3d,0.9,13,1.7);fl.position.y=2;g.add(fl);
  g.position.set(16,gy,18);scene.add(g);addCollider(16,18,1.9);
})();
/* village well, fences, lamps, signpost */
lamp(-6,36);lamp(6,36);lamp(-6,56);lamp(6,56);lamp(0,30);lamp(-40,84);lamp(50,58);lamp(-132,22);
(function(){
  var g=new THREE.Group(),gy=terrainH(-14,84);
  g.add(cyl(0.14,0.16,3.4,MAT.darkWood,0,1.7,0,8));
  [["VILA",0.4],["COLISEU",2.4],["PORTO",-1.9],["CASTELO",-0.7]].forEach(function(s,i){
    var b=box(2.4,0.42,0.1,MAT.wood,0.8,2.9-i*0.55,0);b.rotation.y=s[1];g.add(b);
  });
  g.position.set(-14,gy,84);scene.add(g);
})();

/* wooden cart with spoked wheels, rails, shafts and hay load */
function makeCart(x,z,ry,withHay){
  var g=new THREE.Group(),gy=terrainH(x,z);
  g.add(box(3.4,0.28,2.0,MAT.wood,0,1.32,0));
  [-1,1].forEach(function(side){
    g.add(box(3.4,0.75,0.14,MAT.wood,0,1.82,side*0.96));
    [-1.55,-0.52,0.52,1.55].forEach(function(px){
      g.add(cyl(0.07,0.08,0.95,MAT.darkWood,px,1.85,side*0.98,7));
    });
    var rail=cyl(0.06,0.06,3.4,MAT.darkWood,0,2.32,side*0.98,7);
    rail.rotation.z=Math.PI/2;g.add(rail);
  });
  [-1.66,1.66].forEach(function(px){g.add(box(0.14,0.75,2.0,MAT.wood,px,1.82,0))});
  [-1,1].forEach(function(side){
    var wheel=new THREE.Group();wheel.position.set(-0.25,1.02,side*1.14);
    var rim=new THREE.Mesh(new THREE.TorusGeometry(0.98,0.11,9,26),MAT.darkWood);
    rim.castShadow=true;wheel.add(rim);
    var tyre=new THREE.Mesh(new THREE.TorusGeometry(1.06,0.055,7,26),
      std({color:0x4a4540,map:metalTex,roughness:.55,metalness:.55}));
    wheel.add(tyre);
    for(var sp=0;sp<6;sp++){
      var spoke=cyl(0.055,0.055,1.9,MAT.wood,0,0,0,7);
      spoke.rotation.z=sp*Math.PI/6;wheel.add(spoke);
    }
    wheel.add(cyl(0.24,0.24,0.34,MAT.darkWood,0,0,0,12)).children;
    wheel.children[wheel.children.length-1].rotation.x=Math.PI/2;
    g.add(wheel);
    var shaft=capsuleMesh(0.07,2.9,MAT.darkWood,2.95,1.05,side*0.72);
    shaft.rotation.z=Math.PI/2-0.16;g.add(shaft);
  });
  var axle=cyl(0.1,0.1,2.4,MAT.darkWood,-0.25,1.02,0,9);
  axle.rotation.x=Math.PI/2;g.add(axle);
  if(withHay){
    g.add(ellip(1.05,std({color:0xe8c86a,map:hayTex,bumpMap:hayTex,bumpScale:.05,roughness:1}),-0.25,2.35,0,1.55,0.78,0.92));
    g.add(ellip(0.8,std({color:0xd8b84d,map:hayTex,bumpMap:hayTex,bumpScale:.05,roughness:1}),0.75,2.2,0.25,1.25,0.66,0.85));
  }else{
    var cc=makeCrate(0.95);cc.position.set(-0.85,1.95,0.3);cc.rotation.y=0.25;g.add(cc);
    var cb=makeBarrel(0.44,0.95);cb.position.set(0.75,1.95,-0.35);g.add(cb);
    var sack=ellip(0.52,std({color:0xc8b898,map:canvasTex,bumpMap:canvasTex,bumpScale:.03,roughness:1}),0.65,1.85,0.5,1,0.82,1);
    g.add(sack);
  }
  g.position.set(x,gy,z);g.rotation.y=ry;scene.add(g);
  addCollider(x,z,2.2);cartPlaceholders.push({group:g,x:x,z:z,ry:ry,withHay:withHay});return g;
}
makeCart(72,58,0.85,true);
makeCart(-24,66,-0.5,false);
/* --- Farm --- */
house(88,52,0.7,8,7,4.6,MAT.roofStraw);
(function(){ /* barn */
  var g=new THREE.Group(),gy=terrainH(108,54);
  g.add(box(12,6,9,std({color:0x9c4034,map:woodTex,roughness:.92}),0,3,0));
  var roof=roofPrism(13.6,4.4,10.6,MAT.roofStraw);roof.position.y=6;g.add(roof);
  g.add(box(4.4,4.6,0.2,MAT.darkWood,0,2.3,4.56));
  g.add(box(0.18,4.6,0.24,MAT.white,0,2.3,4.62));
  var cross1=box(5.4,0.3,0.24,MAT.white,0,2.3,4.62);cross1.rotation.z=0.8;g.add(cross1);
  var cross2=box(5.4,0.3,0.24,MAT.white,0,2.3,4.62);cross2.rotation.z=-0.8;g.add(cross2);
  var wm2=MAT.windowGlow.clone();windowMats.push(wm2);
  g.add(box(1.5,1.5,0.16,MAT.white,0,4.9,4.56));
  g.add(box(1.24,1.24,0.2,wm2,0,4.9,4.58));
  g.add(box(0.1,1.24,0.06,MAT.white,0,4.9,4.7));
  g.add(box(1.24,0.1,0.06,MAT.white,0,4.9,4.7));
  g.position.set(108,gy-0.15,54);g.rotation.y=-0.4;scene.add(g);addCollider(108,54,7.2);
  var silo=new THREE.Group(),sgy=terrainH(119,47);
  silo.add(cyl(2.3,2.45,10.5,std({color:0xc2c6ca,map:metalTex,bumpMap:metalTex,bumpScale:.03,roughness:.5,metalness:.45}),0,5.25,0,18));
  [2.2,4.6,7.0,9.4].forEach(function(sy){
    var band=ringMesh(2.38,0.07,std({color:0x8a8f94,map:metalTex,roughness:.5,metalness:.5}),0,sy,0);
    silo.add(band);
  });
  silo.add(ellip(2.35,std({color:0xa84a3c,map:roofRedTex,bumpMap:roofRedTex,bumpScale:.04,roughness:.8}),0,10.5,0,1,0.62,1));
  silo.add(cyl(0.22,0.3,1.1,MAT.iron,0,12.15,0,10));
  silo.position.set(119,sgy,47);scene.add(silo);addCollider(119,47,2.9);
  [[76,96],[88,112],[112,98]].forEach(function(hp){
    var bale=cyl(0.95,0.95,1.5,std({color:0xe8c86a,map:hayTex,bumpMap:hayTex,bumpScale:.06,roughness:1}),hp[0],terrainH(hp[0],hp[1])+0.95,hp[1],14);
    bale.rotation.z=Math.PI/2;bale.rotation.y=rand(0,3);scene.add(bale);
    addCollider(hp[0],hp[1],1.15);
  });
})();
/* crop fields */
(function(){
  var fieldCols=[0xd8b84d,0x7fae4d,0xb87a3d,0x8fbf5a];
  [[82,84],[104,86],[82,104],[106,106]].forEach(function(f,fi){
    var gy=terrainH(f[0],f[1]);
    var soil=box(18,0.35,15,std({color:0x8a6540,map:dirtTex,bumpMap:dirtTex,bumpScale:.08,roughness:1}),f[0],gy+0.12,f[1]);
    soil.castShadow=false;scene.add(soil);
    var cropGeo=new THREE.ConeGeometry(0.42,1.25,6);
    var crops=new THREE.InstancedMesh(cropGeo,std({color:fieldCols[fi],map:leafTex,bumpMap:leafTex,bumpScale:.04,roughness:.95}),110);
    var m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),v=new THREE.Vector3(),sc=new THREE.Vector3();
    var idx=0;
    for(var r=0;r<10&&idx<110;r++)for(var c=0;c<11&&idx<110;c++){
      var cx=f[0]-8+c*1.6+rand(-0.2,0.2),cz=f[1]-6.4+r*1.42+rand(-0.2,0.2);
      e.set(rand(-0.08,0.08),rand(0,3),rand(-0.08,0.08));q.setFromEuler(e);
      var s=rand(0.75,1.3);sc.set(s,s,s);v.set(cx,terrainH(cx,cz)+0.85,cz);
      m4.compose(v,q,sc);crops.setMatrixAt(idx++,m4);
    }
    crops.castShadow=true;addWind(crops.material,0.16);scene.add(crops);(window.__crops=window.__crops||[]).push(crops);
  });
  /* fences */
  var fenceMat=MAT.darkWood;
  function fenceRun(x1,z1,x2,z2){
    var fenceGroup=new THREE.Group();scene.add(fenceGroup);
    fenceGroups.push({group:fenceGroup,x1:x1,z1:z1,x2:x2,z2:z2});
    var len=Math.hypot(x2-x1,z2-z1),n=Math.floor(len/4.8);
    for(var i=0;i<=n;i++){
      var x=lerp(x1,x2,i/n),z=lerp(z1,z2,i/n),py=terrainH(x,z);
      fenceGroup.add(cyl(0.1,0.13,1.25,fenceMat,x,py+0.6,z,8));
      var cap=ellip(0.14,fenceMat,x,py+1.26,z,1,0.8,1,true);fenceGroup.add(cap);
    }
    var ang=Math.atan2(z2-z1,x2-x1);
    [0.55,0.95].forEach(function(hh){
      var rail=cyl(0.065,0.065,len,fenceMat,(x1+x2)/2,
        terrainH((x1+x2)/2,(z1+z2)/2)+hh,(z1+z2)/2,7);
      rail.rotation.z=Math.PI/2;rail.rotation.y=-ang;fenceGroup.add(rail);
    });
  }
  fenceRun(70,74,118,74);fenceRun(70,116,118,116);fenceRun(70,74,70,116);fenceRun(118,74,118,116);
  window.__fenceRun=fenceRun;
})();
/* windmill */
var windmillBlades;
(function(){
  var g=new THREE.Group(),gy=terrainH(124,78);
  g.add(cyl(2.2,3.4,13,MAT.stone,0,6.5,0,12));
  g.add(cone(3.1,3.6,MAT.roofStraw,0,14.8,0,12));
  g.add(box(1.3,2.4,0.16,MAT.darkWood,0,1.2,3.15));
  windmillBlades=new THREE.Group();
  for(var i=0;i<4;i++){
    var blade=new THREE.Group();
    blade.add(box(0.22,6.4,0.12,MAT.darkWood,0,3.2,0));
    blade.add(box(1.5,4.6,0.06,std({color:0xf4ead2,map:canvasTex,bumpMap:canvasTex,bumpScale:.02,roughness:.95}),0.85,3.9,0.05));
    blade.rotation.z=i*Math.PI/2;windmillBlades.add(blade);
  }
  windmillBlades.position.set(0,12.6,3.1);g.add(windmillBlades);
  g.position.set(124,gy-0.2,78);g.rotation.y=0.5;scene.add(g);addCollider(124,78,3.8);
})();
/* --- Castle --- */
(function(){
  var cx=138,cz=-48,gy=terrainH(cx,cz),g=new THREE.Group();
  g.add(box(20,17,17,MAT.stone,0,8.5,0));
  [[-10,-8.5],[10,-8.5],[-10,8.5],[10,8.5]].forEach(function(p){
    g.add(cyl(3.4,3.9,23,MAT.stone,p[0],11.5,p[1],14));
    g.add(cone(4.4,6.5,MAT.roofBlue,p[0],26.2,p[1],14));
  });
  g.add(cyl(4.6,5.2,27,MAT.stone,0,13.5,-2,16));
  g.add(cone(5.9,8.5,MAT.roofBlue,0,31.2,-2,16));
  for(var i=-4;i<=4;i++){g.add(box(1.5,1.7,0.9,MAT.stone,i*2.2,17.8,8.4));g.add(box(1.5,1.7,0.9,MAT.stone,i*2.2,17.8,-8.4))}
  var wm=MAT.windowGlow.clone();windowMats.push(wm);
  [[-5,11],[5,11],[-5,6],[5,6],[0,14]].forEach(function(p){g.add(box(1.2,2.0,0.15,wm,p[0],p[1],8.56))});
  [-1.16,1.16].forEach(function(dx){
    g.add(box(2.28,6.4,0.34,std({color:0x5d3f22,map:woodTex,roughness:.92}),dx,3.2,8.6));
    [1.2,3.2,5.2].forEach(function(dy){
      g.add(box(2.28,0.34,0.1,MAT.iron,dx,dy,8.8));
    });
    var ring=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.07,7,16),MAT.iron);
    ring.position.set(dx*0.32,3.1,8.92);g.add(ring);
  });
  var archTrim=new THREE.Mesh(new THREE.TorusGeometry(2.55,0.42,9,22,Math.PI),MAT.stone);
  archTrim.position.set(0,6.35,8.62);archTrim.castShadow=true;g.add(archTrim);
  /* banners */
  [-6.5,6.5].forEach(function(bx){
    var ban=box(1.7,5.2,0.08,std({color:0x3d7dd8,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.9}),bx,12.5,8.75);g.add(ban);
    g.add(sph(0.5,MAT.gold,bx,13.6,8.85,1,1,0.35));
  });
  var flagPole=cyl(0.09,0.09,5,MAT.darkWood,0,37.5,-2,7);g.add(flagPole);
  var flag=box(3.4,1.5,0.07,std({color:0xc23a30,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.9}),1.75,39.2,-2);g.add(flag);
  window.__castleFlag=flag;
  /* curtain walls */
  g.add(box(46,8,2.4,MAT.stone,0,4,24));
  g.add(box(2.4,8,34,MAT.stone,-23,4,7));
  g.add(box(2.4,8,34,MAT.stone,23,4,7));
  [[-23,24],[23,24]].forEach(function(p){
    g.add(cyl(3.2,3.7,13,MAT.stone,p[0],6.5,p[1],12));
    g.add(cone(4.1,5,MAT.roofBlue,p[0],15.5,p[1],12));
  });
  g.position.set(cx,gy-0.3,cz);scene.add(g);
  addCollider(cx,cz,12.5);
  addCollider(cx-14,cz+24,4);addCollider(cx+14,cz+24,4);addCollider(cx-23,cz+7,4);addCollider(cx+23,cz+7,4);
  /* gate gap in middle of front wall: two collider segments leave opening */
})();
/* --- Coliseum --- */
var COLISEUM={x:-78,z:128,rx:30,rz:23};
var crowdMesh;
(function(){
  var cx=COLISEUM.x,cz=COLISEUM.z,gy=terrainH(cx,cz),g=new THREE.Group();
  var sand=new THREE.Mesh(new THREE.CircleGeometry(1,36),MAT.sand);
  sand.rotation.x=-Math.PI/2;sand.scale.set(COLISEUM.rx-6,COLISEUM.rz-5,1);
  sand.position.y=0.16;sand.receiveShadow=true;g.add(sand);
  var tiers=3;
  for(var t=0;t<tiers;t++){
    var rx=COLISEUM.rx-4+t*3.4,rz=COLISEUM.rz-3.4+t*3.0;
    var wall=new THREE.Mesh(new THREE.CylinderGeometry(1,1,3.6,44,1,true),MAT.stone);
    wall.scale.set(rx,1,rz);wall.position.y=1.8+t*3.4;
    wall.castShadow=true;wall.receiveShadow=true;g.add(wall);
    var ring=new THREE.Mesh(new THREE.TorusGeometry(1,0.55,7,44),MAT.stone);
    ring.rotation.x=Math.PI/2;ring.scale.set(rx,rz,1);ring.position.y=3.6+t*3.4;
    ring.castShadow=true;g.add(ring);
  }
  /* arches + columns outside */
  var archMat=std({color:0x554e42,map:stoneTex,bumpMap:stoneTex,bumpScale:.1,roughness:1});
  for(var i=0;i<26;i++){
    var a=i/26*Math.PI*2;
    var ax=Math.cos(a)*(COLISEUM.rx+3.4),az=Math.sin(a)*(COLISEUM.rz+3.2);
    var col=cyl(0.52,0.62,11.5,MAT.stone,ax,5.75,az,11);g.add(col);
    g.add(cyl(0.78,0.62,0.55,MAT.stone,ax,11.35,az,11));
    g.add(cyl(0.85,0.95,0.6,MAT.stone,ax,0.32,az,11));
    var archG=new THREE.Group();
    archG.position.set(Math.cos(a)*(COLISEUM.rx+2.6),0,Math.sin(a)*(COLISEUM.rz+2.45));
    archG.rotation.y=-a+Math.PI/2;
    var opening=capsuleMesh(1.28,5.6,archMat,0,3.15,0);
    opening.scale.z=0.32;archG.add(opening);
    var trim=new THREE.Mesh(new THREE.TorusGeometry(1.34,0.2,8,20,Math.PI),MAT.stone);
    trim.position.set(0,4.55,0.18);trim.castShadow=true;archG.add(trim);
    [-1.34,1.34].forEach(function(tx){
      archG.add(cyl(0.19,0.23,4.6,MAT.stone,tx,2.3,0.18,9));
    });
    g.add(archG);
    /* collider ring with gate gap at north (toward village, -z) */
    var gateGap=Math.abs(Math.atan2(Math.sin(a+Math.PI/2),Math.cos(a+Math.PI/2)))<0.16;
    if(!gateGap)addCollider(cx+Math.cos(a)*(COLISEUM.rx-3.2),cz+Math.sin(a)*(COLISEUM.rz-2.6),2.6);
  }
  var topRing=new THREE.Mesh(new THREE.TorusGeometry(1,0.8,8,48),MAT.stone);
  topRing.rotation.x=Math.PI/2;topRing.scale.set(COLISEUM.rx+3.4,COLISEUM.rz+3.2,1);
  topRing.position.y=11.9;topRing.castShadow=true;g.add(topRing);
  /* flags */
  window.__colFlags=[];
  for(var f=0;f<8;f++){
    var fa=f/8*Math.PI*2+0.2;
    var fx=Math.cos(fa)*(COLISEUM.rx+3.4),fz=Math.sin(fa)*(COLISEUM.rz+3.2);
    g.add(cyl(0.07,0.07,4.4,MAT.darkWood,fx,14,fz,6));
    var fl=box(2.3,1.1,0.06,std({color:f%2?0xc23a30:0xeaa83d,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.9}),fx+1.15,15.6,fz);
    g.add(fl);window.__colFlags.push(fl);
  }
  /* crowd: instanced colorful heads/bodies on tiers */
  var crowdGeo=new THREE.SphereGeometry(0.52,7,6);
  crowdMesh=new THREE.InstancedMesh(crowdGeo,std({map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.9}),420);
  var m4=new THREE.Matrix4(),col=new THREE.Color(),v=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3(1,1.35,1);
  var palette=[0xd95f4b,0x4b7dd9,0xe8c84d,0x6ab04c,0xf2e3c8,0x9c5aa8,0xe88ab0,0x5ab0b8];
  for(var c=0;c<420;c++){
    var tier=randi(0,2),ang=rand(0,Math.PI*2);
    var crx=COLISEUM.rx-5.6+tier*3.4,crz=COLISEUM.rz-4.8+tier*3.0;
    v.set(Math.cos(ang)*crx,3.1+tier*3.4+rand(-0.15,0.3),Math.sin(ang)*crz);
    m4.compose(v,q,sc);crowdMesh.setMatrixAt(c,m4);
    crowdMesh.setColorAt(c,col.setHex(choice(palette)));
  }
  crowdMesh.instanceMatrix.needsUpdate=true;
  if(crowdMesh.instanceColor)crowdMesh.instanceColor.needsUpdate=true;
  g.add(crowdMesh);
  /* gate sign */
  g.add(box(7,1.6,0.3,MAT.darkWood,0,7.6,-(COLISEUM.rz+3.6)));
  g.position.set(cx,gy,cz);scene.add(g);
})();
/* --- Port, dock, boats, lighthouse --- */
house(-132,12,1.2,8,7,4.6,MAT.roofBlue);
house(-128,42,0.9,7,6,4.2,MAT.roofRed);
stall(-136,32,1.4,0x2f8a9e);
(function(){
  /* dock planks */
  var d=DOCKS[0];
  for(var i=0;i<17;i++){
    var px=d.x+Math.cos(d.angle)*(i*2-16),pz=d.z+Math.sin(d.angle)*(i*2-16);
    var plank=box(2.05,0.32,5.2,MAT.wood,px,d.h-0.16,pz);plank.rotation.y=-d.angle;scene.add(plank);
    if(i%3===0){scene.add(cyl(0.22,0.22,3.4,MAT.darkWood,px,d.h-1.6,pz-2.4,8));
               scene.add(cyl(0.22,0.22,3.4,MAT.darkWood,px,d.h-1.6,pz+2.4,8));}
  }
  for(var b=0;b<7;b++){
    var bx=-146+rand(-3,3),bz=18+rand(0,16);
    var pb=makeBarrel(0.55,1.15);pb.position.set(bx,groundH(bx,bz)+0.58,bz);scene.add(pb);
    var pc=makeCrate(1.05);pc.position.set(bx+rand(-2,2),groundH(bx,bz)+0.53,bz+rand(-2,2));
    pc.rotation.y=rand(0,3);scene.add(pc);
  }
  /* lighthouse */
  var g=new THREE.Group(),lx=-168,lz=-38;
  var rockBase=cone(9,7,MAT.rock,0,1.5,0,9);g.add(rockBase);
  for(var s=0;s<5;s++){
    g.add(cyl(2.5-s*0.22,2.75-s*0.22,3.4,s%2?std({color:0xf2ead8,map:plasterTex,bumpMap:plasterTex,bumpScale:.04,roughness:.9}):std({color:0xc23a30,map:plasterTex,bumpMap:plasterTex,bumpScale:.04,roughness:.85}),0,5.6+s*3.4,0,14));
  }
  g.add(cyl(2.1,2.1,0.5,MAT.darkWood,0,22.9,0,14));
  var lampGlass=cyl(1.35,1.35,2.2,std({color:0xffe2a0,emissive:0x554411,transparent:true,opacity:.9}),0,24.2,0,12);
  g.add(lampGlass);window.__lighthouseGlass=lampGlass;
  g.add(cone(2.2,2.4,std({color:0x3a3632,map:metalTex,roughness:.7,metalness:.4}),0,26.5,0,12));
  var beam=new THREE.Mesh(new THREE.ConeGeometry(7,70,16,1,true),
    new THREE.MeshBasicMaterial({color:0xffe9a8,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,fog:false}));
  beam.rotation.z=Math.PI/2;beam.position.set(35,0,0);
  var beamPivot=new THREE.Group();beamPivot.position.y=24.2;beamPivot.add(beam);g.add(beamPivot);
  window.__lighthouseBeam=beamPivot;window.__lighthouseBeamMat=beam.material;
  g.position.set(lx,0,lz);scene.add(g);addCollider(lx,lz,4.5);
})();
function makeBoat(x,z,ry,sailColor){
  var g=new THREE.Group();
  var hullMat=std({color:0x7a4f2c,map:woodTex,roughness:.88});
  /* curved hull from a flattened, elongated ellipsoid with raised bow/stern */
  var hull=ellip(1,hullMat,0,0.62,0,1.32,0.72,3.65);g.add(hull);
  var keel=ellip(1,std({color:0x5d3f22,map:woodTex,roughness:.92}),0,0.28,0,0.55,0.5,3.1);g.add(keel);
  var deck=ellip(1,MAT.wood,0,1.06,-0.15,1.14,0.2,3.25);g.add(deck);
  var gunwale=ringMesh(1,0.11,MAT.darkWood,0,1.18,-0.05);
  gunwale.scale.set(1.3,3.62,1);g.add(gunwale);
  [-1,1].forEach(function(side){
    var rail=ellip(1,hullMat,side*1.18,1.02,0,0.16,0.34,3.2);g.add(rail);
  });
  var bowPost=capsuleMesh(0.11,1.25,MAT.darkWood,0,1.35,3.55);
  bowPost.rotation.x=0.5;g.add(bowPost);
  g.add(ellip(0.16,MAT.gold,0,1.95,3.85,1,1.25,1,true));
  var sternPost=capsuleMesh(0.1,1.0,MAT.darkWood,0,1.25,-3.5);
  sternPost.rotation.x=-0.42;g.add(sternPost);
  [-1.7,0.1,1.7].forEach(function(bz){
    g.add(box(2.15,0.16,0.72,MAT.wood,0,1.08,bz));
    [-0.85,0.85].forEach(function(bx){g.add(box(0.16,0.5,0.6,MAT.darkWood,bx,0.82,bz))});
  });
  g.add(cyl(0.09,0.14,6.6,MAT.darkWood,0,4.3,0.45,10));
  g.add(ellip(0.14,MAT.darkWood,0,7.65,0.45,1,1.3,1,true));
  var boom=cyl(0.06,0.06,3.5,MAT.darkWood,0,1.95,-1.15,8);
  boom.rotation.x=Math.PI/2;g.add(boom);
  /* sail with a gentle belly curve */
  var sailGeo=new THREE.PlaneGeometry(3.15,4.7,8,8);
  var sp=sailGeo.attributes.position;
  for(var i=0;i<sp.count;i++){
    var sx=sp.getX(i),sy=sp.getY(i);
    var taper=1-(sy+2.35)/4.7*0.86;
    sp.setX(i,sx*taper-0.72*(1-taper));
    sp.setZ(i,Math.sin((sx/3.15+0.5)*Math.PI)*0.42*(1-Math.abs(sy)/3.2));
  }
  sailGeo.computeVertexNormals();
  var sail=new THREE.Mesh(sailGeo,std({color:sailColor,map:canvasTex,bumpMap:canvasTex,bumpScale:.025,roughness:.95,side:THREE.DoubleSide}));
  sail.position.set(0,4.35,-1.05);sail.rotation.y=Math.PI/2;sail.castShadow=true;g.add(sail);
  var crate=makeCrate(0.92);crate.position.set(-0.35,1.62,-2.65);crate.rotation.y=0.3;g.add(crate);
  var barrel=makeBarrel(0.42,0.92);barrel.position.set(0.62,1.62,2.45);g.add(barrel);
  var rudder=new THREE.Group();rudder.position.set(0,0.85,-3.6);g.add(rudder);
  rudder.add(ellip(0.5,MAT.darkWood,0,-0.5,-0.3,0.16,1.35,0.85));
  var tiller=capsuleMesh(0.055,1.7,MAT.darkWood,0,0.62,0.8);
  tiller.rotation.x=Math.PI/2-0.18;rudder.add(tiller);
  var oars=[];
  [-1,1].forEach(function(side){
    var oar=new THREE.Group();oar.position.set(side*1.3,1.22,0.2);g.add(oar);
    var shaft=capsuleMesh(0.05,3.4,MAT.darkWood,side*1.35,0,0);
    shaft.rotation.z=Math.PI/2;oar.add(shaft);
    oar.add(ellip(0.42,MAT.wood,side*3.0,0,0,1.35,0.14,0.48));
    oar.rotation.z=side*0.32;
    oars.push(oar);
  });
  g.position.set(x,0.35,z);g.rotation.y=ry;scene.add(g);
  return {group:g,x:x,z:z,heading:ry,speed:0,sail:sail,rudder:rudder,oars:oars,turnRate:0};
}
var boat=makeBoat(-166,31,Math.PI/2,0xf4ead2);
var decoBoats=[makeBoat(-152,44,0.4,0xd95f4b),makeBoat(48,-88,2.4,0x9fd0ff)];
decoBoats[1].group.position.y=1.0;decoBoats[1].baseY=1.0;
/* bridges */
BRIDGES.forEach(function(b){
  var g=new THREE.Group();
  var planks=Math.floor(b.len/1.55);
  for(var i=0;i<planks;i++){
    var px=-b.len/2+0.8+i*1.55;
    var archLift=Math.cos(px/b.len*Math.PI)*0.55;
    var plank=box(1.42,0.34,b.wid,MAT.wood,px,archLift,0);
    plank.rotation.z=-Math.sin(px/b.len*Math.PI)*0.14;g.add(plank);
  }
  [-b.wid/2+0.28,b.wid/2-0.28].forEach(function(off){
    [0.62,1.08].forEach(function(rh){
      var rail=cyl(0.085,0.085,b.len,MAT.darkWood,0,rh+0.32,off,8);
      rail.rotation.z=Math.PI/2;g.add(rail);
    });
    for(var i2=-3;i2<=3;i2++){
      var postX=i2*b.len/7;
      var post=cyl(0.11,0.13,1.5,MAT.darkWood,postX,
        0.72+Math.cos(postX/b.len*Math.PI)*0.55,off,8);
      g.add(post);
      g.add(ellip(0.15,MAT.darkWood,postX,
        1.52+Math.cos(postX/b.len*Math.PI)*0.55,off,1,0.85,1,true));
    }
  });
  [-b.len/3,b.len/3].forEach(function(off){
    [-b.wid/2+0.7,b.wid/2-0.7].forEach(function(oz){
      g.add(cyl(0.5,0.68,5.4,MAT.stone,off,-2.4,oz,11));
      g.add(cyl(0.72,0.6,0.5,MAT.stone,off,0.05,oz,11));
    });
    var arch=new THREE.Mesh(new THREE.TorusGeometry(b.wid/2-0.5,0.42,8,20,Math.PI),MAT.stone);
    arch.position.set(off,-0.4,0);arch.rotation.y=Math.PI/2;arch.rotation.z=Math.PI;
    arch.castShadow=true;arch.receiveShadow=true;g.add(arch);
  });
  g.position.set(b.x,b.h-0.22,b.z);g.rotation.y=-b.angle;scene.add(g);
});
/* waterfall + cliff */
var waterfallMat;
(function(){
  var g=new THREE.Group();
  for(var i=0;i<9;i++){
    var r=new THREE.Mesh(new THREE.DodecahedronGeometry(rand(3.5,7),0),MAT.rock);
    r.position.set(rand(-13,13),rand(2,13),rand(-5,2));
    r.rotation.set(rand(0,3),rand(0,3),rand(0,3));r.castShadow=true;r.receiveShadow=true;g.add(r);
  }
  waterfallMat=new THREE.MeshPhongMaterial({map:fallTex,transparent:true,opacity:.88,side:THREE.DoubleSide,depthWrite:false,color:0xd8f2ff});
  fallTex.repeat.set(2.2,1.6);
  var fall=new THREE.Mesh(new THREE.PlaneGeometry(11,24,1,8),waterfallMat);
  var fp=fall.geometry.attributes.position;
  for(var j=0;j<fp.count;j++){var fy=fp.getY(j);fp.setZ(j,Math.pow((12-fy)/24,2)*6)}
  fall.geometry.computeVertexNormals();
  fall.position.set(0,10.5,3.5);g.add(fall);
  var mist=new THREE.Mesh(new THREE.SphereGeometry(6,14,10),
    new THREE.MeshBasicMaterial({color:0xeaf6ff,transparent:true,opacity:.32,depthWrite:false}));
  mist.scale.set(1.3,0.5,0.8);mist.position.set(0,1.2,8);g.add(mist);
  window.__mist=mist;
  g.position.set(54,0.5,-196);g.rotation.y=0.12;scene.add(g);
  addCollider(54,-198,10);
})();
/* treasure chest on island */
var islandChest;
(function(){
  var x=-232,z=-58,gy=terrainH(x,z),g=new THREE.Group();
  g.add(box(1.9,1.0,1.25,MAT.darkWood,0,0.5,0));
  var lid=new THREE.Group();lid.position.set(0,1.0,-0.62);
  var lidMesh=cyl(0.66,0.66,1.95,MAT.wood,0,0,0.62,14);
  lidMesh.rotation.z=Math.PI/2;lidMesh.scale.set(1,1,0.82);lid.add(lidMesh);
  [-0.7,0.7].forEach(function(lx){
    var band=new THREE.Mesh(new THREE.TorusGeometry(0.67,0.06,7,18,Math.PI),MAT.gold);
    band.position.set(lx,0,0.62);band.rotation.y=Math.PI/2;lid.add(band);
  });
  g.add(lid);g.userData.lid=lid;
  g.add(box(0.4,0.55,0.16,MAT.gold,0,0.95,0.66));
  g.add(box(1.95,0.18,1.3,MAT.gold,0,0.28,0));
  g.position.set(x,gy,z);g.rotation.y=0.7;scene.add(g);
  islandChest={group:g,x:x,z:z,opened:false};
  addCollider(x,z,1.4);
})();
/* ============ Nature (instanced) ============ */
function scatterOK(x,z,minH){
  var h=terrainH(x,z);
  if(h<(minH===undefined?1.25:minH)||h>21)return false;
  if(riverDist(x,z)<8.5)return false;
  var ld=Math.pow((x-LAKE.x)/LAKE.rx,2)+Math.pow((z-LAKE.z)/LAKE.rz,2);
  if(ld<1.25)return false;
  for(var i=0;i<FLATS.length;i++){var f=FLATS[i];if(f[2]&&dist2(x,z,f[0],f[1])<Math.pow(f[2]*0.82,2))return false}
  for(var r=0;r<ROADS.length;r++)for(var s=0;s<ROADS[r].length-1;s++)
    if(segDist(x,z,ROADS[r][s],ROADS[r][s+1])<6)return false;
  return true;
}
(function buildNature(){
  var dummy=new THREE.Object3D(),col=new THREE.Color();
  /* trees */
  var spots=[],tries=0;
  var clusters=[[-60,-90,75,120],[150,120,65,70],[30,165,85,60],[-95,55,55,45],[120,-120,70,55],[-30,-150,70,55],[190,10,55,45],[-232,-62,20,10],[-214,128,18,9],[95,-30,45,30]];
  clusters.forEach(function(c){
    var placed=0,guard=0;
    while(placed<c[3]&&guard++<c[3]*14){
      var a=rand(0,Math.PI*2),rr=Math.sqrt(Math.random())*c[2];
      var x=c[0]+Math.cos(a)*rr,z=c[1]+Math.sin(a)*rr;
      if(!scatterOK(x,z))continue;
      spots.push({x:x,z:z,h:terrainH(x,z),s:rand(0.8,1.55),pine:terrainH(x,z)>9||Math.random()<0.32,rot:rand(0,6.28),cool:0});
      placed++;
    }
  });
  while(spots.length<330&&tries++<4000){
    var x=rand(-255,255),z=rand(-255,255);
    if(!scatterOK(x,z))continue;
    spots.push({x:x,z:z,h:terrainH(x,z),s:rand(0.8,1.4),pine:Math.random()<0.3,rot:rand(0,6.28),cool:0});
  }
  treeSpots=spots;
  var n=spots.length;
  var trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3,0.55,3.6,9),MAT.trunk,n);
  var roots=new THREE.InstancedMesh(new THREE.ConeGeometry(0.85,0.9,9),MAT.trunk,n);
  var branches=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09,0.2,2.4,7),MAT.trunk,n*3);
  var canopyGeo=new THREE.IcosahedronGeometry(2.35,2);
  (function(){var cp=canopyGeo.attributes.position,vv=new THREE.Vector3();
    for(var vi=0;vi<cp.count;vi++){vv.fromBufferAttribute(cp,vi);
      var nn=1+ (hash(Math.round(vv.x*9),Math.round(vv.y*9+vv.z*7))-0.5)*0.34;
      vv.multiplyScalar(nn);cp.setXYZ(vi,vv.x,vv.y,vv.z);}
    canopyGeo.computeVertexNormals();})();
  var canopies=new THREE.InstancedMesh(canopyGeo,
    std({map:leafTex,bumpMap:leafTex,bumpScale:.06,roughness:.96}),n*3);
  var pines=new THREE.InstancedMesh(new THREE.ConeGeometry(2.1,6.4,13),
    std({map:leafTex,bumpMap:leafTex,bumpScale:.05,roughness:.96}),n*3);
  var ci=0,pi=0,bi=0;
  spots.forEach(function(t,ti){
    dummy.position.set(t.x,t.h+1.7*t.s,t.z);dummy.rotation.set(0,t.rot,0);dummy.scale.set(t.s,t.s,t.s);
    dummy.updateMatrix();trunks.setMatrixAt(ti,dummy.matrix);
    dummy.position.set(t.x,t.h+0.32*t.s,t.z);dummy.updateMatrix();roots.setMatrixAt(ti,dummy.matrix);
    for(var br=0;br<3;br++){
      var ba=t.rot+br*2.1+rand(-0.4,0.4);
      dummy.position.set(t.x+Math.cos(ba)*0.85*t.s,t.h+(3.1+br*0.35)*t.s,t.z+Math.sin(ba)*0.85*t.s);
      dummy.rotation.set(Math.sin(ba)*0.85,0,-Math.cos(ba)*0.85);
      dummy.scale.set(t.s,t.s*rand(0.85,1.15),t.s);dummy.updateMatrix();
      branches.setMatrixAt(bi++,dummy.matrix);
    }
    dummy.rotation.set(0,t.rot,0);
    if(t.pine){
      [[5.4,1],[7.3,0.72],[9.0,0.46]].forEach(function(tier){
        dummy.position.set(t.x,t.h+tier[0]*t.s,t.z);
        dummy.scale.set(t.s*tier[1],t.s*(0.72+tier[1]*0.35),t.s*tier[1]);
        dummy.updateMatrix();pines.setMatrixAt(pi,dummy.matrix);
        pines.setColorAt(pi,col.setHSL(0.36,0.32,rand(0.42,0.58)));pi++;
      });
    }else{
      [[0,5.1,0,1,1.14],[1.15,4.15,0.55,0.68,0.72],[-1.05,4.35,-0.6,0.6,0.66]].forEach(function(puff){
        dummy.position.set(t.x+puff[0]*t.s,t.h+puff[1]*t.s,t.z+puff[2]*t.s);
        dummy.scale.set(t.s*puff[3],t.s*puff[4],t.s*puff[3]);dummy.updateMatrix();
        canopies.setMatrixAt(ci,dummy.matrix);
        canopies.setColorAt(ci,col.setHSL(rand(0.24,0.33),rand(0.3,0.45),rand(0.52,0.72)));ci++;
      });
    }
    addCollider(t.x,t.z,0.75*t.s);
  });
  canopies.count=ci;pines.count=pi;branches.count=bi;
  [trunks,roots,branches,canopies,pines].forEach(function(m){
    m.castShadow=true;m.receiveShadow=true;m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;scene.add(m);
  });
  window.__treeMeshes=[trunks,roots,branches,canopies,pines];addWind(canopies.material,0.05);
  /* rocks */
  var rockSpotsArr=[],guard2=0;
  while(rockSpotsArr.length<150&&guard2++<3000){
    var rx=rand(-265,265),rz=rand(-265,265),rh=terrainH(rx,rz);
    if(rh<0.4||riverDist(rx,rz)<6)continue;
    if(dist2(rx,rz,0,45)<900)continue;
    rockSpotsArr.push({x:rx,z:rz,h:rh,s:rand(0.5,2.3),cool:0});
  }
  rockSpots=rockSpotsArr;
  var rocks=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.15,1),MAT.rock,rockSpotsArr.length);
  rockSpotsArr.forEach(function(r,i){
    dummy.position.set(r.x,r.h+r.s*0.35,r.z);
    dummy.rotation.set(rand(0,3),rand(0,3),rand(0,3));
    dummy.scale.set(r.s,r.s*rand(0.65,0.95),r.s);dummy.updateMatrix();
    rocks.setMatrixAt(i,dummy.matrix);
    if(r.s>1.15)addCollider(r.x,r.z,r.s*0.95);
  });
  rocks.castShadow=true;rocks.receiveShadow=true;rocks.instanceMatrix.needsUpdate=true;scene.add(rocks);window.__rocks=rocks;
  /* grass tufts + flowers */
  var grassN=IS_TOUCH?520:900;
  var grass=new THREE.InstancedMesh(new THREE.ConeGeometry(0.34,0.95,5),std({map:leafTex,roughness:1,flatShading:true}),grassN);
  var gi=0,guard3=0;
  while(gi<grassN&&guard3++<6000){
    var gx=rand(-260,260),gz=rand(-260,260);
    if(!scatterOK(gx,gz,1.15))continue;
    dummy.position.set(gx,terrainH(gx,gz)+0.42,gz);
    dummy.rotation.set(rand(-0.16,0.16),rand(0,3),rand(-0.16,0.16));
    var gs=rand(0.7,1.7);dummy.scale.set(gs,gs,gs);dummy.updateMatrix();
    grass.setMatrixAt(gi,dummy.matrix);
    grass.setColorAt(gi,col.setHSL(rand(0.22,0.32),0.55,rand(0.3,0.44)));gi++;
  }
  grass.count=gi;grass.instanceMatrix.needsUpdate=true;
  if(grass.instanceColor)grass.instanceColor.needsUpdate=true;addWind(grass.material,0.34);scene.add(grass);window.__grass=grass;
  var flowerN=IS_TOUCH?150:260;
  var flowers=new THREE.InstancedMesh(new THREE.SphereGeometry(0.17,7,6),std({map:fabricTex,roughness:.8}),flowerN);
  var fi=0,guard4=0,fc=[0xf2e3c8,0xe88ab0,0xf2d06b,0xb48ae0,0xe86a5a];
  while(fi<flowerN&&guard4++<3500){
    var fx=rand(-240,240),fz=rand(-240,240);
    if(!scatterOK(fx,fz,1.2))continue;
    dummy.position.set(fx,terrainH(fx,fz)+0.55,fz);dummy.rotation.set(0,0,0);
    var fs=rand(0.8,1.5);dummy.scale.set(fs,fs,fs);dummy.updateMatrix();
    flowers.setMatrixAt(fi,dummy.matrix);
    flowers.setColorAt(fi,col.setHex(choice(fc)));fi++;
  }
  flowers.count=fi;flowers.instanceMatrix.needsUpdate=true;
  if(flowers.instanceColor)flowers.instanceColor.needsUpdate=true;addWind(flowers.material,0.5);scene.add(flowers);window.__flowers=flowers;
  /* fruit / herb bushes */
  for(var b=0;b<34;b++){
    var bx,bz,ok=false,guard5=0;
    while(!ok&&guard5++<200){bx=rand(-220,220);bz=rand(-220,220);ok=scatterOK(bx,bz,1.2)}
    if(!ok)continue;
    var kind=b%3===2?"herb":"fruit";
    var g=new THREE.Group(),gy=terrainH(bx,bz);
    g.add(sph(0.95,kind==="fruit"?MAT.leaf2:std({color:0x8fce9e,map:leafTex,bumpMap:leafTex,bumpScale:.05,roughness:.95}),0,0.75,0,1,0.8,1));
    g.add(sph(0.65,MAT.leaf,0.6,0.55,0.3));
    var dots=[];
    for(var d=0;d<4;d++){
      var dot=sph(0.14,std({color:kind==="fruit"?0xd93b3b:0xa8e0b8,roughness:.6}),
        rand(-0.8,0.8),rand(0.5,1.35),rand(-0.8,0.8));
      dot.castShadow=false;g.add(dot);dots.push(dot);
    }
    g.position.set(bx,gy,bz);scene.add(g);
    bushSpots.push({x:bx,z:bz,kind:kind,cool:0,dots:dots});
  }
  /* mountains backdrop peaks */
  function peakMesh(r,h,mat,seed){
    var geo=new THREE.ConeGeometry(r,h,26,7),pp=geo.attributes.position;
    for(var vi=0;vi<pp.count;vi++){
      var px=pp.getX(vi),py=pp.getY(vi),pz=pp.getZ(vi);
      var frac=(py+h/2)/h,ang=Math.atan2(pz,px);
      var ridge=1+Math.sin(ang*5+seed)*0.13*(1-frac)+Math.sin(ang*11+seed*2)*0.07*(1-frac)
        +(hash(Math.round(ang*14)+seed,Math.round(frac*9))-0.5)*0.16*(1-frac);
      pp.setX(vi,px*ridge);pp.setZ(vi,pz*ridge);
    }
    geo.computeVertexNormals();
    var mesh=new THREE.Mesh(geo,mat);mesh.castShadow=false;mesh.receiveShadow=true;return mesh;
  }
  [[-120,-300,70,64],[-30,-315,85,78],[70,-305,75,70],[160,-290,65,58],[300,-120,70,62],[305,30,80,66],[295,170,70,55],[-290,-240,60,48]].forEach(function(m,mi){
    var peakTex=stoneTex.clone();peakTex.repeat.set(9,4);peakTex.needsUpdate=true;
    var peakMat=std({color:0x8d94a4,map:peakTex,bumpMap:peakTex,bumpScale:.4,roughness:1,flatShading:true});
    peakMat.fog=false;
    var peak=peakMesh(m[2],m[3],peakMat,mi*3+1);
    peak.position.set(m[0],m[3]/2-4,m[1]);scene.add(peak);
    var capMat=std({color:0xeef4fa,map:snowTex,bumpMap:snowTex,bumpScale:.08,roughness:.92,flatShading:true});
    capMat.fog=false;
    var cap=peakMesh(m[2]*0.37,m[3]*0.36,capMat,mi*5+2);
    cap.position.set(m[0],m[3]-4-m[3]*0.18,m[1]);scene.add(cap);
    var shTex=grassTex.clone();shTex.repeat.set(7,4);shTex.needsUpdate=true;
    var shMat=std({color:0x7d9070,map:shTex,bumpMap:shTex,bumpScale:.15,roughness:1,flatShading:true});
    shMat.fog=false;
    var shoulder=peakMesh(m[2]*0.55,m[3]*0.52,shMat,mi*7+3);
    shoulder.position.set(m[0]+m[2]*0.52,m[3]*0.26-4,m[1]+m[2]*0.3);scene.add(shoulder);
  });
  /* clouds */
  var cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,map:grainTex,bumpMap:grainTex,bumpScale:.12,roughness:1,transparent:true,opacity:.88,flatShading:true});
  for(var c=0;c<(IS_TOUCH?10:15);c++){
    var cg=new THREE.Group();
    var puffs=randi(2,4);
    for(var p=0;p<puffs;p++){
      var puff=sph(rand(4,9),cloudMat,p*rand(3.5,5.5)-puffs*2.2,rand(-1,1.4),rand(-3,3),1,0.52,1);
      puff.castShadow=false;puff.receiveShadow=false;cg.add(puff);
    }
    cg.position.set(rand(-420,420),rand(74,118),rand(-420,420));
    scene.add(cg);clouds.push({g:cg,speed:rand(1.1,2.6)});
  }
  /* low mist over lake, river and forest (thickest at dawn/dusk) */
  var mistMat=new THREE.MeshBasicMaterial({color:0xeaf2f8,transparent:true,opacity:0.08,depthWrite:false});
  [[62,-105],[40,-70],[-20,-28],[-95,8],[-60,-90],[52,-170],[-150,26],[20,120],[-78,128]].forEach(function(mp){
    var mist=new THREE.Mesh(new THREE.SphereGeometry(rand(13,22),14,10),mistMat.clone());
    mist.scale.set(1,0.16,0.72);
    mist.position.set(mp[0],Math.max(terrainH(mp[0],mp[1]),waterYAt(mp[0],mp[1]))+2.2,mp[1]);
    mist.renderOrder=3;scene.add(mist);
    mists.push({m:mist,phase:rand(0,6.28),x:mp[0]});
  });
  /* fireflies at night around the village, lake and forest edge */
  var ffN=IS_TOUCH?44:72,ffPos=new Float32Array(ffN*3),ffBase=[];
  for(var ff=0;ff<ffN;ff++){
    var centers=[[0,50],[62,-95],[-45,-70],[95,70],[-120,40]];
    var cc=choice(centers),fx2=cc[0]+rand(-26,26),fz2=cc[1]+rand(-26,26);
    var fy2=groundH(fx2,fz2)+rand(0.7,2.6);
    ffBase.push([fx2,fy2,fz2,rand(0,6.28)]);
    ffPos[ff*3]=fx2;ffPos[ff*3+1]=fy2;ffPos[ff*3+2]=fz2;
  }
  var ffGeo=new THREE.BufferGeometry();
  ffGeo.setAttribute("position",new THREE.BufferAttribute(ffPos,3));
  window.__fireflies=new THREE.Points(ffGeo,new THREE.PointsMaterial({
    color:0xffe98a,size:0.42,transparent:true,opacity:0,depthWrite:false,
    blending:THREE.AdditiveBlending}));
  window.__fireflies.frustumCulled=false;
  window.__fireflyBase=ffBase;
  scene.add(window.__fireflies);
  /* birds */
  for(var bd=0;bd<(IS_TOUCH?8:14);bd++){
    var bg=new THREE.Group();
    var birdMat=std({color:0x33404e,roughness:.9});
    var w1=box(1.5,0.07,0.42,birdMat,-0.72,0,0),w2=box(1.5,0.07,0.42,birdMat,0.72,0,0);
    w1.castShadow=w2.castShadow=false;bg.add(w1);bg.add(w2);
    bg.position.set(rand(-180,180),rand(34,58),rand(-180,180));
    scene.add(bg);
    birds.push({g:bg,w1:w1,w2:w2,ang:rand(0,6.28),speed:rand(6,11),phase:rand(0,6.28),cx:bg.position.x,cz:bg.position.z,r:rand(35,90)});
  }
})();
/* campfire builder (also used for player camps) */
var campfires=[];
function makeCampfire(x,z,withTent){
  var g=new THREE.Group(),gy=groundH(x,z);
  for(var i=0;i<8;i++){
    var a=i/8*Math.PI*2;
    var st=new THREE.Mesh(new THREE.DodecahedronGeometry(0.34,0),MAT.rock);
    st.position.set(Math.cos(a)*1.05,0.2,Math.sin(a)*1.05);st.castShadow=true;g.add(st);
  }
  for(var l=0;l<4;l++){
    var log=cyl(0.13,0.13,1.5,MAT.darkWood,0,0.24,0,7);
    log.rotation.z=Math.PI/2;log.rotation.y=l*Math.PI/4;g.add(log);
  }
  var flame=cone(0.52,1.5,std({color:0xff8a2a,emissive:0xdd6600,emissiveIntensity:1.6,transparent:true,opacity:.92}),0,0.95,0,9);
  flame.castShadow=false;g.add(flame);
  var flame2=cone(0.3,1.0,std({color:0xffd23d,emissive:0xcc9900,emissiveIntensity:1.8,transparent:true,opacity:.95}),0,0.85,0,8);
  flame2.castShadow=false;g.add(flame2);
  var light;
  if(campfires.length<3){light=new THREE.PointLight(0xff9a3d,1.05,15,1.7);light.position.y=1.6;g.add(light)}
  else light={intensity:0};
  if(withTent){
    var tent=roofPrism(3.6,2.2,4.2,std({color:0xa8845c,map:canvasTex,bumpMap:canvasTex,bumpScale:.03,roughness:1}));
    tent.position.set(3.4,0,0.6);tent.rotation.y=0.5;g.add(tent);
    g.add(box(2.2,0.35,0.8,MAT.darkWood,-2.6,0.35,1.2));
  }
  g.position.set(x,gy,z);scene.add(g);
  var cf={group:g,x:x,z:z,flame:flame,flame2:flame2,light:light};
  campfires.push(cf);
  addInteract(x,z,3.6,"<b>E</b> cozinhar / descansar na fogueira",function(){useCampfire(cf)});
  return cf;
}
makeCampfire(-24,96,true);
makeCampfire(70,-78,false);
makeCampfire(-128,58,false);
