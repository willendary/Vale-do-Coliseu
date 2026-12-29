/* ============================================================
   Vale do Coliseu — 05-actions.js
   Ações: pesca completa (vara, linha, boia, ondinhas,
   carretilha, peixe e cesta) e combate (golpes com impulso,
   arco com mira e trajetória, lança, defesa com escudo,
   reação/fuga dos inimigos e torneio do coliseu).
   No repositório GitHub: js/05-actions.js
   ============================================================ */
"use strict";
/* ============ Fishing: rod, line, bobber, ripples, basket ============ */
var fishing={state:"idle",t:0,x:0,z:0,fromX:0,fromZ:0,basketT:0};
var rodGroup=new THREE.Group(),rodBend=null,reelSpin=null;
(function(){
  var handle=cyl(0.045,0.055,0.62,MAT.darkWood,0,0.08,0,8);rodGroup.add(handle);
  var rodA=new THREE.Group();rodA.position.y=0.34;rodGroup.add(rodA);
  rodA.add(cyl(0.024,0.038,1.55,std({color:0x9a7a4e,map:woodTex,bumpMap:woodTex,bumpScale:.02,roughness:.7}),0,0.77,0,7));
  rodBend=new THREE.Group();rodBend.position.y=1.55;rodA.add(rodBend);
  rodBend.add(cyl(0.009,0.022,1.45,std({color:0xb89466,map:woodTex,bumpMap:woodTex,bumpScale:.02,roughness:.65}),0,0.72,0,6));
  var reel=cyl(0.13,0.13,0.1,MAT.iron,0,0.42,0.14,12);reel.rotation.z=Math.PI/2;rodGroup.add(reel);
  reelSpin=new THREE.Group();reelSpin.position.set(0.1,0.42,0.14);rodGroup.add(reelSpin);
  reelSpin.add(box(0.05,0.3,0.05,MAT.darkWood,0,0.13,0));
  reelSpin.add(sph(0.06,MAT.darkWood,0,0.3,0));
  rodGroup.visible=false;scene.add(rodGroup);
})();
var bobber=new THREE.Group();
bobber.add(sph(0.14,std({color:0xd93b3b,roughness:.5}),0,0.05,0));
bobber.add(sph(0.13,MAT.white,0,-0.07,0));
bobber.add(cyl(0.02,0.02,0.3,MAT.darkWood,0,0.24,0,6));
bobber.visible=false;scene.add(bobber);
var fishRipples=[];
for(var ri=0;ri<2;ri++){
  var rip=new THREE.Mesh(new THREE.TorusGeometry(1,0.035,6,30),
    new THREE.MeshBasicMaterial({color:0xeaf7ff,transparent:true,opacity:0,depthWrite:false}));
  rip.rotation.x=Math.PI/2;rip.visible=false;rip.renderOrder=2;scene.add(rip);
  fishRipples.push(rip);
}
var lineGeo=new THREE.BufferGeometry();
lineGeo.setAttribute("position",new THREE.Float32BufferAttribute(new Float32Array(4*3),3));
var fishLine=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0xf4ead2,transparent:true,opacity:.85}));
fishLine.frustumCulled=false;fishLine.visible=false;scene.add(fishLine);
var caughtFish=new THREE.Group();
(function(){
  var body=sph(0.32,std({color:0x8fc6d8,map:metalTex,bumpMap:metalTex,bumpScale:.05,roughness:.35,metalness:.45}),0,0,0,0.55,0.8,1.6);
  caughtFish.add(body);
  var tail=cone(0.26,0.5,std({color:0x6aa4ba,map:fabricTex,bumpMap:fabricTex,bumpScale:.03,roughness:.5}),0,0,-0.68,8);
  tail.rotation.x=-Math.PI/2;tail.scale.x=0.35;caughtFish.add(tail);
  caughtFish.add(sph(0.06,std({color:0x1a1a1a,roughness:.4}),0.14,0.1,0.38));
  caughtFish.add(sph(0.06,std({color:0x1a1a1a,roughness:.4}),-0.14,0.1,0.38));
  caughtFish.visible=false;scene.add(caughtFish);
})();
var fishBasket=new THREE.Group();
(function(){
  var wall=cyl(0.52,0.4,0.62,std({color:0xb08c52,map:woodTex,roughness:1}),0,0.31,0,12);
  fishBasket.add(wall);
  var rim=new THREE.Mesh(new THREE.TorusGeometry(0.52,0.06,7,18),MAT.darkWood);
  rim.rotation.x=Math.PI/2;rim.position.y=0.62;fishBasket.add(rim);
  var handle2=new THREE.Mesh(new THREE.TorusGeometry(0.48,0.045,6,16,Math.PI),MAT.darkWood);
  handle2.position.y=0.62;fishBasket.add(handle2);
  fishBasket.visible=false;scene.add(fishBasket);
})();
function nearWater(){
  var pts=[[3.2,0],[-3.2,0],[0,3.2],[0,-3.2],[2.4,2.4],[-2.4,-2.4]];
  for(var i=0;i<pts.length;i++)
    if(inWater(player.x+pts[i][0],player.z+pts[i][1]))return true;
  return player.swimming;
}
function findCastPoint(){
  var best=null,bs=-1e9;
  for(var a=-1.2;a<=1.21;a+=0.3){
    for(var d=4.5;d<=8.5;d+=1.3){
      var ang=player.heading+a;
      var x=player.x+Math.sin(ang)*d,z=player.z+Math.cos(ang)*d;
      if(!inWater(x,z))continue;
      var score=-Math.abs(a)*4-Math.abs(d-6.5);
      if(score>bs){bs=score;best={x:x,z:z}}
    }
  }
  return best;
}
function endFishing(hideBasket){
  fishing.state="idle";
  rodGroup.visible=false;bobber.visible=false;fishLine.visible=false;
  caughtFish.visible=false;
  fishRipples.forEach(function(r){r.visible=false});
  $("fishAlert").style.display="none";
  if(hideBasket)fishBasket.visible=false;
  setWeapon(player.weapon);
}
function cancelFishing(){
  if(fishing.state==="idle")return;
  endFishing(true);
}
function doFish(){
  if(state!=="playing"||player.mode!=="foot")return;
  ensureAudio();
  if(fishing.state==="idle"){
    if(player.swimming){toast("Sai da água para pescar da margem. 🎣");return}
    if(!nearWater()){toast("Chegue perto de lago, rio ou mar para pescar. 🎣");return}
    var pt=findCastPoint();
    if(!pt){toast("Vira de frente para a água para lançar a linha. 🎣");return}
    fishing.x=pt.x;fishing.z=pt.z;
    fishing.fromX=player.x;fishing.fromZ=player.z;
    fishing.state="casting";fishing.t=0.55;
    player.target=null;player.combatTarget=null;clearNav();
    weaponSword.visible=weaponSpear.visible=weaponBow.visible=false;
    playerShield.visible=false;
    rodGroup.visible=true;bobber.visible=true;fishLine.visible=true;
    var bx=player.x+Math.cos(player.heading)*1.15,bz=player.z-Math.sin(player.heading)*1.15;
    fishBasket.position.set(bx,groundH(bx,bz),bz);
    fishBasket.visible=true;
    SFX.whoosh();
    toast("🎣 Lançando a linha...",1600);
  }else if(fishing.state==="bite"){
    fishing.state="reeling";fishing.t=0.95;
    $("fishAlert").style.display="none";
    SFX.reel();SFX.splash();
    burst(fishing.x,waterYAt(fishing.x,fishing.z)+0.25,fishing.z,0xcfeaff,16,{spread:1.7,up:3});
    caughtFish.visible=true;
  }else if(fishing.state==="waiting"){
    fishing.state="retract";fishing.t=0.35;
    toast("Puxou cedo demais... o peixe escapou.");
  }
}
var _rodTip=new THREE.Vector3();
function updateFishing(dt,wantSpeed){
  if(fishing.basketT>0){
    fishing.basketT-=dt;
    if(fishing.basketT<=0&&fishing.state==="idle")fishBasket.visible=false;
  }
  if(fishing.state==="idle")return;
  if(wantSpeed>0&&(player.target||player.combatTarget)){cancelFishing();return}
  var wy=waterYAt(fishing.x,fishing.z);
  rodGroup.position.set(player.x+Math.sin(player.heading)*0.5,player.y+1.28,
    player.z+Math.cos(player.heading)*0.5);
  rodGroup.rotation.y=player.heading;
  var bend=0.1;
  if(fishing.state==="casting"){
    var cp=1-fishing.t/0.55;
    rodGroup.rotation.x=lerp(-0.55,0.95,cp*cp);
    bend=0.25*Math.sin(cp*Math.PI);
    var bx2=lerp(fishing.fromX,fishing.x,cp),bz2=lerp(fishing.fromZ,fishing.z,cp);
    var by2=lerp(player.y+2.2,wy+0.05,cp)+Math.sin(cp*Math.PI)*2.6;
    bobber.position.set(bx2,by2,bz2);
    fishing.t-=dt;
    if(fishing.t<=0){
      fishing.state="waiting";fishing.t=rand(1.6,3.8);
      SFX.plop();
      burst(fishing.x,wy+0.15,fishing.z,0xcfeaff,8,{spread:1,up:1.6});
      toast(IS_TOUCH?"🎣 Boia na água... espera o “!” e toca em PESCAR de novo!":
        "🎣 Boia na água... espera o “!” e aperta F de novo!",3000);
    }
  }else{
    rodGroup.rotation.x=0.72+Math.sin(elapsed*1.7)*0.035;
    if(fishing.state==="waiting"){
      bend=0.1+Math.sin(elapsed*2.2)*0.04;
      var nibble=Math.sin(elapsed*7.3)>0.93?0.09:0;
      bobber.position.set(fishing.x,wy+0.04+Math.sin(elapsed*2.6)*0.05-nibble,fishing.z);
      fishing.t-=dt;
      if(fishing.t<=0){
        fishing.state="bite";fishing.t=0.95;
        $("fishAlert").style.display="block";SFX.plop();
        burst(fishing.x,wy+0.18,fishing.z,0xcfeaff,10,{spread:1.2,up:2});
        if(navigator.vibrate)navigator.vibrate(60);
      }
    }else if(fishing.state==="bite"){
      bend=0.55+Math.sin(elapsed*22)*0.07;
      bobber.position.set(fishing.x,wy-0.24+Math.sin(elapsed*16)*0.05,fishing.z);
      fishing.t-=dt;
      if(fishing.t<=0){
        fishing.state="retract";fishing.t=0.35;
        $("fishAlert").style.display="none";
        toast("O peixe escapou... tenta de novo.");
      }
    }else if(fishing.state==="reeling"){
      bend=0.68+Math.sin(elapsed*18)*0.06;
      reelSpin.rotation.x+=dt*22;
      var rp=1-fishing.t/0.95;
      var tx=fishBasket.position.x,tz=fishBasket.position.z;
      var fx3=lerp(fishing.x,tx,rp),fz3=lerp(fishing.z,tz,rp);
      var fy3=lerp(wy+0.2,fishBasket.position.y+0.75,rp)+Math.sin(rp*Math.PI)*2.1;
      caughtFish.position.set(fx3,fy3,fz3);
      caughtFish.rotation.y=Math.atan2(tx-fishing.x,tz-fishing.z);
      caughtFish.rotation.z=Math.sin(elapsed*26)*0.65;
      bobber.position.set(fx3,fy3+0.35,fz3);
      if(Math.random()<dt*9)
        burst(fx3,fy3,fz3,0xcfeaff,3,{spread:0.9,up:0.6,grav:5,opacity:0.85});
      fishing.t-=dt;
      if(fishing.t<=0){
        player.inv.fish++;fishCaught++;
        SFX.plop();SFX.coin();
        burst(tx,fishBasket.position.y+0.9,tz,0x9fd0ff,10,{spread:1,up:1.8});
        toast("🐟 Fisgou! O peixe foi para a cesta. Cozinhe numa fogueira ou venda para a Lia.");
        updateHud();checkQuest();
        fishing.basketT=2.4;
        endFishing(false);
        return;
      }
    }else if(fishing.state==="retract"){
      bend=0.3;
      var kp=1-fishing.t/0.35;
      bobber.position.set(
        lerp(fishing.x,player.x,kp),
        lerp(wy,player.y+1.7,kp)+Math.sin(kp*Math.PI)*0.8,
        lerp(fishing.z,player.z,kp));
      fishing.t-=dt;
      if(fishing.t<=0){fishing.basketT=1.2;endFishing(false);return}
    }
  }
  rodBend.rotation.x=bend;
  rodGroup.updateMatrixWorld();
  _rodTip.set(0,1.45,0);rodBend.localToWorld(_rodTip);
  var lp=lineGeo.attributes.position;
  var sag=fishing.state==="bite"||fishing.state==="reeling"?0.05:0.55;
  lp.setXYZ(0,_rodTip.x,_rodTip.y,_rodTip.z);
  lp.setXYZ(1,lerp(_rodTip.x,bobber.position.x,0.38),
    lerp(_rodTip.y,bobber.position.y,0.38)-sag*0.6,
    lerp(_rodTip.z,bobber.position.z,0.38));
  lp.setXYZ(2,lerp(_rodTip.x,bobber.position.x,0.72),
    lerp(_rodTip.y,bobber.position.y,0.72)-sag,
    lerp(_rodTip.z,bobber.position.z,0.72));
  lp.setXYZ(3,bobber.position.x,bobber.position.y+0.18,bobber.position.z);
  lp.needsUpdate=true;
  var rippleOn=fishing.state==="waiting"||fishing.state==="bite";
  fishRipples.forEach(function(rip,i){
    rip.visible=rippleOn;
    if(!rippleOn)return;
    var phase=((elapsed*(fishing.state==="bite"?1.5:0.55))+i*0.5)%1;
    var rr=0.35+phase*(fishing.state==="bite"?1.7:1.25);
    rip.scale.set(rr,rr,1);
    rip.position.set(fishing.x,wy+0.06,fishing.z);
    rip.material.opacity=(1-phase)*0.55;
  });
}
/* ============ Combat ============ */
function playerAttack(){
  if(state!=="playing"||player.attackCd>0||player.mode==="boat")return;
  ensureAudio();
  if(fishing.state!=="idle")cancelFishing();
  var w=player.weapon;
  player.attackCd=w==="bow"?0.62:(w==="spear"?0.48:0.4);
  player.attackT=0.34;
  player.combo=-(player.combo||1);
  playerRig.attackSide=player.combo;
  var fx=Math.sin(player.heading),fz=Math.cos(player.heading);
  if(w!=="bow"&&player.mode==="foot"&&!player.swimming){
    player.lungeT=0.22;player.lungeX=fx;player.lungeZ=fz;
    var surf=surfaceAt(player.x,player.z);
    if(surf==="dirt"||surf==="sand")
      dustAt(player.x+fx*0.7,groundH(player.x,player.z)+0.2,player.z+fz*0.7,6,false);
  }
  if(w==="bow"){
    SFX.bow();
    var arrow=new THREE.Group();
    var shaft=cyl(0.035,0.035,1.15,MAT.darkWood,0,0,0,6);shaft.rotation.x=Math.PI/2;arrow.add(shaft);
    var tip=cone(0.09,0.3,MAT.iron,0,0,0.7,6);tip.rotation.x=Math.PI/2;arrow.add(tip);
    arrow.position.set(player.x+fx*0.7,player.y+1.65,player.z+fz*0.7);
    arrow.rotation.y=player.heading;scene.add(arrow);
    arrows.push({m:arrow,x:arrow.position.x,y:arrow.position.y,z:arrow.position.z,
      vx:fx*38,vy:2.2,vz:fz*38,life:2.2});
    return;
  }
  SFX.swing();
  var range=w==="spear"?4.1:3.1,dmg=(w==="spear"?17:15)+(player.swordLvl-1)*8;
  var hitAny=false;
  enemies.forEach(function(e){
    if(e.dead)return;
    var dx=e.x-player.x,dz=e.z-player.z,d=Math.hypot(dx,dz);
    if(d<range+(e.kind==="bear"?0.9:0.45)&&(dx*fx+dz*fz)/(d||1)>0.25){
      damageEnemy(e,dmg,fx,fz);hitAny=true;
    }
  });
  if(!hitAny)gatherHit(fx,fz);
}
function gatherHit(fx,fz){
  var px=player.x+fx*1.8,pz=player.z+fz*1.8;
  var tree=nearestOf(treeSpots,px,pz);
  if(tree&&dist2(tree.x,tree.z,px,pz)<5.3){
    if(tree.cool>0){toast("Essa árvore já deu o que tinha por agora.");return}
    tree.cool=25;player.inv.wood+=randi(1,2);SFX.chop();
    burst(tree.x,tree.h+2.6,tree.z,0x8a5f38,12);
    toast("🪵 +madeira ("+player.inv.wood+")");updateHud();checkQuest();return;
  }
  var rock=nearestOf(rockSpots,px,pz);
  if(rock&&dist2(rock.x,rock.z,px,pz)<5.8){
    if(rock.cool>0){toast("Essa rocha já foi quebrada por agora.");return}
    rock.cool=25;player.inv.stone+=randi(1,2);SFX.rock();
    burst(rock.x,rock.h+1.2,rock.z,0xb8b4aa,12);
    toast("🪨 +pedra ("+player.inv.stone+")");updateHud();return;
  }
  var bush=nearestOf(bushSpots,px,pz);
  if(bush&&dist2(bush.x,bush.z,px,pz)<5.3){
    if(bush.cool>0){toast("Esse arbusto já foi colhido.");return}
    bush.cool=30;
    bush.dots.forEach(function(d){d.visible=false});
    if(bush.kind==="fruit"){player.inv.fruit+=2;toast("🍎 +2 maçãs do arbusto!")}
    else{player.inv.herb+=2;toast("🌿 +2 ervas medicinais!")}
    SFX.eat();updateHud();
  }
}
function damageEnemy(e,dmg,fx,fz){
  e.hp-=dmg;e.flash=0.16;e.hitT=0.38;
  if(e.kind==="fighter"&&Math.random()<0.55)SFX.clang();else SFX.thud();
  burst(e.x,groundH(e.x,e.z)+1.5,e.z,0xffe2a0,9);
  if(e.hpBg){e.hpBg.visible=e.hpFg.visible=true;
    e.hpFg.scale.x=1.6*clamp(e.hp/e.maxHp,0,1);
    e.hpFg.material.color.setHex(e.hp/e.maxHp>0.35?0x79b657:0xe05252);}
  if(!e.hostile&&e.kind!=="fighter"){e.state="flee";e.stateT=2.4}
  else if(e.state==="idle"||e.state==="wander"){e.state="chase"}
  var kb=e.kind==="bear"?0.4:1.5;
  e.x+=fx*kb;e.z+=fz*kb;
  if(e.hp>0&&e.hostile&&!e.arena&&e.kind!=="bear"&&e.kind!=="fighter"&&
     e.hp<e.maxHp*0.3&&Math.random()<0.6){
    e.state="flee";e.stateT=3.2;
    toast("O "+e.name+" ferido fugiu! 🐾",2200);
  }
  if(e.hp<=0&&!e.dead)killEnemy(e);
}
function killEnemy(e){
  e.dead=true;e.respawnT=e.arena?9999:75;
  e.deathT=0;
  dustAt(e.x,groundH(e.x,e.z)+0.4,e.z,10,true);
  burst(e.x,groundH(e.x,e.z)+1.4,e.z,0xf2e3c8,22);
  if(e.kind==="fighter"){
    if(e.arena){
      SFX.cheer();
      tournament.wave++;
      if(tournament.wave>=3){
        tournament.active=false;questFlags.champion=true;
        player.coins+=100;SFX.win();
        toast("🏆 CAMPEÃO DO COLISEU! +100 moedas. A torcida está de pé!",5200);
        updateHud();checkQuest();
      }else{
        toast("A torcida ruge! Próximo lutador a caminho...",3000);
        setTimeout(function(){if(tournament.active)spawnWave()},1600);
      }
    }else{
      player.coins+=randi(14,26);SFX.coin();
      toast(e.name+" fugiu largando moedas! Estrada mais segura. 🪙");
      updateHud();
    }
    return;
  }
  if(e.hostile){
    kills++;
    if(Math.random()<0.7){player.coins+=randi(3,9);SFX.coin()}
    toast("Você espantou o "+e.name+"!"+(e.kind==="bear"?" Que coragem! 🐻":""));
    updateHud();checkQuest();
  }else{
    if(e.kind==="deer"||e.kind==="sheep"){player.inv.meal+=1;toast("🍲 Carne para a refeição (+1).")}
    else if(e.kind==="chicken"){player.inv.fruit+=1;toast("A galinha escapou deixando... uma maçã? 🍎")}
    updateHud();
  }
}
function hurtPlayer(dmg,fromX,fromZ){
  if(player.invuln>0||state!=="playing")return;
  var blocked=player.weapon!=="bow"&&Math.random()<0.34;
  if(blocked){
    SFX.clang();player.blockT=0.45;
    burst(player.x+Math.sin(player.heading)*0.8,player.y+1.4,
      player.z+Math.cos(player.heading)*0.8,0xffe2a0,7,{spread:1.6,up:2.2});
    toast("🛡️ Bloqueado com o escudo!",1400);player.invuln=0.5;return;
  }
  player.hp-=dmg;player.invuln=0.85;SFX.hurt();
  burst(player.x,player.y+1.5,player.z,0xe05252,12);
  var dx=player.x-fromX,dz=player.z-fromZ,d=Math.hypot(dx,dz)||1;
  player.x+=dx/d*1.1;player.z+=dz/d*1.1;
  updateHud();
  if(player.hp<=0){
    player.hp=0;state="fainted";document.body.classList.remove("playing");
    if(tournament.active){tournament.active=false;toast("Você caiu na arena. Beto te arrastou para fora.")}
    $("faintScreen").hidden=false;
  }
}
