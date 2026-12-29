/* ============================================================
   Vale do Coliseu — 04-audio-state.js
   Áudio ambiente e efeitos; estado do jogo, missões, HUD de
   estado, checkpoint e salvamento (exportar/importar);
   interações com moradores, lojas, cavalo, barco e fogueira;
   comer, acampar e trocar de arma.
   No repositório GitHub: js/04-audio-state.js
   ============================================================ */
"use strict";
/* ============ Audio ============ */
var audioCtx=null,muted=false,ambientGain=null,rainGain=null;
function ensureAudio(){
  if(!audioCtx){
    try{
      audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      /* gentle wind/water noise loop */
      var len=audioCtx.sampleRate*3,buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),d=buf.getChannelData(0),last=0;
      for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+0.03*w)/1.03;d[i]=last*2.6}
      var src=audioCtx.createBufferSource();src.buffer=buf;src.loop=true;
      var filt=audioCtx.createBiquadFilter();filt.type="lowpass";filt.frequency.value=520;
      ambientGain=audioCtx.createGain();ambientGain.gain.value=0.05;
      src.connect(filt);filt.connect(ambientGain);ambientGain.connect(audioCtx.destination);src.start();
      var rsrc=audioCtx.createBufferSource();
      var rbuf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),rd=rbuf.getChannelData(0);
      for(var j=0;j<len;j++)rd[j]=(Math.random()*2-1)*0.5;
      rsrc.buffer=rbuf;rsrc.loop=true;
      var rfilt=audioCtx.createBiquadFilter();rfilt.type="bandpass";rfilt.frequency.value=1800;
      rainGain=audioCtx.createGain();rainGain.gain.value=0;
      rsrc.connect(rfilt);rfilt.connect(rainGain);rainGain.connect(audioCtx.destination);rsrc.start();
    }catch(e){audioCtx=null}
  }
  if(audioCtx&&audioCtx.state==="suspended")audioCtx.resume();
}
function tone(freq,dur,type,vol,slideTo,delay){
  if(!audioCtx||muted)return;
  var t=audioCtx.currentTime+(delay||0);
  var osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type=type||"sine";osc.frequency.setValueAtTime(freq,t);
  if(slideTo)osc.frequency.exponentialRampToValueAtTime(Math.max(30,slideTo),t+dur);
  gain.gain.setValueAtTime(vol||0.06,t);
  gain.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  osc.connect(gain);gain.connect(audioCtx.destination);
  osc.start(t);osc.stop(t+dur+0.03);
}
function noiseHit(dur,vol,freq){
  if(!audioCtx||muted)return;
  var t=audioCtx.currentTime,len=Math.floor(audioCtx.sampleRate*dur);
  var buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate),d=buf.getChannelData(0);
  for(var i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  var src=audioCtx.createBufferSource();src.buffer=buf;
  var f=audioCtx.createBiquadFilter();f.type="lowpass";f.frequency.value=freq||900;
  var g=audioCtx.createGain();g.gain.value=vol||0.12;
  src.connect(f);f.connect(g);g.connect(audioCtx.destination);src.start(t);
}
var SFX={
  swing:function(){noiseHit(0.1,0.05,2800)},
  bow:function(){tone(320,0.14,"triangle",0.05,140);noiseHit(0.08,0.04,2400)},
  hit:function(){noiseHit(0.12,0.16,700);tone(150,0.1,"triangle",0.08,75)},
  hurt:function(){tone(210,0.18,"sawtooth",0.06,105)},
  coin:function(){tone(990,0.07,"square",0.04);tone(1320,0.13,"square",0.04,null,0.06)},
  chop:function(){noiseHit(0.13,0.18,520)},
  rock:function(){noiseHit(0.1,0.14,1500);tone(420,0.07,"square",0.03,300)},
  splash:function(){noiseHit(0.3,0.12,900)},
  eat:function(){noiseHit(0.09,0.1,480);setTimeout(function(){noiseHit(0.09,0.1,400)},120)},
  cook:function(){noiseHit(0.5,0.07,1100)},
  quest:function(){[523,659,784].forEach(function(f,i){tone(f,0.18,"triangle",0.07,null,i*0.11)})},
  win:function(){[523,659,784,1046,1318].forEach(function(f,i){tone(f,0.26,"triangle",0.08,null,i*0.14)})},
  cheer:function(){noiseHit(1.4,0.14,1200);[392,523,659].forEach(function(f,i){tone(f,0.4,"triangle",0.05,null,i*0.16)})},
  horse:function(){tone(520,0.16,"sawtooth",0.035,760);tone(680,0.2,"sawtooth",0.03,430,0.15)},
  bird:function(){var f=rand(2100,3200);tone(f,0.09,"sine",0.018,f*1.25);tone(f*1.1,0.08,"sine",0.015,f*0.9,0.12)},
  thunder:function(){noiseHit(1.6,0.2,220)},
  step:function(surface){
    if(surface==="sand")noiseHit(0.09,0.035,420);
    else if(surface==="stone")noiseHit(0.06,0.05,1900);
    else if(surface==="dirt")noiseHit(0.08,0.045,700);
    else if(surface==="water")noiseHit(0.16,0.06,850);
    else noiseHit(0.08,0.03,950);
  },
  clang:function(){tone(1240,0.16,"square",0.035,880);tone(1860,0.1,"square",0.02,1400);noiseHit(0.06,0.06,3200)},
  thud:function(){noiseHit(0.13,0.15,380);tone(96,0.12,"sine",0.1,58)},
  whoosh:function(){noiseHit(0.22,0.06,1500)},
  plop:function(){tone(420,0.12,"sine",0.07,150);noiseHit(0.14,0.07,800)},
  reel:function(){for(var i=0;i<7;i++)tone(1500+i*90,0.03,"square",0.022,null,i*0.07)},
  scrape:function(){noiseHit(0.5,0.12,300)},
  bubble:function(){tone(rand(500,900),0.09,"sine",0.025,rand(900,1300))}
};

/* ============ Game state / quests ============ */
var state="menu"; /* menu | playing | paused | fainted */
var dayTime=9.2,elapsed=0,weather="clear",weatherT=rand(70,130),rainAmt=0;
var kills=0,huntBaseline=0,fishCaught=0,fishBaseline=0,tournament={active:false,wave:0};
var checkpoint=null,checkpointT=0;
var questIdx=0,questFlags={};
var QUESTS=[
  {title:"Fale com Marina, a mercadora",desc:"Ela está nas barracas da praça da vila. Aperte E perto dela.",
   target:function(){return{x:marina.x,z:marina.z}},done:function(){return questFlags.talkedMarina},
   reward:function(){player.coins+=10;toast("Marina te deu 10 moedas de boas-vindas e um pacote para o fazendeiro Tomás.")}},
  {title:"Entregue o pacote ao fazendeiro Tomás",desc:"A fazenda fica a leste da vila, seguindo a estrada de terra.",
   target:function(){return{x:tomas.x,z:tomas.z}},done:function(){return questFlags.delivered},
   reward:function(){player.inv.fruit+=3;toast("Tomás agradeceu com 3 maçãs da fazenda! 🍎")}},
  {title:"Colete 5 madeiras",desc:"Bata nos troncos das árvores com a espada (Espaço). Madeira serve para acampamento.",
   target:function(){var t=nearestOf(treeSpots,player.x,player.z);return t?{x:t.x,z:t.z}:{x:0,z:45}},
   done:function(){return player.inv.wood>=5},
   reward:function(){player.coins+=15;toast("Bom trabalho! +15 moedas. Com 5 🪵 + 3 🪨, aperte C para acampar.")}},
  {title:"Pesque 2 peixes",desc:"Perto de lago, rio ou mar, aperte F. Quando aparecer o “!”, aperte F de novo rapidinho.",
   target:function(){return{x:LAKE.x-24,z:LAKE.z+8}},
   done:function(){return fishCaught-fishBaseline>=2},
   reward:function(){player.coins+=20;toast("Pescador nato! +20 moedas. Cozinhe o peixe numa fogueira com E.")}},
  {title:"Espante 2 javalis ou lobos",desc:"Eles rondam florestas e campos. Bate e recua — ou usa o arco (tecla 2) de longe.",
   target:function(){
     var best=null,bd=1e12;
     enemies.forEach(function(e){if(!e.dead&&e.hostile&&(e.kind==="boar"||e.kind==="wolf")){
       var d=dist2(e.x,e.z,player.x,player.z);if(d<bd){bd=d;best=e}}});
     return best?{x:best.x,z:best.z}:{x:-52,z:-70};
   },
   done:function(){return kills-huntBaseline>=2},
   reward:function(){player.coins+=40;player.hp=Math.min(player.maxHp,player.hp+30);toast("Estradas mais seguras! +40 moedas e um curativo da vila.")}},
  {title:"Vença o torneio do coliseu",desc:"Fale com Beto, o treinador, na entrada do coliseu ao sudoeste. Três lutadores te esperam.",
   target:function(){return{x:beto.x,z:beto.z}},done:function(){return questFlags.champion},
   reward:function(){toast("🏆 CAMPEÃO DO VALE! A torcida grita teu nome.")}},
  {title:"Navegue até a Ilha do Farol Velho",desc:"Pegue o barco no porto (E para embarcar) e veleje para oeste. Há um baú antigo na ilha.",
   target:function(){return{x:islandChest.x,z:islandChest.z}},done:function(){return islandChest.opened},
   reward:function(){SFX.win();toast("Tesouro encontrado! O vale inteiro é teu para explorar. 🏝️")}},
  {title:"Explore o vale livremente",desc:"Castelo, cachoeira, ilhas, acampamentos, torneio de novo... o mundo é teu.",
   target:null,done:function(){return false},reward:function(){}}
];
function nearestOf(list,x,z){
  var best=null,bd=1e12;
  list.forEach(function(o){var d=dist2(o.x,o.z,x,z);if(d<bd){bd=d;best=o}});
  return best;
}
var toastTimer=null;
/* on touch screens, instructions must name the on-screen buttons, not keyboard keys */
function touchText(msg){
  if(!IS_TOUCH||!msg)return msg;
  return String(msg)
    .replace(/Aperte E|aperte E|aperta E/g,"Toca em AGIR")
    .replace(/com E\b/g,"com AGIR").replace(/\bE para\b/g,"AGIR para")
    .replace(/\bE perto\b/g,"AGIR perto").replace(/\bE na fogueira\b/g,"AGIR na fogueira")
    .replace(/Aperte F|aperte F|aperta F/g,"Toca em PESCAR")
    .replace(/com F\b/g,"com PESCAR").replace(/\bF de novo\b/g,"PESCAR de novo")
    .replace(/Aperte Q|aperte Q/g,"Toca em Comer").replace(/\s*\(Q\)/g,"")
    .replace(/aperte C para acampar/g,"toca em Acampar").replace(/Aperte C|aperte C/g,"Toca em Acampar")
    .replace(/\(Espaço\)/g,"(ATACAR)").replace(/\bEspaço\b/g,"ATACAR")
    .replace(/tecla 2/g,"Trocar arma").replace(/\(tecla/g,"(")
    .replace(/Shift galopa/g,"Toca longe para galopar").replace(/\bShift\b/g,"correr")
    .replace(/WASD\/toque navega/g,"Toca onde quer navegar").replace(/\bWASD\b/g,"tocar onde quer ir");
}
function toast(msg,ms){
  var el=$("toast");el.textContent=touchText(msg);el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){el.classList.remove("show")},ms||3600);
}
function updateQuestUI(){
  var q=QUESTS[questIdx];
  $("questTitle").textContent=q.title;
  $("questDesc").textContent=touchText(q.desc);
}
function checkQuest(){
  var q=QUESTS[questIdx];
  if(q&&q.done()){
    SFX.quest();q.reward();
    questIdx=Math.min(questIdx+1,QUESTS.length-1);
    if(questIdx===4)huntBaseline=kills;
    if(questIdx===3)fishBaseline=fishCaught;
    updateQuestUI();updateHud();saveCheckpoint();
  }
}
function updateHud(){
  $("hpFill").style.width=clamp(player.hp/player.maxHp*100,0,100)+"%";
  $("foodFill").style.width=clamp(player.food,0,100)+"%";
  $("stamFill").style.width=clamp(player.stam,0,100)+"%";
  $("coins").textContent=player.coins;
  if($("bagCoins"))$("bagCoins").textContent=player.coins;
  $("invWood").textContent=player.inv.wood;$("invStone").textContent=player.inv.stone;
  $("invFruit").textContent=player.inv.fruit;$("invHerb").textContent=player.inv.herb;
  $("invFish").textContent=player.inv.fish;$("invMeal").textContent=player.inv.meal;
}
function saveCheckpoint(){
  checkpoint=JSON.parse(JSON.stringify({
    x:player.x,z:player.z,hp:Math.max(30,player.hp),food:player.food,coins:player.coins,
    inv:player.inv,questIdx:questIdx,swordLvl:player.swordLvl,dayTime:dayTime,
    kills:kills,fishCaught:fishCaught,flags:questFlags,chest:islandChest.opened
  }));
}
function applySave(s){
  if(!s)return;
  player.x=s.x;player.z=s.z;player.hp=s.hp;player.food=s.food;player.coins=s.coins;
  player.inv=s.inv;questIdx=s.questIdx;player.swordLvl=s.swordLvl||1;
  dayTime=s.dayTime||9;kills=s.kills||0;fishCaught=s.fishCaught||0;
  questFlags=s.flags||{};islandChest.opened=!!s.chest;
  if(islandChest.opened)islandChest.group.userData.lid.rotation.x=-0.9;
  huntBaseline=kills;fishBaseline=fishCaught;
  player.mode="foot";player.target=null;
  setWeapon(player.weapon);updateQuestUI();updateHud();
}
/* objective marker */
var questMarker=new THREE.Group();
var markerCone=cone(0.85,2.0,std({color:0xffd23d,emissive:0x997700,emissiveIntensity:.9}),0,0,0,4);
markerCone.rotation.x=Math.PI;markerCone.castShadow=false;questMarker.add(markerCone);
scene.add(questMarker);
/* tap-to-move destination marker: gold ring + bouncing pin (red on a combat target) */
var destMarker=new THREE.Group();
var destRingMat=new THREE.MeshBasicMaterial({color:0xffd23d,transparent:true,opacity:.95,depthWrite:false});
var destRing=new THREE.Mesh(new THREE.TorusGeometry(1.15,0.11,8,28),destRingMat);
destRing.rotation.x=Math.PI/2;destRing.position.y=0.18;destMarker.add(destRing);
var destPinMat=new THREE.MeshBasicMaterial({color:0xffd23d,depthWrite:false});
var destPin=new THREE.Mesh(new THREE.ConeGeometry(0.42,1.15,10),destPinMat);
destPin.rotation.x=Math.PI;destMarker.add(destPin);
destMarker.visible=false;destMarker.renderOrder=5;
scene.add(destMarker);
function updateDestMarker(){
  var tx=null,tz=null,combat=false;
  if(state==="playing"&&player.combatTarget&&!player.combatTarget.dead){
    tx=player.combatTarget.x;tz=player.combatTarget.z;combat=true;
  }else if(state==="playing"&&player.target){tx=player.target.x;tz=player.target.z}
  if(tx===null){destMarker.visible=false;return}
  destMarker.visible=true;
  var gy=Math.max(groundH(tx,tz),waterYAt(tx,tz));
  destMarker.position.set(tx,gy+0.12,tz);
  var pulse=1+Math.sin(elapsed*6)*0.14;
  destRing.scale.set(pulse,pulse,1);
  destPin.position.y=1.55+Math.abs(Math.sin(elapsed*4.2))*0.55;
  var col=combat?0xe05252:0xffd23d;
  destRingMat.color.setHex(col);destPinMat.color.setHex(col);
}

/* ============ Interactions ============ */
function talkNPC(npc){
  ensureAudio();
  if(npc===marina&&questIdx===0){questFlags.talkedMarina=true;checkQuest();return}
  if(npc===tomas&&questIdx===1){questFlags.delivered=true;checkQuest();return}
  if(npc===marina){
    if(player.coins>=5&&player.food<92){
      player.coins-=5;player.inv.fruit+=2;SFX.coin();updateHud();
      toast("Marina: “Duas maçãs por 5 moedas. Volte sempre!” 🍎");return;
    }
    toast("Marina: “"+npc.lines[npc.lineIdx++%npc.lines.length]+"” (com 5 moedas eu te vendo 2 maçãs)");return;
  }
  if(npc===rafael){
    if(player.swordLvl<3&&player.coins>=30&&player.inv.stone>=5){
      player.coins-=30;player.inv.stone-=5;player.swordLvl++;SFX.rock();setWeapon(player.weapon);updateHud();
      toast("Rafael reforçou tua espada! Dano maior agora. ⚔️");return;
    }
    toast("Rafael: “"+npc.lines[npc.lineIdx++%npc.lines.length]+"” (reforço: 30 moedas + 5 pedras)");return;
  }
  if(npc===beto){startTournament();return}
  if(npc===lia&&player.inv.fish>0){
    var n=player.inv.fish;player.inv.fish=0;player.coins+=n*8;SFX.coin();updateHud();
    toast("Lia comprou teus "+n+" peixe(s) por "+(n*8)+" moedas! 🐟");return;
  }
  toast(npc.name+": “"+npc.lines[npc.lineIdx++%npc.lines.length]+"”");
}
function useCampfire(cf){
  ensureAudio();
  if(player.inv.fish>0){
    player.inv.fish--;player.inv.meal++;SFX.cook();updateHud();
    toast("Peixe assado na fogueira! 🍲 Aperte Q para comer e recuperar vida e fome.");
  }else if(player.inv.herb>=2){
    player.inv.herb-=2;player.hp=Math.min(player.maxHp,player.hp+35);SFX.cook();updateHud();
    toast("Chá de ervas: +35 de vida. 🌿");
  }else{
    player.stam=100;player.food=Math.max(0,player.food-4);
    dayTime=(dayTime+1.5)%24;updateHud();
    toast("Você descansou junto ao fogo. Energia renovada. 🔥");
  }
}
function startTournament(){
  if(tournament.active){toast("O torneio já está acontecendo! Luta!");return}
  ensureAudio();SFX.cheer();
  tournament.active=true;tournament.wave=0;
  player.x=COLISEUM.x-14;player.z=COLISEUM.z;player.heading=Math.PI/2;player.target=null;player.mode="foot";
  toast("🏟️ O torneio começou! A torcida ruge. Vença 3 lutadores!",4200);
  spawnWave();
}
function spawnWave(){
  var names=[["Lutador Caio",0x4b7dd9,false],["Lutadora Bia",0xe88ab0,false],["Campeão Dario",0xb8322a,true]];
  var w=names[tournament.wave];
  var f=spawnFighter(COLISEUM.x+13,COLISEUM.z,w[0],w[1],w[2],tournament.wave);
  f.arena=true;f.heading=-Math.PI/2;
  var bg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x1a1410,transparent:true,opacity:.75,depthWrite:false}));
  bg.scale.set(1.7,0.24,1);bg.position.y=2.75;
  var fg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x79b657,transparent:true,opacity:.95,depthWrite:false}));
  fg.scale.set(1.6,0.16,1);fg.position.y=2.75;fg.position.z=0.01;
  bg.visible=fg.visible=false;f.rig.group.add(bg);f.rig.group.add(fg);f.hpBg=bg;f.hpFg=fg;
  toast("⚔️ "+w[0]+" entra na arena! ("+(tournament.wave+1)+"/3)");
}
addInteract(horse.x,horse.z,4.2,"<b>E</b> montar no cavalo",function(){
  if(player.mode==="foot"){
    player.mode="horse";player.target=null;player.mountT=0.65;
    SFX.horse();dustAt(horse.x,groundH(horse.x,horse.z)+0.3,horse.z,6,false);
    toast(IS_TOUCH?"A cavalo! Toca longe para galopar. AGIR para descer. 🐴":
      "A cavalo! Shift galopa. E para descer. 🐴");
  }
}).horse=true;
addInteract(boat.x,boat.z,5.5,"<b>E</b> embarcar no barco",function(){
  if(player.mode==="foot"){player.mode="boat";player.target=null;SFX.splash();toast("⛵ WASD/toque navega. E perto da margem para desembarcar.")}
}).boat=true;
addInteract(islandChest.x,islandChest.z,3.6,"<b>E</b> abrir o baú antigo",function(){
  if(islandChest.opened){toast("O baú já está vazio.");return}
  islandChest.opened=true;
  islandChest.group.userData.lid.rotation.x=-0.95;
  player.coins+=150;SFX.win();burst(islandChest.x,groundH(islandChest.x,islandChest.z)+1.6,islandChest.z,0xffd23d,34);
  toast("💰 150 moedas de ouro antigo! Que achado!");
  updateHud();checkQuest();
});
function nearestInteract(){
  var best=null,bd=1e12;
  interactables.forEach(function(it){
    var ix=it.x,iz=it.z;
    if(it.npc){ix=it.npc.x;iz=it.npc.z}
    if(it.horse){ix=horse.x;iz=horse.z}
    if(it.boat){ix=boat.x;iz=boat.z}
    var d=dist2(player.x,player.z,ix,iz);
    if(d<it.r*it.r&&d<bd){bd=d;best=it}
  });
  return best;
}
function doInteract(){
  if(state!=="playing")return;
  ensureAudio();
  if(player.mode==="horse"){
    player.mode="foot";player.mountT=0.65;
    player.x=horse.x+Math.cos(horse.heading)*2.2;player.z=horse.z-Math.sin(horse.heading)*2.2;
    player.y=groundH(player.x,player.z);
    dustAt(player.x,player.y+0.25,player.z,6,false);
    toast("Você desceu do cavalo.");return;
  }
  if(player.mode==="boat"){
    /* disembark toward nearest land */
    for(var a=0;a<12;a++){
      var ang=a/12*Math.PI*2,nx=boat.x+Math.cos(ang)*5,nz=boat.z+Math.sin(ang)*5;
      if(!inWater(nx,nz)&&terrainH(nx,nz)>0.6){
        player.mode="foot";player.x=nx;player.z=nz;toast("Você desembarcou.");return;
      }
    }
    toast("Chegue mais perto da margem para desembarcar.");return;
  }
  var it=nearestInteract();
  if(it)it.fn();
}
function eatFood(){
  if(state!=="playing")return;
  ensureAudio();
  if(player.inv.meal>0){
    player.inv.meal--;player.hp=Math.min(player.maxHp,player.hp+45);player.food=Math.min(100,player.food+55);
    SFX.eat();toast("🍲 Refeição quente: +45 vida, fome saciada.");
  }else if(player.inv.fruit>0){
    player.inv.fruit--;player.hp=Math.min(player.maxHp,player.hp+14);player.food=Math.min(100,player.food+26);
    SFX.eat();toast("🍎 Maçã crocante: +14 vida.");
  }else if(player.inv.fish>0){
    toast("Peixe cru não desce bem. Cozinhe numa fogueira com E. 🔥");return;
  }else{toast("Sem comida! Compre maçãs com a Marina ou pesque com F.");return}
  updateHud();
}
function buildCamp(){
  if(state!=="playing"||player.mode!=="foot")return;
  if(player.inv.wood>=5&&player.inv.stone>=3){
    player.inv.wood-=5;player.inv.stone-=3;
    var cx=player.x+Math.sin(player.heading)*3.4,cz=player.z+Math.cos(player.heading)*3.4;
    makeCampfire(cx,cz,true);SFX.chop();updateHud();
    toast("🏕️ Acampamento montado! E na fogueira para cozinhar e descansar.");
  }else toast("Acampamento custa 5 🪵 + 3 🪨. Bata em árvores e rochas para coletar.");
}
/* particles */
var particleGeo=new THREE.SphereGeometry(0.13,6,5);
function burst(x,y,z,color,count,opts){
  opts=opts||{};
  var n=Math.round((count||14)*(qualityTier>=3?0.45:(qualityTier===2?0.7:1)));
  var spread=opts.spread||3.4,up=opts.up||5.5;
  for(var i=0;i<n;i++){
    var m=new THREE.Mesh(particleGeo,new THREE.MeshBasicMaterial({
      color:color,transparent:true,opacity:opts.opacity||1,depthWrite:false}));
    if(opts.size)m.scale.setScalar(opts.size);
    m.position.set(x+rand(-0.25,0.25)*(opts.area||1),y,z+rand(-0.25,0.25)*(opts.area||1));
    scene.add(m);
    particles.push({m:m,vx:rand(-spread,spread),vy:rand(up*0.3,up),vz:rand(-spread,spread),
      life:rand(0.45,0.9)*(opts.life||1),grav:opts.grav===undefined?7.5:opts.grav,
      baseOpacity:opts.opacity||1,grow:opts.grow||0});
  }
}
function dustAt(x,y,z,count,big){
  if(qualityTier>=3)return;
  burst(x,y,z,0xc9b18a,count||6,{spread:big?2.2:1.1,up:big?1.7:0.9,life:1.5,
    grav:-0.35,opacity:0.4,size:big?2.6:1.7,grow:1.6,area:1.6});
}
/* footprints: one instanced pool, fading by shrinking */
var footprintPool=[],footprintMesh=null,footprintIdx=0,footprintSide=1;
(function(){
  var geo=new THREE.CircleGeometry(0.17,10);
  geo.rotateX(-Math.PI/2);geo.scale(0.82,1,1.55);
  footprintMesh=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({
    color:0x3d2d1a,transparent:true,opacity:0.34,depthWrite:false}),72);
  footprintMesh.renderOrder=1;footprintMesh.frustumCulled=false;
  var dummy=new THREE.Object3D();dummy.scale.setScalar(0);dummy.updateMatrix();
  for(var i=0;i<72;i++){footprintMesh.setMatrixAt(i,dummy.matrix);footprintPool.push({age:99,x:0,z:0,heading:0})}
  footprintMesh.instanceMatrix.needsUpdate=true;
  scene.add(footprintMesh);
})();
function placeFootprint(x,z,heading){
  if(qualityTier>=3||!footprintMesh)return;
  footprintSide*=-1;
  var f=footprintPool[footprintIdx];
  f.age=0;f.heading=heading;
  f.x=x+Math.cos(heading)*0.21*footprintSide;
  f.z=z-Math.sin(heading)*0.21*footprintSide;
  footprintIdx=(footprintIdx+1)%footprintPool.length;
}
var _fpDummy=new THREE.Object3D(),_fpT=0;
function updateFootprints(dt){
  if(!footprintMesh)return;
  _fpT+=dt;if(_fpT<0.18)return;_fpT=0;
  var dirty=false;
  for(var i=0;i<footprintPool.length;i++){
    var f=footprintPool[i];
    if(f.age>8)continue;
    f.age+=0.18;dirty=true;
    var sc=f.age>5.5?Math.max(0,1-(f.age-5.5)/2.5):1;
    _fpDummy.position.set(f.x,groundH(f.x,f.z)+0.06,f.z);
    _fpDummy.rotation.set(0,f.heading,0);
    _fpDummy.scale.setScalar(sc);
    _fpDummy.updateMatrix();
    footprintMesh.setMatrixAt(i,_fpDummy.matrix);
  }
  if(dirty)footprintMesh.instanceMatrix.needsUpdate=true;
}
