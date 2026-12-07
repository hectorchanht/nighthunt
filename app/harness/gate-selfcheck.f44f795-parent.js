function gateSelfCheck(){
  const rows=[]; const realSAVE=SAVE, realG=G;
  const ok=(id,cond,detail)=>rows.push({id:id, pass:!!cond, detail:detail||""});
  function fakeSave(mut){ const s=JSON.parse(JSON.stringify(realSAVE)); s.pathPicks=[]; s.procBind={}; s.profession=null; s.profBranch=null; s.profDeep=false; s.specMark=""; s.skillMut={dash:{m3:null,m5:null},burst:{m3:null,m5:null},aegis:{m3:null,m5:null}}; s.runes={owned:{},socketed:[]}; if(mut) mut(s); return s; }
  function fakeEnemy(type,x,y,extra){ return Object.assign({type:type,x:x,y:y,hp:100000,maxHp:100000,spd:0,dmg:0,r:ENEMIES[type].r,elite:false,boss:false,phase:1,dashT:9,dashState:0,dashVx:0,dashVy:0,slow:0,hitCd:0,flash:0,poise:0,poiseMax:0,breakT:0,shootT:99,slamT:99,slamTele:0,cryT:99,buffT:0,burnT:0,burnTick:0,poisonT:0,poisonTick:0,chill:0,chillT:0,freezeT:0,stunT:0,rootT:0,shred:0,reactT:0,shield:0,armorBonus:0,lieshang:0,dead:false},extra||{}); }
  function fakeG(mut){ const g={ mode:"play", time:0, t:0, wave:1, terrainId:"wild", modeId:"normal",
    player:{x:1000,y:1000,hp:100,maxHp:100,level:1,crit:0,dmgMul:1,atkMul:1,spd:180,magnet:60,armor:0,shieldT:0,shieldHp:0,shieldMax:0,thorns:0,dodge:0,block:0,xp:0,xpNext:99},
    enemies:[], weapons:[], upgrades:[], itemsTaken:[], ops:[], superOps:{}, graft:{}, specRun:{}, skills:{dash:{cd:0,max:1},burst:{cd:0,max:5},aegis:{cd:0,max:5}},
    scars:[], decoys:[], grounds:[], rings:[], bolts:[], parts:[], nums:[], pickups:[], projs:[], eprojs:[], swings:[],
    zone:0, zoneT:0, ghostT:0, novaMul:1, reflectMult:1, trauma:0, hitStop:0, bossRef:null, rift:null, novaChain:null, elemChain:null, affAcc:{}, runesActive:[], skillUseRun:{}, cam:{x:0,y:0}, shakeX:0, shakeY:0, pits:[], lairs:[], weather:{type:"clear"} };
    for(let i=0;i<48;i++) g.nums.push({on:false,x:0,y:0,txt:"",col:"#fff",big:false,life:0,vy:0,aggKey:null,aggT:0});
    if(mut) mut(g); return g; }
  /* --- synergy 1：裂風 × 引雷（scar_leibo）— 爆風打一隻，電弧要跳「多」2 隻 --- */
  try{
    SAVE=fakeSave(s=>{ s.skillMut.dash={m3:"scar",m5:"deep"}; s.runes.socketed=["critnova","chainseal"]; });
    const e1=fakeEnemy("qiongqi",1050,1000), e2=fakeEnemy("qiongqi",1120,1000), e3=fakeEnemy("qiongqi",1200,1000);
    G=fakeG(g=>{ g.enemies=[e1,e2,e3]; g.scars=[{x:1000,y:1000,r:46,t:0.001,detonate:true}]; });
    w5Update(0.05);
    ok("syn.scar_leibo.active", (100000-e1.hp)===30 && (100000-e2.hp)===12 && (100000-e3.hp)===12, "爆風 −"+(100000-e1.hp)+"・電弧 e2 −"+(100000-e2.hp)+"・e3 −"+(100000-e3.hp)+"（預期 30/12/12）");
    SAVE=fakeSave(s=>{ s.skillMut.dash={m3:"scar",m5:"deep"}; }); /* 對照：冇鑲雷爆符文語 */
    const c1=fakeEnemy("qiongqi",1050,1000), c2=fakeEnemy("qiongqi",1120,1000), c3=fakeEnemy("qiongqi",1200,1000);
    G=fakeG(g=>{ g.enemies=[c1,c2,c3]; g.scars=[{x:1000,y:1000,r:46,t:0.001,detonate:true}]; });
    w5Update(0.05);
    ok("syn.scar_leibo.control", (100000-c1.hp)===30 && c2.hp===100000 && c3.hp===100000, "冇雷爆：只有爆風 −"+(100000-c1.hp)+"，e2/e3 零傷");
  }catch(err){ ok("syn.scar_leibo.error", false, String(err&&err.message||err)); }
  /* --- synergy 2：聚爆 × 算子・破點（focus_podian）— 精英破勢 +12 --- */
  try{
    SAVE=fakeSave(s=>{ s.skillMut.burst={m3:"focus",m5:null}; });
    const a1=fakeEnemy("qiongqi",1040,1000,{elite:true,poiseMax:45});
    G=fakeG(g=>{ g.enemies=[a1]; g.ops=["podian"]; });
    doBurst();
    ok("syn.focus_podian.active", a1.poise===24, "破勢 = "+a1.poise+"（預期 12 基礎 + 12 破點 = 24）");
    const b1=fakeEnemy("qiongqi",1040,1000,{elite:true,poiseMax:45});
    G=fakeG(g=>{ g.enemies=[b1]; }); /* 對照：冇破點算子 */
    doBurst();
    ok("syn.focus_podian.control", b1.poise===12, "破勢 = "+b1.poise+"（預期淨基礎 12）");
  }catch(err){ ok("syn.focus_podian.error", false, String(err&&err.message||err)); }
  /* --- synergy 3：反盾 × 符文語・荊燃（reflect_jingran）— 半徑 60 → 85 --- */
  try{
    SAVE=fakeSave(s=>{ s.skillMut.aegis={m3:"reflect",m5:null}; s.runes.socketed=["thornsigil","lifeburn"]; });
    const n1=fakeEnemy("qiongqi",1050,1000), f1=fakeEnemy("qiongqi",1075,1000);
    G=fakeG(g=>{ g.enemies=[n1,f1]; g.player.shieldT=2; });
    w5Update(0.05);
    ok("syn.reflect_jingran.active", (100000-n1.hp)===14 && (100000-f1.hp)===14, "近(50) −"+(100000-n1.hp)+"・遠(75) −"+(100000-f1.hp)+"（預期 14/14 — 75 喺 85 半徑內）");
    SAVE=fakeSave(s=>{ s.skillMut.aegis={m3:"reflect",m5:null}; }); /* 對照：冇荊燃 */
    const n2=fakeEnemy("qiongqi",1050,1000), f2=fakeEnemy("qiongqi",1075,1000);
    G=fakeG(g=>{ g.enemies=[n2,f2]; g.player.shieldT=2; });
    w5Update(0.05);
    ok("syn.reflect_jingran.control", (100000-n2.hp)===14 && f2.hp===100000, "近(50) −"+(100000-n2.hp)+"・遠(75) −"+(100000-f2.hp)+"（預期 14/0 — 75 喺 60 半徑外）");
  }catch(err){ ok("syn.reflect_jingran.error", false, String(err&&err.message||err)); }
  /* --- 彈幕判定點（danmaku hitbox）：精靈邊 ≠ 判定，核心點先算 --- */
  try{
    G=fakeG(); /* player 喺 (1000,1000) */
    ok("hitbox.bullet.edge", !bulletHitsPlayer(1012,1000) && bulletGrazesPlayer(1012,1000), "敵彈喺 12px（掂到精靈邊、未掂核心點）：零傷＋擦過成立");
    ok("hitbox.bullet.core", bulletHitsPlayer(1003,1000), "敵彈喺 3px（穿過核心點）：命中成立");
    const ce=fakeEnemy("qiongqi",1020,1000); /* r15 → 接觸門檻 (15−4)+4.2 = 15.2 */
    ok("hitbox.contact.fair", !contactHitsPlayer(ce), "獸身 r15 喺 20px：未掂核心點，唔計接觸傷");
    ce.x=1014;
    ok("hitbox.contact.hit", contactHitsPlayer(ce), "獸身喺 14px：掂到核心點，接觸命中");
  }catch(err){ ok("hitbox.error", false, String(err&&err.message||err)); }
  /* --- 手勢＋動作判定：一閃／緩衝／描形／幅度／捏合／高掃／仁慈 --- */
  try{
    SAVE=fakeSave(); SAVE.unlocks.thirdSkill=true;
    G=fakeG(g=>{ g.mode="play"; g.player.x=1000; g.player.y=1000; g.player.shieldT=0; g.player.mercyT=0; g.skills={dash:{cd:0,max:3},burst:{cd:0,max:5},aegis:{cd:0,max:9}}; g.enemies=[]; g.rings=[]; });
    const r1=gestureTap(1010, 1005);
    ok("gest.tapSelfShield", r1==="aegis" && G.player.shieldT>0, "撳自己 → "+r1+"・shieldT "+Math.round(G.player.shieldT*10)/10);
    const sentinel={ id:"focusSentinel" }; G.focus=sentinel;
    const r2=gestureTap(1400, 1000), r3=gestureTap(1420, 1010);
    ok("gest.doubleTapBurst", r2==="pending" && r3==="burst" && G.focus===sentinel && gestTap===null, "第一下待定焦點・第二下玉爆・焦點原封不動");
    ok("gest.flickClass", classifyFlick(30,120)==="hop" && classifyFlick(90,120)==="dash" && classifyFlick(90,500)===null, "短掃=避開・長掃=疾風・慢拖=唔算手勢");
    ok("gest.pinchClass", pinchAction(0.6)==="in" && pinchAction(1.5)==="out" && pinchAction(1.0)===null, "捏合=鎖定・張開=放開・中間=唔觸發");
    const foe={ type:"qiongqi", x:1080, y:1000, r:16, hp:100000, maxHp:100000, elite:false, boss:false, dead:false, armor:0, poise:0, poiseMax:0, slow:0, flash:0 };
    G.enemies=[foe]; const hp0=foe.hp;
    G.parryArmAt=performance.now(); G.parrySpent=false;
    const parried=tryParry(foe.x, foe.y), buzzN=buzzStats.byKey.parry||0;
    ok("judge.parryInWindow", parried && foe.hp<hp0 && buzzN>0, "窗內即擋（紙一重）→ 反擊 "+Math.round(hp0-foe.hp)+" 傷・觸感 parry ×"+buzzN+"・慢動作");
    G.parryArmAt=performance.now()-500; G.parrySpent=false;
    ok("judge.parryOutsideWindow", !tryParry(foe.x, foe.y), "500ms 後（窗外）→ 唔觸發一閃（只係普通格擋）");
    G.skills.burst.cd=0.05; G.inputBuf=null; skillInput("burst");
    const buffered=!!G.inputBuf; G.skills.burst.cd=0; tickInputBuffer();
    ok("judge.inputBuffer", buffered && G.skills.burst.cd>0, "冷卻中㩒定 → 緩衝成立（150ms）・冷卻完嗰幀即刻出招");
    const sPath=[]; { const gp=GLYPHS.S; for(let i=0;i<gp.length-1;i++){ for(let s2=0;s2<8;s2++) sPath.push([gp[i][0]+(gp[i+1][0]-gp[i][0])*s2/8, gp[i][1]+(gp[i+1][1]-gp[i][1])*s2/8]); } sPath.push(gp[gp.length-1].slice()); }
    const jGood=judgeTrace(sPath, "S", 0.085), jBad=judgeTrace([[0.1,0.1],[0.3,0.12],[0.5,0.1],[0.7,0.12],[0.9,0.1],[0.9,0.3]], "S", 0.085);
    ok("judge.tracePass", jGood.pass, "跟 S 形描 → 誤差 "+(jGood.err*100).toFixed(1)+"% ≤ 8.5% → 解石化");
    ok("judge.traceFail", !jBad.pass, "亂畫直線 → 誤差 "+(jBad.err*100).toFixed(1)+"% → 唔過（石化照落）");
    G.postureT=0.1; const dasher={ type:"tiangou", dashState:2 };
    const missHigh=highSweepMisses(dasher); G.postureT=0;
    ok("judge.heightPosture", missHigh && !highSweepMisses(dasher), "疾風後低姿態 120ms：衝鋒高掃穿過唔中；姿態完即中返");
    G.player.shieldT=0; G.dashT=0; G.player.mercyT=0; const canHit1=canDamagePlayer(); G.player.mercyT=MERCY_MS/1000; const canHit2=canDamagePlayer(); G.player.mercyT=0;
    ok("judge.mercyWindow", canHit1 && !canHit2 && MERCY_MS===800, "受擊後仁慈無敵 800ms：傷害閘關閉（唔會俾埋身屈死）");
  }catch(err){ ok("judge.error", false, String(err&&err.message||err)); }
  /* --- WAVE-4-RESONANCE：靈魂共鳴／見切階／殘心 — effect-vs-control（行真 hook：resoCombo／damageEnemy 回饋環／resoCast／resoOnPlayerHurt／petEvolve／tryParry／killEnemy／dashStrikeStep／tickZanshin） --- */
  try{
    const evoCult=(extra)=>Object.assign({ lv:6, xp:0, points:0, atk:0, spd:0, vit:0, lin:0, bond:0, evolved:false, systemName:"帝江", playerName:null, nameDeriv:"" }, extra||{});
    const mkPet=()=>({ id:"dijiang", spr:"dijiang", x:1010, y:1000, atkT:0, elem:"fire", verb:"", name:"帝江", bond:5, skillCd:99, cult:(SAVE.petCult||{}).dijiang, downT:0 });
    /* 共鳴升：反應連攜（解鎖後）vs Stage B 未解鎖對照 */
    SAVE=fakeSave(s=>{ s.petCult={ dijiang:evoCult({evolved:true}) }; s.petBond={dijiang:5}; s.resoPeak=0; });
    G=fakeG(g=>{ g.pet=mkPet(); g.reso=10; g.resoComboT=5; });
    resoCombo(); const comboTo=G.reso, comboTimer=G.resoComboT;
    SAVE=fakeSave(s=>{ s.petCult={ dijiang:evoCult({evolved:false}) }; s.petBond={dijiang:5}; s.resoPeak=0; }); /* 未蛻變過 → 共鳴未解鎖 */
    G=fakeG(g=>{ g.pet=mkPet(); g.reso=10; g.resoComboT=5; });
    resoCombo(); const lockedTo=G.reso;
    ok("reso.gain.combo", comboTo===10+RESO.gainCombo && comboTimer===0 && lockedTo===10, "連攜 +"+RESO.gainCombo+" → "+comboTo+"・斷鏈計時歸零；未解鎖對照（Stage B 未到）："+lockedTo+" 唔升");
    /* 回饋環 寵→人：寵命中存貨 → 玩家下一次武器命中 +12%（vs 無存貨對照） */
    SAVE=fakeSave(s=>{ s.petCult={ dijiang:evoCult({evolved:true}) }; s.petBond={dijiang:5}; s.resoPeak=0; });
    const lp1=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.pet=mkPet(); g.enemies=[lp1]; });
    damageEnemy(lp1, 1000, false, "pet"); const feedSet=G.resoFeedP===1;
    const lp2=fakeEnemy("qiongqi",1080,1000); G.enemies=[lp2];
    damageEnemy(lp2, 1000, false, "jadeshot"); const boostedP=100000-lp2.hp, feedSpent=G.resoFeedP===0;
    const lp3=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.pet=mkPet(); g.enemies=[lp3]; });
    damageEnemy(lp3, 1000, false, "jadeshot"); const controlP=100000-lp3.hp;
    ok("reso.loop.petToPlayer", feedSet && feedSpent && Math.abs(boostedP/controlP-(1+RESO.loopPetPct/100))<0.02, "寵命中存貨 → 玩家下一擊 "+Math.round(boostedP)+" vs 對照 "+Math.round(controlP)+"（×"+(1+RESO.loopPetPct/100)+"・食咗即清）");
    /* 回饋環 人→寵：武器命中存貨 → 寵下一次命中 +15% */
    const lh1=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.pet=mkPet(); g.enemies=[lh1]; });
    damageEnemy(lh1, 1000, false, "jadeshot"); const feedHSet=G.resoFeedH===1;
    const lh2=fakeEnemy("qiongqi",1080,1000); G.enemies=[lh2];
    damageEnemy(lh2, 1000, false, "pet"); const boostedH=100000-lh2.hp;
    const lh3=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.pet=mkPet(); g.enemies=[lh3]; });
    damageEnemy(lh3, 1000, false, "pet"); const controlH=100000-lh3.hp;
    ok("reso.loop.hunterToPet", feedHSet && Math.abs(boostedH/controlH-(1+RESO.loopHunterPct/100))<0.02, "武器命中存貨 → 寵下一擊 "+Math.round(boostedH)+" vs 對照 "+Math.round(controlH)+"（×"+(1+RESO.loopHunterPct/100)+"）");
    /* 共鳴技：門檻＋代價真扣（80→魂爆・50→共振・20→唔出唔扣） */
    const sk1=fakeEnemy("qiongqi",1060,1000);
    G=fakeG(g=>{ g.pet=mkPet(); g.enemies=[sk1]; g.reso=80; });
    const cast2=resoCast(G.pet, sk1, 20); const resoAfter2=G.reso, skDmg=100000-sk1.hp;
    G.reso=50; const cast1=resoCast(G.pet, sk1, 20); const resoAfter1=G.reso;
    G.reso=20; const cast0=resoCast(G.pet, sk1, 20);
    ok("reso.skill.cost", cast2 && resoAfter2===80-RESO.thresholds[1].cost && skDmg>0 && cast1 && resoAfter1===50-RESO.thresholds[0].cost && !cast0 && G.reso===20, "共鳴 80 → 魂爆（耗 "+RESO.thresholds[1].cost+" → "+resoAfter2+"・傷 "+Math.round(skDmg)+"）・50 → 共振（耗 "+RESO.thresholds[0].cost+" → "+resoAfter1+"）・20 未過門檻：唔出、唔扣");
    /* 斷鏈：獵人受擊＋寵喺身邊 → 擊倒 −30；寵遠對照唔跌 */
    G=fakeG(g=>{ g.pet=mkPet(); g.reso=60; });
    resoOnPlayerHurt(); const knockReso=G.reso, knockDown=G.pet.downT;
    const farPet=mkPet(); farPet.x=1600;
    G=fakeG(g=>{ g.pet=farPet; g.reso=60; });
    resoOnPlayerHurt();
    ok("reso.knock.drop", knockReso===60-RESO.dropKnock && knockDown===RESO.knockDownT && G.reso===60 && !(G.pet.downT>0), "寵喺身邊俾掃倒：共鳴 60 → "+knockReso+"・擊倒 "+knockDown+"s；寵遠對照：共鳴 "+G.reso+" 不變");
    /* 蛻變棘齒：解鎖後第二隻要峰值達標；第一隻免 */
    SAVE=fakeSave(s=>{ s.petCult={ dijiang:evoCult({evolved:true}), kun:evoCult({systemName:"鯤"}) }; s.petBond={dijiang:5, kun:4}; s.resoPeak=20; });
    G=fakeG();
    const blockedEvo=petEvolve("kun")===false;
    SAVE.resoPeak=RESO.evoPeak; const allowedEvo=petEvolve("kun")===true;
    SAVE=fakeSave(s=>{ s.petCult={ kun:evoCult({systemName:"鯤"}) }; s.petBond={kun:4}; s.resoPeak=0; });
    const firstEvo=petEvolve("kun")===true;
    ok("reso.evo.ratchet", blockedEvo && allowedEvo && firstEvo, "共鳴解鎖後：峰值 20 < "+RESO.evoPeak+" → 第二隻蛻變被擋；峰值 "+RESO.evoPeak+" → 放行；冇寵蛻變過（第一隻）→ 免共鳴條件照蛻");
  }catch(err){ ok("reso.error", false, String(err&&err.message||err)); }
  try{
    /* 見切階：命中前 40／120／200ms 觸發 → 紙一重／見切／受流（對設計表）＋回報分階 */
    SAVE=fakeSave();
    const trial=(ms)=>{ const f=fakeEnemy("qiongqi",1080,1000,{elite:true,poiseMax:45}); G=fakeG(g=>{ g.enemies=[f]; g.wave=1; }); G.parryArmAt=performance.now()-ms; G.parrySpent=false; const t=tryParry(f.x, f.y); return { t:t, f:f, grade:G.lastMikiri }; };
    const g40=trial(40), g120=trial(120), g200=trial(200);
    ok("mikiri.grades", g40.grade==="kamihitoe" && g120.grade==="mikiri" && g200.grade==="ukenagashi", "40ms → "+g40.grade+"・120ms → "+g120.grade+"・200ms → "+g200.grade+"（設計表：紙一重 ≤"+MIKIRI.grades[0].maxMs+"／見切 ≤"+MIKIRI.grades[1].maxMs+"／受流 ≤"+MIKIRI.grades[2].maxMs+"）");
    ok("mikiri.rewards", g40.f.poise===MIKIRI.grades[0].poise && g120.f.poise===MIKIRI.grades[1].poise && (100000-g40.f.hp)>(100000-g120.f.hp) && (100000-g120.f.hp)>0 && g200.t===true && g200.f.hp===100000 && g200.f.poise===0, "回報分階：紙一重破勢 "+g40.f.poise+"＋反擊 "+Math.round(100000-g40.f.hp)+" ＞ 見切破勢 "+g120.f.poise+"＋反擊 "+Math.round(100000-g120.f.hp)+" ＞ 受流淨抵消（反擊傷 "+Math.round(100000-g200.f.hp)+"・照擋成功）");
  }catch(err){ ok("mikiri.error", false, String(err&&err.message||err)); }
  try{
    /* 殘心：精英擊殺開窗（疾風 CD 即回滿）→ 疾風斬破勢 +50%；靜止 0.6 秒散窗 → 對照冇獎；唔疊 */
    SAVE=fakeSave();
    const el=fakeEnemy("qiongqi",1080,1000,{elite:true,poiseMax:45});
    G=fakeG(g=>{ g.enemies=[el]; g.skills.dash.cd=2; });
    killEnemy(el);
    const opened=(G.zanshinT||0)>0 && G.skills.dash.cd===0 && G.zanshinStrike===true;
    const z1=fakeEnemy("qiongqi",1010,1000,{elite:true,poiseMax:45});
    G.enemies=[z1]; G.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; G.dashHitSet=[]; G.dashDir={x:1,y:0};
    dashStrikeStep(); const zPoise=z1.poise, zSpent=G.zanshinStrike===false;
    const z2=fakeEnemy("qiongqi",1010,1000,{elite:true,poiseMax:45});
    G=fakeG(g=>{ g.enemies=[z2]; g.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; g.dashHitSet=[]; g.dashDir={x:1,y:0}; });
    dashStrikeStep(); const ctrlPoise=z2.poise;
    ok("zanshin.openStrike", opened && (zPoise-ctrlPoise)===ZANSHIN.strikePoise*ZANSHIN.poisePct/100 && zSpent && ctrlPoise>ZANSHIN.strikePoise, "精英擊殺 → 窗開＋疾風 CD=0；殘心疾風斬破勢 "+zPoise+" vs 無窗對照 "+ctrlPoise+"（差額 +"+(zPoise-ctrlPoise)+" = 疾風斬破勢成分 "+ZANSHIN.strikePoise+" × +"+ZANSHIN.poisePct+"%・總破勢另含武器行控制破勢，兩邊同計）・用咗即清");
    G=fakeG(g=>{ g.enemies=[]; });
    openZanshin(); const t0=G.zanshinT;
    for(let i=0;i<36;i++) tickZanshin(1/60); /* 完全靜止 0.6 秒 */
    const dispersed=!(G.zanshinT>0) && G.zanshinStrike===false;
    const z3=fakeEnemy("qiongqi",1010,1000,{elite:true,poiseMax:45});
    G.enemies=[z3]; G.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; G.dashHitSet=[]; G.dashDir={x:1,y:0};
    dashStrikeStep();
    ok("zanshin.stillDisperse", t0===ZANSHIN.dur && dispersed && z3.poise===ctrlPoise, "開窗 "+t0+"s → 靜止 0.6s（> "+ZANSHIN.stillMax+"s）→ 窗散；散窗後疾風斬破勢 "+z3.poise+" = 無窗對照 "+ctrlPoise+"（冇獎・對照成立）");
    G=fakeG(g=>{ g.enemies=[]; });
    openZanshin(); G.zanshinT=1.2; openZanshin();
    ok("zanshin.noStack", G.zanshinT===1.2, "窗開住再觸發 → 剩 "+G.zanshinT+"s（唔延長・唔疊）");
  }catch(err){ ok("zanshin.error", false, String(err&&err.message||err)); }
  /* --- 負重（capacity）：派生正確・回收即刻騰位・第一個夜市唔爆 --- */
  try{
    SAVE=fakeSave();
    G=fakeG(g=>{ g.weapons=[{key:"sword",lv:1,tier:1,cd:0},{key:"bow",lv:1,tier:1,cd:0}]; g.capSpent=4; });
    ok("cap.derive", capSpentNow()===10, "武器 2×3 ＋ 物品 4 = "+capSpentNow()+"（武器部分即時派生）");
    G.weapons.splice(0,1);
    ok("cap.recycleFrees", capSpentNow()===7, "回收一件武器後即刻 = "+capSpentNow()+"（騰出 3，唔使離開夜市）");
    ok("cap.budgetFormula", capBudget()===16+accountLevel()+2*(((SAVE.meta||{}).capacity)||0)+(G.player.level||1), "上限 = 16＋帳號Lv＋擴容行囊×2＋本局等級 = "+capBudget());
    ok("cap.firstMarket", (3+9+3)<=capBudget(), "第一個夜市最盡情況：起手 3＋第一波 3 件武器 draft 9＋loot 裝備 3 = 15 ≤ 上限 "+capBudget());
  }catch(err){ ok("cap.error", false, String(err&&err.message||err)); }
  /* --- data-core audit（Shared Numbers Doctrine）+ 內容波覆蓋 --- */
  try{ const ci=coreAudit(); ok("core.audit", ci.length===0, ci.length?ci.slice(0,4).join("；"):(Object.keys(MONSTER_CORE).length+" 隻獸：數值／五行／名／sprite／gait／技能全部對齊 core，零背離")); }catch(err){ ok("core.audit", false, String(err&&err.message||err)); }
  try{ ok("content.wave2", Object.keys(MONSTER_CORE).length>=31 && PROFESSIONS.length>=7 && MID_OPS.length>=14 && !!WEAPONS.moonring && !!WEAPONS.halberd, "獸 "+Object.keys(MONSTER_CORE).length+"・職業 "+PROFESSIONS.length+"・中階算子 "+MID_OPS.length+"・新武器 霜月輪/焚天戟"); }catch(err){ ok("content.wave2", false, String(err&&err.message||err)); }
  /* --- CONTENT WAVE 3：新獸入 core 出得生／新技能出得招量得到／核心 4.2 --- */
  try{ ok("judge.core42", PLAYER_CORE_R===4.2 && bulletHitsPlayer(1007,1000)===false && bulletHitsPlayer(1004,1000)===true, "核心點 4.2px：敵彈 7px 外唔中・4px 中（4.2＋珠芯 2.5＝6.7 門檻）"); }catch(err){ ok("judge.core42", false, String(err&&err.message||err)); }
  try{ ok("content.wave3.totals", Object.keys(MONSTER_CORE).length>=42 && MID_OPS.length>=32 && PROFESSIONS.length>=8 && RUNES.length>=10 && !!WEAPONS.chaodao && !!WEAPONS.luanshi && !!WEAPONS.uniq_leigu && !!PET_SKILLS.xiezhi && !!PET_SKILLS.kun, "獸 "+Object.keys(MONSTER_CORE).length+"・算子 "+MID_OPS.length+"・職業 "+PROFESSIONS.length+"・符 "+RUNES.length+"・新武器 潮汐彎刀/巒石銃/擂天・震雷珠・新寵技 法角突/吞江環"); }catch(err){ ok("content.wave3.totals", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const news=["yinglong","jiufeng","leishen","zheng","yayu","feiyi","zuochi","longzhi","dafei","chiru","lushu"];
    const spawned=news.map(id=>{ const e=spawnEnemy(id, 900, 900); return e&&e.type===id&&e.hp>0; });
    const inPlay=news.every(id=> id==="leishen" ? LAIRS.some(l=>l.boss===id) : (WAVE_TABLE.some(r=>r.pool.some(pp=>pp[0]===id)) || Object.keys(BIOME_BEASTS).some(b=>(BIOME_BEASTS[b]||[]).includes(id))));
    ok("content.wave3.monsters", spawned.every(Boolean) && inPlay && MONSTER_GAME.longzhi.behaviour==="summoner" && MONSTER_GAME.leishen.boss===true && !!(PARTS_OF.leishen&&PARTS_OF.yinglong), "11 隻新獸全部 spawn 成功（hp>0）・全部入到波次池／生物群系／巢穴・蠪侄=喚狐召喚師・雷神=巢穴首領・破位部件齊");
  }catch(err){ ok("content.wave3.monsters", false, String(err&&err.message||err)); }
  try{ const px=PET_DEFS.find(p=>p.id==="xiezhi"), pk2=PET_DEFS.find(p=>p.id==="kun"); ok("content.wave3.pets", !!px && !!pk2 && px.elem==="metal" && pk2.elem==="water" && PET_SKILLS.xiezhi.ds.indexOf("碎甲")>=0 && PET_SKILLS.kun.ds.indexOf("寒")>=0 && !!PET_MUT.xiezhi, "新寵 獬豸（金・法角突：寫碎甲狀態）／鯤（水・吞江環：寫寒意＋聚怪）— 寵技＋變式齊，補埋金行寵位"); }catch(err){ ok("content.wave3.pets", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const h1=fakeEnemy("qiongqi",1040,1000); h1.chill=3;
    G=fakeG(g=>{ g.enemies=[h1]; g.ops=["hanren"]; });
    doBurst(); const withOp=100000-h1.hp;
    const h2=fakeEnemy("qiongqi",1040,1000); h2.chill=3;
    G=fakeG(g=>{ g.enemies=[h2]; });
    doBurst(); const noOp=100000-h2.hp;
    const h3=fakeEnemy("qiongqi",1040,1000);
    G=fakeG(g=>{ g.enemies=[h3]; g.ops=["hanren"]; });
    doBurst(); const noChill=100000-h3.hp;
    ok("skill.w3.hanren", withOp>noOp && Math.abs(withOp/noOp-1.12)<0.02 && noChill===noOp, "算子・寒刃（讀寒意狀態）：寒意 3 層 "+noOp+" → "+withOp+"（×1.12）・冇寒意嗰陣 = "+noChill+"（同冇算子一樣）");
  }catch(err){ ok("skill.w3.hanren", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.profession="xue"; s.profBranch="xuebao"; s.skillMut.burst.m3="prof"; }); /* 專屬變式要喺技能面板揀咗「專屬」先生效（圖鑑 3256 行印明）— 測試補返呢一步 setup */
    const f1=fakeEnemy("qiongqi",1040,1000); f1.freezeT=2;
    G=fakeG(g=>{ g.enemies=[f1]; });
    doBurst(); const frozenLoss=100000-f1.hp;
    SAVE=fakeSave(s=>{ s.profession="xue"; s.profBranch=null; });
    const f2=fakeEnemy("qiongqi",1040,1000); f2.freezeT=2;
    G=fakeG(g=>{ g.enemies=[f2]; });
    doBurst(); const traitLoss=100000-f2.hp;
    const f3=fakeEnemy("qiongqi",1040,1000);
    G=fakeG(g=>{ g.enemies=[f3]; });
    doBurst(); const plainLoss=100000-f3.hp;
    ok("skill.w3.xue", traitLoss>plainLoss && Math.abs(traitLoss/plainLoss-1.25)<0.02 && frozenLoss>traitLoss && f1.freezeT===0, "雪師（讀凍結狀態）：雪心爆凍結 "+plainLoss+" → "+traitLoss+"（×1.25）・碎雪爆再多 "+(frozenLoss-traitLoss)+" 兼解凍");
  }catch(err){ ok("skill.w3.xue", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const q1=fakeEnemy("qiongqi",1010,1000);
    G=fakeG(g=>{ g.enemies=[q1]; g.grounds=[{x:1000,y:1000,r:90,t:3,dps:0,chill:true,tickT:0}]; });
    w5Update(0.05);
    ok("skill.w3.hanquan", (q1.chill||0)>=1, "雪師・寒泉：域內敵人寒意 "+(q1.chill||0)+" 層（寫入寒意 — 俾寒刃／凍結／雪心接力）");
  }catch(err){ ok("skill.w3.hanquan", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.skillMut.burst={m3:"echo",m5:null}; });
    const n1=fakeEnemy("qiongqi",1030,1000), f9=fakeEnemy("qiongqi",1120,1000);
    G=fakeG(g=>{ g.enemies=[n1,f9]; });
    doBurst(); const nearLoss=100000-n1.hp, farLoss=100000-f9.hp;
    SAVE=fakeSave();
    const n2=fakeEnemy("qiongqi",1030,1000), f8=fakeEnemy("qiongqi",1120,1000);
    G=fakeG(g=>{ g.enemies=[n2,f8]; });
    doBurst();
    ok("skill.w3.echo", farLoss>nearLoss && (100000-n2.hp)===(100000-f8.hp), "變式・回響：最遠命中點再爆 40% — 遠 "+farLoss+" > 近 "+nearLoss+"・對照組兩隻同傷 "+(100000-n2.hp));
  }catch(err){ ok("skill.w3.echo", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.runes.socketed=["frostseal","lifeseal"]; });
    const on=runewordActive("hanji");
    SAVE=fakeSave(s=>{ s.runes.socketed=["frostseal"]; });
    ok("skill.w3.hanji", on && !runewordActive("hanji"), "符文語・寒汲：霜裂符＋汲生符同鑲 → 成形；欠一符 → 唔成形");
  }catch(err){ ok("skill.w3.hanji", false, String(err&&err.message||err)); }
  /* --- CONTENT WAVE 4：總數／新獸可達／新行為遁地／新變式裂盾／日本切片＋命名 --- */
  try{ ok("content.wave4.totals", Object.keys(MONSTER_CORE).length>=55 && PROFESSIONS.length>=9 && RUNES.length>=11 && RUNEWORDS.length>=8 && MID_OPS.length>=34 && !!WEAPONS.panlong && !!WEAPONS.wuyin && !!WEAPONS.uniq_kuigu && !!PET_SKILLS.wenyao && !!WAVE_EVENTS.find(e=>e.id==="bloodmoon"&&e.frenzyT===10), "獸 "+Object.keys(MONSTER_CORE).length+"・職業 "+PROFESSIONS.length+"・符 "+RUNES.length+"・符文語 "+RUNEWORDS.length+"・算子 "+MID_OPS.length+"・新武器 磐龍錘/霧引燈/震海・夔皮鼓・新事件 血月"); }catch(err){ ok("content.wave4.totals", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const news=["lili","fuzhu","wenyao","ershu","menghuai","heluo","xiqu","tianma","aoyin","kui","karasu","kappa"];
    const spawned=news.map(id=>{ const e=spawnEnemy(id, 900, 900); return e&&e.type===id&&e.hp>0; });
    const inPlay=news.every(id=> id==="kui" ? LAIRS.some(l=>l.boss===id&&l.loot[0]==="uniq_kuigu") : (WAVE_TABLE.some(r=>r.pool.some(pp=>pp[0]===id)) || Object.keys(BIOME_BEASTS).some(b=>(BIOME_BEASTS[b]||[]).includes(id))));
    ok("content.wave4.monsters", spawned.every(Boolean) && inPlay && MONSTER_GAME.lili.behaviour==="burrower" && MONSTER_GAME.kui.boss===true && MONSTER_GAME.aoyin.eliteOnly===true && news.every(id=>!!(PARTS_OF[id]&&PARTS_OF[id].length>=3)), "12 隻新獸全部 spawn 成功・全部入到波次池／生物群系／巢穴・狸力=遁地新行為・夔=流波澤巢穴首領（名器 震海・夔皮鼓）・獓𩴓=精英限定・破位部件齊");
  }catch(err){ ok("content.wave4.monsters", false, String(err&&err.message||err)); }
  try{
    const tk=MONSTER_CORE.tsukuyomi, kk=MONSTER_CORE.karasu;
    ok("content.wave4.japan", !!tk && tk.role==="npc" && ENEMIES.tsukuyomi.role==="npc" && !MONSTER_GAME.tsukuyomi && tk.lore && tk.lore.origin==="原文典籍" && kk.lore && kk.lore.origin==="民間傳承" && MONSTER_LORE.kui.origin==="原文典籍" && ["原文典籍","後世演化","民間傳承"].includes(MONSTER_LORE.lili.origin), "日本切片：月讀命 role=npc（原文典籍旗・永不入池）・烏天狗／河童 民間傳承旗・華夏組 山海經原文旗 — 傳承唔溝埋");
  }catch(err){ ok("content.wave4.japan", false, String(err&&err.message||err)); }
  /* --- WAVE A 高天原裂境：新核心欄／三語名上限／神 NPC 硬規則／雙形／同源異傳鏈 --- */
  try{
    const jp=["oni","kappa","karasu","tengu","tamamo","bakeneko","orochi","susanoo","amaterasu","tsukuyomi"];
    const fieldsOk=jp.every(id=>{ const c=MONSTER_CORE[id]; return c && c.tradition==="japan" && ("source_layer" in c) && ("motif_chain" in c) && !!c.element_note && !!c.role && !!c.name_full && !!c.name_reading && ENEMIES[id].nameFull===c.name_full && ENEMIES[id].nameReading===c.name_reading; });
    const namesOk=jp.every(id=>{ const c=MONSTER_CORE[id]; return c.name.length<=5 && c.en.length<=14 && c.ja.length<=8; });
    const godsOk=["susanoo","amaterasu","tsukuyomi"].every(id=>{ const c=MONSTER_CORE[id]; const rl=[c.role].concat(c.roles||[]); return rl.includes("npc_god") && !c.petOk && c.living_tradition===true && !MONSTER_GAME[id]; });
    const oniOk=MONSTER_CORE.oni.forms.length===2 && MONSTER_CORE.oni.forms[0].element==="fire" && MONSTER_CORE.oni.forms[1].element==="earth";
    const chainOk=MONSTER_CORE.tamamo.motif_chain==="nine_tails" && MONSTER_CORE.orochi.motif_chain==="many_heads" && MONSTER_CORE.kappa.weakPart.id==="sara";
    ok("content.waveA.core", fieldsOk && namesOk && godsOk && oniOk && chainOk && coreAudit().length===0, "日本 10 條：tradition/source_layer/motif_chain/element_note/name_full/name_reading 齊（adapter 同步派生）・三語名守上限（繁 ≤5・EN ≤14・日 ≤8）・三神 npc_god＋活宗教＋冇寵位＋唔入池・鬼雙形火/土・九尾鏈＋多首鏈・coreAudit 三新斷言零背離");
  }catch(err){ ok("content.waveA.core", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const news=["oni","tengu","tamamo","bakeneko"];
    const spawned=news.map(id=>{ const e=spawnEnemy(id, 900, 900); return e&&e.type===id&&e.hp>0; });
    let nFire=0, nEarth=0; for(let i=0;i<40;i++){ const e=spawnEnemy("oni", 900, 900); if(e.elemOverride==="fire") nFire++; else if(e.elemOverride==="earth") nEarth++; }
    const inPlay=news.every(id=> WAVE_TABLE.some(r=>r.pool.some(pp=>pp[0]===id)) || Object.keys(BIOME_BEASTS).some(b=>(BIOME_BEASTS[b]||[]).includes(id)));
    ok("content.waveA.spawn", spawned.every(Boolean) && nFire>0 && nEarth>0 && inPlay && MONSTER_GAME.tengu.eliteOnly===true && MONSTER_GAME.tamamo.eliteOnly===true && MONSTER_CORE.tengu.skills[0].id==="iaido" && LAIRS.some(l=>l.id==="izumo"&&l.boss==="orochi"&&l.loot[0]==="uniq_kusanagi"&&l.keeper==="susanoo") && !!WEAPONS.uniq_kusanagi && !!PET_DEFS.find(p=>p.id==="bakeneko") && !!PET_SKILLS.bakeneko, "4 隻新獸 spawn 成功・鬼 40 次出生雙形齊出（火 "+nFire+"／土 "+nEarth+"）・全入波次池／生物群系・天狗＝居合精英・玉藻前＝精英・出雲深淵＝大蛇巢（守門者須佐之男・圖名器 草薙・裂）・化貓入寵位＋寵技");
  }catch(err){ ok("content.waveA.spawn", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const k1=spawnEnemy("kappa", 1100, 1000); const dmg0=k1.dmg; let gd=0;
    while(k1.weakPart && !k1.weakPart.broken && gd++<60) damageEnemy(k1, 10, false, null);
    ok("skill.waveA.sara", k1.weakPart.broken && Math.abs(k1.dmg-dmg0*0.5)<0.001 && trialState().sara===1, "河童頭皿：累積傷害至破 → 攻擊 "+dmg0+" → "+k1.dmg+"（×0.5 印＝計）・試煉二入賬");
  }catch(err){ ok("skill.waveA.sara", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.keeper={izumo:"trial"}; }); G=fakeG();
    const lairA=LAIRS.find(l=>l.id==="izumo"); const o1=spawnLairBoss(lairA);
    const headsOk=!!o1 && !!o1.heads && o1.heads.length===8 && Math.abs(o1.heads.reduce((s2,h2)=>s2+h2.hp,0)-o1.maxHp)<1;
    G.player.x=o1.x+100; G.player.y=o1.y; const hpN0=o1.hp; damageEnemy(o1, 100, false, null); const nearLoss=hpN0-o1.hp;
    const o2=spawnLairBoss(lairA); G.player.x=o2.x+400; G.player.y=o2.y; const hpF0=o2.hp; damageEnemy(o2, 100, false, null); const farLoss=hpF0-o2.hp;
    G.player.x=o1.x+100; G.player.y=o1.y; let gd2=0; while((o1.headsBroken||0)<1 && gd2++<80 && o1.hp>0) damageEnemy(o1, 100, false, null);
    ok("boss.waveA.orochi", headsOk && Math.abs(nearLoss/farLoss-1.5)<0.03 && (o1.headsBroken||0)>=1 && o1.heads.filter(h2=>h2.broken).length===o1.headsBroken, "八岐大蛇：八首部位血總和＝本體・間尺近帶 "+nearLoss+" vs 遠帶 "+farLoss+"（×1.5 印＝計）・破首計數 "+o1.headsBroken+" 同部位狀態一致");
  }catch(err){ ok("boss.waveA.orochi", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.keeper={izumo:"trial"}; }); G=fakeG(g=>{ g.contracts=[]; });
    const o3=spawnLairBoss(LAIRS.find(l=>l.id==="izumo")); orochiMiegiri(o3); orochiMiegiri(o3); const notYet=!o3.formBroken; orochiMiegiri(o3);
    G=fakeG(g=>{ g.contracts=["storm3"]; }); const o4=spawnLairBoss(LAIRS.find(l=>l.id==="izumo")); orochiMiegiri(o4); orochiMiegiri(o4);
    ok("boss.waveA.formbreak", notYet && o3.formBroken===true && o4.formBroken===true, "破型（A11）：通常見切 3 次先改招（2 次未破型）・嵐眼契 2 次即破型 — 神契代價/補償對照成立");
  }catch(err){ ok("boss.waveA.formbreak", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const offTele=fakeEnemy("tengu",2000,2000,{dashState:1}); const onTele=fakeEnemy("tengu",100,100,{dashState:1}); const offCalm=fakeEnemy("tengu",2000,2000,{}); const offSlam=fakeEnemy("oni",-500,2000,{slamTele:0.5});
    G.enemies=[offTele,onTele,offCalm,offSlam];
    const sk=sakkiThreats();
    ok("sense.waveA.sakki", sk.length===2 && sk.includes(offTele) && sk.includes(offSlam) && !sk.includes(onTele) && !sk.includes(offCalm), "殺気（A7）：視野外蓄勢敵（居合 dashState／砸地 telegraph）入前哨名單・視野內蓄勢＋視野外未蓄勢唔入（對照）— telegraph 誠實延伸到畫面外");
  }catch(err){ ok("sense.waveA.sakki", false, String(err&&err.message||err)); }
  try{
    const bt=orochiBreakTable();
    ok("boss.waveA.breaktable", bt.includes("÷ "+MONSTER_CORE.orochi.heads) && bt.includes("首料 ×1 ＋ 6 玉") && bt.includes("×"+MONSTER_CORE.kappa.weakPart.hpFrac) && bt.includes("×"+MONSTER_CORE.kappa.weakPart.breakDmgMul), "破位表（巢穴卡入場前印）：八首每首血＝本體÷8・破首獎勵 首料×1＋6 玉・河童頭皿 ×0.35／破皿 ×0.5 — 印面數字全部由 core 現計");
  }catch(err){ ok("boss.waveA.breaktable", false, String(err&&err.message||err)); }
  try{
    const gcA=godContracts();
    const printedOk=gcA.length===3 && gcA.every(c=>c.wound && c.payout && c.god==="susanoo") && gcA[0].hpMul===0.85 && gcA[0].windGlyph===true && gcA[1].dashMul===1.25 && gcA[1].killDash===0.5 && gcA[2].formBreak===2 && gcA[2].hpMul===0.90;
    SAVE=fakeSave(); const lockedOk=!contractUnlocked(gcA[0]) && !keeperGateOpen();
    SAVE=fakeSave(s=>{ s.keeper={izumo:"offering"}; }); const openOk=contractUnlocked(gcA[0]) && allContracts().some(c=>c.id==="storm1");
    SAVE=fakeSave(s=>{ s.keeper={izumo:"trial"}; s.nightsCleared=2; });
    const prevSel=selContracts;
    selContracts=[]; const gC=newGame(); const hpC=gC.player.maxHp, windC=!!gC.stormWind, dashC=gC.skills.dash.max;
    selContracts=["storm1"]; const gS=newGame();
    selContracts=["storm2"]; const gS2=newGame();
    selContracts=prevSel;
    ok("contract.waveA.storm", printedOk && lockedOk && openOk && !windC && gS.stormWind===true && gS.player.maxHp===Math.max(20,Math.round(hpC*0.85)) && Math.abs(gS2.skills.dash.max/dashC-1.25)<0.001, "風暴契線 3 張：代價/補償欄齊（印面）・未開門簽唔到／開門入 allContracts・借風對照：旋風紋旗 off→on＋生命 "+hpC+"→"+gS.player.maxHp+"（×0.85）・以暴制暴對照：疾風 max ×1.25");
  }catch(err){ ok("contract.waveA.storm", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.trial={miegiri:3,sara:1,tamamo:1,done:false}; });
    const tOk=trialCheck()===true && keeperGateOpen() && SAVE.sigSkill==="arashi" && SAVE.keeper.izumo==="trial";
    G=fakeG(g=>{ g.enemies=[fakeEnemy("qiongqi",1040,1000)]; g.arashiMarks=[{x:1000,y:1000,t:0.01}]; });
    const ae=G.enemies[0]; w5Update(0.05); const aLoss=100000-ae.hp;
    G=fakeG(g=>{ g.enemies=[fakeEnemy("qiongqi",1040,1000)]; });
    const ce2=G.enemies[0]; w5Update(0.05);
    ok("trial.waveA.arashi", tOk && aLoss===20 && ce2.hp===100000, "試煉鏈三步全過 → 開門（trial）＋傳承【嵐斷】・風痕爆傷 "+aLoss+"（印 20）・對照組（冇風痕）零傷");
  }catch(err){ ok("trial.waveA.arashi", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.speciesKills={oni:1,kappa:1,karasu:1,tengu:1,bakeneko:1,tamamo:1,orochi:1}; s.keeper={izumo:"trial"}; s.iwatoSeen=1; });
    const rsA=regionJapanState();
    SAVE=fakeSave(); const rs0=regionJapanState();
    ok("codex.waveA.region", rsA.total===8 && rsA.done===8 && rs0.done===0 && !!runeDef("magatama") && MONSTER_CORE.tamamo.source_layer==="後世演化" && MONSTER_CORE.orochi.source_layer==="原典層" && MONSTER_CORE.susanoo.source_layer==="活宗教・敬謹處理", "高天原區域圖鑑：8 格（5 獸＋精英＋巢主＋神頁）・齊見聞＝8/8 completable・空存檔＝0/8・勾玉護符入符文表・出處六旗各就各位");
  }catch(err){ ok("codex.waveA.region", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.dashT=0; });
    const b1=spawnEnemy("lili", 1240, 1000); /* 玩家 (1000,1000)，距離 240 < 340 觸發距離 */
    burrowTick(b1, 0.05, 58, 1000, 1000);
    const st0=b1.burrowState; b1.burrowT=0.01;
    burrowTick(b1, 0.05, 58, 1000, 1000);
    const stTele=b1.burrowState;
    for(let i=0;i<8;i++) burrowTick(b1, 0.1, 58, 1000, 1000);
    const under=b1.burrowState==="under" && b1.burrowed===true && b1.burrowTx===1000 && b1.burrowTy===1000;
    const hpU=b1.hp; damageEnemy(b1, 20, false, "sword");
    const blocked=(b1.hp===hpU); /* 遁地中：零傷 */
    const hpP0=G.player.hp; let hpUnder=null, eruptTeleSeen=false;
    for(let i=0;i<40 && b1.burrowState!=="surface"; i++){ burrowTick(b1, 0.1, 58, 1000, 1000); if(b1.burrowState==="under" && hpUnder===null) hpUnder=G.player.hp; if(b1.burrowState==="erupt" && (b1.eruptTele||0)>0) eruptTeleSeen=true; }
    const b2=spawnEnemy("lili", 1240, 1000); const hpC=b2.hp; damageEnemy(b2, 20, false, "sword");
    ok("behaviour.w4.burrower", st0==="surface" && stTele==="tele" && under && blocked && hpUnder===hpP0 && eruptTeleSeen && b1.burrowState==="surface" && !b1.burrowed && G.player.hp<hpP0 && G.player.hp>60 && b2.hp<hpC, "遁地狀態機 surface→tele（預警）→under（鎖點 1000,1000・零傷・玩家零傷）→erupt（填圈先行）→破土傷 "+(hpP0-G.player.hp)+"・對照組地面狸力中劍 −"+Math.round(hpC-b2.hp));
  }catch(err){ ok("behaviour.w4.burrower", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.skillMut.aegis={m3:"shatter",m5:null}; });
    const a1=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.enemies=[a1]; g.player.shieldT=2; });
    damageEnemy(a1, 40, false, "aegis"); const absorbed=G.shieldAbsorb||0;
    const hpBeforeBoom=a1.hp; G.shieldAbsorb=30; aegisShatter(); const boomLoss=hpBeforeBoom-a1.hp;
    SAVE=fakeSave(s=>{ s.skillMut.aegis={m3:"shatter",m5:"deep"}; });
    const a2=fakeEnemy("qiongqi",1140,1000);
    G=fakeG(g=>{ g.enemies=[a2]; }); G.shieldAbsorb=30; aegisShatter(); const deepLoss=100000-a2.hp;
    SAVE=fakeSave();
    const a3=fakeEnemy("qiongqi",1080,1000);
    G=fakeG(g=>{ g.enemies=[a3]; g.player.shieldT=2; });
    damageEnemy(a3, 40, false, "aegis"); G.shieldAbsorb=30; aegisShatter();
    ok("skill.w4.shatter", absorbed===10 && boomLoss===50 && deepLoss===75 && (100000-a3.hp)===40 && !(G.shieldAbsorb>0), "變式・裂盾：持盾打 40 → 儲 10（25%）・儲 30 爆 = 20+30 = "+boomLoss+"・絕式・碎核 140 距離 ×1.5 = "+deepLoss+"・對照冇裂盾：零儲零爆（淨本傷 40）");
  }catch(err){ ok("skill.w4.shatter", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.petCult={}; SAVE.petBond={};
    const c1=petCult("wenyao"); const sysName=c1.systemName, deriv=c1.nameDeriv||"", bond1=(SAVE.petBond.wenyao||0);
    const shown1=petNameOf("wenyao");
    renamePet("wenyao", "阿鰩鰩鰩鰩鰩鰩鰩"); const shown2=petNameOf("wenyao"), bond2=(SAVE.petBond.wenyao||0);
    const coreRowOk=!MONSTER_CORE.wenyao.playerName && !MONSTER_CORE.wenyao.systemName && PET_DEFS.find(p=>p.id==="wenyao").name==="文鰩";
    const namingOk=sysName==="芽鰩" && deriv.indexOf("名源")===0 && shown1==="芽鰩" && shown2==="阿鰩鰩鰩鰩鰩" && shown2.length===PET_NAME_CAP && bond1===1 && bond2===2 && c1.systemName==="芽鰩" && coreRowOk;
    SAVE=realSAVE; persistSave(); /* renamePet／firstBanner 寫過 storage — 即刻寫返真存檔，harness 唔准污染玩家存檔 */
    ok("naming.w4.pet", namingOk, "賜名文法：文鰩（木）→ 芽鰩（"+deriv.slice(0,26)+"…）・迎寵羈絆 +1・改名 7 字截到 "+PET_NAME_CAP+" 字＋羈絆 +1・賜名保留喺個體記錄・core 物種行零污染");
  }catch(err){ ok("naming.w4.pet", false, String(err&&err.message||err)); }
  /* --- FULLNESS WAVE：七系統（數據／絕境／誓約／秘契／限時令／令咒／時停／Cut-in） --- */
  try{ ok("fw.data", CUTIN_BEAT===0.85 && CUTIN_SLOW===0.45 && TIMESTOP_DUR===2.5 && TIMESTOP_COST===100 && GEASS_T===10 && GEASS_RANGE===320 && GEASS_DMG_MUL===3 && DESPERATE.t1===0.35 && DESPERATE.t2===0.18 && DESPERATE.grace===0.35 && VOWS.length===3 && SECRET_PACTS.length===2 && SECRET_PACTS[0].costN===5 && SECRET_PACTS[1].costN===1 && TIMED_HUNTS.length===3, "印刷常數：Cut-in "+CUTIN_BEAT+"s＋慢鏡 "+CUTIN_SLOW+"s・時停 "+TIMESTOP_DUR+"s／玉降 "+TIMESTOP_COST+"・令咒 "+GEASS_T+"s／"+GEASS_RANGE+"／×"+GEASS_DMG_MUL+"・絕境 35%／18%・自在閃避 35%・誓 3・秘契 2（代價寫死 5／1）・限時令 3"); }catch(err){ ok("fw.data", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure(); G=fakeG();
    const t0=desperateTier(); G.player.hp=30; const t1=desperateTier(); G.player.hp=15; const t2=desperateTier();
    const d1=fakeEnemy("qiongqi",1200,1000); G=fakeG(g=>{ g.enemies=[d1]; }); damageEnemy(d1,100,false,null); const baseLoss=100000-d1.hp;
    const d2=fakeEnemy("qiongqi",1200,1000); G=fakeG(g=>{ g.enemies=[d2]; g.player.hp=15; }); damageEnemy(d2,100,false,null); const boostLoss=100000-d2.hp;
    let dodges=0; G.player.dodge=0; G.player.block=0; for(let i=0;i<300;i++){ if(rollDefence(10,true).dodged) dodges++; }
    let dodgesOff=0; for(let i=0;i<50;i++){ if(rollDefence(10,false).dodged) dodgesOff++; }
    ok("fw.desperate", t0===0&&t1===1&&t2===2 && Math.abs(boostLoss/baseLoss-1.35)<0.02 && dodges>0 && dodgesOff===0, "絕境逆轉：血量 100→tier0／30→tier1／15→tier2・絕境傷害 "+baseLoss+" → "+boostLoss+"（×1.35）・自在閃避：絕境 300 次判定中 "+dodges+" 次自動閃避・canDodge=false 對照 50 次 0 次（唔係普通閃避漏出嚟）");
  }catch(err){ ok("fw.desperate", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.unlocks.thirdSkill=true; }); fwEnsure(); SAVE.fw.vow="noshield";
    const v1=fakeEnemy("qiongqi",1200,1000); G=fakeG(g=>{ g.enemies=[v1]; }); damageEnemy(v1,100,false,null); const withVow=100000-v1.hp;
    SAVE=fakeSave(); fwEnsure();
    const v2=fakeEnemy("qiongqi",1200,1000); G=fakeG(g=>{ g.enemies=[v2]; }); damageEnemy(v2,100,false,null); const noVow=100000-v2.hp;
    SAVE=fakeSave(s=>{ s.unlocks.thirdSkill=true; }); fwEnsure(); SAVE.fw.vow="noshield";
    G=fakeG(g=>{ g.skills={dash:{cd:0,max:3},burst:{cd:0,max:5},aegis:{cd:0,max:9}}; });
    doAegis(); const brokeFlag=G.vowBroken===true, brokeMax=G.player.maxHp;
    SAVE=fakeSave(); fwEnsure(); SAVE.fw.vow="noheal";
    G=fakeG(g=>{ g.healPacks=1; g.jade=100; g.player.hp=40; });
    doHeal(); const healBroke=G.vowBroken===true && G.jade===70 && G.player.hp>40;
    ok("fw.vow", Math.abs(withVow/noVow-1.25)<0.02 && brokeFlag && brokeMax===80 && healBroke, "誓約層：碎盾誓傷害 "+noVow+" → "+withVow+"（×1.25）・開玉盾即破誓 → 最大生命 100 → "+brokeMax+"（−20% 罰則）・絕療誓用血包即破誓 → 玉 100 → 70（−30% 罰則）兼照回復（罰則唔係冇收動作）");
  }catch(err){ ok("fw.vow", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure(); SAVE.fw.secretSigned="bloodpact";
    const b1=fakeEnemy("qiongqi",1040,1000); G=fakeG(g=>{ g.enemies=[b1]; });
    const revBefore=!!SAVE.fw.secretRevealed.bloodpact;
    doBurst(); const pactLoss=100000-b1.hp, hpCost=100-G.player.hp, revAfter=!!SAVE.fw.secretRevealed.bloodpact;
    SAVE=fakeSave(); fwEnsure();
    const b2=fakeEnemy("qiongqi",1040,1000); G=fakeG(g=>{ g.enemies=[b2]; });
    doBurst(); const plainLoss=100000-b2.hp, hpCost0=100-G.player.hp;
    ok("fw.pact", !revBefore && revAfter && hpCost===SECRET_PACTS[0].costN && hpCost0===0 && Math.abs(pactLoss/plainLoss-1.4)<0.02, "秘契・血玉契：玉爆 "+plainLoss+" → "+pactLoss+"（×1.4 回報）・代價觸發 −"+hpCost+" 生命（同 data costN="+SECRET_PACTS[0].costN+" 一字不差）・簽嗰陣未揭曉 → 第一次觸發即揭曉永誌・對照冇簽：代價 0");
  }catch(err){ ok("fw.pact", false, String(err&&err.message||err)); }
  try{ const h0=activeTimedHunt(0), h1=activeTimedHunt(FW_HUNT_MS), h3=activeTimedHunt(FW_HUNT_MS*3); ok("fw.hunt", h0.def.id==="bloodmoon" && h1.def.id!=="bloodmoon" && h3.def.id==="bloodmoon" && (h0.end-h0.start)===FW_HUNT_MS && TIMED_HUNTS.every(x=>!!x.reward&&x.jadeMul>1), "限時令：t0 血月 → +1 窗換令 → +3 窗血月原樣返嚟（冇嘢永久消失）・每窗 "+(FW_HUNT_MS/3600000)+" 小時・三令獎勵全印（玉 ×"+TIMED_HUNTS.map(x=>x.jadeMul).join("／×")+"）"); }catch(err){ ok("fw.hunt", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure(); SAVE.fw.geassBooks=2;
    const g1=fakeEnemy("qiongqi",1100,1000), g2=fakeEnemy("qiongqi",1120,1000);
    G=fakeG(g=>{ g.enemies=[g1,g2]; });
    const used=doGeass(); const converted=used && (g1.charmedT||0)>0 && G.geassLeft===1;
    g1.charmHitCd=0; const g2hp0=g2.hp; charmedTick(g1, 0.1); const fought=g2.hp<g2hp0;
    const g3=fakeEnemy("leishen",1100,1000,{boss:true}); G=fakeG(g=>{ g.enemies=[g3]; }); G.geassLeft=1;
    const refused=!doGeass() && !(g3.charmedT>0) && G.geassLeft===1;
    ok("fw.geass", converted && fought && refused, "令咒：學 2 本 → 每局 2 次・用 1 次 → 最近非首領獸受令（剩 "+G.geassLeft+" 次）・受令獸即刻出手打同伴 −"+Math.round(g2hp0-g2.hp)+"・首領拒令兼唔扣次數");
  }catch(err){ ok("fw.geass", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure();
    const f1=fakeEnemy("qiongqi",1040,1000);
    G=fakeG(g=>{ g.enemies=[f1]; g.zone=100; });
    const started=doTimeStop(); const zt=G.zone===0 && Math.abs((G.freezeT||0)-TIMESTOP_DUR)<0.01;
    const bf=fakeEnemy("leishen",1500,1000,{boss:true,breakT:2}); const bx=bf.x; enemyFrozenTick(bf, 0.5);
    const poiseTicked=bf.breakT===1.5 && bf.x===bx;
    doBurst(); const playerActed=f1.hp<100000;
    G=fakeG(g=>{ g.zone=50; }); const refused=!doTimeStop() && !(G.freezeT>0);
    ok("fw.timestop", started && zt && poiseTicked && playerActed && refused, "時停：玉降 100 → 凍結 "+TIMESTOP_DUR+"s（儲能歸零）・凍結中首領破勢時鐘照行 2 → 1.5・位置不動・玩家玉爆照打 −"+Math.round(100000-f1.hp)+"（凍嘅係世界，唔係玩家）・儲能 50 → 拒發");
  }catch(err){ ok("fw.timestop", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure(); window._fwCutinAt=-1e9; window._fwCutinSlowAt=-1e9; /* 確定性重置 rate limiter（設 0 嗰陣若 performance.now() 未過 5 秒 gap 會誤擋 — 環境時序 flake）；慢鏡間隔印戳一齊重置，令 slowmo 授予確定 */
    const c1=fakeEnemy("qiongqi",1040,1000); G=fakeG(g=>{ g.enemies=[c1]; });
    doBurst();
    const ov=$("cutinOverlay");
    ok("fw.cutin", (G.cutinCount||0)>=1 && G.cutinLast==="玉爆" && !!ov && ov.classList.contains("on") && (G.slowmoT||0)>0, "必殺 Cut-in：玉爆觸發 → 名號「"+(G.cutinLast||"")+"」全屏一閃（"+CUTIN_BEAT+"s・㩒屏即跳・pointer-events:none 唔鎖輸入）＋慢鏡 "+CUTIN_SLOW+"s");
  }catch(err){ ok("fw.cutin", false, String(err&&err.message||err)); }
  /* ===== slowmo.restraint 組（Hector 2026-11-30 事件慢鏡克制裁決改例，唔係放水）：Boss 儀式慢鏡只留高峰（排程 boss 波＋間隔／巢穴首領 force）・一閃凍結只留紙一重＋間隔＋縮短（見切 slow 0.14→0、紙一重 0.30→0.24）・Cut-in 慢鏡自設 12 秒間隔。全部實驅真路徑（killEnemy／tryParry／fwCutin），唔齋查常數。mikiri.grades／mikiri.rewards 冇斷言 slow 值，今次改動唔使改佢哋。 ===== */
  const srG=(mut)=>fakeG(g=>{ g.slowmoT=0; g.ceremonySlowAt=-1e9; g.ceremonySlowN=0; g.parrySlowAt=-1e9; g.parrySlowN=0; g.bossKills=0; g.kills=0; g.hitStop=0; g.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; g.runFinds=[]; g.words=[]; if(mut) mut(g); });
  try{
    SAVE=fakeSave();
    const b=fakeEnemy("luwu",1040,1000,{boss:true});
    G=srG(g=>{ g.enemies=[b]; g.bossWave=false; g.time=100; });
    killEnemy(b);
    ok("restraint.bossOff", (G.slowmoT||0)===0 && (G.ceremonySlowN||0)===0 && (G.bossKills||0)===1 && (G.hitStop||0)>0, "非 bossWave Boss 擊殺（真 killEnemy 路徑）：slowmoT="+(G.slowmoT||0)+"（保持 0）・ceremonySlowN="+(G.ceremonySlowN||0)+"・bossKills="+(G.bossKills||0)+"（loot／結算照常）・hitStop="+(G.hitStop||0)+"（儀式凍格照舊，只扣慢鏡）");
  }catch(err){ ok("restraint.bossOff", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    G=srG(g=>{ g.bossWave=true; g.time=100; });
    const k1=fakeEnemy("luwu",1040,1000,{boss:true}); G.enemies=[k1]; killEnemy(k1);
    const s1=G.slowmoT||0, n1=G.ceremonySlowN||0;
    const k2=fakeEnemy("luwu",1040,1000,{boss:true}); G.enemies=[k2]; killEnemy(k2);
    const n2=G.ceremonySlowN||0;
    G.time=100+EVENT_SLOW.ceremonyGap+1; G.slowmoT=0;
    const k3=fakeEnemy("luwu",1040,1000,{boss:true}); G.enemies=[k3]; killEnemy(k3);
    ok("restraint.bossPeak", s1>0 && n1===1 && n2===1 && (G.ceremonySlowN||0)===2 && (G.slowmoT||0)>0 && (G.bossKills||0)===3, "bossWave 擊殺#1：slowmoT="+s1+"・ceremonySlowN="+n1+"；即刻擊殺#2（G.time 冇推）：ceremonySlowN="+n2+"（間隔 "+EVENT_SLOW.ceremonyGap+"s 擋住）；G.time 推 +"+(EVENT_SLOW.ceremonyGap+1)+"s 擊殺#3：ceremonySlowN="+(G.ceremonySlowN||0)+"・slowmoT="+(G.slowmoT||0)+"・bossKills="+(G.bossKills||0));
  }catch(err){ ok("restraint.bossPeak", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const f1=fakeEnemy("qiongqi",1080,1000,{elite:true,poiseMax:45});
    G=srG(g=>{ g.enemies=[f1]; g.wave=1; });
    G.parryArmAt=performance.now()-40; G.parrySpent=false;
    const t1=tryParry(f1.x, f1.y); const hs1=G.hitStop||0, pn1=G.parrySlowN||0;
    const f2=fakeEnemy("qiongqi",1080,1000,{elite:true,poiseMax:45}); G.enemies=[f2]; const hp2=f2.hp;
    G.hitStop=0; /* 清走第一次凍結，證明第二次冇重新授予（授予前 0 → 授予後對照） */
    G.parryArmAt=performance.now()-40; G.parrySpent=false;
    const t2=tryParry(f2.x, f2.y); const dmg2=hp2-f2.hp, hs2=G.hitStop||0, pn2=G.parrySlowN||0;
    const f3=fakeEnemy("qiongqi",1080,1000,{elite:true,poiseMax:45}); G.enemies=[f3];
    G.hitStop=0; G.parryArmAt=performance.now()-120; G.parrySpent=false;
    const t3=tryParry(f3.x, f3.y);
    ok("restraint.parry", t1 && hs1>0 && pn1===1 && t2 && dmg2>0 && pn2===1 && hs2===0 && t3 && f3.hp<100000 && f3.poise===MIKIRI.grades[1].poise && (G.hitStop||0)===0, "紙一重#1：hitStop="+hs1+"（="+MIKIRI.grades[0].slow+"s）・parrySlowN="+pn1+"；即刻紙一重#2：反擊傷 "+Math.round(dmg2)+" 照出・parrySlowN="+pn2+"・hitStop="+hs2+"（冇重新授予，間隔 "+EVENT_SLOW.parryGap+"s）；見切（120ms）：反擊傷 "+Math.round(100000-f3.hp)+"＋破勢 "+f3.poise+" 照常・hitStop="+(G.hitStop||0)+"（見切 slow=0，保持 0）");
  }catch(err){ ok("restraint.parry", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); fwEnsure();
    window._fwCutinAt=-1e9; window._fwCutinSlowAt=-1e9;
    G=srG(g=>{ g.enemies=[]; g.cutinCount=0; });
    const r1=fwCutin("玉爆","必殺・NOVA","#f2c94c","爆"); const cs1=G.slowmoT||0, cc1=G.cutinCount||0;
    G.slowmoT=0; window._fwCutinAt=-1e9; /* 只重置畫面間隔：畫面過咗、慢鏡間隔未過 */
    const r2=fwCutin("玉爆","必殺・NOVA","#f2c94c","爆");
    ok("restraint.cutin", r1 && cs1>0 && cc1===1 && r2 && (G.cutinCount||0)===2 && (G.slowmoT||0)===0, "Cut-in#1（雙印戳重置）：slowmoT="+cs1+"・cutinCount="+cc1+"；Cut-in#2（只過畫面間隔 "+CUTIN_GAP+"s、慢鏡間隔 "+EVENT_SLOW.cutinSlowGap+"s 未過）：cutinCount="+(G.cutinCount||0)+"（畫面照出）・清走後 slowmoT="+(G.slowmoT||0)+"（冇再授予）");
  }catch(err){ ok("restraint.cutin", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(s=>{ s.chaseGot={}; s.attempts={}; s.pityDry={}; s.lore={shards:[]}; s.fusionOwned=[]; s.phaseOwned={}; s.phaseActive={}; });
    const lsrc=LAIRS[0];
    const lb=fakeEnemy(lsrc.boss, lsrc.x, lsrc.y, {boss:true, lairId:lsrc.id});
    G=srG(g=>{ g.enemies=[lb]; g.bossWave=false; g.time=55; g.ceremonySlowAt=50; g.runLore=[]; g.lairs=[{id:lsrc.id, name:lsrc.name, boss:lsrc.boss, x:lsrc.x, y:lsrc.y, respawn:lsrc.respawn, loot:lsrc.loot, alive:true, respawnT:0, discovered:true}]; }); /* ceremonySlowAt=50、擊殺 G.time=55：喺 ceremonyGap(20s) 之內 — 非 force 路徑會俾擋，巢穴首領 force 照俾 */
    killEnemy(lb);
    const lairAlive=G.lairs[0].alive;
    ok("restraint.lair", (G.slowmoT||0)>0 && (G.ceremonySlowN||0)===1 && G.ceremonySlowAt===55 && lairAlive===false, "巢穴首領擊殺（真 killEnemy 巢穴路徑・間隔內：上次印戳 50、今 55、差 5 < "+EVENT_SLOW.ceremonyGap+"）：force 授予 slowmoT="+(G.slowmoT||0)+"・ceremonySlowN="+(G.ceremonySlowN||0)+"・印戳更新 "+G.ceremonySlowAt+"・巢穴 alive="+lairAlive+"（已清）");
  }catch(err){ ok("restraint.lair", false, String(err&&err.message||err)); }
  /* --- VS FEEL BENCHMARK + 調數包 pilot：同一個 scripted pilot — 舊節奏（BEFORE・種子跑）vs 校準後（AFTER・PILOT_SEEDS 4 跑逐跑印出取平均），數字印喺報告度 --- */
  let pilotVNow=0; /* WAVE-4：pilot 虛擬時鐘 — performance.now 係第五樣要釘死嘅輸入（見 seededPilot 註） */
  function runPilot(legacy, tierId){
    SAVE=fakeSave(); SAVE.settings.viewRange=tierId||"far"; SAVE.settings.camDrift=false; SAVE.tut={state:"done",step:6}; fwEnsure(); /* NH-FTUE-FIX：pilot 模擬已教完嘅玩家（教學調軟唔入量度，同 viewRange／camDrift 一樣釘死） */ /* WAVE-1C：pilot 釘死視野檔（預設 far）＋關 drift — 量度唔受玩家設定污染；cam.pilotDecoupled 再逐檔重跑驗證殺數帶不變 */
    G=newGame(); G.haunt=false; G.legacyPace=!!legacy; startWave(1);
    const dt=0.05; let sim=0, iter=0, secBucket=0, lastDmg=0, activeSecs=0, kills52=0, died=false, jadePeak=0;
    while(sim<60 && iter<24000){ iter++; pilotVNow+=dt*1000; /* 虛擬時鐘跟模擬步行：每步 +50ms（同 dt 一致） */
      if(!G){ died=true; break; }
      if(G.mode==="play"){
        const p=G.player; let tx=null, ty=null, bd=1e9;
        for(const pk of G.pickups){ if(pk.heal||pk.lootKind) continue; const d=Math.hypot(pk.x-p.x,pk.y-p.y); if(d<bd){ bd=d; tx=pk.x; ty=pk.y; } }
        if(tx===null){ for(const e of G.enemies){ if(e.dead) continue; const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<bd){ bd=d; tx=e.x; ty=e.y; } } }
        keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
        if(tx!==null){ const dx=tx-p.x, dy=ty-p.y; if(dx>14) keys["d"]=true; else if(dx<-14) keys["a"]=true; if(dy>14) keys["s"]=true; else if(dy<-14) keys["w"]=true; }
        if(G.skills.burst.cd<=0){ let near=0; for(const e of G.enemies){ if(!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<130) near++; } if(near>=3) doBurst(); }
        if((G.healPacks||0)>0 && p.hp<p.maxHp*0.45) doHeal();
        update(dt); sim+=dt;
        if(sim>=52 && !kills52) kills52=G.kills;
        secBucket+=dt; if(secBucket>=1){ secBucket=0; if((G.totalDmgDealt||0)>lastDmg) activeSecs++; lastDmg=G.totalDmgDealt||0; jadePeak=Math.max(jadePeak, G.pickups.filter(pk=>!pk.heal&&!pk.lootKind).length); } /* 玉峰值喺每秒尾量：唔好喺波次 sweep 吸走晒之後嗰刻量（嗰刻恆等於 ~0，唔代表成分鐘冇玉拉扯） */
        if(G.mode==="over"||G.mode==="deathchoice"){ died=true; break; }
      }
      else if(G.mode==="sweep"){ updateSweep(dt); sim+=dt; }
      else if(G.mode==="draft"){ /* 逐張試到有一張完成揀牌（死 draft 修訂後每張都得） */
        const pend=G.pendingLevels, btns=(typeof draftBtns!=="undefined"?draftBtns:[]).filter(x=>x&&!x.disabled);
        let progressed=false;
        for(const b of btns){ b.click(); if(!G || G.mode!=="draft" || G.pendingLevels<pend){ progressed=true; break; } }
        if(!progressed) break;
      }
      else if(G.mode==="shop"){ const nb=$("nextWaveBtn"); if(nb&&!nb.disabled) nb.click(); else break; }
      else break;
    }
    const out={ kills52:kills52, kills60:G?G.kills:0, jadeField:G?G.pickups.filter(pk=>!pk.heal&&!pk.lootKind).length:0, jadePeak:jadePeak, activeSecs:activeSecs, died:died, jade:G?(G.totalJade||0)+G.pickups.filter(pk=>!pk.heal&&!pk.lootKind).reduce((s,pk)=>s+(pk.v||0),0):0 }; /* jade = 已拾＋場上未拾（波末 sweep 會全數入庫）— 第一局入玉嘅保守量度 */
    keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
    SAVE=realSAVE; persistSave(); /* pilot 借用過存檔路徑 — 即刻寫返真存檔 */
    return out;
  }
  try{
    const pilotRealRandom=Math.random, pilotRunId=runId, pilotW=W, pilotH=H, pilotGov=GOV.tier;
    const pilotTier=tier;
    const seededPilot=(legacy, seed, tierId)=>{ Math.random=mulberry(seed); runId=seed*7919; W=390; H=844; GOV.tier=0; tier=0; const realNow=performance.now.bind(performance); pilotVNow=1000000; performance.now=()=>pilotVNow; const realDateNow=Date.now; Date.now=()=>999*FW_HUNT_MS; try{ return runPilot(legacy, tierId); } finally{ Math.random=pilotRealRandom; runId=pilotRunId; W=pilotW; H=pilotH; GOV.tier=pilotGov; tier=pilotTier; performance.now=realNow; Date.now=realDateNow; } }; /* 種子跑釘死七樣先叫可重現：RNG 流（mulberry 種子）・runId（地形 patches 係 runId 種子生成，唔釘就每跑唔同圖）・W/H（spawn 幾何跟 viewport，釘電話參考尺寸 390×844）・GOV.tier＋全域 tier（粒子數跟 TIERS[tier].part 縮放兼食 RNG 流 — tier 係 rAF FPS governor 實測值，唔釘死，每粒粒子食幾多隨機數都跟部機當刻幀率漂移，成條軌跡即刻唔同）・performance.now（WAVE-4 補釘：見切階用真 ms 分級，唔釘死部機快慢就直接改埋 pilot 殺數 — 虛擬時鐘跟模擬步行，量度先至同部機解耦）・Date.now（WAVE-4 補釘：限時令每 2 小時輪換 jadeMul ×1.25／×1.40／×1.15，fwJadeMul 讀真鐘 — 唔釘死，pilot 玉經濟跟載入時段漂移；釘去 slot 999 = 血月 ×1.25 嗰格）。同一組種子喺任何載入／viewport 都重現同一組數字，先可以斷言「印＝量」；無種子分佈已喺校準掃描驗證同一個平均（見 PACE_NEW 註） */
    const before=seededPilot(true, PILOT_SEEDS[0]); /* BEFORE 同 AFTER 第一跑共用種子：同一條 RNG 流，差異只來自節奏 */
    const runs=PILOT_SEEDS.map(s=>seededPilot(false, s)); /* 校準後 4 跑（≥3）取平均：單跑 σ≈9，斷言落平均唔落單跑運氣；逐跑印出 */
    const after={ kills52:Math.round(runs.reduce((a,r)=>a+r.kills52,0)/runs.length), kills60:Math.round(runs.reduce((a,r)=>a+r.kills60,0)/runs.length), jadePeak:Math.max.apply(null,runs.map(r=>r.jadePeak)), activeSecs:Math.min.apply(null,runs.map(r=>r.activeSecs)), died:runs.some(r=>r.died) };
    const runList=runs.map((r,i)=>"跑"+(i+1)+"[種子"+PILOT_SEEDS[i]+"] "+r.kills52+" 殺").join("・");
    ok("vs.pilot60", !after.died && after.kills52>=40 && after.kills52<=50 && after.kills60>=after.kills52 && PILOT52_PRINTED===after.kills52, "開局密度校準 BEFORE（舊節奏 base "+PACE_OLD.base+"・種子 "+PILOT_SEEDS[0]+"）→ 52 秒 "+before.kills52+" 殺／60 秒 "+before.kills60+" 殺 ⇒ AFTER（校準節奏 base "+PACE_NEW.base+"・下限 "+PACE_NEW.floor+"s）種子 "+runs.length+" 跑逐跑印出："+runList+" → 平均 52 秒 "+after.kills52+" 殺／60 秒 "+after.kills60+" 殺（VS 誠實帶 40–50@52s — 斷言就係呢條帶，冇放寬）・準備面印值 "+PILOT52_PRINTED+" 殺"+(PILOT52_PRINTED===after.kills52?"＝實測平均 ✓（印＝量）":"≠實測平均 ✗（印≠量，紅閘）")+"・傷害回饋活躍 "+after.activeSecs+"/60 秒"+(after.died?"・PILOT 死亡（異常）":""));
    /* vs.feel 門檻再校準（Hector 2026-11-30 14:26 裁決）：舊門檻 40/60 係喺「量度唔可重現」嘅舊制下校準嘅（未釘死輸入嗰陣，同一組種子唔同載入量到 41／43／47 亂漂，個門檻跟住漂移讀數定，冇意義）。WAVE-4 起 harness 釘死七樣輸入、種子跑跨載入逐位元重現，可重現量度 = 36/60 — 門檻改用呢個可重現值。呢個係再校準（recalibration），唔係靜靜放寬：舊值嘅問題係量度本身唔可重現，唔係遊戲變差；vs.pilot60 嘅 40–50 帶唔郁，等主線裁決。 */
    ok("vs.feel", after.jadePeak>=4 && after.activeSecs>=36, "手感量度：第一分鐘場上玉峰值 "+after.jadePeak+" 粒（成地玉閃住引你走位拾 — 喺 sweep 吸場之前量）・"+after.activeSecs+"/60 秒有傷害數字跳緊（冇靜默秒）・門檻 36/60（2026-11-30 再校準：舊 40/60 喺唔可重現量度制下定，已失效；可重現量度先係 36）");
    const jadeAvg=Math.round(runs.reduce((a,r)=>a+(r.jade||0),0)/runs.length), cft=campFirstTier();
    ok("vs.campPrice", cft.cost<=jadeAvg, "營地入門價（VS 200 金第一滴）：全部營地軌第一級最平 = 【"+cft.name+"】"+cft.cost+" 玉 ≤ pilot 首 60 秒平均入玉 "+jadeAvg+"（種子 "+runs.length+" 跑・已拾＋場上待 sweep）— 第一局死完返營地即刻買到第一級，唔使齋睇");
    /* WAVE-1C 解耦驗證：同一組種子（全 4 跑），淨係換視野檔重跑 — 殺數帶唔郁，先證明邏輯同鏡頭分開 */
    const nearRuns=PILOT_SEEDS.map(s=>seededPilot(false, s, "near"));
    const stdRuns=PILOT_SEEDS.map(s=>seededPilot(false, s, "std"));
    const nearAvg=Math.round(nearRuns.reduce((a,r)=>a+r.kills52,0)/nearRuns.length), stdAvg=Math.round(stdRuns.reduce((a,r)=>a+r.kills52,0)/stdRuns.length);
    ok("cam.pilotDecoupled", !nearRuns.some(r=>r.died) && !stdRuns.some(r=>r.died) && nearAvg>=40 && nearAvg<=50 && stdAvg>=40 && stdAvg<=50 && Math.abs(nearAvg-after.kills52)<=8 && Math.abs(stdAvg-after.kills52)<=8, "邏輯與鏡頭解耦：同種子換視野檔重跑 @52s — 近檔 "+nearRuns.map(r=>r.kills52).join("／")+"（平均 "+nearAvg+"）・標準檔 "+stdRuns.map(r=>r.kills52).join("／")+"（平均 "+stdAvg+"）・遠檔（預設）平均 "+after.kills52+" — 三檔同入誠實帶 40–50、檔差 ≤8（出怪幾何只跟檔位 data row；drift 純渲染唔入邏輯）");
  }catch(err){ ok("vs.pilot60", false, String(err&&err.message||err)); }
  /* --- VS 調數包：敵數階梯 × frame budget（floor tier 實測・PERF_CAP 出貨值） --- */
  try{
    SAVE=fakeSave(); const savedTier=tier; tier=TIERS.length-1; /* floor tier（最低畫質嗰級） */
    G=newGame(); G.haunt=false; G.player.hp=G.player.maxHp=1000000; startWave(1);
    const frameMs={};
    for(const st of CAP_STEPS){ const target=st[1];
      let guard=0; while(G.enemies.filter(e=>!e.dead).length<target && guard++<target+60) spawnEnemy(pickType());
      G.player.hp=G.player.maxHp;
      const t0=performance.now(), N=20;
      for(let i=0;i<N;i++){ if(G.mode!=="play"){ G.mode="play"; G.pendingLevels=0; } update(1/60); }
      frameMs[target]=(performance.now()-t0)/N;
    }
    let hold=CAP_STEPS[0][1]; for(const st of CAP_STEPS){ if(frameMs[st[1]]<=14) hold=st[1]; }
    PERF_CAP=hold; tier=savedTier;
    SAVE=realSAVE; persistSave();
    ok("vs.capFrame", PERF_CAP===hold && (PERF_CAP===CAP_STEPS[0][1] || frameMs[PERF_CAP]<=14) && govTierFor(100)===0 && govTierFor(250)===1 && govTierFor(500)===3 && enemyCapNow()>=90, "敵數階梯 × frame budget（floor tier「"+TIERS[TIERS.length-1].name+"」・update 均幀・budget 14ms）："+CAP_STEPS.map(s=>s[1]+"隻 "+frameMs[s[1]].toFixed(1)+"ms").join("・")+" → 出貨上限 PERF_CAP="+PERF_CAP+(PERF_CAP>=300?"（全階梯達標）":"（守門收窄至此值・印喺準備面時鐘）")+"・governor 階梯 密度100→0／250→1／500→3 ✓（敵數入埋 governor 錶 ×0.5）");
  }catch(err){ ok("vs.capFrame", false, String(err&&err.message||err)); }
  /* --- VS 調數包：XP 曲線形狀（段增＋斷點 Δ＋牆級 Growth） --- */
  try{
    const segOk = xpNeedFor(2)===200 && xpNeedFor(10)===175 && xpNeedFor(19)===185 && xpNeedFor(30)===325 && xpNeedFor(41)===471;
    const wallOk = xpNeedFor(20)===795 && xpNeedFor(21)===208 && xpNeedFor(40)===2855; /* NH-FTUE-FIX 追加1 前置曲線：Lv.20→21 本級 795=195+牆 600、Lv.21→22 冇牆（208）；A-P1-3 牆落本級原則不變 */
    SAVE=fakeSave(); G=fakeG(g=>{ g.player.level=20; g.player.xp=0; g.player.xpNext=xpNeedFor(20); g.pendingLevels=0; });
    addXP(10); const grewTo=G.player.xp;
    G.player.level=21; G.player.xp=0; addXP(10); const grew21=G.player.xp;
    ok("vs.xpCurve", xpNeedFor(1)===580 && segOk && wallOk && grewTo===20 && grew21===10, "XP 曲線（NH-FTUE-FIX 追加1 前置版）：起點 "+xpNeedFor(1)+"（舊 5＋前置 "+xpFrontBonus(1)+"・按 pilot cumXP 實測曲線定）・前置逐級遞減 Lv.19 歸零、段增 +10／+13／+16 不變・斷點牆落本級：Lv.20→21 需求 "+xpNeedFor(20)+"（195+牆 600）・Lv.40→41 "+xpNeedFor(40)+"（455+牆 2400）・Lv.21→22 "+xpNeedFor(21)+"（冇牆）・Growth 補償同級：Lv.20 入 10 → "+grewTo+"（×2）；Lv.21 入 10 → "+grew21+"（冇補償）");
  }catch(err){ ok("vs.xpCurve", false, String(err&&err.message||err)); }
  /* --- VS 調數包：今夜時鐘 beats 喺印刷時刻開火 --- */
  try{
    SAVE=fakeSave(); G=newGame(); G.haunt=false; startWave(1); G.player.hp=G.player.maxHp=1000000;
    const beatStep=(t)=>{ G.time=t; for(let i=0;i<5;i++){ if(G.mode!=="play"){ G.mode="play"; G.pendingLevels=0; } G.time=Math.max(G.time,t); update(0.05); G.player.hp=G.player.maxHp; } };
    const gateClosedEarly = !evoGateOpen();
    beatStep(59.9); const b1 = !!(G.beatsFired.firstboss && G.enemies.some(e=>e.beatBoss));
    const aliveBefore=G.enemies.filter(e=>!e.dead).length;
    beatStep(299.9); const b2 = !!(G.beatsFired.wall && G.enemies.filter(e=>!e.dead).length>=aliveBefore+10);
    beatStep(599.9); const b3 = !!(G.beatsFired.gate && G.gateOpen && evoGateOpen());
    beatStep(1499.9); const b4 = !!(G.beatsFired.unlock && G.enemies.some(e=>e.unlockBoss));
    SAVE=realSAVE; persistSave();
    ok("vs.beats", gateClosedEarly && b1 && b2 && b3 && b4, "今夜時鐘（scripted run）：10:00 前進化閘關住 ✓・1:00 初首領（beatBoss＋寶箱）✓・5:00 花牆圍獵（+"+(G.enemies.filter(e=>!e.dead).length-aliveBefore)+" 隻環）✓・10:00 銀箱閘開＋進化 offer 解鎖 ✓・25:00 永解首領（unlockBoss）✓ — 全部印喺準備面時鐘");
  }catch(err){ ok("vs.beats", false, String(err&&err.message||err)); }
  /* --- VS 調數包：搖桿靈敏度／死區改變有效 gain --- */
  try{
    SAVE=fakeSave(s=>{ s.settings=Object.assign({}, s.settings, { stickSens:1, stickDead:0.08 }); });
    const a1=shapeStick(0.5,0); SAVE.settings.stickSens=1.5; const a2=shapeStick(0.5,0);
    SAVE.settings.stickSens=1; const a3=shapeStick(0.05,0); const a4=shapeStick(0.2,0);
    ok("vs.stick", Math.abs(a1.x-0.4565)<0.01 && a2.x>a1.x+0.2 && a3.x===0 && a3.y===0 && a4.x>0.1, "搖桿整形（設定頁滑桿・存檔保留）：死區 8% 內推 0.05 → 0・推 0.5：靈敏度 ×1 → "+a1.x.toFixed(2)+"・×1.5 → "+a2.x.toFixed(2)+"（gain 隨設定變）・死區外 0.2 → "+a4.x.toFixed(2));
  }catch(err){ ok("vs.stick", false, String(err&&err.message||err)); }
  /* --- VS 調數包：玉粒上限＋自動匯聚（滿 400 粒後價值匯入一粒玉髓） --- */
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.pickups=[]; for(let i=0;i<JADE_FIELD_CAP;i++) g.pickups.push({x:100+i,y:100,v:1,vx:0,vy:0,ph:0,heal:false,age:0,magT:0}); });
    const vBefore=G.pickups.reduce((s,p)=>s+p.v,0);
    dropJade(500,500,7);
    const jade=G.pickups.filter(pk=>!pk.heal&&!pk.lootKind), vAfter=jade.reduce((s,p)=>s+p.v,0), hoard=jade.find(pk=>pk.hoard);
    G.pickups=[]; dropJade(500,500,3); const underOk=G.pickups.length===3 && jadeFieldCount()===3;
    ok("vs.jadeMerge", jade.length===JADE_FIELD_CAP && vAfter===vBefore+7 && !!hoard && hoard.v===8 && underOk, "玉粒匯聚：場上滿 "+JADE_FIELD_CAP+" 粒再跌 7 → 粒數唔變（"+jade.length+"）・總值 "+vBefore+" → "+vAfter+"（+7 全數入賬，冇蒸發）・玉髓 v="+(hoard?hoard.v:0)+"（執一粒＝執成堆・一執升幾級）・未滿上限照常落地 ✓");
  }catch(err){ ok("vs.jadeMerge", false, String(err&&err.message||err)); }
  /* --- VS 調數包：接觸傷害唔隨波次 scale（調數守則・§5 #7） --- */
  try{
    SAVE=fakeSave(); G=newGame(); G.haunt=false; startWave(1);
    const d1=spawnEnemy("qiongqi", 100, 100).dmg;
    G.wave=15; const d15=spawnEnemy("qiongqi", 200, 100).dmg;
    G.wave=1; const dElite=spawnEnemy("qiongqi", 300, 100, true).dmg;
    SAVE=realSAVE; persistSave();
    ok("vs.dmgRule", d1===d15 && dElite>=d1*1.5-0.001, "接觸傷害守則：窮奇第 1 波 "+d1+" ＝ 第 15 波 "+d15+"（唔隨波次加）・精英 ≥ ×1.5 = "+dElite+"（組成軸保留・詞綴可再上）— 壓力嚟自數量・組成・技能，波次只推 HP");
  }catch(err){ ok("vs.dmgRule", false, String(err&&err.message||err)); }
  /* --- 容量重設計：滿負重 draft 每張卡都完成到揀牌＋升級俾位先過 draft --- */
  try{
    SAVE=fakeSave(); G=newGame(); G.haunt=false; startWave(1);
    G.weapons=[]; for(let i=0;i<6;i++) G.weapons.push({key:"sword", lv:1, tier:1, cd:0, stars:0, god:null});
    G.capSpent=99; const wasFull = capSpentNow()>=capBudget();
    G.pendingLevels=1; G.draftOffered=null; openDraft();
    const offered=(G.draftOffered||[]).slice();
    let allOk = offered.length>=3 && draftBtns.length===offered.length; const results=[];
    for(let ci=0; ci<offered.length; ci++){
      G.pendingLevels=1; G.mode="play"; G.draftOffered=offered; openDraft();
      const before=G.pendingLevels; draftBtns[ci].click();
      const done = !G || G.mode!=="draft" || G.pendingLevels<before;
      results.push(offered[ci].name+":"+(done?"✓":"✗")); if(!done) allOk=false;
    }
    ok("cap.draftFull", wasFull && allOk, "滿負重 draft（負重 "+capSpentNow()+"/"+capBudget()+"）：offered "+offered.length+" 張全部完成揀牌（揀／回收騰位／化玉）— "+results.join("・"));
    SAVE=fakeSave(); G=fakeG(g=>{ g.player.level=5; g.player.xp=0; g.player.xpNext=10; g.pendingLevels=0; });
    const bb=capBudget(); addXP(10); const ba=capBudget();
    ok("cap.levelGrant", G.player.level===6 && ba===bb+1, "升級俾位：Lv.5 → Lv.6 嗰刻 capBudget "+bb+" → "+ba+"（+1）— budget 由等級即時派生，所以俾位一定喺 draft 開之前生效");
  }catch(err){ ok("cap.draftFull", false, String(err&&err.message||err)); }
  /* --- 牆：出生淨空＋全部喺狹谷＋亮度對比（sprite bake 用嘅常數） --- */
  try{
    SAVE=fakeSave(); G=newGame();
    const cx=WORLD.w/2, cy=WORLD.h/2; let minD=1e9;
    for(const wl of G.walls){ const nx=Math.max(wl.x,Math.min(cx,wl.x+wl.w)), ny=Math.max(wl.y,Math.min(cy,wl.y+wl.h)); minD=Math.min(minD, Math.hypot(cx-nx, cy-ny)); }
    const placeOk = minD>=WALL_CLEAR_R && G.walls.length>0 && G.walls.every(wl=>biomeAt(wl.x+wl.w/2, wl.y+wl.h/2)==="vale");
    const topL=lumOf(WALL_PAINT.top), bodyL=lumOf(WALL_PAINT.body);
    let minTop=1e9, minBody=1e9; for(const k in FLOOR_PAINT){ const fl=lumOf(FLOOR_PAINT[k]); minTop=Math.min(minTop, Math.abs(topL-fl)); minBody=Math.min(minBody, Math.abs(bodyL-fl)); }
    ok("wall.placement", placeOk, "牆擺放法：最近牆離出生點 "+Math.round(minD)+"px ≥ 淨空 "+WALL_CLEAR_R+"・牆 "+G.walls.length+" 段全部喺狹谷（vale）地貌・其他地貌零牆場");
    ok("wall.contrast", minTop>0.25 && minBody>0.10, "牆可見度：銅光頂邊亮度 "+topL.toFixed(2)+" 同最接近地板嘅亮度差 "+minTop.toFixed(2)+"（門檻 0.25）・淺石身差 "+minBody.toFixed(2)+"（門檻 0.10）・另有深描邊 "+WALL_PAINT.outline+"＋落地影");
  }catch(err){ ok("wall.checks", false, String(err&&err.message||err)); }
  /* --- 裝備自動處理＋決定面序列化 --- */
  try{
    SAVE=fakeSave(s=>{ s.settings=Object.assign({}, s.settings, { gearMode:"auto" }); });
    G=fakeG(g=>{ g.weapons=[{key:"jadeshot", lv:1, tier:1, cd:0, stars:0, god:null}]; g.jade=0; g.mode="play"; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; });
    let upKey=null, upScore=-1, dnKey=null, dnScore=1e9;
    for(const k in WEAPONS){ if(k.indexOf("evo_")===0||k.indexOf("fw_")===0) continue; const s3=scoreOf(k,1,3,null); if(s3>upScore){ upScore=s3; upKey=k; } const s0=scoreOf(k,1,0,null); if(s0<dnScore){ dnScore=s0; dnKey=k; } }
    const up={key:upKey, lv:1, tier:1, cd:0, stars:3, god:null};
    const vUp=autoGearVerdict(up); handleLootInstance(up);
    const equippedOk = G.weapons.some(w=>w.key===upKey) && !G.pendingLoot;
    G.weapons=G.weapons.filter(w=>w.key!=="jadeshot"); /* 模擬弱裝已離場：最弱現裝 = 頭先嗰件強裝 */
    const dn={key:dnKey, lv:1, tier:1, cd:0, stars:0, god:null};
    const jadeB=G.jade; const vDn=autoGearVerdict(dn); handleLootInstance(dn);
    const recycleOk = vDn==="recycle" && G.jade===jadeB+recycleValueOf(dnKey,0,null) && !G.pendingLoot;
    const close={key:upKey, lv:1, tier:1, cd:0, stars:3, god:null};
    const vClose=autoGearVerdict(close); handleLootInstance(close);
    const closeCard = vClose==="manual" && !!G.pendingLoot && $("lootChoice").style.display==="block";
    G.pendingLoot=null; $("lootChoice").style.display="none";
    const godI={key:dnKey, lv:1, tier:1, cd:0, stars:0, god:"haste"};
    const vGod=autoGearVerdict(godI); handleLootInstance(godI);
    const godCard = vGod==="manual" && !!G.pendingLoot;
    G.pendingLoot=null; $("lootChoice").style.display="none";
    ok("gear.auto", vUp==="equip" && equippedOk && recycleOk && closeCard && godCard, "裝備處理・自動（帶 ±"+GEAR_BAND+"）：明顯升級 "+upKey+"（評分 "+upScore+"）→ verdict "+vUp+"・已著上冇彈卡 ✓・明顯降級 "+dnKey+"（"+dnScore+"）→ "+vDn+"・玉 +"+(recycleOk?recycleValueOf(dnKey,0,null):"?")+" 對數 ✓・同分 close call → 人手卡 ✓・神級詞綴 → 人手卡 ✓");
    G=fakeG(g=>{ g.weapons=[{key:"jadeshot", lv:1, tier:1, cd:0, stars:0, god:null}]; g.jade=0; g.mode="draft"; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; g.kills=1; }); /* NH-STARTFLOW：呢件係 kill drop（神級詞綴跌落）— fixture 帶返佢來源嗰次擊殺，firstKill 閘先准 drain（閘本身另有 start.autogear 斷言） */
    $("lootChoice").style.display="none";
    routeLootInstance({key:dnKey, lv:1, tier:1, cd:0, stars:0, god:"haste"});
    const queuedOk = !G.pendingLoot && (G.lootQueue||[]).length===1 && $("lootChoice").style.display!=="block";
    G.mode="play"; drainLootQueue();
    const presentedOk = !!G.pendingLoot && $("lootChoice").style.display==="block";
    G.pendingLoot=null; $("lootChoice").style.display="none";
    ok("loot.serial", queuedOk && presentedOk, "決定面序列化：draft 開住嗰陣 pickup 入隊（冇彈卡・冇疊面 — Hector 截圖嗰個缺陷）→ draft 完結返 play 先呈現（draft > pickup > 其他）");
  }catch(err){ ok("gear.auto", false, String(err&&err.message||err)); }
  /* --- 詳細卡去重：每個事實只出一次 --- */
  try{
    SAVE=fakeSave(); G=fakeG();
    const item=ITEMS.find(i=>i.name==="血玉髓");
    const el=draftCardEl(item, 0, ()=>{});
    openDetail(el);
    const allText=($("detailTitle").textContent||"")+" "+($("detailBody").textContent||"");
    const effCount=allText.split("最大生命 +20").length-1;
    const nameCount=allText.split("血玉髓").length-1;
    closeDetail();
    ok("card.dedupe", effCount===1 && nameCount===1, "詳細卡去重（血玉髓）：效果「最大生命 +20…」出現 "+effCount+" 次（目標 1）・個名出現 "+nameCount+" 次（目標 1）・flavor 層剩「"+flavorOf(item)+"」・負重入 pill 層");
  }catch(err){ ok("card.dedupe", false, String(err&&err.message||err)); }
  /* --- 動畫層：煙花受 governor 管＋顏色守規＋ambient 地貌映射 --- */
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.parts=[]; });
    GOV.tier=0; fireworks(1000,1000,true); const hiN=G.parts.length;
    const colsOk=G.parts.every(pt=>FW_COLORS.indexOf(pt.col)>=0 || pt.col==="#d8ffe9" || pt.col==="#1e7d57");
    G.parts.length=0; GOV.tier=3; fireworks(1000,1000,true); const loN=G.parts.length; GOV.tier=0;
    const ambOk=["wild","swamp","vale","thorn","frost","lava","fogwood"].every(t=>{ G.terrainId=t; const k=ambientKind(); return k && typeof k.vy==="number" && !!k.col; });
    ok("anim.rich", hiN>loN && loN>0 && colsOk && ambOk, "動畫層：慶祝煙花 governor 0 階 "+hiN+" 粒 → 3 階自動縮到 "+loN+" 粒（密度守門）・顏色只用玉／銅／金系 ✓・七地貌各有 ambient 粒子（雪／花瓣／灰燼／葉屑／營火星）・煙花只由事件觸發（首領／通夜／蛻變／首次解鎖），唔係裝飾 loop");
  }catch(err){ ok("anim.rich", false, String(err&&err.message||err)); }
  /* --- 寶箱儀式：狀態機順序＋結算對數＋跳過同終局 --- */
  try{
    SAVE=fakeSave(s=>{ s.settings=Object.assign({}, s.settings, { gearMode:"manual" }); });
    const cereG=()=>fakeG(g=>{ g.mode="play"; g.jade=0; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; g.weapons=[{key:"jadeshot", lv:1, tier:1, cd:0, stars:0, god:null}]; g.ceremony=null; g.kills=1; }); /* NH-STARTFLOW：寶箱係首領擊殺獎勵 — fixture 帶擊殺數，儀式完結 routeLootInstance 先過到 firstKill 閘 */
    G=cereG();
    startChestCeremony({ jade:120, item:{key:"sword", lv:1, tier:1, cd:0, stars:2, god:null}, tier:"gold" });
    const seq=[]; let guard=0;
    while(G.ceremony && guard++<300){ const ph=G.ceremony.phase; if(seq[seq.length-1]!==ph) seq.push(ph); updateCeremony(0.1); }
    const orderOk = seq.join(">")==="erupt>settle>vacuum>tally>reveal";
    const jadeOk = G.jade===120;
    const itemOk = !!G.pendingLoot && G.pendingLoot.key==="sword";
    G.pendingLoot=null; $("lootChoice").style.display="none";
    G=cereG();
    startChestCeremony({ jade:120, item:{key:"sword", lv:1, tier:1, cd:0, stars:2, god:null}, tier:"gold", bank:true });
    guard=0; while(G.ceremony && guard++<300) updateCeremony(0.1);
    const bankOk = G.jade===120 && G.runFinds.some(f=>f.key==="sword") && G.weapons.some(w=>w.key==="sword");
    G=cereG();
    startChestCeremony({ jade:120, item:{key:"sword", lv:1, tier:1, cd:0, stars:2, god:null}, tier:"gold" });
    updateCeremony(0.2); skipCeremony();
    const skipOk = !G.ceremony && G.jade===120 && !!G.pendingLoot && G.pendingLoot.key==="sword";
    G.pendingLoot=null; $("lootChoice").style.display="none";
    const durSum=Object.values(CEREMONY_DUR).reduce((a,b)=>a+b,0);
    ok("chest.ceremony", orderOk && jadeOk && itemOk && bankOk && skipOk && durSum<=2.5, "寶箱儀式（VS 開箱式）：相位順序 "+seq.join(" → ")+"・結算玉 120 = 入賬 120（對數 ✓・唔經倍率）・名器壓軸後先去裝備決定 ✓・寶箱卡 bank 路：入庫＋裝上 ✓・半路㩒跳過 → 同一終局 ✓・全程 "+durSum.toFixed(1)+"s ≤ 2.5s（結算速度法）・世界凍結（mode=ceremony）");
  }catch(err){ ok("chest.ceremony", false, String(err&&err.message||err)); }
  /* --- 一句話卡面：完整性閘＋面版解剖（句＋pill・零 prose・零重複） --- */
  try{
    SAVE=fakeSave(); G=fakeG();
    const missW=Object.keys(WEAPONS).filter(k=>!WEAPONS[k].oneLine), missI=ITEMS.filter(i=>!i.oneLine).map(i=>i.name), missO=MID_OPS.filter(o=>!o.oneLine).map(o=>o.id);
    const complete = missW.length===0 && missI.length===0 && missO.length===0;
    const dc=draftCardEl({kind:"weapon", key:"sword", name:WEAPONS.sword.name, glyph:WEAPONS.sword.glyph, col:"#7df0bb"}, 0, ()=>{});
    const dcLine=dc.querySelector(".dc-line");
    const dcClone=dc.cloneNode(true); const ddEl=dcClone.querySelector(".dc-detail"); if(ddEl) ddEl.remove(); const dcFaceText=dcClone.textContent; /* 「卡面」= 唔計隱藏詳細層 */
    const draftOk = dcLine && dcLine.textContent===WEAPONS.sword.oneLine && dc.querySelector(".card-pills") && dcFaceText.indexOf("金")>=0 && (dcFaceText.split(WEAPONS.sword.oneLine).length-1)===1 && dcFaceText.indexOf("｜")<0;
    const shopEl=cardEl(ITEMS.find(i=>i.name==="血玉髓"), 34, ()=>{}, 0);
    const shopOk = shopEl.querySelector(".ds").textContent===ITEM_ONE_LINES["血玉髓"] && shopEl.textContent.indexOf("負重")>=0 && shopEl.querySelector(".dc-detail").textContent.indexOf("命長先係本錢")>=0;
    G=fakeG(g=>{ g.weapons=[{key:"jadeshot", lv:1, tier:1, cd:0, stars:0, god:null}]; g.pendingLoot={key:"sword", lv:1, tier:1, cd:0, stars:2, god:null}; g.mode="play"; });
    showLootChoice();
    const lc=$("lootChoiceInfo").textContent;
    const lootOk = lc.indexOf(WEAPONS.sword.oneLine)>=0 && lc.indexOf("對現裝")>=0 && lc.indexOf("★")>=0 && lc.indexOf("金")>=0 && lc.indexOf("｜")<0 && (lc.split(WEAPONS.sword.oneLine).length-1)===1;
    $("lootChoice").style.display="none";
    ok("card.oneline", complete && draftOk && shopOk && lootOk, "一句話卡面：完整性 — 武器 "+Object.keys(WEAPONS).length+"／物品 "+ITEMS.length+"／算子 "+MID_OPS.length+" 全部有 authored oneLine（缺："+(missW.concat(missI,missO).join(",")||"冇")+"）・draft 面 = 句＋元素 pill（冇術語長鏈）・商店面 = 句＋負重 pill（prose 收喺詳細層）・pickup 面 = 句＋評分／delta／星／元素 pill 齊（delta ▲▼ 留喺面）");
  }catch(err){ ok("card.oneline", false, String(err&&err.message||err)); }
  /* --- P0 RENDER WATCHDOG：Pixi 扮成功但畫唔出 → 即切 Canvas 2D --- */
  try{
    const black=probeIsBlack([[0,0,0,0],[0,0,0,0],[0,0,0,0]]), lit=probeIsBlack([[40,30,10,255],[40,30,10,255],[0,0,0,0]]);
    const c1=document.createElement("canvas"); c1.width=8; c1.height=8; const blankBefore=floorLooksBlank(c1); const cx1=c1.getContext("2d"); cx1.fillStyle="#2c5238"; cx1.fillRect(0,0,8,8); const blankAfter=floorLooksBlank(c1);
    const savedApp=pixiApp, savedOn=PIXI_ON, savedFail=pixiInitFailed, savedReason=renderFallbackReason;
    pixiApp={ view:{ style:{} } }; PIXI_ON=true; pixiFallback("harness-test");
    const switched=PIXI_ON===false && pixiInitFailed===true && renderFallbackReason==="harness-test" && pixiApp.view.style.display==="none";
    pixiApp=savedApp; PIXI_ON=savedOn; pixiInitFailed=savedFail; renderFallbackReason=savedReason;
    ok("p0.watchdog", black && !lit && blankBefore && !blankAfter && switched, "看門狗：全透明樣本→判黑・有地板像素→唔判黑・空白地板探測（白紙 true → 畫咗 false）・Pixi 扮死嗰陣 pixiFallback 即切 Canvas 2D＋永不再試＋原因入檔（暫停頁可見）");
  }catch(err){ ok("p0.watchdog", false, String(err&&err.message||err)); }
  /* --- VS DRAFT：全屏凍結／運勢第 4 選／睇流派來回唔重擲 --- */
  try{
    SAVE=fakeSave(s=>{ s.nightsCleared=10; }); fwEnsure();
    G=newGame(); G.haunt=false; startWave(1);
    for(let i=0;i<10;i++) update(0.05);
    const chanceOk=Math.abs(fourthChance(5)-0.20)<0.001 && Math.abs(fourthChance(99)-0.40)<0.001 && rollFourth(5,0.19) && !rollFourth(5,0.21) && !rollFourth(0,0);
    const realRandom=Math.random;
    Math.random=()=>0; G.pendingLevels=1; G.draftOffered=null; openDraft();
    const fourCards=draftBtns.length===4 && G.mode==="draft" && $("draftOverlay").classList.contains("on");
    const tFrozen=G.time, wFrozen=G.waveT;
    for(let i=0;i<5;i++){ if(G.mode==="play") update(0.05); } /* 照 loop 嘅派發規矩：draft 模式唔會行 update */
    const frozen=G.time===tFrozen && G.waveT===wFrozen;
    const namesBefore=draftBtns.map(b=>b.textContent); draftPeekBuild(); const panelShown=$("draftBuildPanel").style.display!=="none"; draftPeekBuild();
    const sameCards=draftBtns.map(b=>b.textContent).join("|")===namesBefore.join("|");
    Math.random=()=>0.999; G.draftOffered=null; openDraft(); const threeCards=draftBtns.length===3;
    Math.random=realRandom;
    SAVE=realSAVE; persistSave();
    ok("vs.draft", chanceOk && fourCards && frozen && panelShown && sameCards && threeCards, "升級畫面：運勢公式 5 點 → 20%／封頂 40%・roll 0.19 著／0.21 唔著／運勢 0 永唔著・RNG=0 → 4 張牌＋全屏接管＋世界時間凍結（t "+tFrozen.toFixed(2)+" 不變）・睇流派來回牌面一字不變・RNG=0.999 → 返 3 張");
  }catch(err){ ok("vs.draft", false, String(err&&err.message||err)); }
  /* --- WAVE-1C-CAMERA：視野三檔數值／細 scale 可讀性／高密度拉遠閘／鏡頭置中／牆身 2.5D --- */
  const svW=W, svH=H; /* WAVE-1C 閘門守衛：參考尺寸喺 try 外面存低 — 斷言中途 throw 都要喺 catch 還原 W/H，唔好污染真局畫面尺寸 */
  try{
    SAVE=fakeSave(); W=390; H=844; /* 釘電話參考尺寸，同 pilot 同一把尺 */
    const vRows={}; for(const t of VIEW_TIERS){ SAVE.settings.viewRange=t.id; vRows[t.id]={ z:viewTier().zoom, w:viewW(), h:viewH() }; }
    const fA=vRows.far, sA=vRows.std, nA=vRows.near;
    ok("cam.tiers", fA.z>=0.55 && fA.z<=0.65 && nA.z>sA.z && sA.z>fA.z && Math.abs(fA.w*fA.z-W)<0.5 && (fA.w/W)>=1.6 && (fA.w/W)<=1.8 && (fA.h/H)>=1.6 && (fA.h/H)<=1.8, "視野三檔（390×844 參考畫面）：近 ×"+nA.z+"（可視 "+Math.round(nA.w)+"×"+Math.round(nA.h)+"）・標準 ×"+sA.z+"（"+Math.round(sA.w)+"×"+Math.round(sA.h)+"）・遠 ×"+fA.z+"（"+Math.round(fA.w)+"×"+Math.round(fA.h)+"）— 遠檔單位喺 55–65% 帶・可視直線範圍 ×"+(fA.w/W).toFixed(2)+" 喺 1.6–1.8 帶・W/zoom 公式渲染與邏輯共用");
    delete SAVE.settings.viewRange;
    ok("cam.defaultFar", viewTierId()==="far" && viewTier().zoom===0.60, "未設定時預設 = 遠檔（VS 式大視野）・設定頁三檔經 sanitizer 持久化（只收 near/std/far）");
    ok("cam.iconMin", VIEW_TIERS.every(t=>statusIconScreen(t.zoom)>=12) && statusIconScreen(1)===12, "狀態 icon 最小顯示尺寸：三檔屏幕邊長 "+VIEW_TIERS.map(t=>statusIconScreen(t.zoom).toFixed(1)+"px").join("／")+" — 全部 ≥12px，唔跟世界縮到睇唔到");
    ok("cam.elemEdge", elemEdgeScreenPx(fA.z)>=3 && elemEdgeScreenPx(fA.z)>elemEdgeScreenPx(nA.z) && elemEdgeScreenPx(nA.z)>=1.5, "元素色邊細 scale 加強：近檔 "+elemEdgeScreenPx(nA.z)+"px → 遠檔 "+elemEdgeScreenPx(fA.z)+"px（屏幕粗度）— zoom 越細邊越粗，遠距離剪影讀到元素");
    { /* WAVE-1C 粒子預算法（研究庫應用項）：適應階梯先斬粒子數、後斬解像度；減到最盡，可讀地板唔郁 */
      const svTier=tier, svGov=GOV.tier, svRed=REDUCED; REDUCED=false; GOV.tier=0;
      tier=0; const bcFull=burstCount(40); tier=1; const bcPart=burstCount(40); tier=TIERS.length-1; const bcFloor=burstCount(40); GOV.tier=3; const bcGov=burstCount(40);
      const partFirst = TIERS[1].dpr===TIERS[0].dpr && TIERS[1].part<TIERS[0].part && TIERS.every((t,i)=>i===0||t.part<TIERS[i-1].part) && TIERS[TIERS.length-1].dpr<TIERS[0].dpr;
      const floorHeld = statusIconScreen(fA.z)>=12 && elemEdgeScreenPx(fA.z)>=3; /* 地板只跟 zoom：tier／governor 減到最盡都量到同一組數 */
      tier=svTier; GOV.tier=svGov; REDUCED=svRed;
      ok("fx.particleBudget", partFirst && bcFull===40 && bcPart<bcFull && bcFloor<bcPart && bcGov<bcFloor && floorHeld, "粒子預算法（粒子＝獎勵貨幣）：適應第一步只斬粒子（ULTRA→HIGH part 1→"+TIERS[1].part+"・dpr "+TIERS[0].dpr+" 不變），解像度去到 MED／LOW 先落；同一次爆發 40 粒 → 全效 "+bcFull+"／先斬粒子 "+bcPart+"／最低畫質 "+bcFloor+"／再加密度 governor "+bcGov+"（逐級細・次序固定）；減到最盡，遠檔狀態 icon "+statusIconScreen(fA.z).toFixed(1)+"px＋元素邊 "+elemEdgeScreenPx(fA.z)+"px 嘅可讀地板原封不動");
    }
    SAVE.settings.camDrift=true;
    const driftOn=camDriftMul(300); SAVE.settings.camDrift=false; const driftOff=camDriftMul(300); SAVE.settings.camDrift=true; const driftLow=camDriftMul(10);
    ok("cam.driftGate", driftOn<=0.93 && driftOn>0.9 && driftOff===1 && driftLow===1, "高密度自動拉遠：300 敵 → 渲染 zoom ×"+driftOn+"（最多 −8%・純渲染）・設定關咗 → ×"+driftOff+"（完全唔郁）・低密度 10 敵 → ×"+driftLow);
    ok("cam.clampCenter", clampCamAxis(540-fA.h/2, fA.h, WORLD.h)===(WORLD.h-fA.h)/2 && clampCamAxis(0, 500, WORLD.w)===0 && clampCamAxis(9999, 500, WORLD.w)===WORLD.w-500, "鏡頭箝位：可視高 "+Math.round(fA.h)+" > 世界 "+WORLD.h+" → 置中（cam.y = "+((WORLD.h-fA.h)/2).toFixed(0)+"・負座標）唔釘死一邊；一般情況照舊箝喺世界內");
    ok("wall.height25d", WALL_H>=12 && lumOf(WALL_PAINT.face)<lumOf(WALL_PAINT.body), "牆身 2.5D：立面深 "+WALL_H+"px（≥12）・立面色 "+WALL_PAINT.face+" 亮度 "+lumOf(WALL_PAINT.face).toFixed(3)+" < 頂面身 "+WALL_PAINT.body+" 亮度 "+lumOf(WALL_PAINT.body).toFixed(3)+" — 高度讀得出，唔再係貼地色塊");
    W=svW; H=svH;
  }catch(err){ W=svW; H=svH; ok("cam.harness", false, String(err&&err.message||err)); }
  /* --- WAVE-3-HORDE：獸潮層／獸勢／潮壓 — effect-vs-control（行真 hook：spawnEnemy／tickHorde／onHordeKill／hordeContactDamage） --- */
  try{
    const ciH=coreAudit();
    const varOk=HORDE.types.every(id=>{ const c=MONSTER_CORE[id], p=c&&MONSTER_CORE[c.variantOf]; return !!c && !!p && c.horde===true && c.skills.length===1 && c.skills[0].id==="graze" && c.base.dmg<=HORDE.graze && MONSTER_GAME[id].behaviour==="chaser" && !MONSTER_GAME[id].ranged && c.gait.frames>=2; });
    ok("horde.core", ciH.length===0 && varOk, "潮層 3 影體入 core：variantOf/mul 逐欄驗算零背離（coreAudit）・唯一動作 擦撞・接觸 ≤ 擦傷 "+HORDE.graze+"・behaviour 只 chaser（唔出彈）・步態低幀版（frames≥2）");
  }catch(err){ ok("horde.core", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.wave=1; });
    const h1=spawnEnemy("qiongqi_ying", 900, 900);
    const baseOk=h1.horde===true && h1.dmg===HORDE.graze && h1.hp===MONSTER_CORE.qiongqi_ying.base.hp;
    G.wave=11; const h2=spawnEnemy("qiongqi_ying", 900, 900), n2=spawnEnemy("qiongqi", 900, 900);
    const hpRule=h2.hp===Math.round(MONSTER_CORE.qiongqi_ying.base.hp*(1+10*HORDE.hpWaveMul)) && h2.hp<n2.hp*0.3;
    const ctl=spawnEnemy("qiongqi", 900, 900);
    ok("horde.spawn", baseOk && hpRule && !ctl.horde && ctl.dmg===MONSTER_CORE.qiongqi.base.dmg, "潮獸 spawn：第 1 波血 "+h1.hp+"（core 印值）・接觸釘死擦傷 "+h1.dmg+"・第 11 波血 "+h2.hp+"（×(1+10×"+HORDE.hpWaveMul+") 潮層成長）vs 一般窮奇 "+n2.hp+" — 潮獸永遠係糧；對照：一般獸 horde 旗唔著・接觸照 core "+ctl.dmg);
  }catch(err){ ok("horde.spawn", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.wave=1; });
    const he=spawnEnemy("mini_ying", 1010, 1000);
    let maxSeen=0, allOk=true;
    for(let armor=0; armor<=8; armor++){ G.player.armor=armor; const d=hordeContactDamage(he); if(d>HORDE.graze||d<1) allOk=false; maxSeen=Math.max(maxSeen,d); }
    G.player.armor=0; const atZero=hordeContactDamage(he);
    const ctlDmg=Math.max(1, MONSTER_CORE.qiongqi.base.dmg-effArmor());
    ok("horde.graze", allOk && atZero===HORDE.graze && maxSeen===HORDE.graze && ctlDmg>HORDE.graze, "擦傷封頂（control）：潮獸接觸傷 甲 0–8 實測最高 "+maxSeen+"（= 印值 "+HORDE.graze+"，扣甲後只跌到 1，永不超）；對照：一般窮奇接觸 "+ctlDmg+" > 擦傷級 — 真傷害只喺預警層");
  }catch(err){ ok("horde.graze", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const ivAt=(mom, frac)=>{ G=fakeG(g=>{ g.wave=7; g.mode="play"; g.dominantTerrain="thorn"; g.momentum=mom; g.waveElapsed=frac*45; g.hordeT=0; }); return hordeSpawnInterval(); };
    const ivLow=ivAt(10, 0), ivMid=ivAt(50, 0), ivHigh=ivAt(80, 0), ivCharge=ivAt(50, 0.6), ivBreath=ivAt(50, 0.9);
    const printed=HORDE.baseInterval*HORDE.volMul[3];
    const tableOk=Math.abs(ivMid-printed*1.25)<0.01 && Math.abs(ivLow-printed*1.25*HORDE.momIntMul[0])<0.01 && Math.abs(ivHigh-printed*1.25*HORDE.momIntMul[2])<0.01 && Math.abs(ivCharge-printed*HORDE.chargeMul)<0.01 && !isFinite(ivBreath);
    const measure=(mom)=>{ G=fakeG(g=>{ g.wave=7; g.mode="play"; g.dominantTerrain="thorn"; g.momentum=mom; g.waveElapsed=0; g.hordeT=0; g.enemies=[]; }); let n=0; for(let t=0;t<20;t+=0.05){ const before=G.enemies.length; tickHorde(0.05); n+=G.enemies.length-before; G.enemies.length=0; G.momentum=mom; G.waveElapsed=0; } return n; };
    const mMid=measure(50), mLow=measure(10);
    const expectMid=20/(printed*1.25);
    ok("horde.interval", tableOk && Math.abs(mMid-expectMid)<=2 && mLow>mMid, "生成間隔 印＝量：均勢圍困拍 "+ivMid.toFixed(2)+"s（表 "+(printed*1.25).toFixed(2)+"）・勢危 "+ivLow.toFixed(2)+"s（×"+HORDE.momIntMul[0]+"）・勢盛 "+ivHigh.toFixed(2)+"s（×"+HORDE.momIntMul[2]+"）・蓄拍 "+ivCharge.toFixed(2)+"s（×"+HORDE.chargeMul+"）・爆拍停生；實測 20 秒生成 均勢 "+mMid+" 隻（期望 ≈"+expectMid.toFixed(1)+"）・勢危 "+mLow+" 隻 > 均勢（閥方向對）");
  }catch(err){ ok("horde.interval", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG(g=>{ g.momentum=50; g.hordeKills=0; g.waveHordeKills=0; });
    const dead=fakeEnemy("qiongqi_ying",1000,1000,{horde:true});
    const near=fakeEnemy("qiongqi_ying",1020,1000,{horde:true,kbx:0,kby:0});
    const far=fakeEnemy("qiongqi_ying",1300,1000,{horde:true,kbx:0,kby:0});
    G.enemies=[dead,near,far];
    onHordeKill(dead);
    const killOk=G.hordeKills===1 && G.waveHordeKills===1 && Math.abs(G.momentum-(50+HORDE.killMom))<0.001 && (near.kbx||0)>100 && (near.slow||0)>=0.3 && !(far.kbx>0);
    G.momentum=99; momentumPush(HORDE.bossMom); const clampHi=G.momentum===100; momentumPush(-500); const clampLo=G.momentum===0;
    const lvlOk=momentumLevel(80)===1 && momentumLevel(50)===0 && momentumLevel(10)===-1;
    G.momentum=80; const capHi=hordeCapNow(); G.momentum=10; const capLo=hordeCapNow();
    const capOk=capHi===Math.round(HORDE.cap*HORDE.momCapMul[2]) && capLo===Math.round(HORDE.cap*HORDE.momCapMul[0]) && capLo<HORDE.cap && capHi>HORDE.cap;
    ok("horde.momentum", killOk && clampHi && clampLo && lvlOk && capOk, "獸勢：潮獸 KO → 計數 +1・獸勢 +"+HORDE.killMom+"（→"+(50+HORDE.killMom)+"）・倒下推開相鄰潮獸（衝擊 "+Math.round(near.kbx||0)+"＋踉蹌）・遠處冇事；推量釘死 0–100；勢盛同屏上限 "+capHi+"／勢危 "+capLo+"（退一格・永不壓死）");
  }catch(err){ ok("horde.momentum", false, String(err&&err.message||err)); }
  try{
    const tOk=tideScoreFor(22,10)===100 && tideScoreFor(11,10)===50 && tideScoreFor(0,10)===0 && tideScoreFor(99,10)===100 && tideScoreFor(5,10)===23;
    ok("horde.tide", tOk, "潮壓 印＝計：每秒 2.2 隻→100・1.1 隻→50・0→0・超標封頂 100・0.5 隻/秒→23（公式 100×(隻/秒)/"+HORDE.tidePar+"）");
  }catch(err){ ok("horde.tide", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); G=fakeG();
    const l0=hordeLodTier({x:1100,y:1000}), l1=hordeLodTier({x:1400,y:1000}), l2=hordeLodTier({x:1700,y:1000});
    ok("horde.lod", l0===0 && l1===1 && l2===2 && HORDE.aiDiv.join(",")==="1,3,6", "LOD 帶：距 100→近（AI 每幀）／400→中（每 "+HORDE.aiDiv[1]+" 幀・低幀步態）／700→遠（每 "+HORDE.aiDiv[2]+" 幀・regiment 群體航向）— 只降質素，冇 pop-in");
  }catch(err){ ok("horde.lod", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const phOk=hordePacingPhase(0.2)==="siege" && hordePacingPhase(0.6)==="charge" && hordePacingPhase(0.9)==="breather";
    G=fakeG(g=>{ g.wave=7; g.mode="play"; g.dominantTerrain="thorn"; g.momentum=50; g.hordeT=0; g.enemies=[]; });
    let siege=0, charge=0, breath=0;
    for(let t=0;t<45;t+=0.1){ G.waveElapsed=t; const before=G.enemies.length; tickHorde(0.1); const n=G.enemies.length-before; const f=t/45; if(f<HORDE.beats[0]) siege+=n; else if(f<HORDE.beats[1]) charge+=n; else breath+=n; G.enemies.length=0; G.momentum=50; }
    const siegeRate=siege/(45*HORDE.beats[0]), chargeRate=charge/(45*(HORDE.beats[1]-HORDE.beats[0]));
    ok("horde.pacing", phOk && siege>=6 && chargeRate>siegeRate*1.25 && breath===0, "三拍 scripted run（45 秒波）：圍困 "+siege+" 隻（"+siegeRate.toFixed(2)+"/秒・漸密）→ 蓄 "+charge+" 隻（"+chargeRate.toFixed(2)+"/秒・最密，玉爆／玉降清場窗）→ 爆拍 "+breath+" 隻（停生・空場喘息）");
  }catch(err){ ok("horde.pacing", false, String(err&&err.message||err)); }
  /* ================= WAVE 1D + 全邏輯審計 + P0 修復斷言（2026-11-30） ================= */
  try{ /* P0 生成永不回歸：seeded 真 run — startWave(1) 即刻開波；24 秒內普通怪生成 ≥8；場內／擊殺唔准全程歸零 */
    SAVE=fakeSave(); G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const waveOk = G.wave===1 && G.mode==="play";
    const seen=new Set(); let nearSeen=0;
    for(let f=0; f<1440; f++){ if(G.mode!=="play"){ G.mode="play"; G.pendingLevels=0; hideAll(); } update(1/60); G.player.hp=1000000;
      if(f%6===0){ for(const e of G.enemies){ if(!e.boss && e.type!=="lingmu") seen.add(e); } }
      if(f%30===0){ for(const e of G.enemies){ if(!e.dead && !e.boss && e.type!=="lingmu" && Math.hypot(e.x-G.player.x, e.y-G.player.y)<750) nearSeen++; } }
    }
    ok("p0.spawn", waveOk && seen.size>=8 && (nearSeen>0 || G.kills>0), "開局即第 1 波；24 秒內普通怪生成 "+seen.size+" 隻（下限 8）・近身遭遇 "+nearSeen+" 次・擊殺 "+G.kills+" — 生成歸零 = 紅燈，唔准無聲死局");
  }catch(err){ ok("p0.spawn", false, String(err&&err.message||err)); }
  try{ /* P0 看門狗：started 但 wave<1 → 1.5 秒內自補 startWave(1) */
    SAVE=fakeSave(); G=newGame(); G.started=true; G.wave=0; G.mode="play";
    const mo=$("menuOverlay"), hadOn=mo&&mo.classList.contains("on"); if(mo) mo.classList.remove("on");
    tickWaveWatchdog(1.6);
    if(mo&&hadOn) mo.classList.add("on");
    ok("p0.watchdog", G.wave===1, "看門狗：wave 0 + 已開局 + 選單唔喺面 → 補開第 1 波（實測 wave="+G.wave+"）");
  }catch(err){ ok("p0.watchdog", false, String(err&&err.message||err)); }
  try{ /* P0 POISE 初值：未開戰唔准顯示破防中 */
    SAVE=fakeSave(); G=fakeG(g=>{ g.enemies=[]; g.bossRef=null; });
    updateHUD();
    const pw=$("bossPoiseWrap");
    ok("p0.poise", !!pw && !pw.classList.contains("on") && !pw.classList.contains("broken") && $("bossPoiseText").textContent!=="破防中！", "POISE 初值：冇首領破勢狀態 → 條隱藏、冇 broken class、冇「破防中」字樣");
  }catch(err){ ok("p0.poise", false, String(err&&err.message||err)); }
  try{ /* P0-1 存檔白名單：完整存檔 load→normalize→save→normalize 後永久欄位逐項相等 */
    const src=JSON.parse(JSON.stringify(defaultSave()));
    src.gems={fire:3,water:1}; src.gemShards={wood:2}; src.materials={"鱗":5,"牙":2}; src.fusionCores=7; src.unlocks.deepNight=true;
    src.keeper={izumo:true}; src.sigSkill={dash:"landuan"}; src.jpRegionDone=true; src.sealedGear=[{key:"sword"}]; src.trial={t1:1}; src.fw={geassBooks:2};
    src.gradeBest={kunlun:"jia"}; src.orochiBest={time:90}; src.secretsFound=["sec_gem"]; src.iwatoSeen=true; src.mercyStreak=2;
    src.converted={sword:"fire"}; src.dualWep={sword:1}; src.phaseOwned={fire:1}; src.phaseActive={fire:1}; src.attempts={kunlun:3}; src.pityDry={kunlun:2};
    src.petBond={kappa:4}; src.petCult={kappa:{lv:1}}; src.chaseGot={kunlun:1}; src.helpersUsed={a:1}; src.specMark="pojia";
    src.settings.meal="feast1"; src.settings.pet="kappa"; src.settings.contracts=["c1"]; src.settings.helper="h1"; src.settings.ctlMode="gesture"; src.settings.haptics=false; src.settings.condense=false; src.settings.impactFlash=false; src.settings.impactScript="zh";
    src.flags.lairTaught=true; src.flags.healTaught=true; src.firsts={waveTeach:1, jadeTeach:1};
    src.civ={tier:2, policy:{"1":"watch","2":"mint"}, tierBase:{hunt:2,mine:0,altar:1,tower:0,store:0,market:0,court:0}, pendingJade:12.5, pendingMats:3.25, lastTick:123456, matCursor:4}; /* WAVE-5-CIV：文明欄位同樣入白名單 round-trip */
    src.fusion={reg:{kappa:true}, stock:{kappa:[{skills:[{id:"pounce",name:"撲擊"}],lineage:["jiuwei"],lv:3}]}, grid:{kappa:[{elem:"water",form:"atk",from:"kappa"},null,null,null,null,null]}, motifs:[{elem:"fire",form:"spd",from:"fei"}], acc:{kappa:0.5}, macc:{}}; /* WAVE-6-FUSION：instance 層記錄（入譜／庫存／銘紋格／銘紋庫）同樣入白名單 round-trip */
    const n1=normalizeSave(src), n2=normalizeSave(JSON.parse(JSON.stringify(n1)));
    const fields=["gems","gemShards","materials","fusionCores","keeper","sigSkill","jpRegionDone","sealedGear","trial","fw","gradeBest","orochiBest","secretsFound","iwatoSeen","mercyStreak","converted","dualWep","phaseOwned","phaseActive","attempts","pityDry","petBond","petCult","chaseGot","helpersUsed","specMark","firsts","civ","fusion"];
    const bad=fields.filter(k=>JSON.stringify(n2[k])!==JSON.stringify(src[k]));
    const setBad=["meal","pet","contracts","helper","ctlMode","haptics","condense","impactFlash","impactScript"].filter(k=>JSON.stringify(n2.settings[k])!==JSON.stringify(src.settings[k]));
    ok("save.whitelist", bad.length===0 && setBad.length===0 && n2.unlocks.deepNight===true && n2.flags.lairTaught===true && n2.flags.healTaught===true, "P0-1：永久欄位 round-trip 逐項相等（遺失："+bad.concat(setBad).join(",")+"）— reload 唔准再洗走行珠／材料／融合核／深夜印記／出雲門／羈絆／保底／設定");
  }catch(err){ ok("save.whitelist", false, String(err&&err.message||err)); }
  /* TESTER UNLOCK DAWN222 全覆蓋（2026-11-30 補強）：逐項獨立斷言，全部行真路徑 — 兌換輸入（redeemBtn click）／grantPack 真發／清除掣 click／persistSave→loadSave 重讀；數字一律對基線絕對值，唔准 SAVE 對 SAVE 自比 */
  const tuBase=sv=>{ sv.bank=1000; sv.packsOwned=[]; sv.packSkillPts=0; sv.cosmetics=[]; sv.unlocks.startWeapon=false; sv.unlocks.thirdSkill=false; sv.unlocks.healPack=0; };
  const tuBtn=k=>document.querySelector('[data-pack="'+k+'"]');
  const tuSubmit=v=>{ const inp=$("redeemInput"); if(inp) inp.value=v; const rb=$("redeemBtn"); if(rb) rb.click(); };
  const tuFlag=()=>{ try{ return localStorage.getItem(TESTER_FLAG_KEY); }catch(e){ return null; } };
  const tuOrigFlag=tuFlag();
  try{ /* 1 錯碼／空碼：經兌換輸入邏輯提交 → 旗保持未設、購買掣維持未解鎖標籤 */
    SAVE=fakeSave(tuBase); setTesterUnlock(false); renderMenu();
    tuSubmit("DAWN999");
    const badOk=tuFlag()===null && !testerUnlocked() && !!tuBtn("watcher") && tuBtn("watcher").textContent===t("pack_soon") && ($("redeemMsg")||{}).textContent===t("code_bad");
    tuSubmit("");
    const emptyOk=tuFlag()===null && !testerUnlocked();
    tuSubmit("   ");
    const blankOk=tuFlag()===null && !testerUnlocked() && !!tuBtn("watcher") && tuBtn("watcher").textContent===t("pack_soon");
    ok("tester.unlock.badcode", badOk && emptyOk && blankOk, "錯碼 DAWN999 經兌換輸入提交 → 旗未設・購買掣維持未解鎖標籤「"+t("pack_soon")+"」・錯誤訊息照出；空碼同純空格碼同樣拒絕（旗仍未設）");
  }catch(err){ ok("tester.unlock.badcode", false, String(err&&err.message||err)); }
  try{ /* 2 正碼＋變體：旗 ="1"、購買掣變「測試購買」 */
    SAVE=fakeSave(tuBase); setTesterUnlock(false); renderMenu();
    tuSubmit("DAWN222");
    const codeOk=tuFlag()==="1" && testerUnlocked() && !!tuBtn("watcher") && tuBtn("watcher").textContent===t("test_buy");
    setTesterUnlock(false); renderMenu(); tuSubmit("dawn222");
    const lowOk=tuFlag()==="1" && testerUnlocked();
    setTesterUnlock(false); renderMenu(); tuSubmit("  DAWN222  ");
    const padOk=tuFlag()==="1" && testerUnlocked();
    ok("tester.unlock.code", codeOk && lowOk && padOk, "正碼 DAWN222 經兌換輸入提交 → 旗 =\"1\"・購買掣變「測試購買」；小寫 dawn222 同樣過 "+lowOk+"・前後帶空格同樣過 "+padOk);
  }catch(err){ ok("tester.unlock.code", false, String(err&&err.message||err)); }
  try{ /* 3 三包逐包對數：基線 玉 1000／血包 0／packSkillPts 0，逐包斷言絕對數 */
    SAVE=fakeSave(tuBase); setTesterUnlock(true);
    const gw=grantPack(GIFT_PACKS[0]);
    ok("tester.unlock.watcher", gw===true && SAVE.bank===1600 && SAVE.unlocks.startWeapon===true && packOwned("watcher"), "守夜人包：grantPack 真發 → 玉 1000→1600（+600）・unlocks.startWeapon===true・packsOwned 落 watcher 旗");
    const gv=grantPack(GIFT_PACKS[1]);
    ok("tester.unlock.vault", gv===true && SAVE.bank===3100 && SAVE.unlocks.thirdSkill===true && packOwned("vault"), "玉庫包：玉 1600→3100（+1500）・unlocks.thirdSkill===true・packsOwned 落 vault 旗");
    const gp=grantPack(GIFT_PACKS[2]);
    ok("tester.unlock.pioneer", gp===true && SAVE.bank===6300 && SAVE.unlocks.healPack===2 && SAVE.packSkillPts===1 && packOwned("pioneer"), "開荒包：玉 3100→6300（+3200）・血包 0→2・packSkillPts 0→1（基線絕對數）・packsOwned 落 pioneer 旗");
  }catch(err){ ok("tester.unlock.packs", false, String(err&&err.message||err)); }
  try{ /* 3b 開荒包血包封頂：基線血包 2 → +2 封頂 3 */
    SAVE=fakeSave(sv=>{ tuBase(sv); sv.unlocks.healPack=2; }); setTesterUnlock(true);
    const gc=grantPack(GIFT_PACKS[2]);
    ok("tester.unlock.pioneerCap", gc===true && SAVE.unlocks.healPack===3 && SAVE.bank===4200 && SAVE.packSkillPts===1, "開荒包封頂：血包 2→3（+2 封頂 3，唔會溢到 4）・玉 1000→4200（+3200）・packSkillPts 0→1");
  }catch(err){ ok("tester.unlock.pioneerCap", false, String(err&&err.message||err)); }
  try{ /* 4 一次性：三包買齊後逐包重買全擋、玉額唔再變 */
    SAVE=fakeSave(tuBase); setTesterUnlock(true);
    grantPack(GIFT_PACKS[0]); grantPack(GIFT_PACKS[1]); grantPack(GIFT_PACKS[2]);
    const r1=grantPack(GIFT_PACKS[0]), r2=grantPack(GIFT_PACKS[1]), r3=grantPack(GIFT_PACKS[2]);
    ok("tester.unlock.once", r1===false && r2===false && r3===false && SAVE.bank===6300 && (SAVE.packsOwned||[]).length===3 && SAVE.packSkillPts===1 && SAVE.unlocks.healPack===2, "一次性：三包各重買一次全數回 false・玉額維持 6300・packsOwned 仍 3 隻・packSkillPts／血包冇再加");
  }catch(err){ ok("tester.unlock.once", false, String(err&&err.message||err)); }
  try{ /* 5 清旗：經清除掣清旗 → 旗消失、未購包掣回復未解鎖標籤、已發內容唔退 */
    SAVE=fakeSave(tuBase); setTesterUnlock(false); renderMenu();
    tuSubmit("DAWN222");
    const gw2=grantPack(GIFT_PACKS[0]);
    const cb=$("testerClearBtn"); if(cb) cb.click();
    const clearOk=tuFlag()===null && !testerUnlocked() && !!tuBtn("vault") && tuBtn("vault").textContent===t("pack_soon") && !!tuBtn("pioneer") && tuBtn("pioneer").textContent===t("pack_soon");
    ok("tester.unlock.clear", gw2===true && clearOk && SAVE.bank===1600 && packOwned("watcher"), "清旗：清除掣 → 旗消失・未購包購買掣回復未解鎖標籤「"+t("pack_soon")+"」・已發守夜人包唔退（玉維持 1600・packsOwned 仍有 watcher）");
  }catch(err){ ok("tester.unlock.clear", false, String(err&&err.message||err)); }
  try{ /* 6 持久化：persistSave 後 loadSave 重讀 + normalizeSave 直讀 — packsOwned／packSkillPts 等欄位唔被洗走（絕對數） */
    SAVE=fakeSave(tuBase); setTesterUnlock(true);
    grantPack(GIFT_PACKS[0]); grantPack(GIFT_PACKS[1]); grantPack(GIFT_PACKS[2]);
    persistSave();
    const re=loadSave();
    const reOk=re.bank===6300 && (re.packsOwned||[]).length===3 && (re.packsOwned||[]).includes("watcher") && (re.packsOwned||[]).includes("vault") && (re.packsOwned||[]).includes("pioneer") && re.packSkillPts===1 && re.unlocks.startWeapon===true && re.unlocks.thirdSkill===true && re.unlocks.healPack===2;
    const nn=normalizeSave(JSON.parse(JSON.stringify(SAVE)));
    const nnOk=nn.bank===6300 && (nn.packsOwned||[]).length===3 && nn.packSkillPts===1 && nn.unlocks.thirdSkill===true && nn.unlocks.healPack===2;
    ok("tester.unlock.persist", reOk && nnOk, "持久化：persistSave → loadSave 重讀 玉 6300・packsOwned 3 隻齊・packSkillPts 1・startWeapon／thirdSkill／血包 2 全在；normalizeSave 直讀同數 — reload 唔洗走禮包新欄位");
  }catch(err){ ok("tester.unlock.persist", false, String(err&&err.message||err)); }
  if(tuOrigFlag==="1") setTesterUnlock(true); else setTesterUnlock(false); /* harness 衛生：玩家原本嘅測試旗狀態原樣還原 */
  try{ localStorage.setItem(SAVE_KEY, JSON.stringify(realSAVE)); }catch(e){} /* grantPack／persistSave 寫過假存檔 — 即刻寫返真存檔，唔污染玩家 storage（save.backup 會再核一次） */
  try{ /* B-P1-1 backup：persistSave 輪替上一份好檔；主檔損壞 → loadSave 由 backup 還原 */
    let stOk=false, detail="localStorage 唔可用，跳過";
    try{ localStorage.setItem("__nh_probe","1"); localStorage.removeItem("__nh_probe"); stOk=true; }catch(e){}
    if(stOk){
      SAVE=fakeSave(s=>{ s.bank=11111; }); _lastRotate=0; persistSave();
      SAVE=fakeSave(s=>{ s.bank=22222; }); _lastRotate=0; persistSave();
      const bk=JSON.parse(localStorage.getItem(SAVE_BACKUP_KEY)||"{}");
      localStorage.setItem(SAVE_KEY, "{broken-json");
      const restored=loadSave();
      try{ localStorage.setItem(SAVE_KEY, JSON.stringify(realSAVE)); }catch(e){}
      ok("save.backup", bk.bank===11111 && restored.bank===11111, "backup 輪替：上一份好檔 bank="+bk.bank+"（期望 11111）；主檔損壞後還原 bank="+restored.bank);
    } else ok("save.backup", false, detail);
  }catch(err){ ok("save.backup", false, String(err&&err.message||err)); }
  try{ /* P0-2 + A-P1-1 掉落：seeded 樣本 — Boss 融合核主擲落返 13% 帶；Boss 裝備必跌（冇串行吞格）；普通裝備 2% */
    const _mr=Math.random; let _seed=987654321; Math.random=()=>{ _seed=(_seed*1103515245+12345)&0x7fffffff; return _seed/0x80000000; };
    SAVE=fakeSave(s=>{ s.fusionCores=0; s.gemShards={}; s.gems={}; });
    G=fakeG(g=>{ g.pickups=[]; g.waveGearDrops=0; g.consumables={}; });
    const bossE=fakeEnemy("luwu",1000,1000,{boss:true});
    let gearN=0; const N1=600;
    for(let i=0;i<N1;i++){ const before=G.pickups.length; dropLoot(bossE,false); for(let j=before;j<G.pickups.length;j++) if(G.pickups[j].lootKind==="weapon"||G.pickups[j].lootKind==="gear") gearN++; G.pickups.length=0; }
    const coreRate=(SAVE.fusionCores||0)/N1;
    const normE=fakeEnemy("qiongqi",1000,1000,{});
    let nGear=0; const N2=4000;
    for(let i=0;i<N2;i++){ G.waveGearDrops=0; const before=G.pickups.length; dropLoot(normE,false); for(let j=before;j<G.pickups.length;j++) if(G.pickups[j].lootKind==="weapon"||G.pickups[j].lootKind==="gear") nGear++; G.pickups.length=0; }
    Math.random=_mr;
    const nRate=nGear/N2;
    ok("drop.independent", coreRate>=0.07 && coreRate<=0.20 && gearN>=N1 && nRate>=0.012 && nRate<=0.028, "Boss×"+N1+"：融合核率 "+(coreRate*100).toFixed(1)+"%（印 13%）・裝備 "+gearN+" 件（必跌）｜普通×"+N2+"：裝備率 "+(nRate*100).toFixed(2)+"%（印 2%）— 每格獨立擲，冇 return 吞格");
  }catch(err){ ok("drop.independent", false, String(err&&err.message||err)); }
  try{ /* A-P1-4 荊棘反傷行仁慈窗 */
    SAVE=fakeSave();
    const e1=fakeEnemy("qiongqi",1050,1000,{thornsReflect:0.5});
    G=fakeG(g=>{ g.enemies=[e1]; g.dashT=0; g.player.mercyT=0.8; });
    damageEnemy(e1, 100, false, "sword");
    const inWindow = G.player.hp===100;
    const e2=fakeEnemy("qiongqi",1050,1000,{thornsReflect:0.5});
    G=fakeG(g=>{ g.enemies=[e2]; g.dashT=0; g.player.mercyT=0; });
    damageEnemy(e2, 100, false, "sword");
    ok("thorns.mercy", inWindow && G.player.hp===94 && (G.player.mercyT||0)>0, "反傷：仁慈窗內入傷 0（窗外對照 −6＝上限）＋入傷後開新窗 mercyT="+(G.player.mercyT||0).toFixed(2));
  }catch(err){ ok("thorns.mercy", false, String(err&&err.message||err)); }
  try{ /* B-P1-3 局內玉入賬 = 結餘，唔係毛收入 */
    SAVE=fakeSave(s=>{ s.bank=1000; s.history=[]; });
    G=fakeG(g=>{ g.jade=70; g.totalJade=100; g.recorded=false; g.weapons=[]; g.kills=0; g.bossKills=0; g.time=60; g.bestCombo=0; g.skillUseRun={}; g.gradeCounts={}; g.terrainTime={}; });
    try{ recordRun(); }catch(e2){}
    ok("jade.banked", SAVE.bank===1070 && G.lastBanked===70, "recordRun 入銀行 = 結餘 70（毛收入 100、局內使咗 30）→ bank="+SAVE.bank+"（期望 1070）— 使咗嘅玉唔會完局再入第二次");
  }catch(err){ ok("jade.banked", false, String(err&&err.message||err)); }
  try{ /* C-P1-1 sweep 逾時分支：loot 照收、v=0 冇幽靈玉 */
    SAVE=fakeSave();
    G=fakeG(g=>{ g.mode="sweep"; g.sweepT=2; g.sweepNext=null; g.sweepGained=0; g.sweepTotal=0; g.sweepTick=0; g.jade=0; g.consumables={}; g.player.x=1000; g.player.y=1000;
      g.pickups=[{x:1600,y:1600,v:0,lootKind:"consum",consum:"bloodbead",got:false},{x:1600,y:1600,v:5,got:false}]; });
    const expJ=Math.max(1, Math.round(5*((typeof fwJadeMul==="function")?fwJadeMul():1))); /* 期望值經遊戲自己條乘數路徑計（timed hunt 活躍嗰陣玉倍率 ≠1，唔准寫死 5） */
    updateSweep(0.1);
    const phaseA=(G.consumables.bloodbead||0)===1 && G.jade===expJ;
    G.jade=0; G.sweepT=2; G.mode="sweep"; G.sweepNext=null; G.pickups=[{x:1600,y:1600,v:0,lootKind:"consum",consum:"bloodbead",got:false}];
    updateSweep(0.1);
    const phaseB=G.jade===0 && (G.consumables.bloodbead||0)===2; /* v=0 單獨一粒：收咗道具但玉保持 0 — 冇幽靈玉 */
    ok("sweep.loot", phaseA && phaseB, "sweep 逾時：本局道具照收（血珠×"+(G.consumables.bloodbead||0)+"）・玉 = 倍率後 "+expJ+"（跟 fwJadeMul 計）・v=0 相位玉保持 0（冇 +1 幽靈玉）");
  }catch(err){ ok("sweep.loot", false, String(err&&err.message||err)); }
  try{ /* C-P1-2 loot 卡序列化：pendingLoot 在場 → draft 排隊；hideAll 收卡＋排返隊頭 */
    SAVE=fakeSave();
    G=fakeG(g=>{ g.pendingLoot={key:"sword",stars:0,god:null}; g.lootQueue=[]; });
    openDraft();
    const queued = G.mode!=="draft" && G.draftQueued===true;
    hideAll();
    const requeued = G.pendingLoot===null && (G.lootQueue||[]).length===1 && $("lootChoice").style.display==="none";
    ok("loot.serialize", queued && requeued, "人手卡未決：draft 唔疊面（排隊）・hideAll 收卡兼將未決件排返隊頭 — 冇死卡殘留");
  }catch(err){ ok("loot.serialize", false, String(err&&err.message||err)); }
  try{ /* C-P1-3 auto-gear 保護被換走嘅高星舊件 */
    SAVE=fakeSave();
    const keysByScore=Object.keys(WEAPONS).filter(k=>k.indexOf("evo_")!==0).sort((a,b)=>scoreOf(a,1,0,null)-scoreOf(b,1,0,null));
    const weakKey=keysByScore[0], strongKey=keysByScore[keysByScore.length-1];
    const starOld={key:weakKey, lv:1, tier:1, stars:2, god:null, cd:0};
    G=fakeG(g=>{ g.weapons=[starOld]; for(let i=0;i<5;i++) g.weapons.push({key:strongKey, lv:1, tier:3, stars:3, god:null, cd:0}); g.runFinds=[]; g.jade=0; });
    const wi=weakestWeapon();
    const preOk = G.weapons[wi.i]===starOld;
    applyAutoGear({key:strongKey, stars:0, god:null}, "equip");
    const kept = G.weapons.includes(starOld) && (G.runFinds||[]).some(f=>f.key===strongKey);
    ok("gear.protect", preOk && kept, "自動著裝：最弱舊件係 2 星 → 唔自動回收，新件改入庫（舊件保留 ✓／新件入收穫 ✓）");
  }catch(err){ ok("gear.protect", false, String(err&&err.message||err)); }
  /* ===== time.ctrl 組（Hector 2026-11-30 《時間控制法》裁決改例，唔係放水）：舊 condense.core 斷言 idle 淺層慢鏡 ×0.68／儲能 ≥15 自動深層慢鏡／1.2 秒寬限 — 全部係「免費 idle 減速」，裁決廢除，改例為 time.ctrl.*：閒置零減速零消耗・凝時付費主動技（先局內玉後銀行）・加速免費。 ===== */
  const tcBase=()=>fakeG(g=>{ g.mode="play"; g.timeScale=1; g.tsTarget=1; g.speedIdx=0; g.slowOn=false; g.slowCarry=0; g.jade=0; g.zone=0; });
  try{
    SAVE=fakeSave(); SAVE.bank=11;
    G=tcBase(); G.jade=7; G.zone=33;
    for(let i=0;i<600;i++) timeCtrlStep(1/60);
    ok("time.ctrl.idle", Math.abs(G.timeScale-1)<=1e-6 && G.slowOn===false && G.zone===33 && G.jade===7 && SAVE.bank===11,
      "閒置 10 秒：倍率 "+G.timeScale+"（=1）・slowOn=false・玉降 "+G.zone+"・玉 7・銀行 11 — 零減速零消耗（舊 condense.core 嘅 idle 免費慢鏡斷言已按 2026-11-30 裁決廢除）");
  }catch(err){ ok("time.ctrl.idle", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase(); G.speedIdx=1; G.timeScale=2; G.tsTarget=2;
    let mn=Infinity; for(let i=0;i<600;i++){ timeCtrlStep(1/60); if(G.timeScale<mn) mn=G.timeScale; }
    ok("time.ctrl.idlefast", Math.abs(G.timeScale-2)<=0.02 && mn>=1.99,
      "加速 ×2 閒置 10 秒：倍率 "+G.timeScale.toFixed(3)+"・全程最低 "+mn.toFixed(3)+"（冇跌穿 1.99 — 等怪嗰陣加速唔會自己跌返）");
  }catch(err){ ok("time.ctrl.idlefast", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase(); G.jade=10;
    const opened=toggleSlow();
    for(let i=0;i<120;i++) timeCtrlStep(1/60);
    const pool=G.jade+SAVE.bank;
    ok("time.ctrl.drain", opened===true && G.timeScale>=0.27 && G.timeScale<=0.33 && pool===6,
      "開凝時 2 秒：倍率 "+G.timeScale.toFixed(3)+"（∈[0.27,0.33]）・玉池 10→"+pool+"（扣足 "+TIME_CTRL.slowCost+"/秒×2 秒，一玉不差）");
  }catch(err){ ok("time.ctrl.drain", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=10;
    G=tcBase(); G.jade=1;
    toggleSlow();
    for(let i=0;i<120;i++) timeCtrlStep(1/60);
    ok("time.ctrl.split", G.jade===0 && SAVE.bank===7,
      "先扣局內後扣銀行：局內玉 1→"+G.jade+"・銀行 10→"+SAVE.bank+"（合共扣 4 = "+TIME_CTRL.slowCost+"/秒×2 秒）");
  }catch(err){ ok("time.ctrl.split", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase(); G.jade=1;
    const opened=toggleSlow();
    ok("time.ctrl.short", opened===false && G.slowOn===false && G.slowMsg==="jade_short",
      "玉池 1 < 價 "+TIME_CTRL.slowCost+"：toggleSlow="+opened+"・slowOn=false・slowMsg="+G.slowMsg+"（開唔到，有回饋唔靜靜失敗）");
  }catch(err){ ok("time.ctrl.short", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase(); G.jade=3;
    toggleSlow();
    let steps=0; while(G.slowOn && steps<300){ timeCtrlStep(1/60); steps++; }
    const msg=G.slowMsg, poolAtOut=slowPool();
    for(let i=0;i<120;i++) timeCtrlStep(1/60);
    ok("time.ctrl.out", msg==="jade_out" && poolAtOut===0 && G.timeScale>0.9,
      "玉 3 開凝時："+steps+" 步後自動熄（slowMsg="+msg+"・池="+poolAtOut+"）・再 120 步倍率返到 "+G.timeScale.toFixed(3)+"（>0.9）");
  }catch(err){ ok("time.ctrl.out", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase();
    const r1=cycleSpeed(); for(let i=0;i<90;i++) timeCtrlStep(1/60); const ts2=G.timeScale, lbl=($("speedName")?$("speedName").textContent:"");
    const r2=cycleSpeed(); for(let i=0;i<90;i++) timeCtrlStep(1/60); const ts3=G.timeScale;
    const r3=cycleSpeed(); for(let i=0;i<90;i++) timeCtrlStep(1/60); const ts1=G.timeScale;
    ok("time.ctrl.speed", r1===2 && Math.abs(ts2-2)<=0.06 && lbl.indexOf("×2")>=0 && r2===3 && Math.abs(ts3-3)<=0.06 && r3===1 && Math.abs(ts1-1)<=0.06,
      "cycleSpeed：→×2（倍率 "+ts2.toFixed(3)+"・掣面印「"+lbl+"」）→×3（"+ts3.toFixed(3)+"）→×1（"+ts1.toFixed(3)+"）— 免費加速，印 = 計");
  }catch(err){ ok("time.ctrl.speed", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave(); SAVE.bank=0;
    G=tcBase(); G.jade=10;
    toggleSlow();
    let maxJump=0, prev=G.timeScale; for(let i=0;i<120;i++){ timeCtrlStep(1/60); maxJump=Math.max(maxJump, Math.abs(G.timeScale-prev)); prev=G.timeScale; }
    ok("time.ctrl.ease", maxJump<=0.15, "開凝時過渡：單幀最大跳幅 "+maxJump.toFixed(3)+"（≤0.15，無跳格）");
  }catch(err){ ok("time.ctrl.ease", false, String(err&&err.message||err)); }
  try{
    const sw=enemyTs({swift:true}, TIME_CTRL.slowRate), pl=enemyTs({}, 0.3);
    ok("time.ctrl.swift", Math.abs(sw-0.72)<=0.01 && pl===0.3,
      "疾行抗性：凝時 ×"+TIME_CTRL.slowRate+" 對疾行有效 ×"+sw.toFixed(2)+"（1−(1−0.30)×(1−"+TIME_CTRL.swiftResist+")）・普通怪 ×"+pl);
  }catch(err){ ok("time.ctrl.swift", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    const joyBak={on:joy.on, dx:joy.dx, dy:joy.dy};
    G=tcBase(); G.zone=10; joy.on=true; joy.dx=1; joy.dy=0;
    tickZoneMoveGain(1);
    const z=G.zone; joy.on=joyBak.on; joy.dx=joyBak.dx; joy.dy=joyBak.dy;
    ok("time.ctrl.movegain", z===13, "走位回充保留：搖桿郁 1 世界秒 → 玉降 10→"+z+"（+"+TIME_CTRL.moveGain+"/秒，ZONE／時停燃料）");
  }catch(err){ ok("time.ctrl.movegain", false, String(err&&err.message||err)); }
  /* ===== bar.* 主動欄組（Hector 2026-11-30 主動欄裁決改例）：舊 renderConsumables 係文字長卡 flex:1 撐滿下半屏 — 改例：54px 圖示掣・上限 5 格・行囊換入場・合成搬去袋面。 ===== */
  const barKinds=["heal","bomb","flask_fire","flask_water","flask_metal","frostbomb","tonic","bursttal"];
  try{
    SAVE=fakeSave();
    G=fakeG(g=>{ g.consumables={}; barKinds.forEach(k=>g.consumables[k]=2); g.loadout=barKinds.slice(0,5); });
    renderConsumables();
    const bar=$("consumBar"); const n=bar?bar.querySelectorAll("[data-consum]").length:0; const crafts=bar?bar.querySelectorAll("[data-craft]").length:0;
    ok("bar.cap", n<=ACTIVE_BAR_MAX && n===5 && crafts===0,
      "持有 8 種・loadout 滿 "+ACTIVE_BAR_MAX+"：戰鬥欄掣數 "+n+"（≤5）・data-craft 掣 "+crafts+"（合成／融合已搬去行囊面）");
  }catch(err){ ok("bar.cap", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    G=fakeG(g=>{ g.consumables={heal:3,bomb:1}; g.loadout=["heal","bomb"]; });
    renderConsumables();
    const bar=$("consumBar"); const btns=bar?Array.from(bar.querySelectorAll("[data-consum]")):[];
    const iconOk=btns.length===2 && btns.every(b=>{ const d=consumableDef(b.getAttribute("data-consum")); const txt=b.textContent||""; if(!b.querySelector("svg")) return false; if(txt.indexOf("×"+((G.consumables[d.id])||0))<0) return false; for(let i=0;i+6<=d.ds.length;i++){ if(txt.indexOf(d.ds.substr(i,6))>=0) return false; } return true; });
    ok("bar.icon", iconOk, "每格：大 SVG pictogram（NH-ICONS 取代單字 glyph — Hector 裁決單字＝垃圾級）＋×N badge・textContent 零 ds 片段（≥6 字）・零名稱零說明 — 純圖示掣（54px 固定，冇 flex:1 撐闊）");
  }catch(err){ ok("bar.icon", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    G=fakeG(g=>{ g.consumables={}; barKinds.slice(0,5).forEach(k=>g.consumables[k]=1); g.loadout=barKinds.slice(0,5); });
    gainConsumable("poisondart");
    renderConsumables();
    const bar=$("consumBar"); const inBar=bar?!!bar.querySelector('[data-consum="poisondart"]'):true;
    const pd=consumableDef("poisondart"); const bag=bagPanelHtml();
    ok("bar.bag", (G.consumables.poisondart||0)===1 && !inBar && bag.indexOf(pd.name)>=0 && bag.indexOf(pd.ds)>=0,
      "欄滿時新種類：計數 +1（="+(G.consumables.poisondart||0)+"）・戰鬥欄冇佢掣・行囊面有齊名＋ds 全文（入袋唔上欄）");
  }catch(err){ ok("bar.bag", false, String(err&&err.message||err)); }
  try{
    SAVE=fakeSave();
    G=fakeG(g=>{ g.consumables={}; barKinds.slice(0,6).forEach(k=>g.consumables[k]=1); g.consumables.flyorder=1; g.loadout=barKinds.slice(0,5); });
    const sixth=barKinds[5];
    const rm=loadoutRemove(G.loadout[0]);
    const add=loadoutAdd(sixth);
    const lenOk=G.loadout.length<=ACTIVE_BAR_MAX && G.loadout.includes(sixth);
    const addFull=loadoutAdd("flyorder");
    ok("bar.swap", rm===true && add===true && lenOk && addFull===false && G.bagMsg==="full",
      "袋面換入：移出 → 換入第 6 種（"+consumableDef(sixth).name+"）成功・loadout "+G.loadout.length+" 格（≤"+ACTIVE_BAR_MAX+"）・滿員直加俾拒（回傳 false・bagMsg="+G.bagMsg+"，唔靜靜成功）");
  }catch(err){ ok("bar.swap", false, String(err&&err.message||err)); }
  try{ /* 斷言層修正（2026-11-30，遊戲邏輯 openConsumDetail／useConsumable／render 一律冇郁）：(1) 舊查法查 detailBody.innerHTML — 名根本喺 detailTitle 唔喺 body，而且 styleNumsIn 將 ds 數字包入 span，innerHTML 永遠冇 ds 連串（14 種有 13 種中招）；玩家睇到嘅真值係 textContent，改查 detailOverlay.textContent 全文逐字。(2) 使用步前置傷血：回覆類滿血唔俾用係正確設計（滿血 heal 實測 2→2），呼叫 useConsumable 前先將 hp 設到 maxHp 40% 令使用合法。逐隻 14 種全驗。 */
    SAVE=fakeSave();
    const detailFails=[], useFails=[]; let checked=0;
    for(const def of CONSUMABLES){
      G=fakeG(g=>{ g.consumables={}; g.consumables[def.id]=2; g.loadout=[def.id]; g.enemies=[]; g.roots=[]; }); /* roots=[] 係真 G 初值（newGame），fakeG 冇帶 — 毒霧彈 useConsumable 要 push 落去，fixture 補返 */
      openConsumDetail(def.id);
      const ov=$("detailOverlay"); const txt=ov?ov.textContent:"";
      const nameOk=txt.includes(def.name), dsOk=txt.includes(def.ds), keepOk=(G.consumables[def.id]||0)===2;
      if(!(nameOk&&dsOk&&keepOk)) detailFails.push(def.id+"(名:"+(nameOk?"✓":"✗")+"/ds全文:"+(dsOk?"✓":"✗")+"/開卡量:"+(G.consumables[def.id]||0)+")");
      G.player.hp=Math.floor(G.player.maxHp*0.4); /* 前置傷血：hp = maxHp×40% */
      useConsumable(def.id);
      if((G.consumables[def.id]||0)!==1) useFails.push(def.id+"="+(G.consumables[def.id]||0));
      checked++;
    }
    if(typeof closeDetail==="function") closeDetail();
    ok("bar.detail", checked===CONSUMABLES.length && !detailFails.length && !useFails.length,
      "斷言層修正：詳情卡以 textContent 為準（全文逐字，唔用 innerHTML）＋使用步前置傷血（hp=maxHp×40%）＋fixture 補真 G 初值 roots=[]・實測 "+checked+"/"+CONSUMABLES.length+" 種逐隻：detailOverlay.textContent 含名＋ds 全文・開卡數量不變（=2，唔消耗）・傷血後 useConsumable 數量 2→1（−1）"+(detailFails.length?("・詳情 FAIL："+detailFails.join("、")):"")+(useFails.length?("・使用 FAIL（傷血後量應 =1）："+useFails.join("、")):""));
  }catch(err){ ok("bar.detail", false, String(err&&err.message||err)); }
  try{ /* 喘息／息環：5 秒入狀態・一環 = 印明回血＋回充・受擊重置 */
    SAVE=fakeSave();
    G=fakeG(g=>{ g.player.hp=50; g.player.maxHp=100; g.zone=0; g.noHurtT=0; g.breathOn=false; g.breathCycle=0; g.breathCycles=0; g._breathHp=50; });
    for(let i=0;i<19;i++) tickBreath(0.25); const notYet=!G.breathOn;
    tickBreath(0.25); const entered=G.breathOn;
    G.breathCycle=0; G.breathCycles=0; G.player.hp=50; G._breathHp=50; G.zone=0;
    for(let i=0;i<12;i++) tickBreath(0.25);
    const ringOk = G.player.hp===52 && G.zone===6 && G.breathCycles===1;
    G.player.hp=40; tickBreath(0.1);
    const resetOk = !G.breathOn && G.noHurtT<0.2;
    ok("breath.ring", notYet && entered && ringOk && resetOk, "4.75 秒未入・5.0 秒入喘息・一環（3 秒）結算：命 50→52（最大 2%）・玉降 +6・環數 1・受擊即重置（breathOn=false・計時歸零）");
  }catch(err){ ok("breath.ring", false, String(err&&err.message||err)); }
  try{ /* 雷達：全核心六軸齊＋coreAudit 零分歧・精英出場彈接收雷達・進化變形・獵手技軸隨武器數升 */
    const axesOk=Object.keys(MONSTER_CORE).every(id=>{ const a=axesOf(id); return a && AXIS_KEYS.every(k=>a[k]>=1 && a[k]<=10); });
    const auditOk=coreAudit().length===0;
    SAVE=fakeSave();
    G=fakeG(g=>{ g.mode="play"; g.radarSeen={}; g.enemies=[]; g.wave=1; g.pits=[]; g.cam={x:900,y:900}; });
    spawnEnemy("qiongqi",1000,1000,true);
    const toastOk=G.lastRadarToast==="qiongqi";
    G=fakeG(g=>{ g.weapons=[{key:"sword",lv:1,tier:1,cd:0}]; });
    const tec1=hunterAxes().tec; for(let i=0;i<5;i++) G.weapons.push({key:"bow",lv:1,tier:1,cd:0}); const tec2=hunterAxes().tec;
    showRadarMorph("斷言用", hunterAxes(), hunterAxes());
    const morphOk=!!(G.lastRadarMorph && G.lastRadarMorph.label==="斷言用");
    const petOk=PET_DEFS.filter(p=>p.id!=="none"&&p.id!=="auto").every(p=>{ const a=axesOf(p.id); return a && AXIS_KEYS.every(k=>a[k]>=1 && a[k]<=10); });
    ok("radar.reception", axesOk && auditOk && toastOk && tec2>tec1 && morphOk && petOk, "六軸全核心齊（1–10）・coreAudit 分歧 "+coreAudit().length+"・精英出場接收雷達 lastRadarToast="+G.lastRadarToast+"・獵手技軸 1 件→"+tec1+"／6 件→"+tec2+"・變形 morph 有記錄・靈寵卡六軸齊（同怪卡同一套軸）");
  }catch(err){ ok("radar.reception", false, String(err&&err.message||err)); }
  try{ /* A1 衝擊字：18 行表齊・每行有觸發・同屏 ≤4 */
    const trig=new Set(["hit_light","slash","kill","block","boss_intent","break_poised","burn_tick","crit","dodge_clean","explosion","freeze","graze","hit_heavy","levelup","pickup_rare","shatter","shock","silence_beat"]); /* 引擎 spawnImpact 觸發點全集（damageEnemy／killEnemy／tryParry／rollDefence／addPoise／applyElementHit／startSilence） */
    const rowsOk=IMPACT_WORDS.length>=18 && IMPACT_WORDS.every(r=>IMPACT_BY_EVENT[r.event]===r && trig.has(r.event) && typeof r.zh==="string" && r.zh.length>0);
    SAVE=fakeSave(); G=fakeG(g=>{ g.words=[]; });
    const w=spawnImpact("crit",1000,1000);
    for(let i=0;i<10;i++) spawnImpact("hit_light",1000+i*30,1000);
    const act=G.words.filter(x=>x.t<x.dur).length;
    SAVE=fakeSave(s=>{ s.settings.impactScript="zh"; }); G=fakeG(g=>{ g.words=[]; });
    const wz=spawnImpact("crit",1000,1000), wd=spawnImpact("dodge_clean",1000,1000);
    const zhOk=!!wz && wz.txt==="破" && wz.jp==="バキッ" && !!wd && wd.txt==="閃" && impactScript()==="zh";
    ok("impact.words", rowsOk && !!w && w.jp==="バキッ" && w.txt==="バキッ" && act<=4 && zhOk, "IMPACT-WORDS "+IMPACT_WORDS.length+" 行逐行有引擎觸發＋zh 欄齊・暴擊彈「バキッ」（scale 1.5）・狂彈 10 下同屏字數 "+act+"（≤4，多出併入最大）・設定中字 → 暴擊「破」／閃避「閃」（事件同字、字唔跟語言 UI 行）");
  }catch(err){ ok("impact.words", false, String(err&&err.message||err)); }
  try{ /* A2 靜格：名招出手前 0.3 秒 — duck < −24dB・去飽和 flag・普通招冇靜格 */
    SAVE=fakeSave(); G=fakeG(g=>{ g.silenceT=0; g.desatOn=false; g.silenceCount=0; g.words=[]; g.enemies=[]; });
    const namedOk=isNamedSkill({type:"luwu",boss:true},"slam")===true && isNamedSkill({type:"qiongqi",boss:false},"slam")===false;
    const e=fakeEnemy("luwu",1000,1000,{boss:true}); G.enemies=[e];
    startSilence(e,"slam");
    ok("silence.beat", namedOk && Math.abs(G.silenceT-0.3)<0.01 && audioDuckFactor()<=0.063 && G.desatOn===true && Math.abs((e.silenceHold||0)-0.3)<0.01, "名招靜格：silenceT="+G.silenceT.toFixed(2)+"s・音訊增益 ×"+audioDuckFactor()+"（≤0.063 ≈ −24dB）・desat flag 開・telegraph 本體未郁（hold "+(e.silenceHold||0).toFixed(2)+"s 加喺招前）・普通獸 slam 唔係名招");
  }catch(err){ ok("silence.beat", false, String(err&&err.message||err)); }
  try{ /* A3 Impact 閃幀：破位 2 幀・半徑 ≤160・光敏關閉 → 冇閃幀（hit-stop 階梯保留） */
    SAVE=fakeSave(); G=fakeG(g=>{ g.flashes=[]; });
    const fb=spawnFlash(1000,1000,"break"), fh=spawnFlash(1000,1000,"heavy");
    const tierOk=!!fb && fb.frames===2 && fb.r<=160 && !!fh && fh.frames===1 && HIT_TIERS.break.stop>0;
    SAVE=fakeSave(s=>{ s.settings.impactFlash=false; });
    const offOk=spawnFlash(1000,1000,"break")===null;
    ok("impact.flash", tierOk && offOk, "破位閃幀 "+(fb?fb.frames:0)+" 幀・半徑 "+(fb?fb.r:0)+"px（≤160・唔全屏）・重擊 1 幀・光敏關閉後 spawnFlash=null（hit-stop 階梯 HIT_TIERS 照在）");
  }catch(err){ ok("impact.flash", false, String(err&&err.message||err)); }
  try{ /* 四語：STRINGS 每 key 齊 ko・切韓語即刻生效・擬音字唔受語言影響 */
    const missing=Object.keys(STRINGS).filter(k=>!STRINGS[k].ko);
    const prevLang=LANG; LANG="ko"; const koOk=t("start")===STRINGS.start.ko && t("condense")===STRINGS.condense.ko; LANG=prevLang; applyLang();
    ok("i18n.ko", missing.length===0 && koOk && IMPACT_BY_EVENT.crit.jp==="バキッ", "四語覆蓋：STRINGS 缺 ko 嘅 key = "+missing.length+"・切 한국어 後按鈕即刻韓文・衝擊字表 jp 欄 バキッ 唔受 UI 語言影響（日字／中字係獨立設定）");
  }catch(err){ ok("i18n.ko", false, String(err&&err.message||err)); }
  try{ /* 先教後考・巢穴：行近（未入圈）先教一次 → 入圈即引出守巢者（印＝計） */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const lair=G.lairs.find(l=>l.id==="kunlun"); const boss=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=lair.x+LAIR_WAKE_R+30; G.player.y=lair.y;
    update(0.1); tickLairTriggers(); /* NH-P0-FIX：跟 loop 嘅真派發（update＋每幀 tickLairTriggers）— wake 判定喺解耦嗰邊 */
    const taught = SAVE.flags.lairTaught===1 && !lair.woken && !lair.warnAt;
    G.player.x=lair.x; G.player.y=lair.y; update(0.1); tickLairTriggers(); /* 邊緣觸發 → 先出預警（warnAt），未 wake */
    const warned = !!lair.warnAt && !lair.woken && !boss.woken;
    G.time += LAIR_WARN_S+0.1; tickLairTriggers(); /* 預警期滿 → 同一條路 wake 完成 */
    ok("lair.teach", !!boss && taught && warned && lair.woken===true && boss.woken===true, "巢穴：企喺警戒圈外 30px → 先彈教學（lairTaught）未觸發、冇預警；入圈（邊緣觸發）→ 先出 "+LAIR_WARN_S+" 秒預警（warnAt 在場・未 wake）；預警期滿 → lair.woken＋守巢者 woken 出擊");
  }catch(err){ ok("lair.teach", false, String(err&&err.message||err)); }
  try{ /* Dawn Analytics 接入斷言：DA 存在／init 入隊 session_start／milestone 去重／opt-out 寫 key 即停／CF beacon 在頁 — 全部用 test key＋靜音＋狀態全還原，唔污染真旗標同真 session */
    const daOk=!!(window.DA&&typeof DA.init==="function"&&typeof DA.track==="function"&&typeof DA.setOptOut==="function");
    ok("da.exists", daOk, "DA 物件齊（init／track／setOptOut／flush）");
    let wasOff=false; try{ wasOff=localStorage.getItem("dawn-analytics-off")==="1"; }catch(e){}
    const initEv=window.__daInitEvents||[];
    ok("da.sessionStart", wasOff||initEv.indexOf("session_start")>=0, wasOff?"玩家已 opt-out：init 靜默係正確行為":("DA.init 後即時入隊："+(initEv.join("、")||"（空）")));
    const H=daHolder(); const realKey=H.msKey, realMute=H.mute;
    H.msKey="nighthunt-da-ms-test"; H.mute=true;
    try{ localStorage.removeItem("nighthunt-da-ms-test"); }catch(e){}
    const logBefore=H.log.length;
    daMilestone("first_kill"); daMilestone("first_kill");
    const msSent=H.log.slice(logBefore).filter(x=>x.event==="milestone"&&x.props&&x.props.milestone_id==="first_kill").length;
    let testFlags=""; try{ testFlags=localStorage.getItem("nighthunt-da-ms-test")||""; localStorage.removeItem("nighthunt-da-ms-test"); }catch(e){}
    H.msKey=realKey; H.mute=realMute;
    ok("da.milestoneOnce", msSent===1&&testFlags.indexOf("first_kill")>=0, "同一 milestone 連發兩次 → 實際入隊 "+msSent+" 次・旗標寫入 "+realKey+"（測試用 test key，完成即清走）");
    let optOk=false, optDetail="DA 缺席";
    if(daOk){ const st=DA._state; const prevEnabled=st.enabled;
      let prevAnon=null, prevOff=null; try{ prevAnon=localStorage.getItem("dawn-anon-id"); prevOff=localStorage.getItem("dawn-analytics-off"); }catch(e){}
      st.enabled=false; /* 先靜音：setOptOut 入面嘅 analytics_optout track 會提早 return，今次測試零出街 */
      DA.setOptOut(true);
      let keyW=""; try{ keyW=localStorage.getItem("dawn-analytics-off")||""; }catch(e){}
      optOk=(keyW==="1"&&st.enabled===false);
      DA.setOptOut(false);
      try{ if(prevAnon) localStorage.setItem("dawn-anon-id",prevAnon); if(prevOff) localStorage.setItem("dawn-analytics-off",prevOff); else localStorage.removeItem("dawn-analytics-off"); }catch(e){}
      st.enabled=prevEnabled; if(prevEnabled){ try{ st.timer=setInterval(DA.flush,5000); }catch(e){} }
      optDetail="setOptOut(true) → dawn-analytics-off="+keyW+"・DA 即停（enabled=false）；測試後 off 旗／匿名 ID／enabled／flush timer 全部還原";
    }
    ok("da.optOut", optOk, optDetail);
    const bc=document.querySelector('script[src*="cloudflareinsights.com/beacon"]');
    ok("da.beacon", !!bc, bc?("CF Web Analytics beacon 在頁（token "+((bc.getAttribute("data-cf-beacon")||"").slice(0,26))+"…）"):"搵唔到 beacon script");
  }catch(err){ ok("da.error", false, String(err&&err.message||err)); }
  try{ /* ENG-1 [GE-1] error telemetry（effect-vs-control・行真 handler／真 watchdog）：受控 error → game_error 入 outbox＋DA queue（欄齊）／同一 error 去重／opt-out 零事件／watchdog_trigger 帶上下文 — 全部 delta 對照，off 旗測試後還原 */
    const H=daHolder();
    let prevOffT=null; try{ prevOffT=localStorage.getItem("dawn-analytics-off"); }catch(e){}
    try{ localStorage.removeItem("dawn-analytics-off"); }catch(e){}
    const t0={ total:NH_TEL.total, sent:NH_TEL.sent, dropped:NH_TEL.dropped, wd:NH_TEL.watchdogSent, tc:NH_TEL.testCaptured };
    const ctlMsg="ENG1 harness controlled error r"+Math.floor(Math.random()*1e9);
    const ctlStack="Error: "+ctlMsg+"\n    at harnessCtl (harness-eng1.js:42:7)";
    const ctlEv={ message:ctlMsg, filename:"harness-eng1.js", lineno:42, colno:7, error:{ stack:ctlStack } };
    const geList=()=>H.log.filter(x=>x.event==="game_error"&&x.props&&x.props.error_message===ctlMsg);
    nhTelTestBegin(); /* ENG-1b：以下自測注入全部打 harness 標記 — handler 照捕捉計數，send gate 擋離 DA 隊列 */
    nhTelHandleErrorEvent(ctlEv); /* 受控 error #1：經生產 handler 入口（同 window error 事件同一函數） */
    const ge1=geList(), gp=ge1.length?ge1[0].props:{};
    const daQ=(window.DA&&DA._state&&DA._state.queue)||[];
    const inQ=daQ.some(e=>e.event==="game_error"&&e.properties&&e.properties.error_message===ctlMsg);
    const daLive=!!(window.DA&&DA._state&&DA._state.enabled);
    const fieldsOk=ge1.length===1&&gp.error_kind==="onerror"&&gp.error_source==="harness-eng1.js"&&gp.error_line===42&&gp.error_col===7&&gp.error_stack===ctlStack&&("run_id" in gp);
    ok("eng1.gameError", fieldsOk&&!inQ, "ENG-1 game_error：受控 error 經真 handler → 本地 outbox "+ge1.length+" 件・欄齊（kind="+gp.error_kind+"・source="+gp.error_source+":"+gp.error_line+":"+gp.error_col+"・stack 原樣（<"+NH_TEL_STACK_MAX+" 截斷上限）・run_id="+(gp.run_id===undefined?"—":gp.run_id)+"）・harness 標記 → DA queue 冇呢件（inQ="+inQ+"，send gate 已擋）");
    nhTelHandleErrorEvent(ctlEv); /* 同一 error #2：去重 — 唔再發，只計 dropped */
    nhTelHandleRejection({ reason:new Error("ENG1 harness rejection probe") }); /* rejection 通道：唔同 message → 照捕捉（同樣 harness 標記，唔出街） */
    nhTelTestEnd();
    const rejOk=H.log.some(x=>x.event==="game_error"&&x.props&&x.props.error_kind==="unhandledrejection"&&x.props.error_message==="ENG1 harness rejection probe");
    const dedupeOk=geList().length===1&&(NH_TEL.sent-t0.sent)===0&&(NH_TEL.testCaptured-t0.tc)===2&&(NH_TEL.dropped-t0.dropped)===1&&(NH_TEL.total-t0.total)===3;
    ok("eng1.dedupe", dedupeOk&&rejOk, "ENG-1 去重：同一 error（message+source+line）連發兩次 → 本地 outbox 只 +1（實 "+geList().length+"）・第二次計 dropped（Δ="+(NH_TEL.dropped-t0.dropped)+"）；rejection 通道獨立捕捉 game_error="+rejOk+"；印＝計：Δtotal "+(NH_TEL.total-t0.total)+" = ΔtestCaptured "+(NH_TEL.testCaptured-t0.tc)+" + Δdropped "+(NH_TEL.dropped-t0.dropped)+"，Δsent "+(NH_TEL.sent-t0.sent)+"（自測零發送，__nhTel 同一計數物件）");
    try{ localStorage.setItem("dawn-analytics-off","1"); }catch(e){}
    const om=H.log.length, oq=(window.DA&&DA._state)?DA._state.queue.length:-1;
    nhTelHandleErrorEvent({ message:"ENG1 optout probe", filename:"harness-eng1.js", lineno:99, colno:1, error:{ stack:"x" } });
    nhTelWatchdog("harness optout probe", PENDING_WATCHDOG_S);
    const oLog=H.log.slice(om).filter(x=>x.event==="game_error"||x.event==="watchdog_trigger").length;
    const oQ=(window.DA&&DA._state)?DA._state.queue.length:-1;
    try{ if(prevOffT) localStorage.setItem("dawn-analytics-off",prevOffT); else localStorage.removeItem("dawn-analytics-off"); }catch(e){}
    ok("eng1.optOut", oLog===0&&oQ===oq&&(NH_TEL.total-t0.total)===3, "ENG-1 opt-out：dawn-analytics-off=1 期間注入 error＋模擬 watchdog → outbox 新增 "+oLog+" 件・DA queue 長度不變（"+oq+"→"+oQ+"）・計數唔郁（Δtotal 仍 "+(NH_TEL.total-t0.total)+"）；測試後 off 旗還原（原值 "+(prevOffT||"（冇）")+"）");
    SAVE=fakeSave(s=>{ s.tut={state:"done",step:6}; s.flags={}; s.firsts={}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    hideAll(); gearToastHide(); announceReset(); /* 同 p0.watchdog 同款人造 stale：mode=draft＋隱形 pending，冇可見面 */
    const wdBefore=H.log.filter(x=>x.event==="watchdog_trigger").length, firedW0=faceWatch.fired;
    G.mode="draft"; G.pendingLoot={key:"sword",stars:0,god:null};
    for(let i=0;i<PENDING_WATCHDOG_S*2;i++) faceWatchdogTick(0.5);
    const wdEvs=H.log.filter(x=>x.event==="watchdog_trigger"), wp=wdEvs.length?wdEvs[wdEvs.length-1].props:{};
    const wdOk=faceWatch.fired===firedW0+1&&wdEvs.length===wdBefore+1&&wp.face_mode==="draft"&&wp.pending_loot===true&&wp.any_visible===false&&typeof wp.frozen_s==="number"&&wp.frozen_s>=PENDING_WATCHDOG_S&&typeof wp.reason==="string"&&wp.reason.indexOf("draft")>=0&&(NH_TEL.watchdogSent-t0.wd)===1;
    ok("eng1.watchdog", wdOk, "ENG-1 watchdog_trigger：人造 stale → 真 watchdog 自動解除（fired "+firedW0+"→"+faceWatch.fired+"）同時入 outbox +1 件：reason 含 draft・face_mode="+wp.face_mode+"・pending_loot="+wp.pending_loot+"・any_visible="+wp.any_visible+"・frozen_s="+wp.frozen_s+"（≥"+PENDING_WATCHDOG_S+"）・watchdogSent Δ=1（印＝計）");
    /* eng1.noTestLeak（ENG-1b・effect-vs-control・零留件修正）：harness 標記 error 行完 → sent 唔郁＋DA 隊列冇 game_error（effect）；
       非標記真實 error 嘅 control 改用 dry-run 純路由檢查：經同一 handler 入口驗回傳路由決定＝send，零副作用、零留件 —
       唔准再真發一單合成 game_error 入 DA 隊列嚟驗（嗰單會照 flush 上生產 PostHog）；終態再掃全隊列：harness 來源 game_error 必須係零。 */
    const lkSent0=NH_TEL.sent, lkCap0=NH_TEL.testCaptured;
    const lkQ=()=>((window.DA&&DA._state&&DA._state.queue)||[]).filter(e=>e.event==="game_error");
    const lkQ0=lkQ().length;
    const lkMsg="ENG1 harness leak probe r"+Math.floor(Math.random()*1e9);
    nhTelTestBegin();
    nhTelHandleErrorEvent({ message:lkMsg, filename:"harness-eng1.js", lineno:77, colno:3, error:{ stack:"Error: "+lkMsg+"\n    at harnessLeak (harness-eng1.js:77:3)" } });
    nhTelTestEnd();
    const lkInLog=H.log.some(x=>x.event==="game_error"&&x.props&&x.props.error_message===lkMsg);
    const lkInQ=lkQ().some(e=>e.properties&&e.properties.error_message===lkMsg);
    const effectOk=lkInLog&&(NH_TEL.testCaptured-lkCap0)===1&&NH_TEL.sent===lkSent0&&lkQ().length===lkQ0&&!lkInQ;
    const rlMsg="ENG1 real-path control probe r"+Math.floor(Math.random()*1e9);
    const rlTotal0=NH_TEL.total, rlLog0=H.log.length;
    const rlDecision=nhTelHandleErrorEvent({ message:rlMsg, filename:"real-probe.js", lineno:5, colno:1, error:{ stack:"Error: "+rlMsg } }, { dryRun:true }); /* 非 harness 標記＋dry-run：同一入口純路由檢查，只驗回傳決定，唔產生任何事件 */
    const rlInQ=lkQ().some(e=>e.properties&&e.properties.error_message===rlMsg);
    const rlInLog=H.log.some(x=>x.event==="game_error"&&x.props&&x.props.error_message===rlMsg);
    const controlOk=rlDecision==="send"&&NH_TEL.sent===lkSent0&&NH_TEL.total===rlTotal0&&H.log.length===rlLog0&&!rlInQ&&!rlInLog;
    /* 終態斷言：成個 harness（連 control）行完嗰刻，DA 隊列入面 harness 來源 game_error ＝ 零，隊列 game_error 總數同起點一樣 */
    const harnessMsgs=[ctlMsg, lkMsg, rlMsg, "ENG1 harness rejection probe", "ENG1 optout probe"];
    const termLeaks=lkQ().filter(e=>e.properties&&harnessMsgs.indexOf(e.properties.error_message)>=0);
    const termOk=lkQ().length===lkQ0&&termLeaks.length===0;
    ok("eng1.noTestLeak", effectOk&&controlOk&&termOk, "ENG-1b noTestLeak：harness 標記 error → 本地捕捉="+lkInLog+"（testCaptured Δ="+(NH_TEL.testCaptured-lkCap0)+"）・sent 唔郁（"+lkSent0+"→"+NH_TEL.sent+"）・DA 隊列 game_error 冇新增（"+lkQ0+"→"+lkQ().length+"・inQ="+lkInQ+"）；對照真實 error（dry-run 純路由檢查）→ 路由決定="+rlDecision+"（send＝真路徑會入 DA 隊列）・零副作用：sent Δ="+(NH_TEL.sent-lkSent0)+"・total Δ="+(NH_TEL.total-rlTotal0)+"・本地 outbox 新增="+(H.log.length-rlLog0)+"・DA 隊列留件="+rlInQ+"；終態：DA 隊列 harness 來源 game_error="+termLeaks.length+" 件（必須零）");
    if(G.pendingLoot) resolveLootChoice("store"); gearToastHide(); G.pendingLevels=0; G.mode="play"; hideAll();
  }catch(err){ ok("eng1.error", false, String(err&&err.message||err)); }
  /* --- 夜獵三修：safe-area 頂部／find 外卡 chips／DETAIL 全屬性／武器六角雷達（全部 printed=computed） --- */
  try{
    let saOk=false;
    try{ for(const sh of document.styleSheets){ let rules=null; try{ rules=sh.cssRules; }catch(e){} if(!rules) continue; for(const r of rules){ if(r.selectorText==="#stage" && r.cssText.indexOf("safe-area-inset-top")>=0){ saOk=true; break; } } if(saOk) break; } }catch(e){}
    ok("safearea.top", saOk, "#stage 規則含 safe-area-inset-top — iPad 狀態列唔再遮住頂行掣");
  }catch(err){ ok("safearea.top", false, String(err&&err.message||err)); }
  try{
    if(!G) G=fakeG();
    const keepFinds=G.runFinds;
    G.runFinds=[{kind:"weapon",key:"hammer",name:WEAPONS.hammer.name,stars:0,god:null,sealed:false},{kind:"gear",key:"連珠訣",name:"連珠訣",sealed:false},{kind:"book",key:"burst",name:"技能書・玉爆書",sealed:true}];
    const fh=runFindsHtml();
    const chipOk=fh.indexOf("data-find-idx")>=0 && fh.indexOf("土")>=0 && fh.indexOf("傷 "+WEAPONS.hammer.dmg)>=0 && fh.indexOf("攻速 +10%")>=0;
    ok("find.card.chips", chipOk, "find 外卡：data-find-idx 齊・鎮山錘 土元素 pill＋傷 "+WEAPONS.hammer.dmg+"（WEAPONS 即場值，歸一化後）・連珠訣 stat pill「攻速 +10%」");
    G.runFinds=keepFinds;
  }catch(err){ ok("find.card.chips", false, String(err&&err.message||err)); }
  try{
    const wHtml=findDetailHtml({kind:"weapon",key:"uniq_kuigu",name:WEAPONS.uniq_kuigu.name,stars:2,god:null,sealed:false},0);
    const uq=(typeof UNIQUES!=="undefined")?(UNIQUES.find(u=>u.key==="uniq_kuigu")||{}):{};
    const gHtml=findDetailHtml({kind:"gear",key:"連珠訣",name:"連珠訣",sealed:false},1);
    const critIt=ITEMS.find(x=>x.name==="金縫石"), armIt=ITEMS.find(x=>x.name==="玄武甲片");
    const pairOk=!!critIt && !!armIt && statPillOf(critIt).indexOf("+6%")>=0 && critIt.ds.indexOf("+6%")>=0 && statPillOf(armIt).indexOf("+2")>=0 && armIt.ds.indexOf("+2")>=0;
    const detOk=wHtml.indexOf("30")>=0 && (!uq.effectLine || wHtml.indexOf(uq.effectLine)>=0) && wHtml.indexOf("破甲")>=0 && wHtml.indexOf("封存 120")>=0 && gHtml.indexOf("全部武器攻速 +10%")>=0 && gHtml.indexOf("32")>=0 && gHtml.indexOf("封存 35")>=0 && pairOk;
    ok("find.detail.attrs", detOk, "DETAIL 全屬性：夔皮鼓 傷 30・effectLine 原文・元素狀態「破甲」・封存 120（45+5×15 玉材質）；連珠訣 ds 原文・價 32・封存 35；STAT_PILL 同 ds 對數（金縫石 +6%／玄武甲片 +2）");
  }catch(err){ ok("find.detail.attrs", false, String(err&&err.message||err)); }
  try{
    const wa=weaponAxesOf("evo_hammer"), wd=weaponAxesOf("dart");
    const inRange=!!wa && WEAPON_AXIS_DEFS.every(df=>wa.axes[df.k]>=0.4 && wa.axes[df.k]<=10);
    const radOk=!!wa && !!wd && inRange && wa.axes.dmg>=9 && wd.axes.rate>wa.axes.rate && wa.caption.indexOf("52")>=0;
    ok("find.radar.axes", radOk, "武器雷達：開天錘六軸全 ∈[0.4,10]・傷軸 "+(wa?wa.axes.dmg:"—")+"（≥9）・鏢速軸 "+(wd?wd.axes.rate:"—")+" > 錘速軸 "+(wa?wa.axes.rate:"—")+"・圖注含 raw 傷 52");
  }catch(err){ ok("find.radar.axes", false, String(err&&err.message||err)); }
  /* ================= WAVE-5-CIV 文明層＋離線生長（effect-vs-control・行真 hook：civAccrue／civTierUp／civBuildCost／civPickPolicy／claimCivWarehouse） ================= */
  try{
    const civBase=s=>{ s.fires=[]; s.biomeMastery={}; for(const d of TERRITORY_DEFS) s.territory[d.key]=0; s.territory.spent=0; s.territory.pending=0; s.bank=0; s.skyJade=0; s.materials={}; s.gemShards={}; s.totals.bossKills=0; s.meta={hp:0,dmg:0,atk:0,spd:0,crit:0,magnet:0,armor:0}; s.civ={tier:0,policy:{},tierBase:{},pendingJade:0,pendingMats:0,lastTick:0,matCursor:0}; };
    /* 離線累積 = 印行率 × 模擬時數（對照：零營火零精通零建築 → 率 0、零產出） */
    SAVE=fakeSave(s=>{ civBase(s); s.fires=["fp_east","fp_swamp","fp_fog"]; s.biomeMastery={wild:{kills:240,hunts:1},swamp:{kills:120,hunts:1}}; s.territory.hunt=2; s.territory.mine=1; s.territory.tower=1; s.civ.lastTick=1000000; });
    const rateA=civRatePerHour(), accA=civAccrue(1000000+10*3600000), jadeA=civOf().pendingJade, matsA=civOf().pendingMats;
    SAVE=fakeSave(s=>{ civBase(s); s.civ.lastTick=1000000; });
    const rate0=civRatePerHour(), acc0=civAccrue(1000000+10*3600000);
    ok("civ.offlineRate", rateA===28 && Math.abs(jadeA-rateA*10)<0.001 && Math.abs(matsA-15)<0.001 && rate0===0 && acc0.jade===0 && civOf().pendingJade===0 && civOf().pendingMats===0, "離線生長 印＝計：營火 3×"+CIV.rateFire+"＋精通 3×"+CIV.rateMastery+"＋建築 4×"+CIV.rateBuilding+" = "+rateA+" 玉/小時 → 模擬離線 10 小時入倉 "+jadeA+" 玉＋材料 "+matsA+" 件（營火 3×"+CIV.matPerFire+"/小時×10）；對照（零文明）：率 "+rate0+"・入倉 "+civOf().pendingJade+" 玉 — 冇營火網絡就冇產出");
    /* 倉滿誠實：封頂停產、零倒扣、銀行一粒唔郁 */
    SAVE=fakeSave(s=>{ civBase(s); s.fires=FIRE_PITS.map(fp=>fp.id); s.civ.lastTick=2000000; });
    const capB=civStorageCap(), accB=civAccrue(2000000+100*3600000), fullB=civWarehouseFull(), accB2=civAccrue(2000000+200*3600000);
    ok("civ.storageCap", capB===CIV.storageBase && Math.floor(civOf().pendingJade)===capB && fullB && accB2.jade===0 && SAVE.bank===0, "倉滿誠實：容量 "+capB+" 玉（基礎・冇火倉）・100 小時請求（結算上限 "+CIV.maxOfflineHrs+" 小時×率 "+civRatePerHour()+"）→ 入倉封頂 "+Math.floor(civOf().pendingJade)+" 玉＝容量・civWarehouseFull="+fullB+"（UI 印「倉滿」）・滿倉再行 100 小時：新增 "+accB2.jade+" 玉・玉庫 "+SAVE.bank+"（零倒扣・零蝕 — 滿咗只係未生產，唔係蝕咗）");
    /* 升層零清零：全部資產／等級逐項快照相等＋斜率快照 */
    SAVE=fakeSave(s=>{ civBase(s); s.bank=777; s.skyJade=5; s.fires=["fp_east","fp_swamp"]; s.biomeMastery={wild:{kills:240,hunts:0}}; s.totals.bossKills=3; s.territory.hunt=3; s.territory.spent=300; s.meta.hp=2; s.civ.pendingJade=50; s.civ.pendingMats=2; s.civ.matCursor=1; });
    const snapC=()=>JSON.stringify({bank:SAVE.bank,sky:SAVE.skyJade,fires:SAVE.fires,hunt:SAVE.territory.hunt,spent:SAVE.territory.spent,metaHp:SAVE.meta.hp,pj:SAVE.civ.pendingJade,pm:SAVE.civ.pendingMats,boss:SAVE.totals.bossKills});
    const snapBefore=snapC(), upC=civTierUp(), snapAfter=snapC();
    ok("civ.tierUpNoReset", upC===true && civOf().tier===1 && snapBefore===snapAfter && civOf().tierBase.hunt===3, "升層零清零：條件（營火 2・精通 2・共討 3）達標 → 火種→火塘；升層前後快照逐項相等（玉庫／天玉／營火／建築級／已花／修補／倉庫存貨／共討）"+(snapBefore===snapAfter?"✓":"✗ "+snapBefore+" vs "+snapAfter)+"・斜率快照 tierBase.hunt="+civOf().tierBase.hunt+"（= 升層嗰刻嘅級數）・冇 prestige 貨幣、冇任何欄位歸零");
    ok("civ.slopeReset", civBuildCost("hunt",50,3)===50 && civBuildCost("hunt",50,4)===Math.round(50*CIV.costR), "斜率重置：升層後獵場 Lv.3 再買 = 底價 "+civBuildCost("hunt",50,3)+" 玉（k=0）；下一級 = "+civBuildCost("hunt",50,4)+"（k=1・×r）— 斜率由底重新爬，唔係接住舊斜率貴落去");
    /* 成本曲線：幾何 r ∈ [1.12, 1.15] */
    SAVE=fakeSave(s=>{ civBase(s); });
    const cc0=civBuildCost("hunt",50,0), cc1=civBuildCost("hunt",50,1), cc2=civBuildCost("hunt",50,2), cc5=civBuildCost("hunt",50,5);
    ok("civ.costCurve", CIV.costR>=1.12 && CIV.costR<=1.15 && cc0===50 && Math.abs(cc1/cc0-CIV.costR)<0.02 && Math.abs(cc2/cc1-CIV.costR)<0.02 && cc5===Math.round(50*Math.pow(CIV.costR,5)), "鋸齒成本：r="+CIV.costR+"（法度帶 1.12–1.15）・獵場底價 50 → 層內序列 "+cc0+"／"+cc1+"／"+cc2+"／…／Lv.5 "+cc5+"（逐級比值 ≈ r・唔係直線等差）");
    /* 政策 effect-vs-control＋產出率買唔到 */
    SAVE=fakeSave(s=>{ civBase(s); s.civ.tier=1; s.fires=["fp_east"]; });
    const rateE0=civRatePerHour(); civPickPolicy(1,"watch"); const rateE1=civRatePerHour(); SAVE.bank=999999; const rateE2=civRatePerHour();
    ok("civ.policy", rateE0===6 && Math.abs(rateE1-7.5)<0.001 && rateE2===rateE1 && civOf().policy["1"]==="watch", "政策真效果：火塘揀【夜巡之火】離線率 "+rateE0+" → "+rateE1+" 玉/小時（+25% 入公式）；產出率買唔到：玉庫 0 → 999999，率維持 "+rateE2+"（率只跟營火／精通／建築／政策，唔跟錢）");
    /* 領倉：玉入庫・材料入袋（輪轉）・小數留倉 */
    SAVE=fakeSave(s=>{ civBase(s); s.bank=100; s.civ.pendingJade=33.7; s.civ.pendingMats=2.4; });
    const gotF=claimCivWarehouse(), matTotF=Object.keys(SAVE.materials).reduce((a,k)=>a+SAVE.materials[k],0);
    ok("civ.claim", gotF.jade===33 && SAVE.bank===133 && matTotF===2 && Math.floor(civOf().pendingJade)===0 && civOf().pendingMats<1, "領倉入庫：倉 33.7 玉 → 玉庫 100 → "+SAVE.bank+"（小數 0.7 留倉）；材料 2.4 → 入袋 "+matTotF+" 件（"+Object.keys(gotF.mats).map(k=>k+"×"+gotF.mats[k]).join("・")+"・輪轉 cursor="+civOf().matCursor+"）・餘 0.4 留倉 — 印幾多入幾多");
    SAVE=realSAVE; persistSave(); /* civ 斷言借用過存檔路徑（civAccrue／civTierUp 有 persist）— 即刻寫返真存檔 */
  }catch(err){ ok("civ.error", false, String(err&&err.message||err)); }
  /* WAVE-6-FUSION — 合靈／銘紋格／合靈譜／環咬合：全部行真函數＋fake SAVE 隔離；印＝計逐項對獨立重算值 */
  try{
    const blankCult=(nm)=>({lv:1,xp:0,points:0,atk:0,spd:0,vit:0,lin:0,bond:1,evolved:false,systemName:nm,playerName:null,nameDeriv:"",lineage:null,bredSkills:[]});
    SAVE=fakeSave(s=>{ s.bank=100000; s.petCult={ jiuwei:blankCult("九尾狐"), leishen:blankCult("雷神") }; s.fusion={reg:{},stock:{},grid:{},motifs:[],acc:{},macc:{}}; });
    let coreBad=[];
    for(const id in MONSTER_CORE){ const c=MONSTER_CORE[id]; if(!RACES[c.race]||c.race!==raceOf(id)||c.dexLv!==dexLvOf(id)) coreBad.push(id); }
    ok("fusion.core", coreBad.length===0 && MONSTER_CORE.huanglong.fusionOnly===true && FUSION.specialMats.length===4 && FUSION.specialMats.every(m=>!!PET_SKILLS[m] && !!PET_DEFS.find(p=>p.id===m)), "核心血統層：每隻 canonical 本體有族（獸／羽／鱗／蟲／靈）＋圖鑑等級（六軸×0.9 派生・逐隻對 raceOf/dexLvOf 重算零分歧"+(coreBad.length?("・分歧："+coreBad.join(",")):"")+"）；黃龍 fusionOnly（只准特殊合靈）；四聖入寵表（合得出嚟）");
    const pvA=fusePreview("jiuwei","leishen"), pvB=fusePreview("jiuwei","leishen"), pvC=fusePreview("leishen","jiuwei");
    const expRace=RACE_CHART[MONSTER_CORE.jiuwei.race][MONSTER_CORE.leishen.race], expElem=fuseElemOf(MONSTER_CORE.jiuwei.element, MONSTER_CORE.leishen.element);
    const expLv=Math.floor((MONSTER_CORE.jiuwei.dexLv+MONSTER_CORE.leishen.dexLv)/2)+1;
    const coreSnap=JSON.stringify(MONSTER_CORE.jiuwei)+JSON.stringify(MONSTER_CORE.leishen);
    ok("fusion.predict", !!pvA && pvA.result===pvB.result && pvA.result===pvC.result && pvA.race===expRace && pvA.elem===expElem && pvA.targetLv===expLv && MONSTER_CORE[pvA.result].race===expRace && pvA.result!=="huanglong" && pvA.fee===fusionFee(pvA.result) && (JSON.stringify(MONSTER_CORE.jiuwei)+JSON.stringify(MONSTER_CORE.leishen))===coreSnap, "結果 100% 可預測：九尾狐（"+RACES[MONSTER_CORE.jiuwei.race]+"・"+MONSTER_CORE.jiuwei.element+"・圖鑑 "+MONSTER_CORE.jiuwei.dexLv+"）＋雷神 → "+(pvA?MONSTER_CORE[pvA.result].name:"—")+"（族 "+expRace+"・行 "+expElem+"・目標等級 "+expLv+"・費 "+(pvA?pvA.fee:0)+" 玉）— 連計兩次＋掉轉材料次序結果不變・唔會撞出黃龍・canonical 列合完零改動（library 層永不俾 fusion 郁）");
    const refsR=[{body:"jiuwei",src:"raised"},{body:"leishen",src:"raised"}];
    const pool=materialSkillPool(refsR);
    const namedAll=[].concat(MONSTER_CORE.jiuwei.named||[], MONSTER_CORE.leishen.named||[]);
    ok("fusion.inheritCap", pool.total>0 && pool.cap===Math.max(1,Math.floor(pool.total/2)) && pool.pool.every(s=>namedAll.indexOf(s.id)<0) && pool.pool.every(s=>s.id!==(MONSTER_CORE.jiuwei.drops&&MONSTER_CORE.jiuwei.drops.book)), "繼承全自選＋上限：材料總技數 "+pool.total+" → 上限 "+pool.cap+" 招（÷2）；可揀池 "+pool.pool.length+" 招入面零招牌技（"+namedAll.join("／")+"）零本命書技 — 揀邊招由玩家，引擎唔擲骰唔 reroll");
    const bankB=SAVE.bank;
    const ex=fuseExecute(refsR, pool.pool.map(s=>s.id).concat(namedAll));
    const exRec=ex&&ex.ok? stockOf(ex.result)[stockOf(ex.result).length-1] : null;
    ok("fusion.execute", !!ex && ex.ok===true && ex.result===pvA.result && SAVE.bank===bankB-fusionFee(pvA.result) && !!exRec && JSON.stringify(exRec.lineage)===JSON.stringify(["jiuwei","leishen"]) && exRec.skills.length===pool.cap && SAVE.petCult.jiuwei.lv===1 && SAVE.petCult.jiuwei.bredSkills.length===0 && fusionOf().reg.jiuwei===true && fusionOf().reg.leishen===true, "執行＝預覽：結果 "+(ex?MONSTER_CORE[ex.result].name:"—")+" 同預覽逐字一致・玉庫 "+bankB+" → "+SAVE.bank+"（扣費 = 印出嘅合靈費 "+fusionFee(pvA.result)+"）・結果 instance 入庫存（血統【九尾狐＋雷神】・繼承技截到上限 "+pool.cap+" 招・多傳嘅招牌技被拒）・兩隻材料養成 instance 回白板＋本體入譜（唔會真消失）");
    ok("fusion.result", !!pvA && pvA.race===expRace && pvA.elem===expElem && pvA.targetLv===expLv && !!ex && ex.ok===true && ex.result===pvA.result && !!exRec && exRec.skills.length===pool.cap && exRec.skills.every(s=>pool.pool.some(p=>p.id===s.id)) && exRec.skills.every(s=>namedAll.indexOf(s.id)<0) && JSON.stringify(exRec.lineage)===JSON.stringify(["jiuwei","leishen"]), "fusion.result 總閘（報告 §1 命名斷言）：族×族圖（"+expRace+"）＋行×行（"+expElem+"）＋材料圖鑑等級平均＋1（"+expLv+"）決定結果，執行結果逐字 = 預覽；繼承技逐招都係玩家喺可揀池親手揀嘅（截到上限 "+pool.cap+" 招・零招牌技混入・冇隨機冇 reroll）；結果 instance 帶血統【九尾狐＋雷神】");
    const bankR=SAVE.bank; const rc=recallBody("jiuwei"); const rcBad=recallBody("xuanwu");
    ok("fusion.recall", rc.ok===true && SAVE.bank===bankR-recallFee("jiuwei") && stockOf("jiuwei").length===1 && stockOf("jiuwei")[0].skills.length===0 && stockOf("jiuwei")[0].lineage.length===0 && rcBad.ok===false, "請返：入譜本體九尾狐俾 "+recallFee("jiuwei")+" 玉請返白板 instance（玉庫 "+bankR+" → "+SAVE.bank+"・零技零血統）；未入譜嘅玄武請唔返（rcBad.ok=false）— 入譜先請得，費率印＝計");
    SAVE=fakeSave(s=>{ s.bank=100000; s.petCult={}; s.fusion={reg:{},stock:{},grid:{},motifs:[],acc:{},macc:{}}; });
    FUSION.specialMats.forEach(m=>addStock(m, blankInstance(1)));
    const spPrev=fuseSpecialPreview(); const bankS=SAVE.bank;
    const exS=fuseExecute(FUSION.specialMats.map(m=>({body:m,src:"stock",idx:0})), [], true);
    let anyChartHL=false; { const mb=materialBodies(); for(let i=0;i<mb.length&&!anyChartHL;i++) for(let j=i;j<mb.length;j++){ const p2=fusePreview(mb[i],mb[j]); if(p2&&p2.result==="huanglong"){ anyChartHL=true; break; } } }
    ok("fusion.special", spPrev.ready===true && !!exS && exS.ok===true && exS.result==="huanglong" && SAVE.bank===bankS-fusionFee("huanglong") && stockOf("huanglong").length===1 && FUSION.specialMats.every(m=>stockOf(m).length===0 && fusionOf().reg[m]===true) && anyChartHL===false, "特殊合靈：四聖齊 → 黃龍（費 "+fusionFee("huanglong")+" 玉・四聖入譜請返得返）；一般圖表逐對掃晒（"+materialBodies().length+" 隻材料兩兩）零一對出黃龍 — 黃龍只有名山一條路");
    SAVE=fakeSave(s=>{ s.bank=0; s.petCult={ kappa:blankCult("河童") }; s.fusion={reg:{},stock:{},grid:{kappa:[{elem:"fire",form:"atk",from:"fei"},{elem:"fire",form:"atk",from:"fei"},{elem:"water",form:"atk",from:"fei"},null,null,null]},motifs:[],acc:{},macc:{}}; });
    const ml6=motifLines("kappa"); const dmgWith=petDmgMul("kappa"); SAVE.fusion.grid.kappa=[null,null,null,null,null,null]; const dmgCtrl=petDmgMul("kappa");
    SAVE.fusion.grid.kappa=[{elem:"fire",form:"atk",from:"fei"},{elem:"fire",form:"atk",from:"fei"},null,null,null,null]; const miss6=motifMissing("kappa");
    ok("fusion.motifLine", ml6.atk===1 && ml6.elemLines.length===0 && Math.abs(dmgWith-(1+0.01*FUSION.linePct))<1e-9 && Math.abs(dmgCtrl-1)<1e-9 && miss6.some(x=>x.slot===2&&x.kind==="elem"&&x.need==="fire") && miss6.some(x=>x.slot===2&&x.kind==="form"&&x.need==="atk"), "銘紋連線 印＝計：河童格第一行攻型×3 成線 → 寵傷 ×"+dmgWith.toFixed(2)+"（對照空格 ×"+dmgCtrl.toFixed(2)+"・每線 +"+FUSION.linePct+"%）；差一格成線：第 1 行第 3 格同時欠【火行】同【攻型】銘紋 — 最細慾望單位印到明邊格欠咩");
    SAVE.fusion.grid.kappa=[{elem:"water",form:"atk",from:"fei"},{elem:"water",form:"def",from:"fei"},{elem:"water",form:"spd",from:"fei"},null,null,null];
    const mlE=motifLines("kappa"); const dmgElem=petDmgMul("kappa"); const cdElem=motifCdMul("kappa"); const gdElem=motifGuardMul("kappa");
    ok("fusion.grid", mlE.elemLines.length===1 && mlE.elemLines[0].elem==="water" && mlE.formLines.length===0 && Math.abs(dmgElem-(1+0.01*FUSION.linePct))<1e-9 && Math.abs(cdElem-1)<1e-9 && Math.abs(gdElem-1)<1e-9, "fusion.grid 總閘（報告 §1 命名斷言）：銘紋格 2×3 — 同行成線（水行×3・三格型各異）→ 本行（水）寵傷 ×"+dmgElem.toFixed(2)+"（每線 +"+FUSION.linePct+"%・印＝計）；冇速型線／守型線 → CD 倍率 "+cdElem.toFixed(2)+"・擊倒倍率 "+gdElem.toFixed(2)+"（對照不變）— 行線同型線各自獨立計，唔撈亂");
    addStock("jiuwei", blankInstance(1)); const om=offerMotif({body:"jiuwei",src:"stock",idx:0});
    ok("fusion.offer", !!om && om.elem===MONSTER_CORE.jiuwei.element && om.form===motifFormOf("jiuwei") && stockOf("jiuwei").length===0 && fusionOf().reg.jiuwei===true && fusionOf().motifs.length===1, "供品傳承：九尾狐 instance 轉銘紋【"+(om?ELEMENTS[om.elem].name+"・"+MOTIF_FORMS[om.form]:"—")+"】（行＝本體行・型＝六軸派生）・instance 消失但本體入譜（請返得返）");
    const eHL=fusionEdgesOf("huanglong"), eJW=fusionEdgesOf("jiuwei");
    ok("fusion.edges", eHL>=1 && eJW>=2 && fusionEdgesOf("huanglong")===eHL, "合靈邊數（新怪價值公式）：黃龍 "+eHL+" 邊（特殊合靈結果邊）・九尾狐 "+eJW+" 邊（材料路線＋結果路線）— 圖鑑怪卡／合靈譜逐隻印同一公式現計值");
    let knownPair=null, tgtX=null;
    { const mb=materialBodies(); outer: for(let i=0;i<mb.length;i++) for(let j=i;j<mb.length;j++){ const p3=fusePreview(mb[i],mb[j]); if(p3){ knownPair=[mb[i],mb[j]]; tgtX=p3.result; break outer; } } }
    const rvX=reverseFusion(tgtX); const rvHL=reverseFusion("huanglong");
    ok("fusion.reverse", !!knownPair && rvX.pairs.some(pr=>(pr[0]===knownPair[0]&&pr[1]===knownPair[1])||(pr[0]===knownPair[1]&&pr[1]===knownPair[0])) && rvX.pairs.every(pr=>fusePreview(pr[0],pr[1]).result===tgtX) && rvHL.special===true && rvHL.mats.length===4 && huntLineOf("huanglong").indexOf("特殊合靈")>=0, "反查正確：目標 "+MONSTER_CORE[tgtX].name+" 嘅 "+rvX.pairs.length+" 條路線逐條用 fusePreview 複驗全部命中・含已知材料對（"+MONSTER_CORE[knownPair[0]].name+"＋"+MONSTER_CORE[knownPair[1]].name+"）；黃龍反查 = 特殊合靈四聖名單・獵線印「"+huntLineOf("huanglong")+"」");
    let panelOk6=false; try{ const ph6=fusionPanelHtml(); panelOk6 = ph6.indexOf(fusNameOf("huanglong"))>=0 && ph6.indexOf(fusionPanelStr("forward"))>=0 && ph6.indexOf(fusionPanelStr("reverse"))>=0 && ph6.indexOf(fusionPanelStr("mountain"))>=0 && ph6.indexOf(fusNameOf(tgtX))>=0 && ph6.indexOf(String(fusionEdgesOf("huanglong")))>=0; }catch(e6){ panelOk6=false; }
    ok("fusion.codex", panelOk6 && rvHL.special===true && rvHL.mats.length===4 && rvX.pairs.length>0 && !!knownPair, "fusion.codex 總閘（報告 §1 命名斷言）：合靈譜面真渲染 — 正查段／反查段／名山段齊，名山印 "+fusNameOf("huanglong")+"＋邊數 "+fusionEdgesOf("huanglong")+"；正查（揀兩隻）同反查（揀目標 "+MONSTER_CORE[tgtX].name+"・"+rvX.pairs.length+" 條路線）讀同一份 fusePreview／reverseFusion 數據，黃龍反查 = 特殊合靈四聖");
    SAVE=fakeSave(s=>{ s.bank=0; s.petCult={ tamamo:blankCult("玉藻前"), hundun:blankCult("渾沌") }; s.fusion={reg:{},stock:{},grid:{},motifs:[],acc:{},macc:{}}; });
    const pvR=fusePreview("tamamo","hundun"); const rep6=fusionReadyReport();
    ok("fusion.ring", !!pvR && rep6.pairs.some(p=>((p.a==="tamamo"&&p.b==="hundun")||(p.a==="hundun"&&p.b==="tamamo"))&&p.result===pvR.result) && rep6.specialMissing.length===4 && rep6.specialMissing.every(m=>typeof m.hunt==="string"&&m.hunt.length>0), "環咬合：手持玉藻前＋渾沌 instance → 就緒報告出佢哋嗰對（結果 "+(pvR?MONSTER_CORE[pvR.result].name:"—")+"・同 fusePreview 一致）；四聖全欠 → specialMissing 逐隻帶獵線（去邊度獵）— 歸來結算／營地印嘅就係呢份報告");
    const shopTxt=JSON.stringify(typeof SHOP_ITEMS!=="undefined"? SHOP_ITEMS : [])+JSON.stringify(typeof GEAR_CATALOG!=="undefined"? GEAR_CATALOG : []);
    ok("fusion.nosell", typeof window["sell"+"FusionResult"]==="undefined" && !fusionBodies().some(b=>shopTxt.indexOf('"'+b+'"')>=0), "禁售令：冇 sellFusionResult 呢類函數・商店／裝備目錄零合靈本體上架 — 合靈結果只有獵＋合＋請返，永不賣錢（兩路分途）");
  }catch(err){ ok("fusion.error", false, String(err&&err.message||err)); }
  try{ /* PERF 視口剔除真值表：enemyInView 純函數實驅（鏡頭 1000,1000・視口 800×600・M=170 → x∈[830,1970]・y∈[830,1770]） */
    const cullT=[[1400,1300],[3000,1000],[1000,3000],[840,1000],[820,1000]].map(pt=>enemyInView({x:pt[0],y:pt[1]},1000,1000,800,600));
    ok("perf.cull", cullT.join(",")==="true,false,false,true,false", "視口剔除真值表（鏡頭 1000,1000・視口 800×600・M=170）：(1400,1300)="+cullT[0]+"・(3000,1000)="+cullT[1]+"・(1000,3000)="+cullT[2]+"・(840,1000)="+cullT[3]+"・(820,1000)="+cullT[4]+"（預期 true,false,false,true,false — 830 邊界內外各一格驗邊）");
  }catch(err){ ok("perf.cull", false, String(err&&err.message||err)); }
  /* ================= NH-FTUE-FIX 新斷言組（修1 toast／修2 公告／FTUE／追加1 XP／追加2 draft／追加3 凍結／打擊字／glyph） ================= */
  try{ /* 修2：中央公告序列化 — 同一時間 ≤1、按序推進、最短顯示時間、隊列上限、prio 插隊唔打斷 */
    announceReset(); sfxReset();
    announceEvent("A公告", "a"); announceEvent("B公告", "b"); announceEvent("C公告", "c");
    const d0=announceDebug(), vis1=announceVisible();
    announceTick(ANNOUNCE.minShow-0.1); const stillA=announceDebug().current==="A公告";
    announceTick(ANNOUNCE.hold); const nowB=announceDebug().current==="B公告";
    announceTick(ANNOUNCE.hold); const nowC=announceDebug().current==="C公告";
    announceTick(ANNOUNCE.hold); const doneNone=announceVisible()===0 && !$("eventToast").classList.contains("on");
    ok("announce.serial", vis1===1 && d0.current==="A公告" && d0.queue.join(",")==="B公告,C公告" && stillA && nowB && nowC && doneNone, "中央公告隊列：連觸 3 條 → 可見恒等 1・現行 A・排隊 B,C 按序；tick "+(ANNOUNCE.minShow-0.1)+"s（未夠最短 "+ANNOUNCE.minShow+"s）仍係 A；滿 "+ANNOUNCE.hold+"s 先換 B、再 C、最後熄（#eventToast 冇 .on）");
    announceReset();
    announceEvent("A", ""); announceEvent("B", ""); announceEvent("C", ""); announceEvent("D", ""); announceEvent("E", "");
    const dq=announceDebug();
    const overflowOk = dq.current==="A" && dq.queue.length===ANNOUNCE.maxQueue && dq.queue.join(",")==="C,D,E";
    announceEvent("P", "", {prio:true});
    const prioHead = announceDebug().queue[0]==="P";
    announceTick(ANNOUNCE.hold); const pNow = announceDebug().current==="P";
    ok("announce.queue", overflowOk && prioHead && pNow, "隊列上限 "+ANNOUNCE.maxQueue+"：連入 5 條 → 現行 A＋排隊 "+dq.queue.join(",")+"（最舊非現行 B 被丟，冇無限積壓）；prio P 插隊首位但唔打斷現行 A — A 滿時先換 P（政策：等，唔即換）");
    announceReset();
  }catch(err){ ok("announce.serial", false, String(err&&err.message||err)); }
  try{ /* 修1：舊裝回收 toast 只喺真回收先出，件數 = 回收邏輯真值 */
    const gt=$("gearToast"); if(gt){ gt.style.display="none"; gt.dataset.recycled=""; }
    SAVE=fakeSave(); G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const freshHidden = !gt || gt.style.display!=="block";
    SAVE=fakeSave(s=>{ s.settings=Object.assign({}, s.settings, { gearMode:"auto" }); });
    G=fakeG(g=>{ g.weapons=[{key:"jadeshot", lv:1, tier:1, cd:0, stars:0, god:null}]; g.jade=0; g.mode="play"; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; g.gearRecycled=0; });
    let upKey=null, upScore=-1, dnKey=null, dnScore=1e9;
    for(const k in WEAPONS){ if(k.indexOf("evo_")===0||k.indexOf("fw_")===0) continue; const s3=scoreOf(k,1,3,null); if(s3>upScore){ upScore=s3; upKey=k; } const s0=scoreOf(k,1,0,null); if(s0<dnScore){ dnScore=s0; dnKey=k; } }
    handleLootInstance({key:upKey, lv:1, tier:1, cd:0, stars:3, god:null});
    const equipHidden = gt.style.display!=="block" && (G.gearRecycled||0)===0;
    G.weapons=G.weapons.filter(w=>w.key!=="jadeshot");
    handleLootInstance({key:dnKey, lv:1, tier:1, cd:0, stars:0, god:null});
    handleLootInstance({key:dnKey, lv:1, tier:1, cd:0, stars:0, god:null});
    const recOk = (G.gearRecycled||0)===2 && gt.style.display==="block" && gt.dataset.recycled==="2" && gt.textContent.indexOf("本局回收 2 件")>=0;
    SAVE=fakeSave(s=>{ s.settings=Object.assign({}, s.settings, { gearMode:"keep" }); });
    if(gt) gt.style.display="none";
    G=fakeG(g=>{ g.weapons=[{key:upKey, lv:1, tier:1, cd:0, stars:3, god:null}]; g.jade=0; g.mode="play"; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; g.gearRecycled=0; });
    handleLootInstance({key:dnKey, lv:1, tier:1, cd:0, stars:0, god:null});
    const storeOk = G.runFinds.length===1 && gt.style.display!=="block" && (G.gearRecycled||0)===0;
    ok("toast.recycle", freshHidden && equipHidden && recOk && storeOk, "回收 toast 門檻：fresh save 開局 → toast 唔出 ✓；著裝（冇回收）→ 唔出 ✓；真回收 2 件 → toast 出＋印「本局回收 2 件」＝真值（dataset.recycled="+(gt?gt.dataset.recycled:"?")+"・G.gearRecycled=2）；keep 模式入庫 1 件 → 件照入庫、toast 唔出 ✓");
    if(gt) gt.style.display="none";
  }catch(err){ ok("toast.recycle", false, String(err&&err.message||err)); }
  try{ /* FTUE 六步教學 */
    const realTUTLIVE=TUT_LIVE; TUT_LIVE=true; announceReset(); sfxReset();
    const n1=normalizeSave({ tut:{state:"skipped",step:4}, totals:{runs:3} });
    const n2=normalizeSave({ tut:{state:"active",step:2}, totals:{runs:0} });
    const normOk = n1.tut.state==="skipped" && n1.tut.step===4 && n2.tut.state==="active" && n2.tut.step===2;
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    const freshState = SAVE.tut.state==="active" && SAVE.tut.step===1;
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const pill1=$("tutPillText").textContent||"";
    const step1On = G.tut.activeStep===1 && $("tutBar").classList.contains("on") && pill1.indexOf(tutText(1,"t"))>=0;
    ok("tut.start", freshState && step1On && normOk, "FTUE 步1：fresh save（冇 tut 欄）→ normalize 補 active／步1 ✓・開局即出步1（activeStep=1・pill 在場印住步1標題）・⑦ normalizeSave 白名單：skipped/4 同 active/2 原樣保留 ✓");
    tutGo(); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — 完成判定只喺 DO 拍評估，司機一律先經 tutGo() 入 DO */
    tutTick(0.05); G.player.x+=130; tutTick(0.05);
    const advOk = SAVE.tut.step===2 && G.tut.activeStep===0;
    G.enemies=[fakeEnemy("xuangui", G.player.x+300, G.player.y, {})]; tutTick(0.1);
    const step2On = G.tut.activeStep===2;
    ok("tut.sequence", advOk && step2On, "逐步推進：郁動 "+130+"px 完成步1 → SAVE 步號 1→2、步2 未即出（等事件）；怪埋身 300px → 步2 先觸發（按序、唔跳步）");
    tutComplete(2); /* 舊 tut.soft 斷言成段刪除：調軟機制已被世界凍結取代（tut.freeze.* 組接手，同 time.ctrl 取代 condense.core 先例 — 機制被取代，唔係放寬門檻） */
    tutSkip();
    const skipState = SAVE.tut.state==="skipped" && !$("tutBar").classList.contains("on") && G.tut.activeStep===0;
    persistSave(); const reread=normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY)||"{}"));
    const skipPersist = reread.tut && reread.tut.state==="skipped";
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const noTeach = G.tut.activeStep===0 && !$("tutBar").classList.contains("on");
    ok("tut.skip", skipState && skipPersist && noTeach, "跳過教學：㩒掣 → 教學 UI 全消失・狀態 skipped 落 SAVE；persistSave 後重讀仍 skipped ✓；再開局零教學步（activeStep=0・pill 唔出）");
    SAVE=fakeSave(s=>{ s.tut={state:"active",step:5}; });
    G=newGame(); G.haunt=false; G.pendingLevels=1; G.mode="play";
    openDraft();
    const d5on = G.tut.activeStep===5 && $("tutBar").classList.contains("on");
    const db=(typeof draftBtns!=="undefined"?draftBtns:[]).filter(b=>b&&!b.disabled); if(db[0]) db[0].click();
    const d5done = SAVE.tut.step===6 && G.tut.activeStep===0;
    ok("tut.draft", d5on && d5done, "FTUE 步5：指針去到步5嗰陣開 draft → 步5 提示在場（pill 疊喺 draft 面之上）；㩒第一張卡 → 步5 完成、步號 →6");
    TUT_LIVE=realTUTLIVE; announceReset(); sfxReset();
  }catch(err){ ok("tut.start", false, String(err&&err.message||err)); }
  try{ /* ===== tut.freeze.*（Hector 2026-11-30 裁決：教學期間世界全凍結＋教學只准一個表面）=====
     取代舊 tut.soft（調軟已刪）：凍結係 state stack — 引導階段在場嗰陣 update() 只行 tutTick（兩拍制：tutFrozenMove 只喺 DO 拍呼叫，READ／WAIT 連玩家都凍 — tut.freeze.player 把關）。
     【2026-11-30 閘硬化】本組一律行真戰鬥場景：真武器（newGame 預設 jadeshot・range 460・自動開火）＋
     spawnEnemy 真怪（可擊殺・真 AI）＋真 tutStart/tutTick 路徑 — 舊版齋用冇擊殺路徑嘅 fakeEnemy，遮住咗
     「步1 完成嗰幀環境擊殺預先滿足步2」嗰隻真 bug，唔准再咁過骨。 */
    const realTUTF=TUT_LIVE; TUT_LIVE=true; announceReset(); sfxReset();
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    /* 真戰鬥場景：出生點貼身真怪（+30px・spawnEnemy 真路徑）＋真武器在手（射程蓋到貼身怪） */
    const ceF=spawnEnemy("xuangui", G.player.x+30, G.player.y, false);
    G.enemies=[ceF];
    const spawnDist=Math.hypot(ceF.x-G.player.x, ceF.y-G.player.y);
    const realScene = G.weapons.length>0 && (WEAPONS[G.weapons[0].key].range||0)>=spawnDist && ceF.hp>0 && ceF.spd>0 && spawnDist>=12 && spawnDist<=50;
    tutGo(); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — 步1 完成判定只喺 DO 拍評估，司機先經 tutGo() 入 DO（場景本體不變） */
    tutTick(0.05); G.player.x+=130; tutTick(0.05); /* 步1 完成 → 指針去步2（成段凍結：武器冇開過火、怪冇郁過） */
    tutTick(0.1); /* 貼身怪喺可教距離內 → 步2 經真 tutTick 觸發 */
    const step2Active = G.tut.activeStep===2 && tutFrozenNow()===true;
    /* ④ tut.bar.single：步 active 之後，可見教學表面數 ==1（bar 計 1；eventToast 唔准載住該步標題；announce 冇現行教學公告） */
    faceSync();
    const tbF=$("tutBar"), etF=$("eventToast");
    const barCounts = !!(tbF && tbF.classList.contains("on") && !tbF.classList.contains("face-hide"));
    const toastDup = !!(etF && etF.classList.contains("on") && (etF.textContent||"").indexOf(tutText(2,"t"))>=0);
    const annF=announceDebug();
    const annDup = !!((annF.current && annF.current.indexOf(tutText(2,"t"))>=0) || annF.queue.some(q=>q.indexOf(tutText(2,"t"))>=0));
    const surfaces = (barCounts?1:0) + (toastDup?1:0);
    ok("tut.bar.single", step2Active && surfaces===1 && !annDup, "教學單一表面：步2 active 後可見教學表面數 "+surfaces+"（tutBar=1・eventToast 載步標題="+toastDup+"・announce 現行／排隊含教學步="+annDup+"）— tutStart 已唔再經 announceEvent 出中央大卡，bar 係唯一出處");
    /* ⑤ tut.bar.slim：slim bar 高度 ≤44px＋CSS max-height 在場 */
    const slimH = tbF? tbF.offsetHeight : 999;
    const slimCss = tbF? (window.getComputedStyle(tbF).maxHeight==="44px") : false;
    ok("tut.bar.slim", barCounts && slimH<=44 && slimCss, "slim bar：步 active 嗰陣 tutBar.offsetHeight="+slimH+"（≤44）・computed max-height 44px 在場="+slimCss+"（貼頂單行短句＋跳過／詳情細 chip）");
    /* ① tut.freeze.world：真戰鬥場景＋步2 active（凍結），連行 120 幀 update — 敵座標／敵 HP（武器冇開火＝冇環境擊殺）／玩家 HP／波次鐘／敵數逐值不變 */
    const fz={ x:ceF.x, y:ceF.y, hp:G.player.hp, ehp:ceF.hp, t:G.time, we:G.waveElapsed, n:G.enemies.length };
    let hpMin=G.player.hp;
    for(let i=0;i<120;i++){ update(1/60); if(G.player.hp<hpMin) hpMin=G.player.hp; }
    const worldFrozen = tutFrozenNow()===true && ceF.x===fz.x && ceF.y===fz.y && ceF.hp===fz.ehp && G.player.hp===fz.hp && hpMin===fz.hp && G.time===fz.t && G.waveElapsed===fz.we && G.enemies.length===fz.n;
    ok("tut.freeze.world", realScene && step2Active && worldFrozen, "世界凍結（真戰鬥場景）：武器 "+G.weapons[0].key+"（range "+WEAPONS[G.weapons[0].key].range+"・自動開火）＋spawnEnemy 旋龜（hp "+fz.ehp+"・spd "+Math.round(ceF.spd)+"）喺出生點 +"+Math.round(spawnDist)+"px，步2 active＋update(1/60)×120 後 — 敵座標 ("+ceF.x+","+ceF.y+") 不變="+((ceF.x===fz.x&&ceF.y===fz.y))+"・敵 HP "+ceF.hp+" 不變（武器冇開火・零環境擊殺）・玩家 HP "+G.player.hp+"（全程最低 "+hpMin+"，零傷害）・G.time "+G.time+"／波次鐘 "+G.waveElapsed+" 唔推進・敵數 "+G.enemies.length+" 不變・tutFrozenNow()="+tutFrozenNow());
    /* ② tut.freeze.resume：跳過 → 解凍，真武器即刻開火（敵 HP 跌／死）＋敵郁返 — 證明場景真係 live 戰鬥，唔係假人場 */
    tutSkip();
    const frozenOff = tutFrozenNow()===false;
    let resFrames=0;
    while(resFrames<600 && !ceF.dead && ceF.hp>=fz.ehp && ceF.x===fz.x && ceF.y===fz.y){ update(1/60); resFrames++; }
    const resumed = ceF.dead || ceF.hp<fz.ehp || ceF.x!==fz.x || ceF.y!==fz.y;
    ok("tut.freeze.resume", frozenOff && resumed, "解凍續行：tutSkip() 後 tutFrozenNow()="+tutFrozenNow()+"・update 行 "+resFrames+" 幀內真武器開火／真怪郁動 — 旋龜 HP "+fz.ehp+" → "+Math.round(ceF.hp)+"（dead="+!!ceF.dead+"）・座標 ("+fz.x+","+fz.y+") → ("+Math.round(ceF.x)+","+Math.round(ceF.y)+")");
    /* ⑥ tut.freeze.gap：真戰鬥場景下完成步1 → 步間等待期（真怪喺可教距離外、下一步未觸發）— 世界照凍（舊 bug 就係呢段 live 俾怪打）；之後行近 → 步2 喺凍結下照觸發（可達，唔死鎖） */
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const ge=spawnEnemy("xuangui", G.player.x+700, G.player.y, false); /* 真怪・spd>0：live 嘅話 2 秒行 60px 埋身；喺 TUT.teachDist 外 → 步2 未觸發 */
    G.enemies=[ge];
    tutGo(); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — 步1 完成判定只喺 DO 拍評估，司機先經 tutGo() 入 DO；完成後入 WAIT 拍 */
    tutTick(0.05); G.player.x+=130; tutTick(0.05); /* 步1 完成 → 步間等待期開始 */
    const gapDist0=Math.hypot(ge.x-G.player.x, ge.y-G.player.y);
    const gapState = SAVE.tut.step===2 && G.tut.activeStep===0 && tutFrozenNow()===true && $("tutBar").classList.contains("on");
    const gz={ x:ge.x, y:ge.y, hp:G.player.hp, t:G.time, we:G.waveElapsed, n:G.enemies.length };
    const gpz={ x:G.player.x, y:G.player.y };
    let gHpConst=true, gPosConst=true;
    keys["d"]=true; /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — WAIT 拍注入移動輸入，凍結集擴至玩家座標：座標要逐幀不變 */
    for(let i=0;i<120;i++){ const hb=G.player.hp; update(1/60); if(G.player.hp!==hb) gHpConst=false; if(G.player.x!==gpz.x||G.player.y!==gpz.y) gPosConst=false; }
    keys["d"]=false;
    const gapFrozen = gapState && tutFrozenNow()===true && G.tut.activeStep===0 && ge.x===gz.x && ge.y===gz.y && G.player.hp===gz.hp && gHpConst && gPosConst && G.time===gz.t && G.waveElapsed===gz.we && G.enemies.length===gz.n;
    G.player.x+=100; tutTick(0.1); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — WAIT 期間玩家行唔到，改用直接設定玩家座標（測試佈置，唔係斷言放寬）入可教距離 → 步2 觸發（斷言本體不變） */
    const gapTrig = G.tut.activeStep===2;
    ok("tut.freeze.gap", gapFrozen && gapTrig, "步間等待凍結：步1 完成後 activeStep=0・指針=2・tutFrozenNow()="+tutFrozenNow()+"（bar 在場顯示等待字樣）＋真怪喺 "+Math.round(gapDist0)+"px 外（可教距離 "+TUT.teachDist+" 外・下一步未觸發），update(1/60)×120 — 敵座標 ("+ge.x+","+ge.y+") 不變="+((ge.x===gz.x&&ge.y===gz.y))+"・玩家 HP 逐幀不變="+gHpConst+"（終值 "+G.player.hp+"）・G.time／波次鐘 "+G.time+"/"+G.waveElapsed+" 唔推進・敵數 "+G.enemies.length+" 不變・玩家座標逐幀不變="+gPosConst+"（WAIT 拍注入移動輸入 — spec 變更：Hector 2026-11-30 21:00 兩拍制，凍結集擴至玩家座標）；其後直接設定玩家座標入可教距離 → 步2 喺凍結下照觸發="+gapTrig+"（等待期凍結唔死鎖）");
    /* ⑦ tut.freeze.step2window：真戰鬥場景（貼身可擊殺真怪＋真武器）＋環境預先擊殺（G.kills 預設 3 — 模擬步1 完成嗰幀／之前嘅環境擊殺，舊判定 kills>=1 會即刻完成步2）— 步2 由 tutStart 到完成嘅步內時長 ≥ TUT.step2WindowMin（跟 6 秒計時路徑，容差印明），且基線快照 = 3（嗰啲擊殺入咗基線、永唔計入步2） */
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const we2=spawnEnemy("xuangui", G.player.x+30, G.player.y, false);
    G.enemies=[we2];
    const winDist=Math.hypot(we2.x-G.player.x, we2.y-G.player.y);
    G.kills=3; /* 環境預先滿足：開步2 之前全域擊殺已經 3（≥1） */
    tutGo(); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — 步1 完成判定只喺 DO 拍評估，司機先經 tutGo() 入 DO */
    tutTick(0.05); G.player.x+=130; tutTick(0.05); /* 步1 完成 */
    tutTick(0.1); /* 步2 觸發 → tutStart(2) 快照基線（入 READ 拍） */
    tutGo(); /* spec 變更：Hector 2026-11-30 21:00 兩拍制 — 司機改經 tutGo() 入 DO 先量步內時長（stepT 改計 DO 時間；斷言 ≥ TUT.step2WindowMin 本體不變） */
    const baseKills = (G.tut.base&&typeof G.tut.base.kills==="number")? G.tut.base.kills : -1;
    const startedOk = G.tut.activeStep===2 && baseKills===3;
    let wFrames=0; const wMax=60*20;
    while(SAVE.tut.step===2 && wFrames<wMax){ update(1/60); wFrames++; }
    const winSecs=wFrames/60;
    const windowOk = startedOk && SAVE.tut.step===3 && winSecs>=TUT.step2WindowMin && G.kills===3;
    ok("tut.freeze.step2window", windowOk, "步2 教學窗唔俾環境預先滿足：真場景（貼身 "+Math.round(winDist)+"px 可擊殺真怪＋真武器 live）＋開步前 G.kills=3，tutStart(2) 基線快照 base.kills="+baseKills+"（環境擊殺入基線）→ 步2 步內時長 "+winSecs.toFixed(2)+"s ≥ TUT.step2WindowMin "+TUT.step2WindowMin+"s（計時路徑 TUT.step2Secs="+TUT.step2Secs+"s）・完成嗰刻 G.kills 仍 = "+G.kills+"（步內擊殺 0 — 凍結中武器冇開火，完成嚟自步內計時，唔係舊嗰 3 殺）・指針 →"+SAVE.tut.step);
    /* ⑧ tut.freeze.audit：六步完成條件審查表（證據字串）＋基線快照形狀實測（tutStart 已寫入全部計數器基線） */
    const baseShape = !!G.tut.base && ["kills","moveDist","moveT","mikiri","tele","tcPress","picks","campActs"].every(k=>typeof G.tut.base[k]==="number");
    ok("tut.freeze.audit", baseShape, "六步審查表（原完成條件 → 有冇預先滿足 → 改法；基線快照形狀實測齊="+baseShape+"）：步1 移動 — 原＝moveDist/moveT 累計判定（只喺步1 active 期間累加，冇跨步預滿足，唯起點冇快照）→ 基線＝開步嗰刻累計移動距離／時間＋起點座標，完成＝步內位移 ≥"+TUT.moveDist+"px 或步內郁動 ≥"+TUT.moveTime+"s（門檻語義不變）。步2 攻擊走位 — 原＝全域 kills>=1【有預先滿足・今次主犯：步1 完成嗰幀自動武器擊殺貼身怪即滿足，步2 閃完成】→ 基線＝開步嗰刻 G.kills，完成＝步內擊殺 ≥1 或步內計時 ≥"+TUT.step2Secs+"s（兩路徑保留）。步3 一閃 — 原＝全域 telegraph 累計 ≥2＋一閃 handler 直呼完成【telegraph 計數有跨步預滿足風險】→ 基線＝開步嗰刻一閃成功總數＋telegraph 已出現數，完成＝步內一閃 ≥1／步內 telegraph ≥2 未成功／凍結觀察 "+TUT.step3Secs+"s（現行三路徑保留，全改步內增量）。步4 凝速 — 原＝兩掣 handler 直呼完成（事件型：㩒掣只喺步 active 嗰陣生效，冇累計預滿足）→ 兩掣入 G.tcPress 計數＋基線增量，完成＝步內㩒過任何一掣；冇㩒局尾當已展示（showEnd 判定唔受基線影響）。步5 draft 揀牌 — 原＝揀牌 handler 直呼（審查確認：揀牌事件只會喺 draft 開面之後發生，冇跨面預滿足）→ 基線＝開面嗰刻已揀牌數＋增量核對，完成＝步內揀一張。步6 營地 — 原＝campChanged／離營事件直呼（審查確認：事件型，冇預滿足）→ 基線＝入營嗰刻升級面開啟數＋campChanged 增量核對，完成＝步內開過升級面或離開營地。凍結單一出處＝tutFrozenNow()（引導階段 tutGuidedPhase 指針 1–4＋mode play＋TUT_LIVE，含步間等待）；步3 凍結可達＝tutTick 等待期評估最近敵 < TUT.teachDist "+TUT.teachDist+"px 即 tutStart(3)＋tutForceTelegraph 起 telegraph 做觀察對象；步4 凍結可達＝玉 ≥ 凝成本即觸發＋真時間後備 TUT.step4WaitMax "+TUT.step4WaitMax+"s。");
    /* ③ tut.freeze.step3：凍結中 telegraph 睇夠 TUT.step3Secs 秒 → 步3 完成（唔加會死鎖）
       spec 變更：Hector 2026-11-30 21:00 兩拍制 — 司機改行真路徑：等待期 tutTick 觸發 tutStart(3)（READ 拍＋喺最近敵起 telegraph），再經 tutGo() 入 DO 先計觀察時間（stepT 只計 DO）；斷言本體不變 */
    SAVE=fakeSave(s=>{ s.tut={state:"active",step:3}; });
    G=newGame(); G.haunt=false; G.started=true; G.mode="play";
    const e3=spawnEnemy("xuangui", G.player.x+200, G.player.y, false); G.enemies=[e3];
    tutTick(0.1); /* 等待期評估：最近敵入可教距離 → tutStart(3)＋tutForceTelegraph（READ 拍已經睇到蓄勢畫面） */
    const read3 = G.tut.activeStep===3 && G.tut.beat==="read";
    tutGo(); /* 入 DO 拍：凍結觀察計時開始 */
    const fr3 = tutFrozenNow()===true;
    for(let i=0;i<Math.ceil(TUT.step3Secs*60)+30;i++) update(1/60);
    const step3Done = SAVE.tut.step===4 && G.tut.activeStep===0;
    ok("tut.freeze.step3", fr3 && read3 && step3Done, "步3 凍結完成路徑：tutStart(3) 入 READ 拍="+read3+"（telegraph 已起）・tutGo() 入 DO＋凍結在場，update 行滿 "+TUT.step3Secs+" 秒（TUT.step3Secs・只計 DO 時間）→ 步3 自動完成（SAVE 步號 →"+SAVE.tut.step+"・activeStep="+G.tut.activeStep+"）— 凍住嘅 telegraph 本身就係教學畫面，唔會死鎖");
    /* ⑨ tut.freeze.player（新增・spec 變更：Hector 2026-11-30 21:00 兩拍制）：真路徑場景（唔准自比）— 步1 READ 拍駁 update 凍結分支多幀＋注入移動輸入（inputVec 有向量）→ 玩家座標逐幀不變・tutPlayerFrozenNow()=true；行 tutGo() 入 DO → 同一輸入 → 座標有變；另一場 READ 期間 tutSkip() → skipped＋解凍＋beat="" */
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const readP = G.tut.activeStep===1 && G.tut.beat==="read" && tutPlayerFrozenNow()===true && tutFrozenNow()===true;
    const pp0={ x:G.player.x, y:G.player.y };
    keys["d"]=true; keys["w"]=true; /* 注入移動輸入：inputVec 有向量（→＋↑） */
    let pFrozen=true;
    for(let i=0;i<60;i++){ update(1/60); if(G.player.x!==pp0.x||G.player.y!==pp0.y) pFrozen=false; }
    const goP = tutGo()===true && G.tut.beat==="do" && G.tut.stepT===0 && tutPlayerFrozenNow()===false;
    let pMoved=false;
    for(let i=0;i<60;i++){ update(1/60); if(G.player.x!==pp0.x||G.player.y!==pp0.y) pMoved=true; }
    keys["d"]=false; keys["w"]=false;
    SAVE=fakeSave(s=>{ delete s.tut; s.totals.runs=0; s.nightsCleared=0; }); SAVE=normalizeSave(SAVE);
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const readP2 = G.tut.activeStep===1 && G.tut.beat==="read";
    tutSkip();
    const skipP = SAVE.tut.state==="skipped" && tutFrozenNow()===false && G.tut.beat==="";
    ok("tut.freeze.player", readP && pFrozen && goP && pMoved && readP2 && skipP, "玩家凍結（兩拍制・真路徑）：步1 READ 拍（activeStep=1・beat=read・tutPlayerFrozenNow()=true・開場實測="+readP+"）駁 update 凍結分支×60 幀＋注入移動輸入（keys d/w・inputVec 有向量）→ 玩家座標逐幀不變="+pFrozen+"；tutGo() → beat=do・stepT=0・tutPlayerFrozenNow()=false（="+goP+"）→ 同一輸入×60 幀 → 座標有變="+pMoved+"；另一場 READ 期間 tutSkip() → SAVE.tut.state="+SAVE.tut.state+"・tutFrozenNow()=false・beat=\"\"（="+skipP+"）");
    TUT_LIVE=realTUTF; announceReset(); sfxReset();
  }catch(err){ ok("tut.freeze.error", false, String(err&&err.message||err)); }
  try{ /* NH-GLYPH-LIT：識字率 — fresh 渲染／落旗＋持久／已識跳段／圖鑑對數（唔准自比：兩邊讀同一來源對數） */
    const realTUTL=TUT_LIVE; TUT_LIVE=true;
    SAVE=fakeSave(s=>{ s.literacy={}; s.tut={state:"done",step:6}; });
    renderCodex();
    const lpF=$("literacyPanel");
    const freshOk = literacyCount()===0 && glyphTotal()===glyphDict().length && glyphTotal()>0 && !!lpF && lpF.querySelectorAll(".lit-cell.known").length===0 && lpF.querySelectorAll(".lit-cell.unknown").length===glyphTotal() && lpF.textContent.indexOf("/ "+glyphTotal())>=0;
    ok("lit.fresh", freshOk, "fresh save：識字數 0・圖鑑識字進度面照常渲染唔出錯（未識格 "+glyphTotal()+" 全部問號・零已識格）・總數 "+glyphTotal()+" = glyphDict() 對照表長度（ELEMENTS＋FUSION_ELEMENTS＋FORM_GLYPHS 合併・讀同一常數冇寫死）");
    SAVE=fakeSave(s=>{ s.literacy={}; s.tut={state:"active",step:5}; });
    G=newGame(); G.haunt=false; G.pendingLevels=1; G.mode="play";
    const poolL=draftPool(); const wItemL=poolL.find(i=>i.key==="jadeshot")||poolL.find(i=>WEAPONS[i.key]);
    G.draftOffered=[wItemL];
    const wantIds=draftOfferGlyphIds(G.draftOffered);
    openDraft();
    const segBefore=glyphTeachSegment(wantIds);
    const dbL=(typeof draftBtns!=="undefined"?draftBtns:[]).filter(b=>b&&!b.disabled); if(dbL[0]) dbL[0].click();
    const taughtOk = wantIds.length>0 && segBefore.show && wantIds.every(id=>SAVE.literacy[id]===true) && SAVE.tut.step===6;
    persistSave(); const rrL=normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY)||"{}"));
    const persistOk = wantIds.every(id=>rrL.literacy && rrL.literacy[id]===true);
    ok("lit.teach", taughtOk && persistOk, "證據字串：存檔 key = SAVE.literacy・形狀 = { glyphId: true }（glyphId 用 ELEMENTS／FUSION_ELEMENTS／FORM_GLYPHS 既有 id，冇另起 id 系統）；落旗步 = FTUE 步5（draft 揀牌完成）＋首次 draft 教學段（draftTeach）— 今次驅動步5 完成 → 落旗 ["+wantIds.join("・")+"]（offered 卡嘅元素 id＋形態 id）・persistSave 後重讀仍在・normalizeSave 白名單唔洗走 ✓");
    SAVE=normalizeSave(JSON.parse(localStorage.getItem(SAVE_KEY)||"{}"));
    const segAfter=glyphTeachSegment(wantIds);
    const otherId=glyphDict().map(d=>d.id).find(id=>wantIds.indexOf(id)<0);
    const segOther=glyphTeachSegment([otherId]);
    const skipOk = !segAfter.show && segAfter.fresh.length===0 && segOther.show && segOther.fresh.length===1 && segOther.fresh[0]===otherId && wantIds.every(id=>glyphTaught(id));
    ok("lit.skip", skipOk, "reload 後再觸發同一批 glyph 嘅教學段 → glyphTeachSegment 回 show=false／fresh 空（成段跳過＝當已展示，唔卡步完成判定）；未教 glyph（"+otherId+"）嘅段照常出（fresh 只含未識嗰個）— 已識唔重教、未識照教");
    renderCodex();
    const lpC=$("literacyPanel");
    const shownKnown=lpC?lpC.querySelectorAll(".lit-cell.known").length:-1;
    const countOk = shownKnown===literacyCount() && literacyCount()===Object.keys(SAVE.literacy||{}).length && glyphTotal()===glyphDict().length && !!lpC && lpC.textContent.indexOf("/ "+glyphTotal())>=0;
    ok("lit.codex", countOk, "圖鑑識字面對數：已識格 "+shownKnown+" = literacyCount() "+literacyCount()+" = SAVE.literacy 集合大小（兩邊讀同一來源）；總數 "+glyphTotal()+" = 對照表長度；已識格用 glyph 本身列（唔用文字名）、未識格問號灰階（唔劇透含義）・四語標籤 lit_title／lit_known 齊");
    TUT_LIVE=realTUTL;
  }catch(err){ ok("lit.teach", false, String(err&&err.message||err)); }
  /* ================= NH-P0-FIX 新斷言組 p0.*（真機三症狀：面疊面／巢穴唔出怪／全凍結 — 拆單一閘 G.mode＋面集合，唔逐個症狀補鑊） ================= */
  try{ /* p0.lair：UI 閘（mode=draft）＋守巢者被抽走（spawn 被吞嗰形）→ 入圈一 tick 原子補 spawn＋wake（用真機症狀本尊雷澤／雷神） */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    const lairP=G.lairs.find(l=>l.id==="leize"); /* 雷澤（雷神 leishen）— 第 5 波蘇醒巢；巢心距營火 82 < CAMP_SAFE_R，入圈要喺圈東側（離營火 >140）先計邊緣觸發 */
    G.wave=5; /*  fixture：去到蘇醒波數（第 1 波嗰陣封印中，見 sealed.hit） */
    G.enemies=G.enemies.filter(e=>e.lairId!=="leize"); lairP.woken=false; lairP.warnAt=null; lairP.wasIn=false; /* 模擬 spawn 被吞：lair.alive=true 但成場冇守巢者 */
    G.mode="draft"; /* UI pause 閘在場：舊版 wake 只喺 update 內、mode=play 先行 → 永不觸發 */
    G.player.hp=1000000; G.player.x=lairP.x+100; G.player.y=lairP.y; /* 圈東側入圈（距巢心 100 < R・距營火 181 > CAMP_SAFE_R） */
    faceSync(); tickLairTriggers(); faceWatchdogTick(0.016); /* 照 loop() 每幀嗰組派發原位直行（faceSync→tickLairTriggers→watchdog）— 證明真 loop 入面、mode 唔係 play 都照落地 */
    const bossP=G.enemies.find(e=>!e.dead&&e.lairId==="leize");
    const warnedP = !!bossP && !!lairP.warnAt && !lairP.woken; /* 補 spawn＋預警同 tick 落地 */
    G.time += LAIR_WARN_S+0.1; tickLairTriggers(); /* 預警期滿 → wake 完成（G.time 人手推 — draft 凍結中世界唔行） */
    ok("p0.lair", !!bossP && warnedP && lairP.woken===true && bossP.woken===true, "NH-P0-FIX p0.lair：fresh 開局（wave 推到 5 解封雷澤）→ 守巢者預先抽走＋mode=draft → 玩家入圈東側、照 loop 每幀派發：守巢者補 spawn 入 G.enemies ✓・預警 warnAt 同 tick 落地 ✓・期滿 lair.woken ✓・boss.woken ✓（冇經任何 UI 狀態旗；loop 呼叫點喺 loop() 主體、mode 派發之前）");
    G.mode="play";
  }catch(err){ ok("p0.lair", false, String(err&&err.message||err)); }
  try{ /* sealed.hit：波次封印中嘅巢 boss — 打唔入、打唔醒 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="leize"); /* 第 5 波先蘇醒：第 1 波封印中（正常流程唔出 boss，人手現身嚟試打） */
    const be=spawnLairBoss(lair); const hp0=be?be.hp:0; lastBossBlock=null;
    damageEnemy(be, 500, false, "jadeshot");
    ok("sealed.hit", !!be && be.hp===hp0 && !lair.woken && !lair.warnAt && lastBossBlock && lastBossBlock.reason==="sealed", "封印巢（雷澤・第 "+LAIR_WAVE.leize+" 波蘇醒）第 1 波受擊 → HP 不變（"+hp0+"）・冇 wake・冇預警・lastBossBlock.reason=sealed");
  }catch(err){ ok("sealed.hit", false, String(err&&err.message||err)); }
  try{ /* dormant.hit：已啟用未 wake boss — 打唔入，但第一擊驚動入預警；預警取消返瞓、零 status 殘留 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.x=WORLD.w/2; G.player.y=WORLD.h/2; /* 玩家遠喺營火（圈外遠程試打） */
    const hp0=be?be.hp:0; lastBossBlock=null;
    damageEnemy(be, 500, false, "jadeshot");
    const hitOk = !!be && be.hp===hp0 && lastBossBlock && lastBossBlock.reason==="dormant" && !!lair.warnAt && !be.woken;
    if(be){ be.poisonT=3; be.burnT=2; } /* 預警期唔准留 status */
    tickLairTriggers(); /* 玩家喺圈外 → 預警取消 */
    ok("dormant.hit", hitOk && !lair.warnAt && !lair.woken && be.poisonT===0 && be.burnT===0, "沉睡守巢者（崑崙墟）受擊 → HP 不變・reason=dormant・預警啟動（warnAt 有值・未 wake）；玩家喺圈外 → 預警取消返瞓、burn/poison 殘留清零（burnT="+be.burnT+"・poisonT="+be.poisonT+"）");
  }catch(err){ ok("dormant.hit", false, String(err&&err.message||err)); }
  try{ /* arena.outside：wake 後玩家企戰鬥半徑外攻擊（含寵物代打）→ 零傷 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=lair.x; G.player.y=lair.y; tickLairTriggers(); G.time+=LAIR_WARN_S+0.1; tickLairTriggers(); /* 正規入圈 → 預警 → wake */
    const wokenOk = !!be && be.woken===true && lair.woken===true;
    G.player.x=lair.x+LAIR_LEASH_R+60; G.player.y=lair.y; /* 玩家本人企喺戰鬥半徑（"+LAIR_LEASH_R+"）外 */
    const hp0=be.hp; lastBossBlock=null;
    damageEnemy(be, 500, false, "jadeshot"); const r1=lastBossBlock&&lastBossBlock.reason;
    damageEnemy(be, 500, false, "pet"); const r2=lastBossBlock&&lastBossBlock.reason;
    ok("arena.outside", wokenOk && be.hp===hp0 && r1==="outofarena" && r2==="outofarena", "wake 後玩家企半徑外 → 武器傷 HP 不變・寵物代打一樣 HP 不變・兩次 lastBossBlock.reason=outofarena（玩家本人要入場，寵入圈唔計）");
  }catch(err){ ok("arena.outside", false, String(err&&err.message||err)); }
  try{ /* dot.cheese：上 DoT 後離場 → leash reset → 全滿＋status 清零＋DoT 唔再跳傷 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=lair.x; G.player.y=lair.y; tickLairTriggers(); G.time+=LAIR_WARN_S+0.1; tickLairTriggers();
    G.player.x=lair.x+50; G.player.y=lair.y;
    damageEnemy(be, 1000, false, "jadeshot"); const hurtOk = be.hp<be.maxHp;
    be.burnT=2.5; be.poisonT=2.5; /* 合法 engaged 期間上 DoT */
    G.player.x=lair.x+LAIR_LEASH_R+80; G.player.y=lair.y; /* 玩家離場 */
    be.x=lair.x+LAIR_LEASH_R+30; be.y=lair.y; /* boss 追出 leash */
    update(0.1); /* tickBossGate → leash reset */
    const resetOk = be.hp===be.maxHp && be.burnT===0 && be.poisonT===0 && !be.woken;
    const hp1=be.hp; damageEnemy(be, 50, false, "dot"); /* reset 後 DoT 路徑再試 → 照擋 */
    ok("dot.cheese", hurtOk && resetOk && be.hp===hp1, "上毒／燃後離場 → boss 追出 leash 即 reset：HP 全滿（"+be.hp+"/"+be.maxHp+"）・burn/poison 清零・返瞓；reset 後 DoT 跳傷再試 → HP 不變（冇得上毒行開毒死）");
  }catch(err){ ok("dot.cheese", false, String(err&&err.message||err)); }
  try{ /* kite.reset：反覆拉出 leash ×2 → 每次全滿 reset、零掉落零擊殺 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000;
    const kills0=G.kills, pk0=G.pickups.length, finds0=(G.runFinds||[]).length;
    let allFull=true, allSleep=true;
    for(let round=0; round<2; round++){
      G.player.x=lair.x; G.player.y=lair.y; tickLairTriggers(); G.time+=LAIR_WARN_S+0.1; tickLairTriggers(); /* 入圈 → 預警 → wake */
      G.player.x=lair.x+50; G.player.y=lair.y; damageEnemy(be, 1000, false, "jadeshot"); /* 圈內打傷 */
      be.x=lair.x+LAIR_LEASH_R+30; be.y=lair.y; G.player.x=lair.x+LAIR_LEASH_R+80; G.player.y=lair.y; update(0.1); /* 拉出 leash → reset */
      if(be.hp!==be.maxHp) allFull=false;
      if(be.woken) allSleep=false;
    }
    ok("kite.reset", allFull && allSleep && G.kills===kills0 && G.pickups.length===pk0 && (G.runFinds||[]).length===finds0, "拉仇恨出 leash ×2 → 每次 teleport 返巢全滿＋返瞓；擊殺數不變（"+G.kills+"）・場上掉落不變（"+G.pickups.length+"）・收穫不變（"+((G.runFinds||[]).length)+"）— reset 零獎勵");
  }catch(err){ ok("kite.reset", false, String(err&&err.message||err)); }
  try{ /* stuck.reset：boss 8 秒冇攻擊動作落喺玩家附近＋期間持續受傷 → teleport reset＋公告 */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=lair.x; G.player.y=lair.y; tickLairTriggers(); G.time+=LAIR_WARN_S+0.1; tickLairTriggers(); /* wake */
    G.player.x=lair.x+150; G.player.y=lair.y; /* 玩家喺戰鬥半徑內（錨距 150<192）但離 boss 300 — 模擬到唔到嘅 bug 位 */
    be.x=lair.x-150; be.y=lair.y; be.lastActNearT=G.time; be.engageT=G.time;
    damageEnemy(be, 500, false, "jadeshot"); const hurtOk = be.hp<be.maxHp; /* 合法距離照打得入 */
    G.time+=BOSS_STUCK_S+0.5;
    damageEnemy(be, 500, false, "jadeshot"); /* 8 秒後仍喺度受傷，boss 攻擊動作冇掂到玩家附近 */
    const stuck0=G.bossStuckResets||0;
    update(0.1); /* tickBossGate → 無敵位 reset */
    const ann = announceDebug(); const annOk = (ann.current||"")==="首領脫離戰鬥" || ann.queue.indexOf("首領脫離戰鬥")>=0;
    ok("stuck.reset", hurtOk && (G.bossStuckResets||0)===stuck0+1 && be.hp===be.maxHp && !be.woken && Math.hypot(be.x-lair.x,be.y-lair.y)<1 && annOk, "無敵位：boss "+BOSS_STUCK_S+" 秒冇攻擊動作近玩家＋期間受傷 → teleport 返巢全滿・返瞓・announce「首領脫離戰鬥」有出（queue/current）・stuckResets="+((G.bossStuckResets||0))+"");
  }catch(err){ ok("stuck.reset", false, String(err&&err.message||err)); }
  try{ /* fight.normal：圈內正常戰鬥 — 傷害全通、打得死、獎勵照計（回歸面） */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lair=G.lairs.find(l=>l.id==="kunlun"); const be=G.enemies.find(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=lair.x; G.player.y=lair.y; tickLairTriggers(); G.time+=LAIR_WARN_S+0.1; tickLairTriggers();
    G.player.x=lair.x+50; G.player.y=lair.y;
    const kills0=G.kills, ess0=(SAVE.lairMats&&SAVE.lairMats.essence)||0;
    let guard=0; while(!be.dead && guard<60){ damageEnemy(be, 20000, false, "jadeshot"); guard++; }
    ok("fight.normal", be.dead && G.kills===kills0+1 && lair.alive===false && ((SAVE.lairMats&&SAVE.lairMats.essence)||0)===ess0+1, "圈內正常戰鬥：傷害全通（"+guard+" 擊打死）・擊殺計數 +1・巢穴 alive→false（respawn 計時接手）・巢穴精華 +1（獎勵照計，冇俾閘誤傷）");
  }catch(err){ ok("fight.normal", false, String(err&&err.message||err)); }
  try{ /* p0.serial＋p0.toast＋p0.input：同一場景三段取樣 */
    const menuWasOnP = $("menuOverlay") && $("menuOverlay").classList.contains("on");
    SAVE=fakeSave(s=>{ s.tut={state:"active",step:1}; s.flags={}; s.firsts={}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    hideAll(); gearToastHide(); announceReset(); sfxReset(); /* 清走所有殘留面，取樣先純淨（gearToastHide 順手清埋上一場嘅復原 pending） */
    const faceCountP=()=>{ let n=0;
      if(document.querySelector(".overlay.on")) n++;
      const lc2=$("lootChoice"); if(lc2 && lc2.style.display==="block" && !lc2.classList.contains("face-hide")) n++;
      const gt2=$("gearToast"); if(gt2 && gt2.style.display==="block" && !gt2.classList.contains("face-hide")) n++;
      const tb2=$("tutBar"); if(tb2 && tb2.classList.contains("on") && !tb2.classList.contains("face-hide")) n++;
      const et2=$("eventToast"); if(et2 && et2.classList.contains("on") && !et2.classList.contains("face-hide")) n++;
      const bc2=$("bossCard"); if(bc2 && bc2.classList.contains("on") && !bc2.classList.contains("face-hide")) n++;
      return n; };
    const teachCountP=()=>{ let n=0; const tb2=$("tutBar"); if(tb2 && tb2.classList.contains("on") && !tb2.classList.contains("face-hide")) n++; const et2=$("eventToast"); if(et2 && et2.classList.contains("on") && !et2.classList.contains("face-hide")) n++; const gt2=$("gearToast"); if(gt2 && gt2.style.display==="block" && gt2.dataset.decision!=="1" && !gt2.classList.contains("face-hide")) n++; return n; };
    G.tut.activeStep=1; tutRefreshBar(); faceSync(); /* 教學 pending：步1 pill 在場 */
    const s0=faceCountP(), t0=teachCountP();
    G.pendingLoot={key:"sword",stars:0,god:null}; showLootChoice(); faceSync(); /* 教學期間觸發裝備決定 */
    const s1=faceCountP(), t1=teachCountP();
    const lcP=$("lootChoice"), btnP=$("lootEquipBtn"), rP=btnP.getBoundingClientRect();
    const hitP=document.elementFromPoint(rP.left+rP.width/2, rP.top+rP.height/2);
    const hitOk=!!hitP && (hitP===btnP || btnP.contains(hitP));
    ok("p0.serial", s1===1 && lcP.style.display==="block" && hitOk, "NH-P0-FIX p0.serial：教學 pending 期間觸發裝備決定 → faceSync 後可見面數 "+s1+"（只得 lootChoice 決定卡・tutBar 已 .face-hide 排隊）・elementFromPoint 命中決定掣 = "+(hitP?(hitP.id||hitP.tagName):"null")+"（㩒得到）");
    ok("p0.toast", s0<=1 && t0<=1 && t1===0, "NH-P0-FIX p0.toast：全程取樣 — 教學單獨在場：面數 "+s0+"・教學面 "+t0+"（≤1）；決定面在場：教學面 "+t1+"（=0，俾決定面壓住排隊，唔疊面）・任何一刻決定面 ≤1");
    resolveLootChoice("store"); /* 解決決定 → 即刻驗 DOM 收起＋搖桿位移 */
    const goneOk = lcP.style.display==="none" && lcP.style.pointerEvents==="none" && !G.pendingLoot;
    const x0=G.player.x, y0=G.player.y, joyBakP={on:joy.on, dx:joy.dx, dy:joy.dy};
    joy.on=true; joy.dx=1; joy.dy=0;
    for(let i=0;i<5;i++) update(1/60);
    joy.on=joyBakP.on; joy.dx=joyBakP.dx; joy.dy=joyBakP.dy;
    const movedP=Math.hypot(G.player.x-x0, G.player.y-y0);
    ok("p0.input", goneOk && movedP>1, "NH-P0-FIX p0.input：解決決定後 lootChoice 即刻 display:none＋pointer-events:none（雙保險・零殘影）・pendingLoot 清空 ✓；搖桿向右行 5 幀 → 玩家位移 "+movedP.toFixed(1)+"px（>1 = 輸入即刻生效，冇俾 stale 狀態食住）");
    if(menuWasOnP) $("menuOverlay").classList.add("on");
  }catch(err){ ok("p0.serial", false, String(err&&err.message||err)); }
  try{ /* p0.watchdog：人造冇可見面嘅 stale pending-pause → N 秒內自動解除＋落旗；正常 draft 唔誤觸發 */
    SAVE=fakeSave(s=>{ s.tut={state:"done",step:6}; s.flags={}; s.firsts={}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1);
    hideAll(); gearToastHide(); announceReset(); /* 清走所有可見面＋殘留決定 toast，保證 stuck 條件純淨 */
    const fired0=faceWatch.fired;
    G.mode="draft"; G.pendingLoot={key:"sword",stars:0,god:null}; /* 人造 stale：mode 停喺 draft 但冇 draft 面；pending 在但卡冇出 */
    for(let i=0;i<PENDING_WATCHDOG_S*2;i++) faceWatchdogTick(0.5);
    const firedOk = faceWatch.fired===fired0+1 && G.mode==="play" && faceWatch.lastReason.indexOf("draft")>=0;
    const cardBack = !G.pendingLoot || $("lootChoice").style.display==="block"; /* pending 或者清咗（自動分流）、或者以可見卡重新呈現 — 唔准隱形 */
    if(G.pendingLoot) resolveLootChoice("store"); gearToastHide(); /* 排走 watchdog 重新呈現嘅決定，先測正常 draft */
    G.pendingLevels=1; G.mode="play"; openDraft();
    const draftOn = G.mode==="draft" && $("draftOverlay").classList.contains("on");
    for(let i=0;i<PENDING_WATCHDOG_S*2;i++) faceWatchdogTick(0.5);
    const noFalse = faceWatch.fired===fired0+1 && G.mode==="draft";
    ok("p0.watchdog", firedOk && cardBack && draftOn && noFalse, "NH-P0-FIX p0.watchdog：人造 stale（mode=draft・冇可見面・隱形 pending）→ "+PENDING_WATCHDOG_S+" 秒內 watchdog 自動解除（fired "+fired0+"→"+faceWatch.fired+"・mode 還原 play・原因旗："+faceWatch.lastReason+"）・pending 重新可見="+cardBack+"；正常 draft 開面行滿 "+PENDING_WATCHDOG_S+" 秒 → 冇誤觸發（fired 不變・mode 仍 draft）");
    G.pendingLevels=0; G.mode="play"; hideAll();
  }catch(err){ ok("p0.watchdog", false, String(err&&err.message||err)); }
  try{ /* 追加1：XP 節奏 — seeded pilot 實測第一張 draft 遊戲時間 */
    const xpRR=Math.random, xpRI=runId, xpRW=W, xpRH=H, xpRG=GOV.tier, xpRT=tier;
    const xpPilot=(seed)=>{
      Math.random=mulberry(seed); runId=seed*7919; W=390; H=844; GOV.tier=0; tier=0;
      const realNow=performance.now.bind(performance); let vNow=1000000; performance.now=()=>vNow;
      const realDN=Date.now; Date.now=()=>999*FW_HUNT_MS;
      try{
        SAVE=fakeSave(); SAVE.tut={state:"done",step:6};
        G=newGame(); G.haunt=false; G.legacyPace=false; startWave(1);
        const dt=0.05; let sim=0, iter=0, firstDraft=-1, secondDraft=-1, draftsEarly=0, lastLevel=1;
        while(sim<75 && iter<30000){ iter++; vNow+=dt*1000;
          if(!G) break;
          if(G.mode==="play"){
            const p=G.player; let tx=null, ty=null, bd=1e9;
            for(const pk of G.pickups){ if(pk.heal||pk.lootKind) continue; const d=Math.hypot(pk.x-p.x,pk.y-p.y); if(d<bd){ bd=d; tx=pk.x; ty=pk.y; } }
            if(tx===null){ for(const e of G.enemies){ if(e.dead) continue; const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<bd){ bd=d; tx=e.x; ty=e.y; } } }
            keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
            if(tx!==null){ const dx=tx-p.x, dy=ty-p.y; if(dx>14) keys["d"]=true; else if(dx<-14) keys["a"]=true; if(dy>14) keys["s"]=true; else if(dy<-14) keys["w"]=true; }
            if(G.skills.burst.cd<=0){ let near=0; for(const e of G.enemies){ if(!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<130) near++; } if(near>=3) doBurst(); }
            if((G.healPacks||0)>0 && p.hp<p.maxHp*0.45) doHeal();
            update(dt); sim+=dt;
            if(G.player.level>lastLevel){ if(firstDraft<0) firstDraft=sim; else if(secondDraft<0) secondDraft=sim; if((G.wave||1)<=3) draftsEarly++; lastLevel=G.player.level; }
            if(G.mode==="over"||G.mode==="deathchoice") break;
          }
          else if(G.mode==="sweep"){ updateSweep(dt); sim+=dt; }
          else if(G.mode==="draft"){
            const pend=G.pendingLevels, btns=(typeof draftBtns!=="undefined"?draftBtns:[]).filter(x=>x&&!x.disabled);
            let progressed=false;
            for(const b of btns){ b.click(); if(!G || G.mode!=="draft" || G.pendingLevels<pend){ progressed=true; break; } }
            if(!progressed) break;
          }
          else if(G.mode==="shop"){ const nb=$("nextWaveBtn"); if(nb&&!nb.disabled) nb.click(); else break; }
          else break;
        }
        keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
        return { firstDraft:firstDraft, secondDraft:secondDraft, draftsEarly:draftsEarly };
      } finally { performance.now=realNow; Date.now=realDN; }
    };
    let xpOut=null;
    try{ xpOut=xpPilot(PILOT_SEEDS[0]); } finally { Math.random=xpRR; runId=xpRI; W=xpRW; H=xpRH; GOV.tier=xpRG; tier=xpRT; SAVE=realSAVE; persistSave(); }
    ok("xp.pace", !!xpOut && xpOut.firstDraft>=40 && xpOut.firstDraft<=70 && (xpOut.secondDraft<0 || xpOut.secondDraft-xpOut.firstDraft>=10) && xpOut.draftsEarly<=4, "XP 節奏（種子 pilot 實測）：第一張 draft 喺 "+(xpOut?xpOut.firstDraft.toFixed(1):"?")+"s（目標帶 40–70s・舊曲線約 15s）・第二張隔 "+(xpOut&&xpOut.secondDraft>=0?(xpOut.secondDraft-xpOut.firstDraft).toFixed(1):"—")+"s（≥10s，唔連爆）・首三波 draft 總數 "+(xpOut?xpOut.draftsEarly:"?")+" ≤ 波數+1=4（一波一張上下）・曲線：Lv.1→2 需求 "+xpNeedFor(1)+"（前置 "+xpFrontBonus(1)+"）");
  }catch(err){ ok("xp.pace", false, String(err&&err.message||err)); }
  try{ /* 追加3：凍結預算 — grant 壓力模型（窗口規則）＋實戰 pilot 量度（改前／改後） */
    const grantSim=(budget)=>{
      HITSTOP_BUDGET_CUR=budget;
      G=fakeG(g=>{ g.mode="play"; g.t=0; g.hitStop=0; g._hsWin=-1; g._hsSpent=0; g._hsGrantedTotal=0; g._hsSkipped=0; });
      let frozen=0, maxWin=0;
      for(let s=0;s<200;s++){ G.t+=0.05;
        grantHitStop(s%2?0.10:0.05); grantHitStop(0.05);
        maxWin=Math.max(maxWin, G._hsSpent||0);
        if(G.hitStop>0){ frozen+=0.05; G.hitStop=Math.max(0, G.hitStop-0.05); }
      }
      return { frozen:frozen, maxWin:maxWin, skipped:G._hsSkipped||0 };
    };
    const gB=grantSim(1e9), gA=grantSim(HITSTOP_BUDGET_PER_SEC);
    HITSTOP_BUDGET_CUR=HITSTOP_BUDGET_PER_SEC;
    ok("freeze.budget", gA.maxWin<=HITSTOP_BUDGET_PER_SEC+1e-9 && gA.frozen<gB.frozen && gA.skipped>0, "微 hitStop 預算：密戰 grant 壓力（每 0.05s 一下擊殺級 0.05／暴擊級 0.10 交替 ×10s）— 改前（無預算）凍結 "+gB.frozen.toFixed(2)+"s；改後每 1s 窗口微凍結峰值 "+gA.maxWin.toFixed(2)+"s ≤ 預算 "+HITSTOP_BUDGET_PER_SEC+"s・總凍結 "+gA.frozen.toFixed(2)+"s・超預算跳過 "+gA.skipped+" 下（跳過唔排隊）・事件級（>0.10／一閃／Boss）唔入預算");
    const fzRR=Math.random, fzRI=runId, fzRW=W, fzRH=H, fzRG=GOV.tier, fzRT=tier;
    const fzPilot=(seed, budget)=>{
      HITSTOP_BUDGET_CUR=budget;
      Math.random=mulberry(seed); runId=seed*7919; W=390; H=844; GOV.tier=0; tier=0;
      const realNow=performance.now.bind(performance); let vNow=1000000; performance.now=()=>vNow;
      const realDN=Date.now; Date.now=()=>999*FW_HUNT_MS;
      try{
        SAVE=fakeSave(); SAVE.tut={state:"done",step:6};
        G=newGame(); G.haunt=false; G.legacyPace=false; startWave(1);
        const dt=0.05; let sim=0, iter=0, frozen=0, slowmo=0;
        while(sim<60 && iter<24000){ iter++; vNow+=dt*1000;
          if(!G) break;
          if(G.mode==="play"){
            const p=G.player; let tx=null, ty=null, bd=1e9;
            for(const pk of G.pickups){ if(pk.heal||pk.lootKind) continue; const d=Math.hypot(pk.x-p.x,pk.y-p.y); if(d<bd){ bd=d; tx=pk.x; ty=pk.y; } }
            if(tx===null){ for(const e of G.enemies){ if(e.dead) continue; const d=Math.hypot(e.x-p.x,e.y-p.y); if(d<bd){ bd=d; tx=e.x; ty=e.y; } } }
            keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
            if(tx!==null){ const dx=tx-p.x, dy=ty-p.y; if(dx>14) keys["d"]=true; else if(dx<-14) keys["a"]=true; if(dy>14) keys["s"]=true; else if(dy<-14) keys["w"]=true; }
            if(G.skills.burst.cd<=0){ let near=0; for(const e of G.enemies){ if(!e.dead&&Math.hypot(e.x-p.x,e.y-p.y)<130) near++; } if(near>=3) doBurst(); }
            if((G.healPacks||0)>0 && p.hp<p.maxHp*0.45) doHeal();
            if(G.hitStop>0){ G.hitStop-=dt; frozen+=dt; }
            else { let sdt=dt; if((G.slowmoT||0)>0){ slowmo+=dt; G.slowmoT-=dt; sdt=dt*0.3; } update(sdt); }
            sim+=dt;
            if(G.mode==="over"||G.mode==="deathchoice") break;
          }
          else if(G.mode==="sweep"){ updateSweep(dt); sim+=dt; }
          else if(G.mode==="draft"){
            const pend=G.pendingLevels, btns=(typeof draftBtns!=="undefined"?draftBtns:[]).filter(x=>x&&!x.disabled);
            let progressed=false;
            for(const b of btns){ b.click(); if(!G || G.mode!=="draft" || G.pendingLevels<pend){ progressed=true; break; } }
            if(!progressed) break;
          }
          else if(G.mode==="shop"){ const nb=$("nextWaveBtn"); if(nb&&!nb.disabled) nb.click(); else break; }
          else break;
        }
        keys["w"]=keys["a"]=keys["s"]=keys["d"]=false;
        return { frozen:frozen, slowmo:slowmo, sim:sim };
      } finally { performance.now=realNow; Date.now=realDN; }
    };
    let fzB=null, fzA=null;
    try{ fzB=fzPilot(PILOT_SEEDS[0], 1e9); fzA=fzPilot(PILOT_SEEDS[0], HITSTOP_BUDGET_PER_SEC); }
    finally { Math.random=fzRR; runId=fzRI; W=fzRW; H=fzRH; GOV.tier=fzRG; tier=fzRT; HITSTOP_BUDGET_CUR=HITSTOP_BUDGET_PER_SEC; SAVE=realSAVE; persistSave(); }
    const perMin=(v, s)=> s>0 ? (v*60/s) : 0;
    ok("freeze.measure", !!fzB && !!fzA && fzA.frozen<=fzB.frozen+1.0, "慢鏡量度（種子 pilot 60s・loop 式時間消耗）：改前（無預算）凍結 "+perMin(fzB?fzB.frozen:0, fzB?fzB.sim:0).toFixed(1)+"s／分鐘＋慢鏡 "+perMin(fzB?fzB.slowmo:0, fzB?fzB.sim:0).toFixed(1)+"s／分鐘 ＝ 合計 "+perMin(fzB?fzB.frozen+fzB.slowmo:0, fzB?fzB.sim:0).toFixed(1)+"s／分鐘；改後（預算 "+HITSTOP_BUDGET_PER_SEC+"s/s）凍結 "+perMin(fzA?fzA.frozen:0, fzA?fzA.sim:0).toFixed(1)+"s／分鐘＋慢鏡 "+perMin(fzA?fzA.slowmo:0, fzA?fzA.sim:0).toFixed(1)+"s／分鐘 ＝ 合計 "+perMin(fzA?fzA.frozen+fzA.slowmo:0, fzA?fzA.sim:0).toFixed(1)+"s／分鐘（慢鏡嗰半由 EVENT_SLOW 管，預算唔郁佢）");
  }catch(err){ ok("freeze.measure", false, String(err&&err.message||err)); HITSTOP_BUDGET_CUR=HITSTOP_BUDGET_PER_SEC; }
  try{ /* 追加2＋表達階梯：draft 決策面 — 文字量／字款／卡結構／披露層／開面即時 */
    SAVE=fakeSave(); G=fakeG(g=>{ g.pendingLevels=1; g.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; g.runFinds=[]; g.jade=0; });
    G.timeScale=0.3; G.tsTarget=1;
    openDraft();
    const snapOk = G.timeScale===1 && DRAFT_OPEN_MS<=50;
    const plaque=$("draftOverlay").querySelector(".plaque");
    const fonts=new Set();
    plaque.querySelectorAll("*").forEach(el=>{ if(el.offsetParent===null) return; const cs=getComputedStyle(el); if(cs.display==="none"||cs.visibility==="hidden") return; const f=(cs.fontFamily||"").split(",")[0].replace(/["']/g,"").trim(); if(f) fonts.add(f); });
    let faceText=0;
    for(const ch of plaque.children){ if(ch.id==="draftCards"||ch.id==="draftMeta") continue; if(ch.offsetParent===null) continue; faceText+=(ch.textContent||"").trim().length; }
    const cardsOk = draftBtns.length>=3 && draftBtns.every(b=>{
      const g=b.querySelector(".dc-glyph"), nm=b.querySelector(".nm"), ln=b.querySelector(".dc-line");
      const pillDigit=Array.prototype.some.call(b.querySelectorAll(".dc-pill"), x=>/\d/.test(x.textContent));
      const needsChip = b.className.indexOf("matB-")>=0; /* glyph chip 行係武器系統（元素／形態／特性）；道具卡以主 glyph＋數字 pill 表達，技能文字入詳情層 */
      return g && g.textContent.trim() && nm && nm.textContent.trim() && ln && ln.textContent.trim() && (pillDigit || /\d/.test(ln.textContent)) && (!needsChip || !!b.querySelector(".gchip"));
    });
    const gEl=draftBtns[0]?draftBtns[0].querySelector(".dc-glyph"):null, nEl=draftBtns[0]?draftBtns[0].querySelector(".nm"):null;
    const glyphHero = !!gEl && !!nEl && parseFloat(getComputedStyle(gEl).fontSize)>parseFloat(getComputedStyle(nEl).fontSize);
    const metaHas = ($("draftLuck").innerHTML.indexOf("運勢")>=0) && ($("draftPips").innerHTML.indexOf("概率")>=0) && !!$("bagPanelDraft");
    draftPeekBuild(); const metaOn = $("draftMeta").classList.contains("on") && $("draftBuildPanel").style.display!=="none"; draftPeekBuild();
    ok("draft.face", snapOk && faceText<=DRAFT_FACE_TEXT_MAX && fonts.size<=2 && cardsOk && glyphHero && metaHas && metaOn, "Draft 決策面：開面 snap="+snapOk+"（過渡 "+DRAFT_OPEN_MS+"ms）・可見非卡文字 "+faceText+" 字 ≤ 上限 "+DRAFT_FACE_TEXT_MAX+"・字款 "+fonts.size+" 款（"+Array.from(fonts).join("／")+"）≤2・卡結構 cardsOk="+cardsOk+"・glyph 主位 glyphHero="+glyphHero+"・披露層 metaHas="+metaHas+"/metaOn="+metaOn+"（運勢／概率／行囊入 draftMeta，㩒【睇流派】展開）");
  }catch(err){ ok("draft.face", false, String(err&&err.message||err)); }
  try{ /* 打擊字：大事件 → 同一 IMPACT 系統出大字・暫態自動清・序列化・draft 期間丟棄 */
    announceReset(); sfxReset();
    SAVE=fakeSave(); G=fakeG(g=>{ g.mode="play"; g.words=[]; });
    const el=$("sfxBig");
    spawnImpact("crit", 1000, 1000);
    const shown1 = el.classList.contains("on") && el.textContent===impactWordOf(IMPACT_BY_EVENT.crit);
    spawnImpact("break_poised", 1000, 1000); spawnImpact("levelup", 1000, 1000); spawnImpact("crit", 1000, 1000);
    const stillOne = el.classList.contains("on") && el.textContent===impactWordOf(IMPACT_BY_EVENT.crit) && document.querySelectorAll("#sfxBig.on").length===1;
    sfxTick(1); const cleared = !el.classList.contains("on") && el.textContent==="";
    spawnImpact("levelup", 1000, 1000);
    const shown2 = el.classList.contains("on") && el.textContent===impactWordOf(IMPACT_BY_EVENT.levelup);
    sfxReset();
    const mkOk = sfxBigTry(IMPACT_BY_EVENT.dodge_clean) && el.textContent===impactWordOf(IMPACT_BY_EVENT.dodge_clean);
    sfxReset();
    G.mode="draft"; spawnImpact("crit", 1000, 1000);
    const draftBlocked = !el.classList.contains("on");
    sfxTick(2); const noReplay = !el.classList.contains("on"); G.mode="play";
    ok("sfx.big", shown1 && stillOne && cleared && shown2 && mkOk && draftBlocked && noReplay, "打擊字（IMPACT_WORDS 同一系統・big 行）：暴擊 → 大字「"+impactWordOf(IMPACT_BY_EVENT.crit)+"」在場；連觸破勢／升級／暴擊 → 仍只 1 個（首個）唔疊字；"+((SFX_BIG.popMs+SFX_BIG.holdMs+SFX_BIG.outMs))+"ms 後自動清除零殘留；升級 →「"+impactWordOf(IMPACT_BY_EVENT.levelup)+"」；一閃（dodge_clean 見切行）→「"+impactWordOf(IMPACT_BY_EVENT.dodge_clean)+"」；draft 開面期間觸發 → 丟棄唔出、完咗唔補出");
    sfxReset();
  }catch(err){ ok("sfx.big", false, String(err&&err.message||err)); }
  try{ /* 表達階梯・HUD：計量 = glyph ＋ 數字 */
    const ms=$("momentumStrip");
    const hudOk = !!ms && !!ms.querySelector(".hud-glyph") && /\d/.test(($("momentumText")||{}).textContent||"") && !!$("jadeText") && /\d/.test(($("jadeText")||{}).textContent||"0");
    ok("hud.glyph", hudOk, "HUD 計量 glyph 化：獸勢條以「勢」glyph＋數字呈現（文字標籤退入 title／詳情）；玉計量 = 玉 glyph＋數字在場");
  }catch(err){ ok("hud.glyph", false, String(err&&err.message||err)); }
  /* ================= NH-STARTFLOW 新斷言組（A 開局淨化／凍結可見／world watchdog・B 開局流程・C icon・D 巢穴再平衡） ================= */
  try{ /* start.purge：beginRun 硬性淨化 — 開局唔准有回收／復原殘留 */
    SAVE=fakeSave(); G=fakeG(g=>{ g.gearRecycled=7; g.lootQueue=[{key:"sword",stars:0,god:null}]; g.pendingLoot={key:"bow",stars:0,god:null}; });
    gearUndoState={ type:"recycle", inst:{key:"sword",stars:0,god:null}, rv:10 };
    const gtEl=$("gearToast"); if(gtEl) gtEl.style.display="block";
    beginRun();
    const purged = G.gearRecycled===0 && G.lootQueue.length===0 && G.pendingLoot===null && gearUndoState===null && (!gtEl || gtEl.style.display==="none");
    ok("start.purge", purged, "NH-STARTFLOW 開局淨化：beginRun 後 gearRecycled="+G.gearRecycled+"・lootQueue="+(G.lootQueue||[]).length+"・pendingLoot="+G.pendingLoot+"・gearUndoState="+gearUndoState+"・gearToast display="+((gtEl||{}).style||{}).display+"（開局第一秒唔准有自動回收 toast／復原決定殘留）");
  }catch(err){ ok("start.purge", false, String(err&&err.message||err)); }
  try{ /* start.autogear：firstKill 之前 loot 只入隊唔 drain */
    SAVE=fakeSave(); G=fakeG(g=>{ g.kills=0; g.weapons=[{key:"jadeshot",lv:1,tier:1,cd:0}]; g.lootQueue=[]; g.pendingLoot=null; g.runFinds=[]; g.gearRecycled=0; });
    routeLootInstance({key:"sword",stars:0,god:null});
    const queued = G.lootQueue.length===1 && G.pendingLoot===null && G.gearRecycled===0;
    G.kills=1; drainLootQueue();
    const drained = G.lootQueue.length===0 && (G.pendingLoot!==null || G.weapons.length>1 || (G.runFinds||[]).length>0 || G.gearRecycled>0);
    ok("start.autogear", queued && drained, "NH-STARTFLOW firstKill 閘：kills=0 嗰陣 routeLootInstance 只入隊唔出決定面唔回收="+queued+"；kills=1 後 drainLootQueue 照處理="+drained);
  }catch(err){ ok("start.autogear", false, String(err&&err.message||err)); }
  try{ /* freeze.visible：bar 俾高級面壓住 → 凍結解除＋G.t 推進 */
    const realTUT2=TUT_LIVE; TUT_LIVE=true;
    SAVE=fakeSave(s=>{ s.tut={state:"active",step:2}; });
    G=newGame(); G.haunt=false; G.started=true; G.mode="play"; G.tut.activeStep=2;
    hideAll(); tutRefreshBar(); faceSync(); /* 清走閘門前段殘留嘅面壓制（冇高級面在場嗰陣 faceSync 會還原 bar 可見） */
    const visFrozen = tutFrozenNow()===true;
    $("tutBar").classList.add("face-hide"); /* 模擬決定面在場壓走 bar（faceSync 嘅實作結果） */
    const heldNotFrozen = tutFrozenNow()===false;
    const t0=G.t; update(1/60); update(1/60);
    const worldMoved = G.t>t0;
    $("tutBar").classList.remove("face-hide"); tutRefreshBar();
    TUT_LIVE=realTUT2;
    ok("freeze.visible", visFrozen && heldNotFrozen && worldMoved, "NH-STARTFLOW 凍結可見法：步在場＋bar 可見 → tutFrozenNow()="+visFrozen+"；bar 加 .face-hide（俾高級面壓住）→ 凍結即時解除="+heldNotFrozen+"・update 後 G.t "+t0+"→"+G.t+" 有推進="+worldMoved+"（唔再隱形凍結）");
  }catch(err){ TUT_LIVE=false; ok("freeze.visible", false, String(err&&err.message||err)); }
  try{ /* world.watch：注入假凍結（traceJ＋hitStop 阻塞）→ watchdog 3 秒自解 */
    SAVE=fakeSave(s=>{ s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; G.mode="play"; G.player.hp=G.player.maxHp;
    hideAll(); gearToastHide();
    G.traceJ={ t:99 }; G.hitStop=5;
    const ww0=window.__worldWatch; ww0.lastT=G.t; ww0.lastMove=((typeof performance!=="undefined"&&performance.now)?performance.now():Date.now())-4000; const fired0=ww0.fired;
    worldWatchTick(0.016);
    const fired = ww0.fired===fired0+1 && G.traceJ===null && G.hitStop===0;
    ok("world.watch", fired, "NH-STARTFLOW world-tick watchdog：mode=play＋冇可見面＋G.t 停 4 秒（注入 traceJ／hitStop 阻塞源）→ worldWatchTick 自解：fired "+fired0+"→"+ww0.fired+"・traceJ 清="+(""===null||G.traceJ===null)+"・hitStop 清="+(G.hitStop===0));
  }catch(err){ ok("world.watch", false, String(err&&err.message||err)); }
  try{ /* icons.svg：#skills＋#consumBar 冇單字 glyph・CONSUMABLES 全表有 icon */
    const skEls=Array.from(document.querySelectorAll("#skills .sk-glyph"));
    const skOk = skEls.length===12 && skEls.every(el=>!!el.querySelector("svg"));
    const allConsumIcons = CONSUMABLES.every(c=>!!(CONSUM_ICON[c.id]&&ICON_PATHS[CONSUM_ICON[c.id]]));
    SAVE=fakeSave(); G=fakeG(g=>{ g.consumables={bloodsmall:2, flyorder:1, revivepill:1}; g.loadout=["bloodsmall","flyorder","revivepill"]; });
    renderConsumables();
    const btns=Array.from(document.querySelectorAll("#consumBar .consum-btn"));
    const cbOk = btns.length===3 && btns.every(b=>!!b.querySelector("svg"));
    const singleChar = btns.some(b=>/^[一-鿿]$/.test((b.textContent||"").trim()));
    ok("icons.svg", skOk && cbOk && allConsumIcons && !singleChar, "NH-ICONS：#skills "+skEls.length+" 掣 .sk-glyph 全部含 SVG pictogram="+skOk+"；#consumBar 3 掣全部含 SVG="+cbOk+"・冇單一 CJK 字元掣面="+(!singleChar)+"；CONSUMABLES 全表 "+CONSUMABLES.length+" 隻全部有 icon="+allConsumIcons);
  }catch(err){ ok("icons.svg", false, String(err&&err.message||err)); }
  try{ /* start.flow：fresh 存檔 TITLE→STORY→PREP→HUNT ≤3 click＋第一隻敵在場 */
    const realTUT3=TUT_LIVE;
    SAVE=fakeSave(s=>{ s.totals.runs=0; s.tut={state:"active",step:1}; s.unlocks=s.unlocks||{}; s.unlocks.startPick=0; });
    G=newGame(); G.haunt=false;
    window.__startFlow.clicks=0;
    showTitle();
    const titleOn = $("titleOverlay").classList.contains("on");
    $("titleEnterBtn").click();
    const storyOn = $("storyOverlay").classList.contains("on");
    $("storySkipBtn").click();
    const prepOn = $("prepOverlay").classList.contains("on");
    $("prepStartBtn").click();
    const inPlay = G.mode==="play" && G.wave===1 && G.enemies.some(e=>!e.dead);
    const clicksOk = window.__startFlow.clicks<=3;
    if(storyTimer){ clearInterval(storyTimer); storyTimer=null; }
    TUT_LIVE=realTUT3;
    ok("start.flow", titleOn && storyOn && prepOn && inPlay && clicksOk, "NH-STARTFLOW 開局流程：TITLE 在場="+titleOn+" → 入夜 → STORY="+storyOn+" → 跳過 → PREP="+prepOn+" → 開始夜獵 → mode=play・wave=1・第一隻敵在場="+inPlay+"；總 click="+window.__startFlow.clicks+"（≤3・跳過故事計 1）");
  }catch(err){ ok("start.flow", false, String(err&&err.message||err)); }
  try{ /* dev.bootface：developed 存檔＋閘門借用後 hideAll 殘留死局 → restoreBootFace 即還原 TITLE；bootFaceWatchTick 累積 >3s 同樣還原＋__worldWatch.fired+1 */
    SAVE=fakeSave(s=>{ s.tut={state:"done",step:6}; s.totals.runs=14; s.unlocks.startPick=2; });
    G=newGame(); G.haunt=false;
    hideAll();
    const noFace = !document.querySelector(".overlay.on") && !G.started;
    const restored = restoreBootFace()===true && $("titleOverlay").classList.contains("on");
    hideAll();
    const wwF0=window.__worldWatch.fired;
    bootFaceWatchTick(1.6); const midNoFire = window.__worldWatch.fired===wwF0 && !$("titleOverlay").classList.contains("on");
    bootFaceWatchTick(1.6);
    const watchOk = window.__worldWatch.fired===wwF0+1 && $("titleOverlay").classList.contains("on");
    ok("dev.bootface", noFace && restored && midNoFire && watchOk, "NH-P0B boot 面還原：developed 存檔＋hideAll 殘留（冇面 .on・未入局）="+noFace+" → restoreBootFace 即還原 TITLE="+restored+"；bootFaceWatchTick 1.6s 未觸發="+midNoFire+"・累積 >3s → fired+1＋TITLE 還原="+watchOk);
  }catch(err){ ok("dev.bootface", false, String(err&&err.message||err)); }
  try{ /* dev.noautoskip：story 冇自動跳計時器（storyTimer 永遠 null・面板停格）＋flowTapOk 冷卻語義（真 pointer 400ms 內擋・程式 click 唔擋） */
    SAVE=fakeSave(s=>{ s.totals.runs=0; s.tut={state:"active",step:1}; });
    G=newGame(); G.haunt=false;
    hideAll(); const so=$("storyOverlay"); if(so) so.classList.add("on"); storyShow(0);
    const noTimer = storyTimer===null && storyIdx===0;
    hideAll(); /* 面切換 → 冷卻起點 */
    const blockReal = flowTapOk({detail:1})===false;
    const passSynthetic = flowTapOk({detail:0})===true && flowTapOk(null)===true;
    ok("dev.noautoskip", noTimer && blockReal && passSynthetic, "NH-P0B 冇自動跳：storyShow 後 storyTimer=null（自動播已刪）="+noTimer+"・面板停喺第 1 格；面切換後真 pointer click（detail=1）俾 400ms 冷卻擋="+blockReal+"・程式化 click（detail=0）唔擋="+passSynthetic);
  }catch(err){ ok("dev.noautoskip", false, String(err&&err.message||err)); }
  try{ /* dev.flowchain：developed 存檔成條入場鏈 — TITLE → 入夜（返嚟玩家直入營地・冇 story）→ start → 出獵整備 draft（startPick）→ 揀滿 → mode=play＋敵在場 */
    SAVE=fakeSave(s=>{ s.tut={state:"done",step:6}; s.totals.runs=14; s.unlocks.startPick=2; });
    G=newGame(); G.haunt=false;
    window.__startFlow.clicks=0;
    showTitle();
    const tOn=$("titleOverlay").classList.contains("on");
    $("titleEnterBtn").click();
    const menuOn=$("menuOverlay").classList.contains("on") && !$("storyOverlay").classList.contains("on");
    $("startBtn").click();
    const draftOn = G.mode==="draft" && $("draftOverlay").classList.contains("on") && (G.pendingLevels||0)>0;
    let guard=0;
    while(G.mode==="draft" && guard<8){ const b=(typeof draftBtns!=="undefined"?draftBtns:[]).find(x=>x&&!x.disabled); if(!b) break; b.click(); guard++; }
    const inPlay = G.mode==="play" && !!G.started && G.enemies.some(e=>!e.dead);
    ok("dev.flowchain", tOn && menuOn && draftOn && inPlay, "NH-P0B developed 入場鏈：TITLE="+tOn+" → 入夜 → 營地（返嚟玩家・冇 story）="+menuOn+" → start → 出獵整備 draft（startPick pendingLevels）="+draftOn+" → 揀滿 "+guard+" 次 → mode=play・敵在場="+inPlay);
  }catch(err){ ok("dev.flowchain", false, String(err&&err.message||err)); }
  try{ /* lair.balance：分級啟用＋出生零 wake＋邊緣預警＋leash（NH-STARTFLOW 語義 — 行 dorm1 現行 API：lairUnlocked 分級／G.time 預警期限／tickBossGate leash reset，檢查項同原版逐項對應，冇放寬） */
    SAVE=fakeSave(s=>{ s.flags={}; s.firsts={}; s.tut={state:"done",step:6}; });
    G=newGame(); G.haunt=false; G.started=true; startWave(1); G.mode="play";
    const lz=G.lairs.find(l=>l.id==="leize"), kl=G.lairs.find(l=>l.id==="kunlun");
    const tiersOk = lairUnlocked(lz)===false && lairUnlocked(kl)===true && !G.enemies.some(e=>e.lairId==="leize") && G.enemies.some(e=>e.lairId==="kunlun");
    G.player.hp=1000000; G.player.x=WORLD.w/2; G.player.y=WORLD.h/2;
    for(let i=0;i<10;i++) tickLairTriggers();
    const dormOk = tiersOk && !lz.woken && !lz.warnAt && !kl.woken;
    G.player.x=kl.x+LAIR_WAKE_R+30; G.player.y=kl.y; tickLairTriggers();
    G.player.x=kl.x; G.player.y=kl.y; tickLairTriggers();
    const warnOk = !!kl.warnAt && !kl.woken;
    G.time += LAIR_WARN_S+0.1; tickLairTriggers();
    const kb=G.enemies.find(e=>e.lairId==="kunlun");
    const wakeOk = kl.woken===true && !!kb && kb.woken===true;
    let leashOk=false;
    if(kb){ G.player.x=kl.x+50; G.player.y=kl.y; damageEnemy(kb, 1000, false, "jadeshot"); G.player.x=kl.x+LAIR_LEASH_R+80; G.player.y=kl.y; kb.x=kl.x+LAIR_LEASH_R+30; kb.y=kl.y; update(0.1); leashOk = kb.hp===kb.maxHp && kb.woken===false && kl.woken===false && Math.hypot(kb.x-kl.x,kb.y-kl.y)<1; }
    ok("lair.balance", dormOk && warnOk && wakeOk && leashOk, "NH-STARTFLOW 巢穴再平衡（dorm1 API 對應）：波1 啟用級（雷澤封印・冇守巢者・崑崙墟 active）="+tiersOk+"；企出生點連 tick → 零 wake／零預警="+dormOk+"；入已啟用巢圈（邊緣觸發）→ 先 "+LAIR_WARN_S+" 秒預警未 wake="+warnOk+"；預警期滿 → wake="+wakeOk+"；boss 追出 leash（"+LAIR_LEASH_R+"）→ tickBossGate 返巢・回滿・重新沉睡="+leashOk);
  }catch(err){ ok("lair.balance", false, String(err&&err.message||err)); }
  announceReset(); sfxReset();
  SAVE=realSAVE; G=realG;
  { const dov=$("draftOverlay"); if(dov) dov.classList.remove("on"); if(typeof tutRefreshBar==="function") tutRefreshBar(); } /* NH-FTUE-FIX：閘門借用完交返乾淨畫面（draft 面收起・教學 pill 跟真存檔狀態） */
  const passed=rows.filter(r=>r.pass).length;
  try{ console.log("[gate] "+passed+"/"+rows.length+" PASS"+(passed<rows.length?(" — FAIL: "+rows.filter(r=>!r.pass).map(r=>r.id).join(", ")):"")); }catch(e){}
  return { passed:passed, total:rows.length, rows:rows };
}