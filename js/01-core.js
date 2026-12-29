/* ============================================================
   Vale do Coliseu — 01-core.js
   Núcleo: utilidades, geografia do mundo (rio, lago, estradas,
   pontes, lugares), renderer/cena/câmera/luzes/céu, texturas
   procedurais, materiais e construtores de formas arredondadas
   (cápsulas, elipsoides, barris, caixas).
   No repositório GitHub: js/01-core.js
   Scripts clássicos em ordem: compartilham o escopo global,
   por isso a ordem das tags <script> no index.html importa.
   ============================================================ */
"use strict";
function $(id){return document.getElementById(id)}
function clamp(v,a,b){return v<a?a:(v>b?b:v)}
function lerp(a,b,t){return a+(b-a)*t}
function smooth(a,b,v){var t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
function rand(a,b){return a+Math.random()*(b-a)}
function randi(a,b){return Math.floor(rand(a,b+1))}
function choice(arr){return arr[Math.floor(Math.random()*arr.length)]}
function dist2(ax,az,bx,bz){var dx=ax-bx,dz=az-bz;return dx*dx+dz*dz}
function hash(x,z){var h=Math.sin(x*127.1+z*311.7)*43758.5453;return h-Math.floor(h)}
function fmtClock(h){var hh=Math.floor(h)%24,mm=Math.floor((h%1)*60);return (hh<10?"0":"")+hh+":"+(mm<10?"0":"")+mm}

/* ============ World geography ============ */
var RIVER=[[55,-215],[50,-165],[58,-128],[62,-105],[38,-62],[-2,-36],[-45,-18],[-85,-2],[-125,12],[-168,22]];
var LAKE={x:62,z:-105,rx:36,rz:27};
var FLATS=[[0,45,58,2.6],[95,68,40,2.8],[-78,128,46,2.4],[138,-48,42,7.2],[-140,26,30,1.7],[62,-105,0,0]];
function segDist(px,pz,a,b){
  var vx=b[0]-a[0],vz=b[1]-a[1],wx=px-a[0],wz=pz-a[1];
  var t=clamp((wx*vx+wz*vz)/(vx*vx+vz*vz),0,1);
  var dx=wx-vx*t,dz=wz-vz*t;return Math.sqrt(dx*dx+dz*dz);
}
function riverDist(x,z){var m=1e9;for(var i=0;i<RIVER.length-1;i++)m=Math.min(m,segDist(x,z,RIVER[i],RIVER[i+1]));return m}
function terrainH(x,z){
  var h=2.3+Math.sin(x*0.021)*Math.cos(z*0.017)*1.5+Math.sin(x*0.055+z*0.04)*0.55+Math.cos(z*0.07-x*0.03)*0.4;
  var north=smooth(165,255,-z); h+=north*(15+Math.sin(x*0.045)*5+hash(Math.floor(x/18),Math.floor(z/18))*6);
  var east=smooth(185,265,x); h+=east*(11+Math.cos(z*0.05)*4);
  var south=smooth(215,275,z); h+=south*6;
  /* islands in the ocean */
  h+=8.5*Math.exp(-dist2(x,z,-232,-62)/900);
  h+=7*Math.exp(-dist2(x,z,-214,128)/700);
  h+=5*Math.exp(-dist2(x,z,-196,-150)/500);
  /* ocean to the west */
  var oc=smooth(-148,-192,-(-x)); /* 0 inland -> 1 deep */
  oc=smooth(148,192,-x);
  h=lerp(h,-5.5,oc);
  /* lake basin */
  var ld=Math.sqrt(Math.pow((x-LAKE.x)/LAKE.rx,2)+Math.pow((z-LAKE.z)/LAKE.rz,2));
  if(ld<1.35)h=lerp(0.05,h,smooth(0.72,1.35,ld));
  /* river channel */
  var rd=riverDist(x,z);
  if(rd<13)h=lerp(Math.min(h,0.15),h,smooth(4.5,13,rd));
  /* settlements plateau */
  for(var i=0;i<FLATS.length;i++){
    var f=FLATS[i];if(!f[2])continue;
    var d=Math.sqrt(dist2(x,z,f[0],f[1]));
    if(d<f[2])h=lerp(f[3],h,smooth(f[2]*0.55,f[2],d));
  }
  return h;
}
var BRIDGES=[
  {x:27,z:-44,angle:Math.atan2(-35-45,48-0),len:26,wid:6,h:3.4},
  {x:-76,z:-6,angle:Math.atan2(-8-20,-75+40),len:26,wid:6,h:3.1}
];
var DOCKS=[{x:-158,z:26,angle:Math.PI,len:34,wid:5,h:1.5}];
function deckH(x,z,list){
  var best=-1e9;
  for(var i=0;i<list.length;i++){
    var b=list[i],dx=x-b.x,dz=z-b.z;
    var ca=Math.cos(-b.angle),sa=Math.sin(-b.angle);
    var lx=dx*ca-dz*sa,lz=dx*sa+dz*ca;
    if(Math.abs(lx)<b.len/2&&Math.abs(lz)<b.wid/2)best=Math.max(best,b.h);
  }
  return best;
}
function groundH(x,z){return Math.max(terrainH(x,z),deckH(x,z,BRIDGES),deckH(x,z,DOCKS))}
function waterYAt(x,z){
  var ld=Math.pow((x-LAKE.x)/LAKE.rx,2)+Math.pow((z-LAKE.z)/LAKE.rz,2);
  if(ld<1)return 1.02;
  if(riverDist(x,z)<6)return 0.72;
  return 0.35;
}
function inWater(x,z){return terrainH(x,z)<waterYAt(x,z)-0.25&&deckH(x,z,BRIDGES)<0&&deckH(x,z,DOCKS)<0}
function surfaceAt(x,z){
  if(inWater(x,z))return "water";
  var h=terrainH(x,z);
  if(dist2(x,z,0,45)<240||h>14.5)return "stone";
  if(h<1.3||riverDist(x,z)<8)return "sand";
  for(var r=0;r<ROADS.length;r++)for(var i=0;i<ROADS[r].length-1;i++)
    if(segDist(x,z,ROADS[r][i],ROADS[r][i+1])<3.4)return "dirt";
  return "grass";
}
function riverCurrent(x,z){
  var best=null,bd=1e9;
  for(var i=0;i<RIVER.length-1;i++){
    var d=segDist(x,z,RIVER[i],RIVER[i+1]);
    if(d<bd){bd=d;best=i}
  }
  if(bd>6.5)return null;
  var a=RIVER[best],b=RIVER[best+1];
  var dx=b[0]-a[0],dz=b[1]-a[1],dl=Math.hypot(dx,dz)||1;
  return {x:dx/dl,z:dz/dl,strength:1.5*(1-bd/6.5)};
}
var PLACES=[
  [0,45,52,"Vila do Vale"],[95,68,38,"Fazenda Boa Terra"],[-78,128,44,"Coliseu do Vale"],
  [138,-48,42,"Castelo da Colina"],[-140,26,34,"Porto das Gaivotas"],[62,-105,40,"Lago Cristal"],
  [52,-180,42,"Cachoeira Alta"],[-200,0,80,"Oceano Aberto"],[-232,-62,30,"Ilha do Farol Velho"],
  [-214,128,28,"Ilha das Palmeiras"],[0,-205,90,"Montanhas do Norte"],[215,40,80,"Colinas do Leste"],
  [-60,-90,70,"Floresta Sombria"],[40,150,80,"Campos do Sul"]
];
function placeAt(x,z){
  for(var i=0;i<PLACES.length;i++){var p=PLACES[i];if(dist2(x,z,p[0],p[1])<p[2]*p[2])return p[3]}
  return "Estradas do Vale";
}

/* ============ Renderer / scene ============ */
var IS_TOUCH=false;
try{
  IS_TOUCH=(window.matchMedia&&window.matchMedia("(pointer:coarse)").matches)||
    (("ontouchstart" in window)&&navigator.maxTouchPoints>0&&Math.min(window.innerWidth,window.innerHeight)<900);
}catch(e){}
if(IS_TOUCH)document.body.classList.add("touch");
var LOW_POWER=false;
try{
  var probeCanvas=document.createElement("canvas");
  var probeGl=probeCanvas.getContext("webgl")||probeCanvas.getContext("experimental-webgl");
  var dbg=probeGl&&probeGl.getExtension("WEBGL_debug_renderer_info");
  var rendererName=dbg?String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)):"";
  LOW_POWER=/swiftshader|llvmpipe|software/i.test(rendererName);
}catch(e){}
function viewW(){return (window.visualViewport&&window.visualViewport.width)||window.innerWidth}
function viewH(){return (window.visualViewport&&window.visualViewport.height)||window.innerHeight}
var renderer=new THREE.WebGLRenderer({antialias:!LOW_POWER&&!IS_TOUCH,powerPreference:"high-performance"});
renderer.setPixelRatio(LOW_POWER?0.62:(IS_TOUCH?Math.min(window.devicePixelRatio||1,1.5):Math.min(window.devicePixelRatio||1,1.35)));
renderer.setSize(viewW(),viewH());
renderer.shadowMap.enabled=!LOW_POWER;
renderer.shadowMap.type=IS_TOUCH?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.domElement.className="gl";
$("scene").appendChild(renderer.domElement);
var scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xcfe4f2,120,520);
var camera=new THREE.PerspectiveCamera(58,viewW()/viewH(),0.1,1200);
camera.position.set(0,26,95);
var fitQueued=false;
function fitViewport(){
  fitQueued=false;
  var w=viewW(),h=viewH();
  document.documentElement.style.setProperty("--app-height",h+"px");
  camera.aspect=w/h;
  /* wider FOV in portrait so the character and surroundings fit the narrow screen */
  camera.fov=IS_TOUCH?(h>w?70:60):58;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
}
function queueFit(){
  if(fitQueued)return;fitQueued=true;
  requestAnimationFrame(fitViewport);
}
window.addEventListener("resize",queueFit);
window.addEventListener("orientationchange",function(){setTimeout(fitViewport,60);setTimeout(fitViewport,350)});
if(window.visualViewport)window.visualViewport.addEventListener("resize",queueFit);
fitViewport();
/* keep browser gestures (scroll, pinch-zoom, double-tap zoom, callout) out of the game */
document.addEventListener("touchmove",function(e){
  if(e.target&&e.target.closest&&e.target.closest(".card"))return;
  e.preventDefault();
},{passive:false});
document.addEventListener("gesturestart",function(e){e.preventDefault()});
document.addEventListener("dblclick",function(e){e.preventDefault()});
document.addEventListener("contextmenu",function(e){if(IS_TOUCH)e.preventDefault()});
var hemi=new THREE.HemisphereLight(0xcfe8ff,0x6a7a52,0.75);scene.add(hemi);
var sun=new THREE.DirectionalLight(0xfff2d8,1.55);
sun.castShadow=!LOW_POWER;
sun.shadow.mapSize.set(IS_TOUCH?768:1024,IS_TOUCH?768:1024);
var shadowExtent=IS_TOUCH?68:95;
sun.shadow.camera.left=-shadowExtent;sun.shadow.camera.right=shadowExtent;
sun.shadow.camera.top=shadowExtent;sun.shadow.camera.bottom=-shadowExtent;
sun.shadow.camera.near=1;sun.shadow.camera.far=420;sun.shadow.bias=-0.0006;sun.shadow.radius=4;
scene.add(sun);scene.add(sun.target);
var moonLight=new THREE.DirectionalLight(0x8fb4e8,0);scene.add(moonLight);

/* sky dome */
var skyUni={top:{value:new THREE.Color(0x3d7dc4)},mid:{value:new THREE.Color(0x9fcbe8)},bot:{value:new THREE.Color(0xe8f2e2)}};
var sky=new THREE.Mesh(new THREE.SphereGeometry(760,24,14),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUni,
  vertexShader:"varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
  fragmentShader:"uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;"+
    "void main(){float t=normalize(vP).y;vec3 c=t>0.16?mix(mid,top,smoothstep(0.16,0.65,t)):mix(bot,mid,smoothstep(-0.08,0.16,t));gl_FragColor=vec4(c,1.0);}"
}));
scene.add(sky);
var sunBall=new THREE.Mesh(new THREE.SphereGeometry(17,16,12),new THREE.MeshBasicMaterial({color:0xffe9a8,fog:false}));
scene.add(sunBall);
var moonBall=new THREE.Mesh(new THREE.SphereGeometry(10,16,12),new THREE.MeshBasicMaterial({color:0xe8eef8,fog:false}));
scene.add(moonBall);
/* stars */
var starGeo=new THREE.BufferGeometry(),starPos=[];
for(var si=0;si<(IS_TOUCH?380:700);si++){
  var sa=rand(0,Math.PI*2),se=rand(0.08,1.4);
  starPos.push(Math.cos(sa)*Math.cos(se)*720,Math.sin(se)*720,Math.sin(sa)*Math.cos(se)*720);
}
starGeo.setAttribute("position",new THREE.Float32BufferAttribute(starPos,3));
var stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false}));
scene.add(stars);

/* ============ Procedural textures ============ */
function makeTex(size,fn,rep){
  var c=document.createElement("canvas");c.width=c.height=size;
  fn(c.getContext("2d"),size);
  var t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep,rep);
  t.encoding=THREE.sRGBEncoding;
  try{t.anisotropy=Math.min(IS_TOUCH?4:8,renderer.capabilities.getMaxAnisotropy())}catch(e){}
  return t;
}
function speckle(g,s,colors,n,rMin,rMax){
  for(var i=0;i<n;i++){g.fillStyle=choice(colors);g.globalAlpha=rand(0.25,0.85);
    g.beginPath();g.arc(rand(0,s),rand(0,s),rand(rMin,rMax),0,7);g.fill()}
  g.globalAlpha=1;
}
var grassTex=makeTex(256,function(g,s){
  g.fillStyle="#7fae56";g.fillRect(0,0,s,s);
  speckle(g,s,["#6b9c46","#93c168","#5d8c3e","#a8cc7d"],2600,1,3.2);
  g.strokeStyle="rgba(70,115,45,.7)";g.lineWidth=1;
  for(var i=0;i<900;i++){var x=rand(0,s),y=rand(0,s);g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-2,2),y-rand(3,7));g.stroke()}
},90);
var leafTex=makeTex(256,function(g,s){
  g.fillStyle="#4d7d38";g.fillRect(0,0,s,s);
  for(var i=0;i<2600;i++){
    var lx=rand(0,s),ly=rand(0,s),la=rand(0,6.28),ll=rand(5,13);
    g.strokeStyle=choice(["#3c662c","#5c9044","#6fa653","#2f5524","#86b85e"]);
    g.lineWidth=rand(1.6,3.2);g.beginPath();g.moveTo(lx,ly);
    g.lineTo(lx+Math.cos(la)*ll,ly+Math.sin(la)*ll);g.stroke();
  }
  speckle(g,s,["rgba(20,40,14,.35)","rgba(190,230,150,.28)"],500,0.8,2.6);
},3);

var dirtTex=makeTex(256,function(g,s){
  g.fillStyle="#9a7a52";g.fillRect(0,0,s,s);
  speckle(g,s,["#86663f","#b08c5e","#77572f","#c2a173"],1800,1.5,5);
  speckle(g,s,["#8d8578","#6f675c"],260,1,2.6);
},1);
var stoneTex=makeTex(256,function(g,s){
  g.fillStyle="#8d8a84";g.fillRect(0,0,s,s);
  var bh=32;
  for(var y=0;y<s;y+=bh){var off=(y/bh)%2?32:0;
    for(var x=-64;x<s;x+=64){
      g.fillStyle=choice(["#97938c","#83807a","#a19d95","#7a776f"]);
      g.fillRect(x+off+2,y+2,60,bh-4);
      speckle(g,s,["rgba(0,0,0,.12)","rgba(255,255,255,.1)"],4,1,3);
    }}
  g.strokeStyle="rgba(52,50,46,.85)";g.lineWidth=3;
  for(var y2=0;y2<=s;y2+=bh){g.beginPath();g.moveTo(0,y2);g.lineTo(s,y2);g.stroke()}
},1);
var plasterTex=makeTex(256,function(g,s){
  g.fillStyle="#e9dcc0";g.fillRect(0,0,s,s);
  speckle(g,s,["#dcc9a4","#f4ead2","#cdbb96"],700,2,9);
},1);
var woodTex=makeTex(256,function(g,s){
  g.fillStyle="#8a5f38";g.fillRect(0,0,s,s);
  for(var x=0;x<s;x+=36){
    g.fillStyle=choice(["#96693d","#7d5530","#a17142"]);g.fillRect(x+1,0,34,s);
    g.strokeStyle="rgba(60,38,18,.55)";g.lineWidth=1;
    for(var i=0;i<7;i++){var gx=x+rand(4,32);g.beginPath();g.moveTo(gx,0);
      g.bezierCurveTo(gx+rand(-3,3),s*0.33,gx+rand(-3,3),s*0.66,gx,s);g.stroke()}
  }
  g.fillStyle="rgba(45,28,12,.9)";
  for(var x2=0;x2<s;x2+=36)g.fillRect(x2,0,2,s);
},1);
function roofTexFn(base,shades){return function(g,s){
  g.fillStyle=base;g.fillRect(0,0,s,s);
  for(var y=0;y<s;y+=22){var off=(y/22)%2?16:0;
    for(var x=-32;x<s;x+=32){g.fillStyle=choice(shades);
      g.beginPath();g.arc(x+off+16,y+22,16,Math.PI,0);g.fill();
      g.strokeStyle="rgba(0,0,0,.3)";g.stroke()}}
}}
var roofRedTex=makeTex(256,roofTexFn("#9c4a34",["#a8543a","#8f4230","#b25f42","#7e3a2a"]),1);
var roofBlueTex=makeTex(256,roofTexFn("#3d5a78",["#46688a","#354f6a","#51759a"]),1);
var roofStrawTex=makeTex(256,function(g,s){
  g.fillStyle="#c2a15c";g.fillRect(0,0,s,s);
  for(var i=0;i<1600;i++){g.strokeStyle=choice(["#a9883f","#d6b96f","#96762f","#e4cd8a"]);
    g.lineWidth=1.4;var x=rand(0,s),y=rand(0,s);g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-2,2),y+rand(8,18));g.stroke()}
},1);
var waterTex=makeTex(256,function(g,s){
  g.fillStyle="#2e6f9e";g.fillRect(0,0,s,s);
  for(var i=0;i<130;i++){g.strokeStyle="rgba(200,235,255,"+rand(0.12,0.5).toFixed(2)+")";
    g.lineWidth=rand(1,2.4);var x=rand(0,s),y=rand(0,s),w=rand(14,52);
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+w/2,y-rand(2,6),x+w,y);g.stroke()}
  speckle(g,s,["#25648f","#3a84b4"],500,2,8);
},26);
var sandTex=makeTex(256,function(g,s){
  g.fillStyle="#dcc493";g.fillRect(0,0,s,s);
  speckle(g,s,["#cbb27e","#ecd9a8","#bfa56f"],1600,1,2.6);
},8);
var fallTex=makeTex(128,function(g,s){
  g.clearRect(0,0,s,s);
  for(var i=0;i<90;i++){g.strokeStyle="rgba(220,242,255,"+rand(0.35,0.9).toFixed(2)+")";
    g.lineWidth=rand(1.5,4);var x=rand(0,s);g.beginPath();g.moveTo(x,rand(-20,40));g.lineTo(x+rand(-3,3),s);g.stroke()}
},1);
fallTex.wrapS=fallTex.wrapT=THREE.RepeatWrapping;
var foamTex=makeTex(128,function(g,s){
  g.clearRect(0,0,s,s);
  for(var i=0;i<46;i++){
    g.strokeStyle="rgba(255,255,255,"+rand(0.35,0.95).toFixed(2)+")";
    g.lineWidth=rand(1.5,4);
    var y=rand(0,s);g.beginPath();g.moveTo(rand(-20,30),y);
    g.quadraticCurveTo(s/2,y+rand(-7,7),s-rand(-10,30),y+rand(-4,4));g.stroke();
  }
  speckle(g,s,["rgba(255,255,255,.8)"],160,0.8,2.4);
},1);

/* Detail textures (near-white, so the material color tints them).
   Every flat-color material gets one of these: nothing in the world
   is a smooth, textureless surface, even if an external PBR/GLB
   texture fails to load. */
function detailTex(size,fn,rep){return makeTex(size,fn,rep||2)}
var grainTex=detailTex(256,function(g,s){
  g.fillStyle="#f4f1ec";g.fillRect(0,0,s,s);
  speckle(g,s,["#ddd6ca","#ffffff","#c9c0b0","#e8e2d4"],3200,0.7,2.6);
  speckle(g,s,["rgba(90,75,55,.35)","rgba(255,255,255,.6)"],700,0.5,1.4);
});
var fabricTex=detailTex(256,function(g,s){
  g.fillStyle="#f2efe9";g.fillRect(0,0,s,s);
  for(var y=0;y<s;y+=4){g.fillStyle=y%8?"rgba(120,105,85,.28)":"rgba(255,255,255,.5)";g.fillRect(0,y,s,2)}
  for(var x=0;x<s;x+=4){g.fillStyle=x%8?"rgba(120,105,85,.20)":"rgba(255,255,255,.35)";g.fillRect(x,0,2,s)}
  speckle(g,s,["rgba(100,85,60,.25)","rgba(255,255,255,.5)"],500,0.6,1.8);
},3);
var furTex=detailTex(256,function(g,s){
  g.fillStyle="#e9e4da";g.fillRect(0,0,s,s);
  for(var i=0;i<2600;i++){
    var x=rand(0,s),y=rand(0,s),l=rand(9,26);
    g.strokeStyle=choice(["rgba(70,55,40,.5)","rgba(255,255,255,.65)","rgba(140,120,95,.5)","rgba(45,35,25,.45)"]);
    g.lineWidth=rand(0.8,2.0);g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+rand(-3,3),y+l*0.55,x+rand(-5,5),y+l);g.stroke();
  }
},3);
var leatherTex=detailTex(256,function(g,s){
  g.fillStyle="#efe9e0";g.fillRect(0,0,s,s);
  speckle(g,s,["#ddd2c2","#ffffff","#cbbca4"],900,3,11);
  g.strokeStyle="rgba(95,70,45,.4)";g.lineWidth=1;
  for(var i=0;i<130;i++){var x=rand(0,s),y=rand(0,s);
    g.beginPath();g.moveTo(x,y);g.lineTo(x+rand(-26,26),y+rand(-9,9));g.stroke()}
},2);
var metalTex=detailTex(256,function(g,s){
  g.fillStyle="#f0f0f2";g.fillRect(0,0,s,s);
  for(var y=0;y<s;y+=2){g.fillStyle="rgba(90,100,115,"+rand(0.05,0.3).toFixed(2)+")";g.fillRect(0,y,s,1)}
  for(var i=0;i<70;i++){g.strokeStyle=choice(["rgba(255,255,255,.75)","rgba(70,80,95,.5)"]);
    g.lineWidth=rand(0.6,1.6);var yy=rand(0,s),xx=rand(0,s);
    g.beginPath();g.moveTo(xx,yy);g.lineTo(xx+rand(24,110),yy+rand(-4,4));g.stroke()}
  speckle(g,s,["rgba(105,85,60,.3)","rgba(60,65,75,.3)"],260,0.6,2.2);
},2);
var canvasTex=detailTex(256,function(g,s){
  g.fillStyle="#f5f0e2";g.fillRect(0,0,s,s);
  for(var y=0;y<s;y+=3){g.fillStyle="rgba(150,130,95,.18)";g.fillRect(0,y,s,1)}
  for(var x=0;x<s;x+=3){g.fillStyle="rgba(150,130,95,.13)";g.fillRect(x,0,1,s)}
  g.strokeStyle="rgba(120,95,60,.75)";g.lineWidth=2.4;
  for(var sy=42;sy<s;sy+=64){g.beginPath();g.moveTo(0,sy);g.lineTo(s,sy);g.stroke();
    g.strokeStyle="rgba(120,95,60,.45)";g.lineWidth=1.2;g.setLineDash([6,5]);
    g.beginPath();g.moveTo(0,sy+7);g.lineTo(s,sy+7);g.stroke();g.setLineDash([]);
    g.strokeStyle="rgba(120,95,60,.75)";g.lineWidth=2.4;}
  speckle(g,s,["rgba(160,135,90,.28)","rgba(255,255,255,.55)"],600,1,4);
},1);
var hayTex=detailTex(256,function(g,s){
  g.fillStyle="#f3e3ae";g.fillRect(0,0,s,s);
  for(var i=0;i<2200;i++){
    g.strokeStyle=choice(["rgba(165,125,40,.65)","rgba(255,244,190,.8)","rgba(120,90,30,.55)","rgba(215,175,80,.7)"]);
    g.lineWidth=rand(1,2.4);var x=rand(0,s),y=rand(0,s),a=rand(0,6.28),l=rand(12,34);
    g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
  }
},3);
var snowTex=detailTex(256,function(g,s){
  g.fillStyle="#f7fafc";g.fillRect(0,0,s,s);
  speckle(g,s,["#dde8f2","#ffffff","#c9d9ea"],1600,1.5,6);
  speckle(g,s,["rgba(255,255,255,.95)","rgba(170,200,230,.6)"],500,0.5,1.3);
},4);
var glassTex=detailTex(256,function(g,s){
  var gr=g.createLinearGradient(0,0,s,s);
  gr.addColorStop(0,"#dfeef8");gr.addColorStop(0.45,"#9fc2d8");
  gr.addColorStop(0.62,"#eaf6ff");gr.addColorStop(1,"#7fa8c4");
  g.fillStyle=gr;g.fillRect(0,0,s,s);
  g.fillStyle="rgba(255,255,255,.55)";
  g.beginPath();g.moveTo(s*0.12,s);g.lineTo(s*0.55,0);g.lineTo(s*0.78,0);g.lineTo(s*0.35,s);g.fill();
  speckle(g,s,["rgba(255,255,255,.5)","rgba(70,100,130,.35)"],240,0.6,2);
},1);

/* materials */
var stdCache={};
function std(o){
  o=Object.assign({},o);
  /* never a flat, textureless surface: color-only materials get a
     procedural grain map + bump as their texture */
  if(!o.map){o.map=grainTex;if(!o.bumpMap){o.bumpMap=grainTex;o.bumpScale=o.bumpScale||0.018}}
  var key=[o.color||"",o.roughness||"",o.metalness||"",o.flatShading?1:0,
    o.map?o.map.uuid:"",o.bumpMap?o.bumpMap.uuid:"",o.bumpScale||"",
    o.emissive||"",o.emissiveIntensity||"",o.transparent?1:0,o.opacity||"",
    o.side||"",o.vertexColors?1:0].join("|");
  if(!stdCache[key])stdCache[key]=new THREE.MeshStandardMaterial(o);
  return stdCache[key];
}
var MAT={
  plaster:std({color:0xe6d2a8,map:plasterTex,bumpMap:plasterTex,bumpScale:.05,roughness:.92}),
  stone:std({map:stoneTex,bumpMap:stoneTex,bumpScale:.09,roughness:.95,side:THREE.DoubleSide}),
  wood:std({map:woodTex,bumpMap:woodTex,bumpScale:.05,roughness:.9}),
  darkWood:std({color:0x5d3f22,map:woodTex,bumpMap:woodTex,bumpScale:.05,roughness:.92}),
  roofRed:std({map:roofRedTex,bumpMap:roofRedTex,bumpScale:.05,roughness:.9}),
  roofBlue:std({map:roofBlueTex,bumpMap:roofBlueTex,bumpScale:.05,roughness:.85}),
  roofStraw:std({color:0xd9b96e,map:roofStrawTex,bumpMap:roofStrawTex,bumpScale:.06,roughness:1}),dirt:std({map:dirtTex,roughness:1}),
  sand:std({map:sandTex,roughness:1}),trunk:std({color:0x7a5636,map:woodTex,bumpMap:woodTex,bumpScale:.12,roughness:1}),
  leaf:std({color:0xa8d18c,map:leafTex,bumpMap:leafTex,bumpScale:.06,roughness:.95}),
  leaf2:std({color:0xc4e2a4,map:leafTex,bumpMap:leafTex,bumpScale:.06,roughness:.95}),
  pine:std({color:0x7fae8c,map:leafTex,bumpMap:leafTex,bumpScale:.05,roughness:.95}),
  rock:std({color:0xbdbab0,map:stoneTex,bumpMap:stoneTex,bumpScale:.14,roughness:1,flatShading:true}),
  iron:std({color:0x9aa4ae,map:metalTex,bumpMap:metalTex,bumpScale:.02,roughness:.35,metalness:.8}),
  gold:std({color:0xe8b83d,map:metalTex,bumpMap:metalTex,bumpScale:.015,roughness:.3,metalness:.85}),
  skin:std({color:0xe8b58c,roughness:.75}),
  white:std({color:0xf4f0e6,map:fabricTex,bumpMap:fabricTex,bumpScale:.02,roughness:.9}),
  windowGlow:std({color:0x8fb4cc,map:glassTex,roughness:.18,metalness:.35,emissive:0x000000}),
  water:new THREE.MeshPhongMaterial({map:waterTex,color:0x9fd4ee,transparent:true,opacity:.8,shininess:220,specular:0xeaf7ff})
};
var windUniform={value:0},windT=0;
function addWind(mat,strength){
  if(!mat||mat.userData.wind)return mat;
  mat.userData.wind=true;
  mat.onBeforeCompile=function(shader){
    shader.uniforms.uTime=windUniform;
    shader.vertexShader="uniform float uTime;\n"+shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n"+
      "#ifdef USE_INSTANCING\n vec3 ipos=vec3(instanceMatrix[3][0],instanceMatrix[3][1],instanceMatrix[3][2]);\n"+
      "#else\n vec3 ipos=vec3(0.0);\n#endif\n"+
      "float swayAmt=max(transformed.y,0.0)*"+strength+";\n"+
      "transformed.x+=sin(uTime*1.9+ipos.x*0.32+ipos.z*0.24)*swayAmt;\n"+
      "transformed.z+=cos(uTime*1.55+ipos.x*0.21-ipos.z*0.3)*swayAmt*0.7;");
  };
  mat.customProgramCacheKey=function(){return "wind"+strength};
  return mat;
}
/* scale UVs by real size so textures keep a believable density on
   big castle walls and small crates alike (no stretched smear) */
function scaleUVs(geo,su,sv){
  var uv=geo.attributes&&geo.attributes.uv;if(!uv)return geo;
  for(var i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*su,uv.getY(i)*sv);
  return geo;
}
function box(w,h,d,mat,x,y,z,ry){
  var f=clamp(Math.max(w,h,d)/2.4,0.4,7);
  var m=new THREE.Mesh(scaleUVs(new THREE.BoxGeometry(w,h,d),f,f),mat);
  m.position.set(x,y,z);if(ry)m.rotation.y=ry;
  m.castShadow=true;m.receiveShadow=true;return m;
}
function cyl(rt,rb,h,mat,x,y,z,seg){
  var m=new THREE.Mesh(scaleUVs(new THREE.CylinderGeometry(rt,rb,h,seg||12),
    clamp(Math.max(rt,rb)*1.5,0.4,7),clamp(h/2.4,0.4,7)),mat);
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function cone(r,h,mat,x,y,z,seg){
  var m=new THREE.Mesh(scaleUVs(new THREE.ConeGeometry(r,h,seg||12),
    clamp(r*1.4,0.4,7),clamp(h/2.6,0.4,7)),mat);
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function sph(r,mat,x,y,z,sx,sy,sz){
  var f=clamp(r*1.3,0.4,5);
  var m=new THREE.Mesh(scaleUVs(new THREE.SphereGeometry(r,14,11),f,f),mat);
  m.position.set(x,y,z);if(sx)m.scale.set(sx,sy,sz);
  m.castShadow=true;m.receiveShadow=true;return m;
}
/* rounded, organic character parts (lathe capsules, no voxel blocks) */
function capsuleMesh(r,len,mat,x,y,z){
  var pts=[],half=len/2,straight=Math.max(0.01,half-r),i,t,yy,xx;
  for(i=0;i<=12;i++){
    t=i/12;yy=-half+t*len;
    var over=Math.max(0,Math.abs(yy)-straight);
    xx=r*Math.sqrt(Math.max(0.0004,1-(over/r)*(over/r)));
    pts.push(new THREE.Vector2(Math.max(0.001,xx),yy));
  }
  var m=new THREE.Mesh(new THREE.LatheGeometry(pts,14),mat);
  m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;return m;
}
function ellip(r,mat,x,y,z,sx,sy,sz,noShadow){
  var m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),mat);
  m.position.set(x,y,z);m.scale.set(sx||1,sy||1,sz||1);
  m.castShadow=!noShadow;m.receiveShadow=true;return m;
}
function flareMesh(rTop,rBot,h,mat,x,y,z){
  var pts=[],i,t;
  for(i=0;i<=8;i++){t=i/8;
    pts.push(new THREE.Vector2(rTop+(rBot-rTop)*Math.pow(t,1.35),h/2-t*h));
  }
  var m=new THREE.Mesh(new THREE.LatheGeometry(pts,18),
    std({color:mat.color?mat.color.getHex():0x888888,map:mat.map||fabricTex,
      bumpMap:mat.bumpMap||fabricTex,bumpScale:.02,roughness:.95,side:THREE.DoubleSide}));
  m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function ringMesh(r,tube,mat,x,y,z){
  var m=new THREE.Mesh(new THREE.TorusGeometry(r,tube,8,22),mat);
  m.position.set(x,y,z);m.rotation.x=Math.PI/2;m.castShadow=true;return m;
}

/* bulged barrel with iron hoops; framed wooden crate */
var propPlaceholders=[];
function makeBarrel(r,h){
  var g=new THREE.Group();g.userData.propKind='barrel';g.userData.propR=r;g.userData.propH=h;propPlaceholders.push(g);
  var pts=[],i,t;
  for(i=0;i<=10;i++){t=i/10;
    pts.push(new THREE.Vector2(r*(0.82+0.2*Math.sin(t*Math.PI)),-h/2+t*h));
  }
  var body=new THREE.Mesh(new THREE.LatheGeometry(pts,16),
    std({color:0x8a5f36,map:woodTex,roughness:.9}));
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  [-0.34,0,0.34].forEach(function(f){
    var hoop=ringMesh(r*(0.86+0.18*Math.cos(f*Math.PI)),0.028,
      std({color:0x4a4540,map:metalTex,roughness:.55,metalness:.6}),0,f*h,0);
    g.add(hoop);
  });
  var lid=cyl(r*0.8,r*0.8,0.06,MAT.wood,0,h/2-0.02,0,16);g.add(lid);
  return g;
}
function makeCrate(size){
  var g=new THREE.Group();g.userData.propKind='crate';g.userData.propSize=size;propPlaceholders.push(g);
  g.add(box(size,size,size,MAT.wood,0,0,0));
  var e=size/2,t=size*0.13;
  [[-e,-e],[e,-e],[-e,e],[e,e]].forEach(function(c){
    g.add(box(t,size+0.04,t,MAT.darkWood,c[0],0,c[1]));
  });
  [-e,e].forEach(function(y){
    g.add(box(size+0.05,t,t,MAT.darkWood,0,y,e));
    g.add(box(size+0.05,t,t,MAT.darkWood,0,y,-e));
    g.add(box(t,t,size+0.05,MAT.darkWood,e,y,0));
    g.add(box(t,t,size+0.05,MAT.darkWood,-e,y,0));
  });
  var diag=box(size*1.32,t*0.9,0.05,MAT.darkWood,0,0,e+0.02);
  diag.rotation.z=Math.PI/4;g.add(diag);
  return g;
}
var colliders=[],interactables=[],npcs=[],enemies=[],arrows=[],particles=[],clouds=[],birds=[],mists=[];
var treeSpots=[],rockSpots=[],bushSpots=[];
function addCollider(x,z,r){colliders.push({x:x,z:z,r:r})}
function addInteract(x,z,r,label,fn){var it={x:x,z:z,r:r,label:label,fn:fn};interactables.push(it);return it}
