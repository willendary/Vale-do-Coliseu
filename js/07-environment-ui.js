/* ============================================================
   Vale do Coliseu — 07-environment-ui.js
   Ambiente e interface: ciclo dia/noite, clima e chuva;
   minimapa, mapa do mundo e bússola; telas de início, pausa,
   mapa e desmaio; qualidade adaptativa para rodar leve no
   iPhone; e o loop principal do jogo.
   No repositório GitHub: js/07-environment-ui.js
   ============================================================ */
"use strict";
/* ============ Environment: day/night, weather ============ */
var rainPoints=null,rainVel=null;
(function(){
  var N=IS_TOUCH?750:1400,pos=new Float32Array(N*3);rainVel=new Float32Array(N);
  for(var i=0;i<N;i++){
    pos[i*3]=rand(-55,55);pos[i*3+1]=rand(0,55);pos[i*3+2]=rand(-55,55);
    rainVel[i]=rand(26,38);
  }
  var geo=new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.BufferAttribute(pos,3));
  rainPoints=new THREE.Points(geo,new THREE.PointsMaterial({
    color:0xbdd8ee,size:0.32,transparent:true,opacity:0,depthWrite:false}));
  rainPoints.frustumCulled=false;scene.add(rainPoints);
})();
function lerpColor(target,a,b,t){target.copy(a).lerp(b,t)}
var _sunDir=new THREE.Vector3(),_camTarget=new THREE.Vector3();
var C={
  skyTopDay:new THREE.Color(0x2f6fb8),skyTopDusk:new THREE.Color(0x4a4a8a),skyTopNight:new THREE.Color(0x060d1e),
  skyMidDay:new THREE.Color(0x9fcbe8),skyMidDusk:new THREE.Color(0xf2a65e),skyMidNight:new THREE.Color(0x101e38),
  skyBotDay:new THREE.Color(0xe6f0dc),skyBotDusk:new THREE.Color(0xf7c98a),skyBotNight:new THREE.Color(0x16263e),
  fogDay:new THREE.Color(0xcfe4f2),fogDusk:new THREE.Color(0xe8b98a),fogNight:new THREE.Color(0x0e1a2c),
  sunDay:new THREE.Color(0xfff2d8),sunDusk:new THREE.Color(0xff9a4d),
  tmp:new THREE.Color(),tmp2:new THREE.Color()
};
var birdChirpT=4;
function updateEnvironment(dt){
  dayTime=(dayTime+dt/30)%24; /* full day ≈ 12 min */
  weatherT-=dt;
  if(weatherT<=0){
    weatherT=rand(75,150);
    var roll=Math.random();
    weather=roll<0.58?"clear":(roll<0.82?"cloudy":"rain");
    if(weather==="rain"&&state==="playing")toast("🌧️ Começou a chover no vale...");
  }
  rainAmt=lerp(rainAmt,weather==="rain"?1:0,dt*0.5);
  var sunAng=(dayTime-6)/12*Math.PI;
  var elev=Math.sin(sunAng);
  var dayF=smooth(-0.06,0.32,elev);
  var duskF=clamp(1-Math.abs(elev)*3.4,0,1)*smooth(-0.22,0.02,elev);
  var cloudF=weather==="clear"?0:(weather==="cloudy"?0.55:0.9);
  var px=player.x,pz=player.z;
  var sunDir=_sunDir.set(Math.cos(sunAng),Math.max(elev,-0.4),0.42).normalize();
  sun.position.set(px+sunDir.x*190,Math.max(14,sunDir.y*190),pz+sunDir.z*190);
  sun.target.position.set(px,0,pz);
  sun.intensity=(0.08+1.5*dayF)*(1-cloudF*0.55)*(1-rainAmt*0.35);
  lerpColor(sun.color,C.sunDusk,C.sunDay,smooth(0,0.55,elev));
  moonLight.position.set(px-sunDir.x*160,130,pz-60);
  moonLight.intensity=0.34*(1-dayF);
  hemi.intensity=0.22+0.58*dayF-cloudF*0.1;
  hemi.color.copy(C.tmp.setHex(0xcfe8ff)).lerp(C.tmp2.setHex(0x2a3a5e),1-dayF);
  /* sky */
  lerpColor(skyUni.top.value,C.skyTopNight,C.skyTopDay,dayF);
  skyUni.top.value.lerp(C.skyTopDusk,duskF*0.55);
  lerpColor(skyUni.mid.value,C.skyMidNight,C.skyMidDay,dayF);
  skyUni.mid.value.lerp(C.skyMidDusk,duskF*0.75);
  lerpColor(skyUni.bot.value,C.skyBotNight,C.skyBotDay,dayF);
  skyUni.bot.value.lerp(C.skyBotDusk,duskF*0.7);
  if(cloudF>0){skyUni.top.value.lerp(C.tmp.setHex(0x6a7a8a),cloudF*0.5);
               skyUni.mid.value.lerp(C.tmp.setHex(0x9aa8b2),cloudF*0.55)}
  lerpColor(scene.fog.color,C.fogNight,C.fogDay,dayF);
  scene.fog.color.lerp(C.fogDusk,duskF*0.6);
  scene.fog.near=lerp(120,52,Math.max(rainAmt,cloudF*0.5));
  scene.fog.far=lerp(540,300,Math.max(rainAmt*0.85,cloudF*0.45))*(0.45+0.55*dayF)*fogFarMul;
  sky.position.set(px,0,pz);
  sunBall.position.set(px+sunDir.x*660,Math.max(-40,sunDir.y*660),pz+sunDir.z*660);
  sunBall.material.color.copy(C.tmp.setHex(0xffb36b)).lerp(C.tmp2.setHex(0xfff3c8),smooth(0,0.5,elev));
  moonBall.position.set(px-sunDir.x*660,Math.max(-40,-sunDir.y*660)+60,pz-260);
  stars.position.set(px,0,pz);
  stars.material.opacity=0.9*(1-dayF)*(1-cloudF);
  renderer.toneMappingExposure=0.72+0.42*dayF;
  /* night lights */
  var nightF=1-dayF;
  if(Math.abs(nightF-(updateEnvironment._nightF||0))>0.02){
    updateEnvironment._nightF=nightF;
    windowMats.forEach(function(m){
    m.emissive.setHex(0xffb84d);m.emissiveIntensity=nightF*1.15;
      m.color.setHex(nightF>0.4?0xffd98a:0x3a4a5a);
    });
  }
  if(window.__lamps)window.__lamps.forEach(function(l){
    l.light.intensity=nightF*1.25;
    l.bulb.material.emissive.setHex(0xffc978);
    l.bulb.material.emissiveIntensity=nightF*2.2;
  });
  if(window.__lighthouseBeam){
    window.__lighthouseBeam.rotation.y+=dt*0.55;
    window.__lighthouseBeamMat.opacity=nightF*0.16;
    window.__lighthouseGlass.material.emissiveIntensity=0.4+nightF*2.4;
  }
  /* animated scenery */
  windT+=dt*(1+rainAmt*1.6);windUniform.value=windT;
  waterTex.offset.x+=dt*0.014;waterTex.offset.y+=dt*0.008;
  if(window.__foamCoast){
    foamTex.offset.y-=dt*0.32;
    window.__foamCoast.material.opacity=0.42+Math.sin(elapsed*1.7)*0.14;
  }
  if(window.__lakeFoam){
    var lf=1+Math.sin(elapsed*1.9)*0.012;
    window.__lakeFoam.scale.set((LAKE.rx-0.8)*lf,(LAKE.rz-0.8)*lf,1);
    window.__lakeFoam.material.opacity=0.24+Math.sin(elapsed*1.9+1)*0.1;
  }
  var mistF=clamp(1-Math.abs(dayTime-6.8)/2.2,0,1)+clamp(1-Math.abs(dayTime-19)/1.8,0,1)*0.7+rainAmt*0.55;
  mists.forEach(function(mi){
    mi.m.material.opacity=clamp(mistF,0,1)*0.15;
    mi.m.visible=qualityTier<3&&mistF>0.04;
    mi.m.position.x=mi.x+Math.sin(elapsed*0.07+mi.phase)*4;
  });
  if(window.__fireflies){
    var ffOp=nightF*(1-rainAmt)*0.95;
    window.__fireflies.material.opacity=qualityTier>=3?0:ffOp;
    window.__fireflies.visible=ffOp>0.03&&qualityTier<3;
    if(window.__fireflies.visible){
      var fpos=window.__fireflies.geometry.attributes.position;
      for(var fi2=0;fi2<window.__fireflyBase.length;fi2++){
        var fb=window.__fireflyBase[fi2];
        fpos.setXYZ(fi2,
          fb[0]+Math.sin(elapsed*0.7+fb[3])*1.6,
          fb[1]+Math.sin(elapsed*1.3+fb[3]*2)*0.45,
          fb[2]+Math.cos(elapsed*0.55+fb[3])*1.6);
      }
      fpos.needsUpdate=true;
    }
  }
  if(window.__lake){window.__lake.material.map.offset.x+=dt*0.01;window.__lake.material.map.offset.y-=dt*0.006}
  fallTex.offset.y-=dt*1.15;
  if(window.__mist){var ms=1+Math.sin(elapsed*2.3)*0.13;window.__mist.scale.set(1.3*ms,0.5*ms,0.8)}
  if(window.__fountain)window.__fountain.userData.jet.scale.y=1+Math.sin(elapsed*5.2)*0.16;
  if(window.__forgeFire)window.__forgeFire.scale.set(1,0.55+Math.sin(elapsed*9)*0.1,1);
  campfires.forEach(function(cf,i){
    var f=1+Math.sin(elapsed*10+i*2.1)*0.16+Math.sin(elapsed*23+i)*0.07;
    cf.flame.scale.set(f,f,f);cf.flame2.scale.set(2-f,2-f,2-f);
    cf.light.intensity=0.95+Math.sin(elapsed*11+i*3)*0.22+nightF*0.35;
  });
  if(windmillBlades)windmillBlades.rotation.z+=dt*(0.55+rainAmt*0.7);
  if(window.__castleFlag)window.__castleFlag.rotation.y=Math.sin(elapsed*2.6)*0.24;
  if(window.__colFlags)window.__colFlags.forEach(function(f,i){f.rotation.y=Math.sin(elapsed*3+i*1.3)*0.3});
  if(crowdMesh)crowdMesh.position.y=tournament.active?Math.abs(Math.sin(elapsed*6.5))*0.34:Math.sin(elapsed*1.8)*0.06;
  clouds.forEach(function(c){
    c.g.position.x+=c.speed*dt*(1+rainAmt*1.6);
    if(c.g.position.x>460)c.g.position.x=-460;
  });
  birds.forEach(function(b){
    b.ang+=dt*b.speed/b.r;
    var bx=b.cx+Math.cos(b.ang)*b.r,bz=b.cz+Math.sin(b.ang)*b.r;
    b.g.position.set(bx,42+Math.sin(elapsed*0.7+b.phase)*5,bz);
    b.g.rotation.y=-b.ang;
    var flap=Math.sin(elapsed*9+b.phase)*0.75;
    b.w1.rotation.z=flap;b.w2.rotation.z=-flap;
    b.g.visible=dayF>0.25&&rainAmt<0.5;
  });
  /* rain */
  rainPoints.material.opacity=rainAmt*0.75;
  rainPoints.visible=rainAmt>0.03;
  if(rainPoints.visible){
    var pos=rainPoints.geometry.attributes.position;
    for(var i=0;i<rainVel.length;i++){
      var y=pos.getY(i)-rainVel[i]*dt;
      if(y<0)y=55;
      pos.setY(i,y);
    }
    pos.needsUpdate=true;
    rainPoints.position.set(camera.position.x,groundH(player.x,player.z),camera.position.z);
  }
  if(rainGain)rainGain.gain.value=muted?0:rainAmt*0.075;
  if(ambientGain){
    var nearW=nearWater()||player.mode==="boat";
    ambientGain.gain.value=muted?0:(nearW?0.085:0.042)*(0.7+dayF*0.5);
  }
  birdChirpT-=dt;
  if(birdChirpT<=0){
    birdChirpT=rand(3.5,9);
    if(dayF>0.5&&rainAmt<0.3&&audioCtx&&state==="playing")SFX.bird();
  }
  /* HUD clock */
  var icon=dayTime>5.6&&dayTime<18.4?"☀️":(dayTime>=18.4&&dayTime<19.8?"🌇":"🌙");
  var clockTxt=icon+" "+fmtClock(dayTime);
  if(clockTxt!==updateEnvironment._clock){updateEnvironment._clock=clockTxt;$("clock").textContent=clockTxt;if($("bagClock"))$("bagClock").textContent=clockTxt}
  var weatherTxt=weather==="rain"?"🌧️ Chuva":(weather==="cloudy"?"⛅ Nublado":"Limpo");
  if(weatherTxt!==updateEnvironment._weather){updateEnvironment._weather=weatherTxt;$("weather").textContent=weatherTxt}
}
/* ============ Maps & compass ============ */
function makeMapCanvas(size,withLabels){
  var c=document.createElement("canvas");c.width=c.height=size;
  var g=c.getContext("2d"),img=g.createImageData(size,size);
  var WORLD=600;
  for(var y=0;y<size;y++)for(var x=0;x<size;x++){
    var wx=(x/size-0.5)*WORLD,wz=(y/size-0.5)*WORLD;
    var h=terrainH(wx,wz),r,gg,b;
    if(h<0.35){var depth=clamp((0.35-h)/6,0,1);r=lerp(84,22,depth);gg=lerp(158,84,depth);b=lerp(196,140,depth)}
    else if(h<1.15){r=226;gg=203;b=150}
    else if(h>23){r=242;gg=245;b=248}
    else if(h>16){r=141;gg=138;b=130}
    else{
      var n=hash(Math.floor(wx/9),Math.floor(wz/9));
      r=lerp(96,138,n);gg=lerp(150,182,n);b=lerp(70,92,n);
      if(dist2(wx,wz,-60,-90)<4900){r*=0.72;gg*=0.82;b*=0.72}
      if(dist2(wx,wz,95,68)<1600){r=168;gg=180;b=90}
    }
    if(riverDist(wx,wz)<5&&h>=0.35){r=84;gg=158;b=196}
    var ld=Math.pow((wx-LAKE.x)/LAKE.rx,2)+Math.pow((wz-LAKE.z)/LAKE.rz,2);
    if(ld<1){r=84;gg=158;b=196}
    var idx=(y*size+x)*4;
    img.data[idx]=r;img.data[idx+1]=gg;img.data[idx+2]=b;img.data[idx+3]=255;
  }
  g.putImageData(img,0,0);
  function px(wx){return (wx/WORLD+0.5)*size}
  function py(wz){return (wz/WORLD+0.5)*size}
  g.strokeStyle="rgba(154,122,82,.95)";g.lineWidth=Math.max(2,size/240);g.lineCap="round";
  ROADS.forEach(function(road){
    g.beginPath();
    road.forEach(function(p,i){if(i===0)g.moveTo(px(p[0]),py(p[1]));else g.lineTo(px(p[0]),py(p[1]))});
    g.stroke();
  });
  var spots=[[0,45,"Vila"],[95,68,"Fazenda"],[-78,128,"Coliseu"],[138,-48,"Castelo"],[-140,26,"Porto"],
             [62,-105,"Lago"],[54,-196,"Cachoeira"],[-232,-62,"Ilha"],[-214,128,"Ilha"],[-168,-38,"Farol"]];
  spots.forEach(function(s){
    g.fillStyle="#5c3a10";g.beginPath();g.arc(px(s[0]),py(s[1]),size/110,0,7);g.fill();
    g.fillStyle="#ffd98a";g.beginPath();g.arc(px(s[0]),py(s[1]),size/170,0,7);g.fill();
    if(withLabels){
      g.font="800 "+Math.round(size/34)+"px 'Segoe UI',sans-serif";
      g.textAlign="center";g.lineWidth=4;g.strokeStyle="rgba(30,20,10,.85)";
      g.strokeText(s[2],px(s[0]),py(s[1])-size/60);
      g.fillStyle="#fff3d8";g.fillText(s[2],px(s[0]),py(s[1])-size/60);
    }
  });
  g.fillStyle="#fff3d8";g.font="800 "+Math.round(size/26)+"px Georgia,serif";g.textAlign="center";
  g.fillText("N",size/2,size/22);
  return c;
}
var miniBase=makeMapCanvas(IS_TOUCH?150:190,false);
var worldBase=null;
var miniCtx=$("minimap").getContext("2d");
function drawMinimap(){
  var g=miniCtx,S=264;
  g.clearRect(0,0,S,S);
  g.save();
  g.beginPath();g.arc(S/2,S/2,S/2-2,0,7);g.clip();
  g.drawImage(miniBase,0,0,S,S);
  function px(wx){return (wx/600+0.5)*S}
  function py(wz){return (wz/600+0.5)*S}
  var q=QUESTS[questIdx];
  if(q&&q.target){
    var t=q.target();
    g.fillStyle="#ffd23d";g.strokeStyle="#5c3a10";g.lineWidth=2;
    g.beginPath();
    g.moveTo(px(t.x),py(t.z)-8);g.lineTo(px(t.x)+6,py(t.z));g.lineTo(px(t.x),py(t.z)+8);g.lineTo(px(t.x)-6,py(t.z));
    g.closePath();g.fill();g.stroke();
  }
  /* player arrow */
  var bearing=Math.atan2(Math.sin(player.heading),-Math.cos(player.heading));
  g.save();g.translate(px(player.x),py(player.z));g.rotate(bearing);
  g.fillStyle="#ffffff";g.strokeStyle="#2e6b4f";g.lineWidth=2.5;
  g.beginPath();g.moveTo(0,-10);g.lineTo(6.5,7);g.lineTo(0,3.5);g.lineTo(-6.5,7);g.closePath();
  g.fill();g.stroke();g.restore();
  g.restore();
  g.strokeStyle="rgba(216,178,106,.8)";g.lineWidth=3;
  g.beginPath();g.arc(S/2,S/2,S/2-2,0,7);g.stroke();
}
function drawWorldMap(){
  if(!worldBase)worldBase=makeMapCanvas(IS_TOUCH?210:260,true);
  var c=$("worldMap"),g=c.getContext("2d"),S=720;
  g.clearRect(0,0,S,S);g.drawImage(worldBase,0,0,S,S);
  function px(wx){return (wx/600+0.5)*S}
  function py(wz){return (wz/600+0.5)*S}
  var q=QUESTS[questIdx];
  if(q&&q.target){
    var t=q.target();
    g.fillStyle="#ffd23d";g.strokeStyle="#5c3a10";g.lineWidth=3;
    g.beginPath();
    g.moveTo(px(t.x),py(t.z)-17);g.lineTo(px(t.x)+12,py(t.z));g.lineTo(px(t.x),py(t.z)+17);g.lineTo(px(t.x)-12,py(t.z));
    g.closePath();g.fill();g.stroke();
  }
  g.fillStyle="#ffffff";g.strokeStyle="#2e6b4f";g.lineWidth=4;
  g.beginPath();g.arc(px(player.x),py(player.z),11,0,7);g.fill();g.stroke();
}
/* compass */
var cardinalEls=[];
(function(){
  var strip=$("compassStrip");
  [["N",0],["NE",45],["L",90],["SE",135],["S",180],["SO",225],["O",270],["NO",315]].forEach(function(c){
    var el=document.createElement("span");
    el.className="cardinal";el.textContent=c[0];el.dataset.bearing=c[1];
    strip.appendChild(el);cardinalEls.push(el);
  });
})();
var _questTargetCache=null,_questTargetT=0;
function updateCompassAndQuest(){
  var camBearing=Math.atan2(Math.sin(camYaw),-Math.cos(camYaw))*180/Math.PI;
  var wrap=$("compass"),W=wrap.clientWidth||340;
  cardinalEls.forEach(function(el){
    var rel=((parseFloat(el.dataset.bearing)-camBearing+540)%360)-180;
    if(Math.abs(rel)>62){el.style.display="none";return}
    el.style.display="block";
    el.style.left=(W/2+rel*(W/130))+"px";
  });
  var q=QUESTS[questIdx];
  if(q&&q.target){
    if(!_questTargetCache||elapsed-_questTargetT>0.3){
      _questTargetCache=q.target();_questTargetT=elapsed;
    }
    var t=_questTargetCache;
    var dist=Math.hypot(t.x-player.x,t.z-player.z);
    var distTxt="◆ "+Math.round(dist)+" m · "+placeAt(t.x,t.z);
    if(distTxt!==updateCompassAndQuest._dist){
      updateCompassAndQuest._dist=distTxt;$("questDist").textContent=distTxt;
    }
    questMarker.visible=true;
    questMarker.position.set(t.x,groundH(t.x,t.z)+4.6+Math.sin(elapsed*2.6)*0.55,t.z);
    questMarker.rotation.y=elapsed*1.8;
    var qBearing=Math.atan2(t.x-player.x,-(t.z-player.z))*180/Math.PI;
    var rel=((qBearing-camBearing+540)%360)-180;
    var mark=$("questMark");
    if(Math.abs(rel)>62){mark.style.display="block";mark.style.left=(rel>0?W-14:14)+"px"}
    else{mark.style.display="block";mark.style.left=(W/2+rel*(W/130))+"px"}
  }else{
    if(updateCompassAndQuest._dist!==""){
      updateCompassAndQuest._dist="";$("questDist").textContent="";
    }
    questMarker.visible=false;
    $("questMark").style.display="none";
  }
  var placeTxt=placeAt(player.x,player.z);
  if(placeTxt!==updateCompassAndQuest._place){
    updateCompassAndQuest._place=placeTxt;$("placeName").textContent=placeTxt;if($("bagPlace"))$("bagPlace").textContent=placeTxt;
  }
}
/* ============ UI wiring ============ */
function startGame(){
  if(state==="playing")return;
  ensureAudio();
  state="playing";document.body.classList.add("playing");
  $("startScreen").hidden=true;$("pauseScreen").hidden=true;
  camYaw=player.heading;camPitch=0.42;
  if(IS_TOUCH)camDist=viewH()>viewW()?20.5:16.5;
  /* fullscreen where the browser allows it (Android); iPhone Safari just uses the full viewport */
  try{
    var de=document.documentElement;
    if(IS_TOUCH&&de.requestFullscreen&&!document.fullscreenElement){
      var fp=de.requestFullscreen({navigationUI:"hide"});
      if(fp&&fp.catch)fp.catch(function(){});
    }
  }catch(e){}
  setTimeout(fitViewport,120);
  toast(IS_TOUCH?
    "👆 Toca onde quer ir ◆ Missão: "+QUESTS[questIdx].title:
    "Missão: "+QUESTS[questIdx].title+" ◆ segue o marcador dourado!",4600);
  saveCheckpoint();
}
function togglePause(force){
  if(state==="menu"||state==="fainted")return;
  if(state==="playing"||force===true){
    state="paused";document.body.classList.remove("playing");
    $("pauseStats").textContent="🪙 "+player.coins+" moedas · ⚔️ "+kills+" perigos espantados · 🐟 "+fishCaught+" peixes · Missão: "+QUESTS[questIdx].title;
    $("pauseScreen").hidden=false;
  }else{
    state="playing";document.body.classList.add("playing");
    $("pauseScreen").hidden=true;ensureAudio();
  }
}
function toggleMap(force){
  mapOpen=force!==undefined?force:!mapOpen;
  $("mapOverlay").hidden=!mapOpen;
  if(mapOpen)drawWorldMap();
}
$("startBtn").addEventListener("click",startGame);
$("resumeBtn").addEventListener("click",function(){togglePause()});
$("pauseBtn").addEventListener("click",function(){togglePause()});
$("mapBtn").addEventListener("click",function(){toggleMap()});
$("closeMapBtn").addEventListener("click",function(){toggleMap(false)});
$("mapOverlay").addEventListener("click",function(e){if(e.target===this)toggleMap(false)});
function syncMuteBtns(){
  var label=muted?"🔇 Som desligado":"🔊 Som ligado";
  $("muteBtn").textContent=muted?"🔇":"🔊";
  if($("muteBtnPause"))$("muteBtnPause").textContent=label;
}
function toggleMute(){
  ensureAudio();muted=!muted;syncMuteBtns();
  if(ambientGain)ambientGain.gain.value=muted?0:0.045;
  if(rainGain&&muted)rainGain.gain.value=0;
}
$("muteBtnPause").addEventListener("click",toggleMute);
$("muteBtn").addEventListener("click",toggleMute);
$("wakeBtn").addEventListener("click",function(){
  $("faintScreen").hidden=true;
  player.hp=62;player.food=Math.max(player.food,45);
  player.coins=Math.max(0,player.coins-Math.floor(player.coins*0.1));
  player.x=4;player.z=58;player.mode="foot";player.target=null;player.combatTarget=null;
  player.heading=Math.PI;camYaw=Math.PI;
  state="playing";document.body.classList.add("playing");
  updateHud();toast("Você acordou na vila. Come algo e segue em frente. 🍎");
});
$("exportBtn").addEventListener("click",function(){
  saveCheckpoint();
  var blob=new Blob([JSON.stringify(checkpoint,null,2)],{type:"application/json"});
  var a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download="vale-do-coliseu-salvamento.json";
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
  toast("Salvamento exportado. 📁");
});
$("importBtn").addEventListener("click",function(){$("importFile").click()});
$("importFile").addEventListener("change",function(){
  var file=this.files[0];if(!file)return;
  var reader=new FileReader();
  reader.onload=function(){
    try{
      applySave(JSON.parse(reader.result));
      toast("Salvamento importado! Bem-vindo de volta ao vale.");
      togglePause();
    }catch(e){toast("Esse arquivo não é um salvamento válido.")}
  };
  reader.readAsText(file);this.value="";
});
/* prompt */
function updatePrompt(){
  var el=$("prompt");
  var interactReady=false,fishReady=false;
  if(state!=="playing"||mapOpen){
    el.style.display="none";
    $("interactBtn").classList.remove("ready","show");
    $("fishBtn").classList.remove("ready","show");
    return;
  }
  var html="";
  if(fishing.state==="bite"){html=IS_TOUCH?"🎣 <b>PESCAR</b> AGORA! Fisga!":"🎣 <b>F</b> AGORA! Fisga!";fishReady=true}
  else if(fishing.state==="casting")html="🎣 Lançando a linha...";
  else if(fishing.state==="reeling")html="🎣 Recolhendo! Segura firme!";
  else if(fishing.state==="waiting")html="🎣 Boia na água... esperando o peixe";
  else if(player.mode==="horse"){html=IS_TOUCH?"":"🐴 <b>Shift</b> galopar · <b>E</b> descer do cavalo";interactReady=true}
  else if(player.mode==="boat"){html=IS_TOUCH?"":"⛵ Navegando · <b>E</b> perto da margem para desembarcar";interactReady=true}
  else{
    var it=nearestInteract();
    if(it){
      html=IS_TOUCH?it.label.replace("<b>E</b>","<b>AGIR</b>"):it.label;
      interactReady=true;
    }
    else if(nearWater()){html=IS_TOUCH?"🎣 <b>PESCAR</b> aqui":"🎣 <b>F</b> pescar aqui";fishReady=true}
    else if(player.diving)html=IS_TOUCH?"":"🫧 Mergulhando · <b>V</b> volta à superfície";
    else if(player.swimming)html=IS_TOUCH?"":"🏊 Nadando · <b>V</b> mergulha";
  }
  $("interactBtn").classList.toggle("ready",interactReady);
  $("fishBtn").classList.toggle("ready",fishReady);
  /* contextual buttons only take screen space when they can be used */
  $("interactBtn").classList.toggle("show",interactReady);
  $("fishBtn").classList.toggle("show",fishReady||fishing.state!=="idle");
  if(html){if(el.innerHTML!==html)el.innerHTML=html;el.style.display="block"}
  else el.style.display="none";
}
/* ============ Adaptive quality (keeps iPhone/Safari smooth) ============ */
var fogFarMul=IS_TOUCH?0.82:1;
var qualityTier=LOW_POWER?3:(IS_TOUCH?1:0),qualityMax=qualityTier,qualityToastShown=false;
function applyQuality(tier){
  qualityTier=tier;
  var dpr=window.devicePixelRatio||1;
  if(tier<=0){renderer.setPixelRatio(Math.min(dpr,1.35));fogFarMul=1}
  else if(tier===1){renderer.setPixelRatio(Math.min(dpr,1.5));fogFarMul=0.82}
  else if(tier===2){renderer.setPixelRatio(Math.min(dpr,1.12));fogFarMul=0.68}
  else{renderer.setPixelRatio(0.82);fogFarMul=0.54}
  renderer.setSize(viewW(),viewH());
  sun.castShadow=!LOW_POWER&&tier<3;
  var ext=tier>=2?52:(IS_TOUCH?68:95);
  sun.shadow.camera.left=-ext;sun.shadow.camera.right=ext;
  sun.shadow.camera.top=ext;sun.shadow.camera.bottom=-ext;
  sun.shadow.camera.updateProjectionMatrix();
  if(window.__grass)window.__grass.visible=tier<2;
  if(window.__flowers)window.__flowers.visible=tier<2;
  if(window.__treeMeshes)window.__treeMeshes.forEach(function(m){m.castShadow=tier<3});
  if(window.__rocks)window.__rocks.castShadow=tier<2;
  if(window.__crops)window.__crops.forEach(function(m){m.castShadow=tier<2});
  clouds.forEach(function(c){c.g.visible=tier<3});
  if(crowdMesh)crowdMesh.visible=tier<3;
  if(footprintMesh)footprintMesh.visible=tier<3;
  if(rainPoints)rainPoints.geometry.setDrawRange(0,tier>=3?0:(tier===2?420:100000));
}
var fpsAcc=0,fpsFrames=0,fpsWindowT=0,qualityCooldown=0,goodWindows=0;
function adaptQuality(rawDt){
  if(LOW_POWER)return;
  fpsAcc+=rawDt;fpsFrames++;fpsWindowT+=rawDt;
  qualityCooldown=Math.max(0,qualityCooldown-rawDt);
  if(fpsWindowT<2.4)return;
  var fps=fpsFrames/Math.max(fpsAcc,0.001);
  fpsAcc=0;fpsFrames=0;fpsWindowT=0;
  if(qualityCooldown>0)return;
  if(fps<37&&qualityTier<3){
    applyQuality(qualityTier+1);
    qualityCooldown=4;goodWindows=0;
    if(IS_TOUCH&&qualityTier>=2&&!qualityToastShown&&state==="playing"){
      qualityToastShown=true;
      toast("📱 Modo leve ligado para o jogo rodar liso no celular.",3200);
    }
  }else if(fps>56&&qualityTier>qualityMax){
    if(++goodWindows>=3){applyQuality(qualityTier-1);qualityCooldown=5;goodWindows=0}
  }else goodWindows=0;
}
applyQuality(qualityTier);

/* ============ Main loop ============ */
boat.heading=-Math.PI/2;boat.group.rotation.y=boat.heading;
player.y=groundH(player.x,player.z);
playerRig.group.position.set(player.x,player.y,player.z);
playerRig.group.rotation.y=player.heading;
setWeapon("sword");updateQuestUI();updateHud();
var clock=new THREE.Clock(),miniT=0,hudT=0,menuT=0,promptT=0,compassT=0;
function animate(){
  requestAnimationFrame(animate);
  var rawDt=clock.getDelta();
  var dt=Math.min(rawDt,0.05);
  elapsed+=dt;
  adaptQuality(Math.min(rawDt,0.25));
  if(state==="playing"&&!mapOpen){
    updatePlayer(dt);
    updateNPCs(dt);
    updateEnemies(dt);
    checkQuest();
    hudT+=dt;
    if(hudT>0.25){hudT=0;updateHud()}
  }else if(state==="menu"){
    menuT+=dt;
    updateNPCs(dt*0.7);
    var orbitA=menuT*0.055;
    camera.position.set(Math.sin(orbitA)*58,27+Math.sin(menuT*0.13)*4,45+Math.cos(orbitA)*58);
    camera.lookAt(0,5,45);
    playerRig.group.position.set(player.x,player.y,player.z);
    animateHuman(playerRig,0,dt,0);
  }
  updateEnvironment(state==="paused"||mapOpen?dt*0.12:dt);
  if(window.updateModels)updateModels(state==="paused"||mapOpen?dt*0.12:dt);
  if(state!=="menu"){
    /* third-person camera */
    var targetY=player.y+2.1;
    var cx=player.x-Math.sin(camYaw)*Math.cos(camPitch)*camDist;
    var cz=player.z-Math.cos(camYaw)*Math.cos(camPitch)*camDist;
    var cy=targetY+Math.sin(camPitch)*camDist;
    cy=Math.max(cy,groundH(cx,cz)+1.6,waterYAt(cx,cz)+1.2);
    camera.position.lerp(_camTarget.set(cx,cy,cz),clamp(dt*7,0,1));
    /* in portrait, aim slightly above him so he sits lower and more of the path shows */
    var aimY=targetY+(IS_TOUCH&&viewH()>viewW()?1.35:0);
    camera.lookAt(player.x,aimY,player.z);
  }
  promptT+=dt;
  if(promptT>0.12){promptT=0;updatePrompt()}
  compassT+=dt;
  if(compassT>0.05){compassT=0;updateCompassAndQuest()}
  updateDestMarker();
  updateFootprints(dt);
  if(player.mode!=="horse"){
    reins.visible=false;
    horse.group.position.x=horse.x;horse.group.position.z=horse.z;
    horse.group.rotation.y=horse.heading;
    horse.speed=lerp(horse.speed,0,dt*4);
    animateHorse(horse,dt,false);
  }
  decoHorses.forEach(function(h){animateHorse(h,dt,false)});
  decoBoats.forEach(function(b,i){
    b.group.position.y=(b.baseY||0.35)+Math.sin(elapsed*1.25+i*2.1)*0.08;
    b.group.rotation.z=Math.sin(elapsed*0.95+i*1.7)*0.04;
    b.group.rotation.x=Math.cos(elapsed*0.8+i)*0.03;
    if(b.sail)b.sail.scale.x=0.8+Math.sin(elapsed*2.2+i)*0.12;
  });
  miniT+=dt;
  if(miniT>(IS_TOUCH?0.3:0.14)){miniT=0;drawMinimap()}
  renderer.render(scene,camera);
}
requestAnimationFrame(animate);
var sb=$("startBtn");sb.disabled=false;sb.textContent="▶ EXPLORAR O VALE";
