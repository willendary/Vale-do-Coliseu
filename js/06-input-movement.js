/* ============================================================
   Vale do Coliseu — 06-input-movement.js
   Controles e movimento: toque para mover, arrastar/pinça na
   câmera, botões de ação contextuais, mochila, teclado e
   controle conectado; deslocamento a pé, natação e mergulho,
   cavalgada, navegação/remada, poses das ações e IA de
   moradores e animais.
   No repositório GitHub: js/06-input-movement.js
   ============================================================ */
"use strict";
/* ============ Input ============ */
var keys={},camYaw=Math.PI,camPitch=0.42,camDist=17,mapOpen=false;
var padPrev={};
window.addEventListener("keydown",function(e){
  var k=e.key.toLowerCase();
  if([" ","arrowup","arrowdown","arrowleft","arrowright"].indexOf(k)>=0)e.preventDefault();
  if(e.repeat)return;
  keys[k]=true;
  if(state==="menu"&&(k==="enter"||k===" "))startGame();
  else if(k===" "||k==="j")playerAttack();
  else if(k==="e")doInteract();
  else if(k==="f")doFish();
  else if(k==="q")eatFood();
  else if(k==="c")buildCamp();
  else if(k==="v")doJump();
  else if(k==="1")setWeapon("sword");
  else if(k==="2")setWeapon("bow");
  else if(k==="3")setWeapon("spear");
  else if(k==="m")toggleMap();
  else if(k==="p"||k==="escape"){
    if(mapOpen)toggleMap(false);else togglePause();
  }
});
window.addEventListener("keyup",function(e){keys[e.key.toLowerCase()]=false});
function doJump(){
  if(state!=="playing"||player.mode!=="foot")return;
  if(player.swimming){
    ensureAudio();
    if(player.diving){player.diving=false;SFX.splash();burst(player.x,waterYAt(player.x,player.z)+0.2,player.z,0xcfeaff,10)}
    else if(waterYAt(player.x,player.z)-terrainH(player.x,player.z)>1.5){
      player.diving=true;SFX.splash();
      burst(player.x,waterYAt(player.x,player.z)+0.2,player.z,0xcfeaff,12);
      toast("🫧 Mergulhou! Fica de olho no ar.",2200);
    }else toast("Aqui é raso demais para mergulhar.");
    return;
  }
  if(!player.onGround)return;
  if(player.stam<8)return;
  player.vy=7.6;player.onGround=false;player.stam-=8;ensureAudio();noiseHit(0.08,0.05,700);
}
/* Tap = go there (main mobile movement). Drag = orbit camera. Pinch = zoom.
   Deltas are tracked manually: movementX is unreliable/absent for touch in Safari. */
var activePointers={},pointerCount=0,dragging=false,pinchDist=0,lastCamDragT=0;
var pendingAction=null,navFinal=null,navTries=0;
var stuckT=0,stuckX=0,stuckZ=0;
var raycaster=new THREE.Raycaster();
function clearNav(){pendingAction=null;navFinal=null;navTries=0}
function setMoveTarget(x,z){
  player.combatTarget=null;
  player.target={x:x,z:z};
  burst(x,Math.max(groundH(x,z),waterYAt(x,z))+0.5,z,0xffd23d,7);
}
function handleTap(clientX,clientY){
  if(state!=="playing"||mapOpen)return;
  ensureAudio();
  var nx=(clientX/viewW())*2-1,ny=-(clientY/viewH())*2+1;
  raycaster.setFromCamera({x:nx,y:ny},camera);
  var hits=raycaster.intersectObject(window.__terrain);
  var p;
  if(hits.length)p=hits[0].point;
  else{
    /* tapped water, a building or the horizon: project onto the ground plane instead of ignoring the tap */
    var plane=new THREE.Plane(new THREE.Vector3(0,1,0),-(player.y||0));
    p=new THREE.Vector3();
    if(!raycaster.ray.intersectPlane(plane,p))return;
  }
  p.x=clamp(p.x,-285,285);p.z=clamp(p.z,-285,285);
  /* cap how far one tap sends him, so he does not trek blindly across the whole map */
  var dx=p.x-player.x,dz=p.z-player.z,pd=Math.hypot(dx,dz),maxTap=78;
  if(pd>maxTap){p.x=player.x+dx/pd*maxTap;p.z=player.z+dz/pd*maxTap}
  clearNav();
  /* tapped an enemy? go fight it (generous radius for thumbs) */
  var foe=null,fd=IS_TOUCH?42:16;
  enemies.forEach(function(en){
    if(en.dead||!en.hostile)return;
    var d=dist2(en.x,en.z,p.x,p.z);if(d<fd){fd=d;foe=en}
  });
  if(foe&&player.mode!=="boat"){
    player.combatTarget=foe;player.target=null;
    toast("⚔️ Indo lutar com "+foe.name+"!",1500);return;
  }
  if(player.mode==="foot"){
    /* tapped a person / horse / boat / campfire / chest? walk there and act on arrival */
    var bestIt=null,bd=IS_TOUCH?64:36;
    interactables.forEach(function(it){
      var ix=it.x,iz=it.z;
      if(it.npc){ix=it.npc.x;iz=it.npc.z}
      if(it.horse){ix=horse.x;iz=horse.z}
      if(it.boat){ix=boat.x;iz=boat.z}
      var d=dist2(ix,iz,p.x,p.z);
      if(d<bd){bd=d;bestIt={it:it,x:ix,z:iz}}
    });
    if(bestIt){
      pendingAction={type:"interact",it:bestIt.it};
      setMoveTarget(bestIt.x,bestIt.z);
      return;
    }
    /* tapped a tree / rock / bush? walk up and gather it */
    var spots=[treeSpots,rockSpots,bushSpots],bestSpot=null,sd=IS_TOUCH?49:25;
    spots.forEach(function(list){
      list.forEach(function(o){
        var d=dist2(o.x,o.z,p.x,p.z);
        if(d<sd){sd=d;bestSpot=o}
      });
    });
    if(bestSpot){
      pendingAction={type:"gather",x:bestSpot.x,z:bestSpot.z};
      setMoveTarget(bestSpot.x,bestSpot.z);
      return;
    }
  }
  setMoveTarget(p.x,p.z);
}
renderer.domElement.addEventListener("pointerdown",function(e){
  e.preventDefault();
  try{renderer.domElement.setPointerCapture(e.pointerId)}catch(err){}
  activePointers[e.pointerId]={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,t:performance.now()};
  pointerCount=Object.keys(activePointers).length;
  if(pointerCount===2){
    var pts=Object.values(activePointers);
    pinchDist=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
    dragging=true; /* a pinch is never a tap */
  }else dragging=false;
});
renderer.domElement.addEventListener("pointermove",function(e){
  var rec=activePointers[e.pointerId];
  if(!rec)return;
  e.preventDefault();
  var moveX=e.clientX-rec.x,moveY=e.clientY-rec.y;
  rec.x=e.clientX;rec.y=e.clientY;
  if(pointerCount>=2){
    var pts=Object.values(activePointers);
    if(pts.length>=2){
      var d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
      if(pinchDist>0&&d>0)camDist=clamp(camDist*pinchDist/d,9,34);
      pinchDist=d;
    }
    lastCamDragT=performance.now();
    return;
  }
  var total=Math.hypot(e.clientX-rec.startX,e.clientY-rec.startY);
  if(!dragging&&total>(IS_TOUCH?13:7))dragging=true;
  if(dragging){
    camYaw-=moveX*0.0058;
    camPitch=clamp(camPitch+moveY*0.0042,0.08,1.25);
    lastCamDragT=performance.now();
  }
});
function endPointer(e,cancelled){
  var rec=activePointers[e.pointerId];
  if(!rec)return;
  delete activePointers[e.pointerId];
  pointerCount=Object.keys(activePointers).length;
  if(pointerCount<2)pinchDist=0;
  if(pointerCount>0)return;
  var wasDrag=dragging,dt=performance.now()-rec.t;
  dragging=false;
  if(cancelled||wasDrag||dt>550)return;
  handleTap(e.clientX,e.clientY);
}
renderer.domElement.addEventListener("pointerup",function(e){endPointer(e,false)});
renderer.domElement.addEventListener("pointercancel",function(e){endPointer(e,true)});
renderer.domElement.addEventListener("wheel",function(e){
  camDist=clamp(camDist+e.deltaY*0.02,9,34);
},{passive:true});
function bindBtn(id,fn,repeat){
  var el=$(id),timer=null;
  function stop(){if(timer){clearInterval(timer);timer=null}}
  el.addEventListener("pointerdown",function(e){
    e.preventDefault();e.stopPropagation();ensureAudio();fn();
    if(repeat){stop();timer=setInterval(fn,repeat)}
  });
  ["pointerup","pointercancel","pointerleave"].forEach(function(ev){
    el.addEventListener(ev,function(e){e.preventDefault();stop()});
  });
  el.addEventListener("click",function(e){e.preventDefault();e.stopPropagation()});
}
bindBtn("atkBtn",playerAttack,260); /* hold to keep swinging */
bindBtn("interactBtn",doInteract);
bindBtn("jumpBtn",doJump);
bindBtn("fishBtn",doFish);
$("eatBtn").addEventListener("click",function(){eatFood();$("inv").classList.remove("open")});
$("campBtn").addEventListener("click",function(){buildCamp();$("inv").classList.remove("open")});
$("bagBtn").addEventListener("click",function(e){
  e.stopPropagation();ensureAudio();$("inv").classList.toggle("open");
});
$("weaponBtn").addEventListener("click",function(){
  var order=["sword","bow","spear"];
  setWeapon(order[(order.indexOf(player.weapon)+1)%3]);
});
function toggleFullscreenLandscape(){
  ensureAudio();
  var de=document.documentElement;
  var req=de.requestFullscreen||de.webkitRequestFullscreen;
  if(document.fullscreenElement||document.webkitFullscreenElement){
    try{if(screen.orientation&&screen.orientation.unlock)screen.orientation.unlock()}catch(e){}
    var exit=document.exitFullscreen||document.webkitExitFullscreen;
    if(exit)exit.call(document);
    setTimeout(fitViewport,150);
    return;
  }
  if(!req){
    toast("📱 Gira o iPhone de lado: em paisagem a visão fica bem maior.",3600);
    return;
  }
  try{
    var fp=req.call(de,{navigationUI:"hide"});
    var after=function(){
      try{
        if(screen.orientation&&screen.orientation.lock){
          var lp=screen.orientation.lock("landscape");
          if(lp&&lp.catch)lp.catch(function(){});
        }
      }catch(e){}
      setTimeout(fitViewport,150);
    };
    if(fp&&fp.then)fp.then(after).catch(function(){
      toast("📱 Gira o celular de lado: em paisagem a visão fica bem maior.",3600);
    });
    else after();
  }catch(e){
    toast("📱 Gira o celular de lado: em paisagem a visão fica bem maior.",3600);
  }
}
$("fsBtnStart").addEventListener("click",toggleFullscreenLandscape);
$("fsBtnPause").addEventListener("click",toggleFullscreenLandscape);
document.addEventListener("fullscreenchange",function(){setTimeout(fitViewport,80)});
$("camBtn").addEventListener("click",function(){
  camYaw=player.heading;camPitch=0.42;lastCamDragT=performance.now();
  if(IS_TOUCH&&viewH()>viewW())camDist=Math.max(camDist,19);
});
$("minimapWrap").addEventListener("click",function(){if(state==="playing")toggleMap(true)});
$("quest").addEventListener("click",function(){this.classList.toggle("expanded")});
function inputVector(){
  var ix=0,iz=0;
  if(keys["a"]||keys["arrowleft"])ix-=1;
  if(keys["d"]||keys["arrowright"])ix+=1;
  if(keys["w"]||keys["arrowup"])iz+=1;
  if(keys["s"]||keys["arrowdown"])iz-=1;
  var run=!!keys["shift"];
  var pads=navigator.getGamepads?navigator.getGamepads():[];
  for(var i=0;i<pads.length;i++){
    var pad=pads[i];if(!pad||!pad.connected)continue;
    var ax=pad.axes[0]||0,ay=pad.axes[1]||0;
    if(Math.abs(ax)>0.24)ix+=ax;
    if(Math.abs(ay)>0.24)iz+=-ay;
    if(pad.buttons[14]&&pad.buttons[14].pressed)ix-=1;
    if(pad.buttons[15]&&pad.buttons[15].pressed)ix+=1;
    if(pad.buttons[12]&&pad.buttons[12].pressed)iz+=1;
    if(pad.buttons[13]&&pad.buttons[13].pressed)iz-=1;
    if((pad.buttons[10]&&pad.buttons[10].pressed)||(pad.buttons[6]&&pad.buttons[6].value>0.4))run=true;
    var rx=pad.axes[2]||0,ry=pad.axes[3]||0;
    if(Math.abs(rx)>0.24)camYaw-=rx*0.045;
    if(Math.abs(ry)>0.24)camPitch=clamp(camPitch+ry*0.03,0.08,1.25);
    function pressed(idx,name,fn){
      var down=pad.buttons[idx]&&pad.buttons[idx].pressed;
      if(down&&!padPrev[name])fn();
      padPrev[name]=down;
    }
    pressed(2,"atk",playerAttack);
    pressed(0,"jump",doJump);
    pressed(3,"interact",doInteract);
    pressed(1,"fish",doFish);
    pressed(9,"pause",function(){togglePause()});
    pressed(5,"weapon",function(){
      var order=["sword","bow","spear"];
      setWeapon(order[(order.indexOf(player.weapon)+1)%3]);
    });
    break;
  }
  var len=Math.hypot(ix,iz);
  if(len>1){ix/=len;iz/=len;len=1}
  var fx=Math.sin(camYaw),fz=Math.cos(camYaw);
  var rx2=-fz,rz2=fx;
  return {x:fx*iz+rx2*ix,z:fz*iz+rz2*ix,active:len>0.12,run:run,mag:len};
}
function angleLerp(a,b,t){
  var d=(b-a)%(Math.PI*2);
  if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;
  return a+d*clamp(t,0,1);
}
function collide(e,radius){
  for(var i=0;i<colliders.length;i++){
    var c=colliders[i],dx=e.x-c.x,dz=e.z-c.z,rr=radius+c.r;
    var d2=dx*dx+dz*dz;
    if(d2<rr*rr&&d2>0.0001){
      var d=Math.sqrt(d2);
      e.x=c.x+dx/d*rr;e.z=c.z+dz/d*rr;
    }
  }
  e.x=clamp(e.x,-292,292);e.z=clamp(e.z,-292,292);
}
/* ============ Movement & AI update ============ */
function updatePlayer(dt){
  player.attackCd=Math.max(0,player.attackCd-dt);
  player.attackT=Math.max(0,player.attackT-dt);
  player.invuln=Math.max(0,player.invuln-dt);
  var input=inputVector();
  var moveX=0,moveZ=0,wantSpeed=0;
  if(input.active){
    player.target=null;player.combatTarget=null;clearNav();
    moveX=input.x;moveZ=input.z;wantSpeed=input.mag;
  }else if(player.combatTarget){
    var foe=player.combatTarget;
    if(foe.dead)player.combatTarget=null;
    else{
      var dx=foe.x-player.x,dz=foe.z-player.z,d=Math.hypot(dx,dz);
      player.heading=angleLerp(player.heading,Math.atan2(dx,dz),dt*10);
      var reach=player.weapon==="bow"?13:(player.weapon==="spear"?3.4:2.5);
      if(d>reach){moveX=dx/d;moveZ=dz/d;wantSpeed=1}
      else playerAttack();
    }
  }else if(player.target){
    var tdx=player.target.x-player.x,tdz=player.target.z-player.z,td=Math.hypot(tdx,tdz);
    if(td<1.15){
      if(navFinal){player.target=navFinal;navFinal=null}
      else player.target=null;
    }else{moveX=tdx/td;moveZ=tdz/td;wantSpeed=td>7?1:0.72}
  }
  /* tap-to-move far away = run/gallop automatically (no Shift key on a phone) */
  var tapDist=player.target?Math.hypot(player.target.x-player.x,player.target.z-player.z):0;
  var foeDist=player.combatTarget?Math.hypot(player.combatTarget.x-player.x,player.combatTarget.z-player.z):0;
  var autoRun=wantSpeed>0&&player.mode!=="boat"&&(tapDist>13||foeDist>16);
  var running=wantSpeed>0&&player.stam>1&&(input.run||autoRun);
  if(running)player.stam=Math.max(0,player.stam-dt*(autoRun&&!input.run?6.5:13));
  else player.stam=Math.min(100,player.stam+dt*(wantSpeed>0?5:11));
  /* gentle camera follow behind tap-to-move, unless the player just dragged it */
  if(IS_TOUCH&&wantSpeed>0&&(player.target||player.combatTarget)&&
     performance.now()-lastCamDragT>3200&&player.mode!=="boat"){
    camYaw=angleLerp(camYaw,player.heading,dt*0.85);
  }
  var speed=0;
  if(player.mode==="boat"){
    var desired=null,prevHeading=boat.heading;
    if(wantSpeed>0)desired=Math.atan2(moveX,moveZ);
    if(desired!==null){
      boat.heading=angleLerp(boat.heading,desired,dt*1.5);
      boat.speed=lerp(boat.speed,11.5,dt*0.55);
    }else boat.speed=lerp(boat.speed,0,dt*0.7);
    boat.turnRate=lerp(boat.turnRate||0,(boat.heading-prevHeading)/Math.max(dt,0.001),dt*5);
    var nx=boat.x+Math.sin(boat.heading)*boat.speed*dt;
    var nz=boat.z+Math.cos(boat.heading)*boat.speed*dt;
    var bowX=nx+Math.sin(boat.heading)*4.2,bowZ=nz+Math.cos(boat.heading)*4.2;
    if(terrainH(bowX,bowZ)>0.55&&deckH(bowX,bowZ,DOCKS)<0){
      if(Math.abs(boat.speed)>2.6&&!boat.grounded){
        boat.grounded=true;SFX.scrape();
        burst(bowX,0.7,bowZ,0xe8d9ae,14,{spread:1.6,up:1.4,grav:4,opacity:0.8});
        toast("⛵ Encalhou na areia! Vira o barco para a água funda.",3200);
      }
      boat.speed*=Math.pow(0.02,dt);
      if(terrainH(nx,nz)<0.62){boat.x=nx;boat.z=nz}
    }else{
      boat.grounded=false;
      if(terrainH(nx,nz)<0.62||deckH(nx,nz,DOCKS)>0&&terrainH(nx,nz)<1.0){
        boat.x=nx;boat.z=nz;
      }else boat.speed*=0.25;
    }
    boat.x=clamp(boat.x,-295,295);boat.z=clamp(boat.z,-295,295);
    player.x=boat.x-Math.sin(boat.heading)*1.4;
    player.z=boat.z-Math.cos(boat.heading)*1.4;
    player.heading=boat.heading;speed=Math.abs(boat.speed);
    player.y=0.35;
    var waveAmp=0.07+clamp(speed/11,0,1)*0.1;
    boat.group.position.set(boat.x,
      0.35+Math.sin(elapsed*1.35+boat.x*0.05)*waveAmp,boat.z);
    boat.group.rotation.y=boat.heading;
    boat.group.rotation.z=Math.sin(elapsed*1.05+boat.z*0.04)*0.045
      -clamp(boat.turnRate,-1,1)*0.09*clamp(speed/8,0,1);
    boat.group.rotation.x=Math.cos(elapsed*0.85)*0.035-clamp(speed/11,0,1)*0.028;
    var fill=clamp(speed/10,0,1);
    boat.sail.scale.x=0.55+fill*0.75+Math.sin(elapsed*3.2)*0.05*(1-fill);
    boat.sail.rotation.y=Math.PI/2+Math.sin(elapsed*1.8)*0.06*(1.2-fill);
    if(boat.rudder)boat.rudder.rotation.y=clamp(-boat.turnRate*0.55,-0.6,0.6);
    var rowing=wantSpeed>0&&speed<6.5;
    boat.oars.forEach(function(oar,i){
      var side=i===0?-1:1;
      if(rowing){
        oar.rotation.x=Math.sin(elapsed*3.4)*0.5;
        oar.rotation.z=side*(0.32+Math.cos(elapsed*3.4)*0.14);
      }else{
        oar.rotation.x*=0.9;
        oar.rotation.z=side*0.5;
      }
    });
    if(speed>2.6&&qualityTier<3){
      if(Math.random()<dt*speed*1.5)
        burst(boat.x-Math.sin(boat.heading)*3.8,0.55,boat.z-Math.cos(boat.heading)*3.8,
          0xeaf7ff,4,{spread:1.5,up:0.55,grav:1.2,life:1.7,opacity:0.55,size:2.1,grow:1.8,area:1.8});
      if(speed>6&&Math.random()<dt*9)
        burst(bowX,0.6,bowZ,0xeaf7ff,4,{spread:1.7,up:1.5,grav:4.5,opacity:0.8});
    }
  }else if(player.mode==="horse"){
    var prevGait=horse.gait;
    speed=wantSpeed*(running?16.5:9.5);
    if(wantSpeed>0){
      var hd=Math.atan2(moveX,moveZ);
      horse.heading=angleLerp(horse.heading,hd,dt*4.2);
      var aheadX=horse.x+Math.sin(horse.heading)*3,aheadZ=horse.z+Math.cos(horse.heading)*3;
      var climb=groundH(aheadX,aheadZ)-groundH(horse.x,horse.z);
      if(climb>0.4)speed*=clamp(1-climb*0.16,0.42,1);
      var hx=horse.x+Math.sin(horse.heading)*speed*dt;
      var hz=horse.z+Math.cos(horse.heading)*speed*dt;
      var hDepth=waterYAt(hx,hz)-terrainH(hx,hz);
      if(inWater(hx,hz)&&hDepth>1.15){
        if(player.target){player.target=null;clearNav();
          toast("Água funda demais para o cavalo. Procura uma ponte ou margem rasa. 🐴",3000)}
        speed=0;
      }else{
        if(inWater(hx,hz)){
          speed*=0.45;
          hx=horse.x+Math.sin(horse.heading)*speed*dt;
          hz=horse.z+Math.cos(horse.heading)*speed*dt;
          if(Math.random()<dt*8)
            burst(hx,waterYAt(hx,hz)+0.18,hz,0xcfeaff,5,{spread:1.3,up:1.9});
        }
        horse.x=hx;horse.z=hz;
      }
    }
    collide(horse,1.15);
    horse.speed=lerp(horse.speed,speed,dt*5);
    horse.group.position.x=horse.x;horse.group.position.z=horse.z;
    horse.group.rotation.y=horse.heading;
    animateHorse(horse,dt,true);
    if(horse.gait==="gallop"&&prevGait!=="gallop"&&Math.random()<0.6)SFX.horse();
    horse.hoofAcc=(horse.hoofAcc||0)+horse.speed*dt;
    if(horse.hoofAcc>(horse.gait==="gallop"?4.6:2.7)&&horse.speed>1.2){
      horse.hoofAcc=0;
      var hSurf=surfaceAt(horse.x,horse.z);
      SFX.step(hSurf==="grass"?"dirt":hSurf);
      if((hSurf==="dirt"||hSurf==="sand")&&horse.speed>6)
        dustAt(horse.x-Math.sin(horse.heading)*1.2,groundH(horse.x,horse.z)+0.35,
          horse.z-Math.cos(horse.heading)*1.2,horse.gait==="gallop"?9:5,horse.gait==="gallop");
    }
    player.x=horse.x;player.z=horse.z;player.heading=horse.heading;
    player.y=horse.group.position.y+2.28;
    player.swimming=false;
    updateReins();
  }else{
    var prevX=player.x,prevZ=player.z;
    player.swimming=inWater(player.x,player.z);
    var depth=player.swimming?waterYAt(player.x,player.z)-terrainH(player.x,player.z):0;
    var wading=player.swimming&&depth<1.05&&!player.diving;
    if(!player.swimming&&player.diving)player.diving=false;
    if(player.swimming&&!player.wasSwimming&&depth>0.5){
      SFX.splash();
      burst(player.x,waterYAt(player.x,player.z)+0.18,player.z,0xcfeaff,12,{spread:1.8,up:2.6});
    }
    if(!player.swimming&&player.wasSwimming){
      player.wetT=9;
      burst(player.x,player.y+0.7,player.z,0x9fd0ff,8,{spread:0.8,up:0.7,grav:5});
    }
    player.wasSwimming=player.swimming;
    var base=player.diving?2.7:(player.swimming?(wading?3.1:3.9):(running?9.8:6.3));
    speed=wantSpeed*base;
    if(wantSpeed>0){
      var desiredH=Math.atan2(moveX,moveZ);
      player.heading=angleLerp(player.heading,desiredH,dt*9);
      var ox=player.x,oz=player.z;
      player.x+=moveX*speed*dt;player.z+=moveZ*speed*dt;
      collide(player,0.62);
      if(groundH(player.x,player.z)-groundH(ox,oz)>1.65&&player.onGround&&!player.swimming){
        player.x=ox;player.z=oz;
        if(player.target)player.target=null;
      }
    }
    if(player.lungeT>0){
      player.lungeT-=dt;
      var lungeF=Math.max(0,player.lungeT/0.22);
      player.x+=player.lungeX*lungeF*7.5*dt;
      player.z+=player.lungeZ*lungeF*7.5*dt;
      collide(player,0.62);
    }
    if(player.swimming){
      var cur=riverCurrent(player.x,player.z);
      if(cur){player.x+=cur.x*cur.strength*dt;player.z+=cur.z*cur.strength*dt}
      else if(player.x<-150)player.x+=Math.sin(elapsed*0.9)*0.55*dt;
      collide(player,0.62);
    }
    var traveled=Math.hypot(player.x-prevX,player.z-prevZ);
    if(traveled>0.001&&player.onGround){
      player.stepAcc+=traveled;player.footAcc+=traveled;
      var stride=running?2.6:1.9;
      if(player.stepAcc>stride){
        player.stepAcc=0;
        var surf=surfaceAt(player.x,player.z);
        SFX.step(surf);
        if(surf==="water"||wading)
          burst(player.x,waterYAt(player.x,player.z)+0.14,player.z,0xcfeaff,5,{spread:1.1,up:1.7});
        else if(running&&(surf==="dirt"||surf==="sand"))
          dustAt(player.x,groundH(player.x,player.z)+0.25,player.z,5,false);
      }
      if(player.footAcc>0.95){
        player.footAcc=0;
        var fsurf=surfaceAt(player.x,player.z);
        if(fsurf==="sand"||fsurf==="dirt")placeFootprint(player.x,player.z,player.heading);
      }
    }
    var gy=groundH(player.x,player.z);
    if(player.diving){
      var floorY=terrainH(player.x,player.z)+0.85;
      player.y=lerp(player.y,floorY,clamp(dt*2.4,0,1));
      player.vy=0;player.onGround=true;
      player.air=Math.max(0,player.air-dt*8.5);
      if(Math.random()<dt*2.4){
        burst(player.x,player.y+1.9,player.z,0xd8f2ff,3,
          {spread:0.35,up:1.5,grav:-2.6,life:1.1,opacity:0.75,size:0.75});
        if(Math.random()<0.4)SFX.bubble();
      }
      if(player.air<=0){
        player.diving=false;player.hp=Math.max(1,player.hp-6);
        SFX.splash();toast("🫧 Sem ar! Você subiu de uma vez para respirar.",2800);updateHud();
      }
    }else if(player.swimming){
      player.air=Math.min(100,player.air+dt*30);
      var sink=lerp(0.08,0.78,smooth(0.35,1.7,depth));
      var swimY=lerp(gy,waterYAt(player.x,player.z)-sink,smooth(0.25,1.1,depth));
      player.y=lerp(player.y,swimY+Math.sin(elapsed*2.1)*0.06,clamp(dt*5,0,1));
      player.vy=0;player.onGround=true;
      if(wantSpeed>0&&!wading&&Math.random()<dt*6)
        burst(player.x-Math.sin(player.heading)*0.7,waterYAt(player.x,player.z)+0.14,
          player.z-Math.cos(player.heading)*0.7,0xcfeaff,4,{spread:1.2,up:1.8});
    }else if(!player.onGround||player.y>gy+0.02){
      var fallV=player.vy;
      player.vy-=21*dt;player.y+=player.vy*dt;
      if(player.y<=gy){
        player.y=gy;player.vy=0;player.onGround=true;
        var landSurf=surfaceAt(player.x,player.z);
        SFX.step(landSurf==="water"?"water":"dirt");
        if(fallV<-6&&landSurf!=="water")dustAt(player.x,gy+0.25,player.z,9,true);
        if(landSurf==="water")burst(player.x,waterYAt(player.x,player.z)+0.2,player.z,0xcfeaff,14,{spread:2,up:3});
      }
    }else player.y=lerp(player.y,gy,clamp(dt*14,0,1));
    if(!player.diving&&player.air<100&&!player.swimming)player.air=Math.min(100,player.air+dt*40);
    if(player.wetT>0){
      player.wetT-=dt;
      applyWetLook(clamp(player.wetT/6,0,1));
      if(Math.random()<dt*3.2)
        burst(player.x,player.y+rand(0.4,1.3),player.z,0x9fd0ff,2,
          {spread:0.45,up:0.15,grav:6,life:0.6,opacity:0.8,size:0.6});
      if(player.wetT<=0)applyWetLook(0);
    }
    var airWrap=$("airWrap");
    if(player.diving||player.air<99){
      airWrap.hidden=false;
      $("airFill").style.width=player.air+"%";
    }else airWrap.hidden=true;
    $("underwater").style.opacity=player.diving?1:0;
  }
  player.speed=lerp(player.speed||0,speed,dt*7);
  /* arrived at a tapped person/object/tree: act on it */
  if(pendingAction&&player.mode==="foot"){
    var pa=pendingAction,ready=false;
    if(pa.type==="interact"){
      var ix=pa.it.x,iz=pa.it.z;
      if(pa.it.npc){ix=pa.it.npc.x;iz=pa.it.npc.z}
      if(pa.it.horse){ix=horse.x;iz=horse.z}
      if(pa.it.boat){ix=boat.x;iz=boat.z}
      ready=dist2(player.x,player.z,ix,iz)<Math.pow(Math.max(2.2,pa.it.r*0.92),2);
      if(ready){
        player.heading=Math.atan2(ix-player.x,iz-player.z);
        pendingAction=null;player.target=null;doInteract();
      }
    }else if(pa.type==="gather"){
      ready=dist2(player.x,player.z,pa.x,pa.z)<8.4;
      if(ready){
        player.heading=Math.atan2(pa.x-player.x,pa.z-player.z);
        pendingAction=null;player.target=null;playerAttack();
      }
    }
    if(!ready&&!player.target)pendingAction=null;
  }
  /* stuck against a wall/cliff/shore while tap-moving: sidestep, then give up cleanly */
  if(player.target&&player.mode!=="boat"){
    stuckT+=dt;
    if(stuckT>1.15){
      var moved=Math.hypot(player.x-stuckX,player.z-stuckZ);
      stuckT=0;stuckX=player.x;stuckZ=player.z;
      if(moved<0.55&&wantSpeed>0){
        if(navTries<2&&!navFinal){
          navTries++;
          var gx=player.target.x-player.x,gz=player.target.z-player.z,gd=Math.hypot(gx,gz)||1;
          var side=navTries===1?1:-1;
          navFinal=player.target;
          player.target={x:player.x+(-gz/gd)*7*side+gx/gd*2.5,
                         z:player.z+(gx/gd)*7*side+gz/gd*2.5};
        }else{
          player.target=null;clearNav();
          toast("Caminho bloqueado por aqui — toca num ponto mais perto ou contorna. 🧭",2800);
        }
      }
    }
  }else{stuckT=0;stuckX=player.x;stuckZ=player.z}
  /* hunger & regen */
  player.food=Math.max(0,player.food-dt*0.32);
  if(player.food<=0){player.hp-=dt*1.1;if(player.hp<=0){player.hp=1;toast("Você está faminto! Come alguma coisa (Q).")}}
  else if(player.food>45&&player.hp<player.maxHp)player.hp=Math.min(player.maxHp,player.hp+dt*0.55);
  /* rig placement + action poses */
  var rig=playerRig;
  player.blockT=Math.max(0,player.blockT-dt);
  var mountLift=0,mountSide=0;
  if(player.mountT>0){
    player.mountT=Math.max(0,player.mountT-dt);
    var mt=1-player.mountT/0.65;
    mountLift=Math.sin(mt*Math.PI)*0.85;
    mountSide=(1-mt)*1.5;
  }
  rig.group.position.set(
    player.x+Math.cos(player.heading)*mountSide,
    player.y+mountLift,
    player.z-Math.sin(player.heading)*mountSide);
  rig.group.rotation.y=player.heading;
  var swimDepthNow=player.swimming?waterYAt(player.x,player.z)-terrainH(player.x,player.z):0;
  rig.group.rotation.x=player.mode==="foot"&&player.swimming?
    (player.diving?1.02:lerp(0.1,0.8,smooth(0.4,1.6,swimDepthNow))):0;
  if(player.mode==="horse"){
    if(player.attackT>0)animateHuman(rig,0,dt,player.attackT);
    rig.legL.rotation.x=-0.62;rig.legR.rotation.x=-0.62;
    rig.legL.rotation.z=0.52;rig.legR.rotation.z=-0.52;
    rig.shinL.rotation.x=0.92;rig.shinR.rotation.x=0.92;
    rig.armL.rotation.x=-0.72;rig.armL.rotation.z=0.3;rig.foreL.rotation.x=-0.62;
    if(player.attackT<=0){rig.armR.rotation.x=-0.72;rig.armR.rotation.z=-0.3;rig.foreR.rotation.x=-0.62}
    rig.torso.rotation.x=0.08+clamp(horse.speed/14,0,1)*0.14;
    var gaitBounce=clamp(horse.speed/12,0,1);
    rig.group.position.y+=Math.abs(Math.sin(horse.phase*(horse.speed>11?1:2)))*0.14*gaitBounce;
    rig.group.rotation.x=Math.sin(horse.phase*(horse.speed>11?1:2))*0.06*gaitBounce;
  }else if(player.mode==="boat"){
    rig.legL.rotation.z=rig.legR.rotation.z=0;
    rig.legL.rotation.x=-1.3;rig.legR.rotation.x=-1.3;
    rig.shinL.rotation.x=1.38;rig.shinR.rotation.x=1.38;
    if(Math.abs(boat.speed)<6.5&&wantSpeed>0){
      var row=Math.sin(elapsed*3.4);
      rig.armL.rotation.x=-0.85+row*0.5;rig.armR.rotation.x=-0.85+row*0.5;
      rig.armL.rotation.z=0.72;rig.armR.rotation.z=-0.72;
      rig.foreL.rotation.x=rig.foreR.rotation.x=-(0.35+Math.max(0,row)*0.65);
      if(rig.torso)rig.torso.rotation.x=0.12+row*0.15;
    }else{
      rig.armR.rotation.x=0.5;rig.armR.rotation.z=-0.3;rig.foreR.rotation.x=-0.5;
      rig.armL.rotation.x=-0.4;rig.armL.rotation.z=0.35;rig.foreL.rotation.x=-0.55;
      if(rig.torso)rig.torso.rotation.x=0.05;
    }
  }else{
    rig.legL.rotation.z=rig.legR.rotation.z=0;
    animateHuman(rig,player.swimming?player.speed*0.55:player.speed,dt,player.attackT);
    if(fishing.state!=="idle"){
      var castSwing=fishing.state==="casting"?Math.sin((1-fishing.t/0.55)*Math.PI):0;
      rig.armR.rotation.x=-1.05-castSwing*1.5;
      rig.armL.rotation.x=-0.88-castSwing*1.2;
      rig.armR.rotation.z=-0.32;rig.armL.rotation.z=0.42;
      rig.foreR.rotation.x=-0.72-castSwing*0.5;rig.foreL.rotation.x=-0.95-castSwing*0.35;
      if(fishing.state==="reeling"){
        rig.armR.rotation.x=-1.0+Math.sin(elapsed*16)*0.3;
        rig.armR.rotation.z=-0.32+Math.cos(elapsed*16)*0.3;
        rig.foreR.rotation.x=-0.85+Math.cos(elapsed*16)*0.45;
      }
      if(rig.torso)rig.torso.rotation.x=0.1+castSwing*0.24;
    }else if(player.swimming&&swimDepthNow>0.85){
      player.swimPhase=(player.swimPhase||0)+dt*(2.2+player.speed*1.15);
      var sp2=player.swimPhase;
      if(player.diving){
        rig.armL.rotation.x=Math.sin(sp2)*1.15-1.2;
        rig.armR.rotation.x=Math.sin(sp2)*1.15-1.2;
        rig.armL.rotation.z=0.7+Math.cos(sp2)*0.5;
        rig.armR.rotation.z=-0.7-Math.cos(sp2)*0.5;
      }else{
        rig.armL.rotation.x=sp2;rig.armR.rotation.x=sp2+Math.PI;
        rig.armL.rotation.z=0.25;rig.armR.rotation.z=-0.25;
      }
      rig.legL.rotation.x=Math.sin(sp2*2)*0.55;
      rig.legR.rotation.x=-Math.sin(sp2*2)*0.55;
      rig.shinL.rotation.x=0.35+Math.max(0,Math.cos(sp2*2))*0.55;
      rig.shinR.rotation.x=0.35+Math.max(0,-Math.cos(sp2*2))*0.55;
      rig.foreL.rotation.x=player.diving?-0.5:-0.25-Math.max(0,Math.sin(sp2))*0.85;
      rig.foreR.rotation.x=player.diving?-0.5:-0.25-Math.max(0,-Math.sin(sp2))*0.85;
      if(rig.head)rig.head.rotation.x=player.diving?0.15:-0.62;
    }else if(player.weapon==="bow"&&(player.combatTarget||player.attackT>0)){
      var draw=player.attackCd>0.25?clamp((player.attackCd-0.25)/0.37,0,1):0.55;
      rig.armL.rotation.x=-1.5;rig.armL.rotation.z=0.12;rig.foreL.rotation.x=-0.08;
      rig.armR.rotation.x=-1.35+draw*0.45;rig.armR.rotation.z=-0.85*draw;
      rig.foreR.rotation.x=-(0.25+draw*1.15);
      if(rig.torso)rig.torso.rotation.y=0.5;
      var str=weaponBow.userData.string;
      if(str){
        var spos=str.geometry.attributes.position;
        spos.setXYZ(1,0,0,-0.5*draw);spos.needsUpdate=true;
      }
    }else if(player.blockT>0){
      rig.armL.rotation.x=-1.25;rig.armL.rotation.z=0.38;rig.foreL.rotation.x=-1.3;
      rig.legL.rotation.x=0.32;rig.shinL.rotation.x=0.42;
      rig.legR.rotation.x=-0.4;rig.shinR.rotation.x=0.2;
      if(rig.torso){rig.torso.rotation.y=-0.42;rig.torso.rotation.x=0.16}
    }
    if(!player.onGround&&!player.swimming){
      rig.legL.rotation.x=-0.58;rig.shinL.rotation.x=0.95;
      rig.legR.rotation.x=0.38;rig.shinR.rotation.x=0.6;
      rig.armL.rotation.x=-2.35;rig.armL.rotation.z=0.5;rig.foreL.rotation.x=-0.45;
      if(player.attackT<=0){rig.armR.rotation.x=-1.75;rig.armR.rotation.z=-0.55;rig.foreR.rotation.x=-0.7}
      if(rig.torso)rig.torso.rotation.x=0.12;
    }
    if(player.weapon!=="bow"||(!player.combatTarget&&player.attackT<=0)){
      var str2=weaponBow.userData.string;
      if(str2){var sp3=str2.geometry.attributes.position;
        if(sp3.getZ(1)!==0){sp3.setXYZ(1,0,0,0);sp3.needsUpdate=true}}
    }
  }
  if(player.weapon==="spear"&&player.attackT>0)
    weaponSpear.rotation.z=(1-player.attackT/0.34)*Math.PI*2*(player.combo||1);
  else weaponSpear.rotation.z=0;
  if(player.weapon!=="bow"&&player.attackT>0){
    var atkP=1-player.attackT/0.34;
    slashArc.material.opacity=Math.sin(atkP*Math.PI)*0.5;
    slashArc.rotation.z=(player.combo||1)*(1.15-atkP*2.3);
    slashArc.scale.setScalar(player.weapon==="spear"?1.3:1);
  }else slashArc.material.opacity=0;
  updateAimLine();
  rig.group.visible=!(player.invuln>0&&Math.floor(elapsed*14)%2===0);
  /* boat idle bob when not riding */
  if(player.mode!=="boat"){
    boat.group.position.y=0.35+Math.sin(elapsed*1.4)*0.09;
    boat.group.rotation.z=Math.sin(elapsed*1.1)*0.03;
  }
  updateFishing(dt,wantSpeed);
  /* resource cooldowns */
  [treeSpots,rockSpots].forEach(function(list){
    list.forEach(function(o){if(o.cool>0)o.cool-=dt});
  });
  bushSpots.forEach(function(b){
    if(b.cool>0){b.cool-=dt;if(b.cool<=0)b.dots.forEach(function(d){d.visible=true})}
  });
  checkpointT+=dt;
  if(checkpointT>25){checkpointT=0;saveCheckpoint()}
}
function updateNPCs(dt){
  var night=dayTime>19.6||dayTime<5.4;
  npcs.forEach(function(npc){
    npc.stateT-=dt;
    var dx=npc.tx-npc.x,dz=npc.tz-npc.z,d=Math.hypot(dx,dz);
    var sp=0;
    if(d>0.8){
      sp=1.9;
      npc.heading=angleLerp(npc.heading,Math.atan2(dx,dz),dt*5);
      var nx=npc.x+Math.sin(npc.heading)*sp*dt,nz=npc.z+Math.cos(npc.heading)*sp*dt;
      if(!inWater(nx,nz)){npc.x=nx;npc.z=nz}
      else npc.stateT=0;
    }else if(npc.stateT<=0){
      npc.stateT=rand(3,8);
      if(night){npc.tx=npc.homeX;npc.tz=npc.homeZ}
      else{
        var a=rand(0,Math.PI*2),r=rand(0,npc.wanderR);
        npc.tx=npc.homeX+Math.cos(a)*r;npc.tz=npc.homeZ+Math.sin(a)*r;
      }
    }
    /* face player when close */
    var pd=Math.hypot(player.x-npc.x,player.z-npc.z);
    if(pd<4.2&&state==="playing")
      npc.heading=angleLerp(npc.heading,Math.atan2(player.x-npc.x,player.z-npc.z),dt*6);
    npc.speed=lerp(npc.speed,sp,dt*6);
    npc.rig.group.position.set(npc.x,groundH(npc.x,npc.z),npc.z);
    npc.rig.group.rotation.y=npc.heading;
    animateHuman(npc.rig,npc.speed,dt,0);
  });
}
function updateEnemies(dt){
  enemies.forEach(function(e){
    if(e.dead){
      e.deathT=(e.deathT||0)+dt;
      var fallP=clamp(e.deathT/0.5,0,1);
      e.rig.group.rotation.x=-fallP*fallP*Math.PI/2*0.92;
      e.rig.group.position.set(e.x,groundH(e.x,e.z)+0.12*fallP,e.z);
      if(e.deathT>0.55&&e.hpBg)e.hpBg.visible=e.hpFg.visible=false;
      if(e.deathT>1.6)e.rig.group.visible=false;
      if(e.respawnT<9000){
        e.respawnT-=dt;
        if(e.respawnT<=0){
          e.dead=false;e.hp=e.maxHp;e.x=e.homeX;e.z=e.homeZ;e.state="idle";
          e.rig.group.visible=true;e.rig.group.rotation.x=0;e.deathT=0;
          if(e.hpBg)e.hpBg.visible=e.hpFg.visible=false;
        }
      }
      return;
    }
    e.hitT=Math.max(0,(e.hitT||0)-dt);
    e.atkCd=Math.max(0,e.atkCd-dt);
    e.flash=Math.max(0,e.flash-dt);
    if(e.attackT)e.attackT=Math.max(0,e.attackT-dt);
    var dx=player.x-e.x,dz=player.z-e.z,pd=Math.hypot(dx,dz);
    var moveX=0,moveZ=0,sp=0;
    e.stateT-=dt;
    if(e.arena){
      e.state="chase";
    }else if(e.hostile){
      var aggro=e.kind==="fighter"?25:27;
      if(pd<aggro&&state==="playing"&&player.mode!=="boat")e.state="chase";
      else if(e.state==="chase"&&(pd>46||player.mode==="boat"))e.state="return";
    }else{
      if(e.state==="flee"&&e.stateT<=0)e.state="idle";
      if(pd<7&&(e.kind==="deer"||e.kind==="chicken")){e.state="flee";e.stateT=1.6}
    }
    if(e.state==="chase"){
      var stopAt=e.kind==="bear"?2.9:2.15;
      if(pd>stopAt){moveX=dx/pd;moveZ=dz/pd;sp=e.maxSpeed*(e.kind==="wolf"&&pd>10?1.18:1)}
      else if(e.atkCd<=0&&state==="playing"){
        e.atkCd=e.kind==="fighter"?1.25:1.05;
        e.attackT=0.34;
        hurtPlayer(e.dmg,e.x,e.z);
      }
      e.heading=angleLerp(e.heading,Math.atan2(dx,dz),dt*7);
    }else if(e.state==="flee"){
      moveX=-dx/(pd||1);moveZ=-dz/(pd||1);sp=e.maxSpeed;
      e.heading=angleLerp(e.heading,Math.atan2(moveX,moveZ),dt*8);
    }else if(e.state==="return"){
      var hx=e.homeX-e.x,hz=e.homeZ-e.z,hd=Math.hypot(hx,hz);
      if(hd<2)e.state="idle";
      else{moveX=hx/hd;moveZ=hz/hd;sp=e.maxSpeed*0.55;
        e.heading=angleLerp(e.heading,Math.atan2(moveX,moveZ),dt*5)}
    }else{
      if(e.stateT<=0){
        e.stateT=rand(2.5,6);
        e.wanderA=rand(0,Math.PI*2);
        e.wandering=Math.random()<0.55;
      }
      if(e.wandering){
        var wx=e.homeX+Math.cos(e.wanderA)*9-e.x,wz=e.homeZ+Math.sin(e.wanderA)*9-e.z;
        var wd=Math.hypot(wx,wz);
        if(wd>1.2){moveX=wx/wd;moveZ=wz/wd;sp=e.maxSpeed*0.32;
          e.heading=angleLerp(e.heading,Math.atan2(moveX,moveZ),dt*4)}
      }
    }
    if(sp>0){
      var nx=e.x+moveX*sp*dt,nz=e.z+moveZ*sp*dt;
      if(!inWater(nx,nz)||e.state==="chase"&&pd<4){e.x=nx;e.z=nz}
      else e.stateT=Math.min(e.stateT,0.2);
    }
    if(e.arena){
      var ex=(e.x-COLISEUM.x)/(COLISEUM.rx-7),ez=(e.z-COLISEUM.z)/(COLISEUM.rz-6);
      var ed=ex*ex+ez*ez;
      if(ed>1){var s=1/Math.sqrt(ed);e.x=COLISEUM.x+ex*s*(COLISEUM.rx-7);e.z=COLISEUM.z+ez*s*(COLISEUM.rz-6)}
    }
    e.speed=lerp(e.speed||0,sp,dt*6);
    var gy=groundH(e.x,e.z);
    e.rig.group.position.set(e.x,gy,e.z);
    e.rig.group.rotation.y=e.heading;
    if(e.kind==="fighter"){
      animateHuman(e.rig,e.speed,dt,e.attackT||0);
      if(e.state==="chase"&&pd<7){ /* strafe a bit */
        e.x+=Math.cos(e.heading)*Math.sin(elapsed*1.7+e.phase)*dt*1.1;
        e.z+=-Math.sin(e.heading)*Math.sin(elapsed*1.7+e.phase)*dt*1.1;
      }
    }else{
      e.phase+=dt*(2+e.speed*1.9);
      var sw=Math.sin(e.phase)*clamp(e.speed/4.5,0,1.15)*0.8;
      e.rig.legs[0].rotation.x=sw;e.rig.legs[3].rotation.x=sw;
      e.rig.legs[1].rotation.x=-sw;e.rig.legs[2].rotation.x=-sw;
      e.rig.legs.forEach(function(leg){
        leg.userData.lower.rotation.x=0.05+clamp(-leg.rotation.x,0,1)*0.72;
      });
      if(e.rig.tail)e.rig.tail.rotation.y=Math.sin(elapsed*3.2+e.phase)*(e.kind==="wolf"?0.5:0.28);
      e.rig.group.position.y=gy+Math.abs(Math.sin(e.phase))*0.07*clamp(e.speed/4.5,0,1);
      if(e.state==="idle"&&!e.wandering)e.rig.head.rotation.x=0.55+Math.sin(elapsed*0.8+e.phase)*0.18;
      else e.rig.head.rotation.x=(e.kind==="deer"?-0.42:-0.28)
        +Math.sin(e.phase*2)*0.05*clamp(e.speed/4.5,0,1);
      if(e.attackT>0)e.rig.group.position.y+=Math.sin((1-e.attackT/0.34)*Math.PI)*0.35;
    }
    var flashScale=e.flash>0?1.06:1;
    if(e.kind!=="fighter"&&e.rig.conf)e.rig.group.scale.setScalar(e.rig.conf.s*flashScale);
    var flinch=e.hitT>0?Math.sin((e.hitT/0.38)*Math.PI):0;
    e.rig.group.rotation.x=-flinch*0.34;
    if(e.rig.head)e.rig.head.rotation.x-=flinch*0.5;
  });
  /* arrows */
  for(var i=arrows.length-1;i>=0;i--){
    var a=arrows[i];
    a.life-=dt;a.vy-=9.5*dt;
    a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;
    a.m.position.set(a.x,a.y,a.z);
    a.m.rotation.x=-Math.atan2(a.vy,Math.hypot(a.vx,a.vz));
    if(qualityTier<3&&Math.random()<dt*26)
      burst(a.x,a.y,a.z,0xfff3d8,1,{spread:0.12,up:0.12,grav:0,life:0.4,opacity:0.55,size:0.55});
    var hit=false;
    for(var j=0;j<enemies.length;j++){
      var e=enemies[j];if(e.dead)continue;
      var ey=groundH(e.x,e.z)+1.25;
      if(dist2(a.x,a.z,e.x,e.z)<1.1&&Math.abs(a.y-ey)<1.5){
        var dl=Math.hypot(a.vx,a.vz)||1;
        damageEnemy(e,19,a.vx/dl,a.vz/dl);hit=true;break;
      }
    }
    if(hit||a.life<=0||a.y<groundH(a.x,a.z)){
      if(!hit&&a.y<waterYAt(a.x,a.z)&&inWater(a.x,a.z))SFX.splash();
      scene.remove(a.m);arrows.splice(i,1);
    }
  }
  /* particles */
  for(var p=particles.length-1;p>=0;p--){
    var pt=particles[p];pt.life-=dt;
    pt.vy-=(pt.grav===undefined?7.5:pt.grav)*dt;
    pt.m.position.x+=pt.vx*dt;pt.m.position.y+=pt.vy*dt;pt.m.position.z+=pt.vz*dt;
    if(pt.grow)pt.m.scale.multiplyScalar(1+pt.grow*dt);
    pt.m.material.opacity=clamp(pt.life*1.8,0,1)*(pt.baseOpacity||1);
    if(pt.life<=0){scene.remove(pt.m);pt.m.material.dispose();particles.splice(p,1)}
  }
}
