function campaign(react, training, name) {
  const root = document.createElement("section");
  root.id = "quest";
  training.before(root);
  root.innerHTML = `
    <header><span><b>TERA</b> <small>月の誓い</small></span><span id="save-state" role="status"></span><button id="journal">Quest log</button></header>
    <div id="scene">
      <div id="sky"></div><div id="stars"></div>
      <div id="party-slot"></div><div id="spirit"></div><div id="impact"></div>
      <div id="location"></div><div id="foe"></div><div id="player"></div>
    </div>
    <article id="story"></article>
    <div class="camp-menu"><button id="camp-chat">Talk to ${name}</button><button id="training">Training grounds</button></div>
    <dialog id="book"><form method="dialog"><button>Close</button></form><div></div></dialog>`;
  const $q = s => root.querySelector(s);
  const story=$q("#story"), saveState=$q("#save-state");
  let game, busy=false, turn, skill="strike";
  const refreshTown=village(root,name,()=>game,send,react);
  for(let n=0;n<30;n++){
    const light=document.createElement("i");
    light.style.cssText="left:"+((n*37)%99)+"%;top:"+((n*73)%90+5)+"%;animation-delay:-"+(n%9)+"s";
    $q("#stars").append(light);
  }
  const explore=button("Explore shrine",async()=>{
    if(busy||!game)return;
    const chapter=game.chapter;
    explore.disabled=true;
    try {
      const valley=await import("/studio/valley.js");
      valley.walk(root,game,async reading=>{
        if(game.chapter!==chapter||game.shrines.includes(chapter))return false;
        await send("offer",reading);
        return game.shrines.includes(chapter);
      });
    }catch(e){console.error(e);saveState.textContent="3D unavailable";}
    finally {explore.disabled=false;}
  },$q(".camp-menu"));
  const skills={echo:"Echo · two hits of 2 damage after two correct readings · consumes combo",strike:"Strike · 2 damage, gain 1 mana",ward:"Ward · 1 damage, block all incoming damage",burst:"Burst · 4 damage, costs 2 mana"};
  const replies={enter:"任せて！",pact:"一緒に行こう。",blade:"剣をください。",rest:"火をつけよう。",charm:"お守りを作ろう。",retry:"負けない！",again:"もう一度、冒険しよう！"};
  const lines={
    intro:[name+" · Moon mage","助けて！","Help me!","That fox stole the moon’s flame. If it goes out, our village will sleep forever. Can you read the runes on my staff?"],
    fox:["Ember fox","友達になろう。","Let’s be friends.","I stole the flame to keep it from the wyrm. Will you let me travel with you, or take my fang to forge a blade?"],
    camp:[name+" · Moon mage","少し休もう。","Let’s rest a little.","The warden dropped a moonstone. We can burn it for warmth or set it in your armor. The wyrm is waiting above us."],
    fallen:[name+" · Moon mage","もう一度！","One more time!","I pulled you out just in time. Your learned words are safe. Watch for a heavy attack and cast Ward before it lands."],
    victory:[name+" · Moon mage","朝が来た！","Morning has come!","The wyrm breaks into a thousand stars. Far below, the first lantern in the village flickers awake. You brought back the dawn."]
  };
  function speak(text, speed=1) {playTTS(text,speed);}
  function effect(last,action) {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target=$q(last.correct?"#spirit":"#party-slot");
    const impact=$q("#impact");
    impact.textContent=last.correct?"−"+last.hit:"MISS";
    if(reduced){
      impact.animate([{opacity:1},{opacity:0}],{duration:650});
      return;
    }
    const flash=document.createElement("i");
    flash.className="cast-fx "+(last.correct?action:"miss");
    $q("#scene").append(flash);
    flash.animate([{opacity:0,transform:"scale(.15) rotate(0)"},{opacity:1,offset:.36},
      {opacity:0,transform:"scale(1.45) rotate(115deg)"}],{duration:630}).onfinish=()=>flash.remove();
    target.animate([{filter:"brightness(3)"},{translate:"-9px 0"},{translate:"8px 0"},{translate:"0 0"}],{duration:420});
    impact.animate([{opacity:1,transform:"translateY(0)"},{opacity:0,transform:"translateY(-55px)"}],{duration:850});
  }
  function button(label, action, parent, cls="") {
    const b=document.createElement("button");
    b.textContent=label; b.className=cls; b.onclick=action; parent.append(b);
    return b;
  }
  function gauge(label, value, max, style) {
    return `<div class="stat"><b>${label}</b><span>${value}/${max}</span></div><div class="meter"><i class="${style}" style="width:${100*value/max}%"></i></div>`;
  }
  function drawScene() {
    const s=game;
    if(root.dataset.chapter!==String(s.chapter)){
      root.dataset.chapter=s.chapter;
      $q("#sky").style.backgroundImage="url(/landscape/"+s.chapter+")";
      $q("#spirit").innerHTML=spiritArt(s.chapter);
    }
    root.dataset.phase=s.phase;
    explore.hidden=!["intro","battle"].includes(s.phase);
    $q("#location").textContent="0"+(s.chapter+1)+"  /  "+s.area;
    $q("#player").innerHTML=gauge(name+" & you",s.hp,s.maxhp,"life")+
      `<small>MP ${"◆".repeat(s.mana)}${"◇".repeat(3-s.mana)}　${s.xp} XP</small>`;
    $q("#foe").innerHTML=gauge(s.foe,s.enemy,s.maxEnemy,"foe-life")+
      `<small>${s.attack ? "Incoming · "+s.attack+" damage" : "Charging · no damage"}</small>`;
  }
  function feedback() {
    const last=game.last;
    if(!last) return "";
    const [word,kana,meaning]=game.deck[last.slot];
    return `<div class="outcome ${last.correct?"":"miss"}">${last.correct?"Hit −"+last.hit:"Miss"}${last.loss?" · Took "+last.loss:""}${last.earned?" · +"+last.earned+" XP":""}　${word} ・ ${kana} · ${meaning}
      <button id="store">Save word</button></div>`;
  }
  function hookSave() {
    const store=$q("#store");
    if(!store) return;
    const [word,reading,meaning,example,example_en]=game.deck[game.last.slot];
    store.onclick=async()=>{
      store.disabled=true;
      try{
        const {vocab}=await api.get("/api/vocab");
        if(!vocab.some(v=>v.word===word)){
          const result=await api.post("/api/vocab",{word,reading,meaning,example,example_en});
          if(!result.id) throw Error();
        }
        store.textContent="Saved ✓"; refreshDueBadge();
      }catch{store.textContent="Retry save";store.disabled=false;}
    };
  }
  function storyBeat(){
    const [name,ja,en,text]=lines[game.phase];
    story.innerHTML=`${feedback()}<div class="speaker">${name}</div>
      <div class="spoken"><strong lang="ja">${ja}</strong> ${en} <button id="replay">Listen</button></div>
      <p class="narration">${text}</p><div id="paths"></div>`;
    $q("#replay").onclick=()=>speak(ja);
    const options={
      intro:[["enter","Leave it to me!","Draw your staff"]],
      fox:[["pact","Befriend the fox","Ward restores 1 HP"],["blade","Forge a fang blade","Burst deals +1 damage"]],
      camp:[["rest","Light the fire","Restore all HP"],["charm","Craft a moon charm","+4 max HP and heal 4"]],
      fallen:[["retry","Return to battle","Full health · 1 potion"]],
      victory:[["again","Start a new adventure","Reset this run · keep saved words"]]
    };
    for(const [action,title,description] of options[game.phase]){
      const b=button(replies[action],()=>send(action),$q("#paths"),"gold");
      const gloss=document.createElement("span");gloss.textContent=title;b.append(gloss);
      const hint=document.createElement("small"); hint.textContent=description;b.append(hint);
    }
  }
  function battle(){
    const s=game;
    const [word,kana,meaning,example,translation]=s.deck[s.turn%4];
    const clue = s.attack>=3 ? "A heavy blow! Ward can block it." : s.attack===0 ? "It’s charging. Now’s our chance!" :
      ["Keep the flame alive!","Break the warden’s spell!","Bring back the dawn!"][s.chapter];
    story.innerHTML=`${feedback()}<div class="speaker">${name} <span>Turn ${s.turn+1}</span></div>
      <div class="line"><b>${clue}</b> <span>Read the rune to cast. Echo ${s.combo}/2</span></div>
      <div id="battle-tools"></div><p id="skill-info"></p>
      <div id="rune"><strong lang="ja">${word}</strong><div><b>${meaning}</b><div lang="ja">${example}</div></div>
      <button id="hint">Listen</button></div>
      <div id="runes"></div><div id="comment" role="status"></div>
      <div id="voice-tools"><button id="chant">Speak spell</button><button id="slow-spell">Slow</button><button id="potion">Potion ×${s.potions}</button></div>`;
    const info=$q("#skill-info"), tools=$q("#battle-tools"), response=$q("#comment");
    function choose(key){
      skill=key;
      for(const b of tools.children) b.setAttribute("aria-pressed",String(b.dataset.skill===skill));
      info.textContent = skills[key]+(key==="ward"&&s.bond==="pact"?" · heal 1 HP":"")+(key==="burst"&&s.bond==="blade"?" · +1 fang damage":"");
    }
    for(const key of Object.keys(skills)){
      if(key==="echo" && s.combo<2)continue;
      const b=button({echo:"♫ Echo ×2",strike:"✦ Strike",ward:"◇ Ward",burst:"✧ Burst · 2 MP"}[key],()=>choose(key),tools);
      b.dataset.skill=key;
      b.disabled=key==="burst"&&s.mana<2;
    }
    choose("strike");
    const choices=s.deck.map(c=>c[1]);
    for(let j=3;j>0;j--){const k=Math.floor(Math.random()*(j+1));[choices[j],choices[k]]=[choices[k],choices[j]];}
    for(const choice of choices) button(choice,()=>send(skill,choice),$q("#runes")).lang="ja";
    $q("#hint").onclick=()=>speak(kana);
    $q("#slow-spell").onclick=()=>speak(example,.72);
    const potion=$q("#potion");
    potion.disabled=!s.potions||s.hp>=s.maxhp;
    potion.title="Restore up to 6 HP without spending a turn";
    potion.onclick=()=>send("potion");
    const chant=$q("#chant");
    const signal=turn.signal;
    chant.onclick=async()=>{
      if(busy) return;
      lock(true);
      try{
        const text=await listenForAnswer(chant,msg=>response.textContent=msg,signal);
        if(signal.aborted) return;
        // A misheard word never spends a turn until the player confirms it.
        response.textContent="Heard “"+text+"” ";
        button("Cast",()=>{lock(false);send(skill,text);},response);
        button("Retry",()=>render(),response);
      }catch(e){
        if(!signal.aborted) {
          render();
          $q("#comment").textContent=e.name==="NotAllowedError"?"Microphone blocked. Tap a reading instead.":e.message;
        }
      }
    };
  }
  function lock(on) {
    busy=on;
    root.querySelectorAll("button").forEach(b=>{
      if(on){ b.dataset.locked=String(b.disabled); b.disabled=true; }
      else if(b.dataset.locked!==undefined){b.disabled=b.dataset.locked==="true";delete b.dataset.locked;}
    });
  }
  function render() {
    turn?.abort();
    turn=new AbortController();
    lock(false);
    drawScene();
    refreshTown();
    if(game.phase==="battle") battle(); else storyBeat();
    hookSave();
    saveState.textContent="Saved";
  }
  async function send(action,answer=""){
    if(busy) return;
    lock(true);
    state.audio?.pause();
    const signal=turn.signal;
    try {
      const r=await fetch("/quest",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rev:game.rev,action,answer}),signal});
      if(r.status===409){lock(false);await sync();return;}
      if(!r.ok) throw Error();
      const result=await r.json();
      if(signal.aborted)return;
      game=result;
      render();
      if(["inn","chest","buy","errand"].includes(action))return;
      if(game.last){
        const l=game.last;
        react(l.correct?"joy":"surprise");
        effect(l,action);
        speak(game.deck[l.slot][3]);
      }else if(action==="offer") speak("薬を見つけた！");
      else if(replies[action]) speak(replies[action]);
      else if(action==="potion") speak("元気になった！");
      else if(lines[game.phase]) speak(lines[game.phase][1]);
      else speak("ありがとう！");
    }catch{
      if(!signal.aborted){lock(false);saveState.textContent="Reconnecting…";sync();}
    }
  }
  async function sync(){
    if(busy||document.hidden||root.hidden||root.querySelector("#valley[open]"))return;
    try {
      const r=await fetch("/quest",{cache:"no-store",signal:AbortSignal.timeout(6000)});
      if(!r.ok)throw Error();
      const next=await r.json();
      if(busy)return;
      if(!game||next.rev>game.rev){game=next;render();}
      saveState.textContent="Saved";
    }catch{ saveState.textContent="Offline · retrying"; }
  }
  $q("#journal").onclick=()=>{
    if(!game)return;
    $q("#book div").innerHTML=`<h2>Oath of the Moon</h2>
      <p>${game.locations.map((name,i)=>(i<game.chapter||game.phase==="victory"?"✓ ":i===game.chapter?"◆ ":"◇ ")+name).join(" · ")}</p>
      <p>${game.xp} XP · ${game.known.length}/12 runes learned · ${game.potions} potions</p>
      <p>${({pact:"Fox pact · Ward heals 1 HP",blade:"Fang blade · Burst deals 5 damage"})[game.bond]||"Moon staff"}${game.relic==="charm"?" · Moon charm":""}</p>
      <p>Choose a spell, then read the kanji. A miss costs an extra HP. Potions heal 6 HP without spending a turn. Each new rune earns 10 XP and each victory earns 20 XP.</p>
      <p>${game.known.join("　")}</p>`;
    $q("#book").showModal();
  };
  $q("#camp-chat").onclick=()=>{
    if(!game)return;
    state.audio?.pause();
    const lesson=root.lessonTopic?.();
    const word=lesson?.word??game.deck[game.turn%4][0];
    startSession("roleplay",{custom:{title:"Moon mage · "+game.area,
      setting:lesson?"Hoshikawa village. Practice this situation together: "+lesson.jp:game.area+", a fantasy adventure. "+(lines[game.phase]?.[3]||"We face the "+game.foe)+". Our bond: "+(game.bond||"new companions"),
      ai_role:name+", my traveling mage companion",user_role:"A rune caster",
      description:"Speak in beginner Japanese. Ask me one short question using "+word+". Stay in character and let me reply."}});
  };
  const home=$("#view-home");
  const extra=document.createElement("div");
  extra.id="practice";
  const back=button("← Return to adventure",()=>toggle(false),extra);
  for(const child of [...home.children]) if(child!==root)extra.append(child);
  home.append(extra);
  extra.hidden=true;
  function toggle(practice){
    extra.hidden=!practice;
    root.hidden=practice;
    state.audio?.pause();
    $("#main").scrollTop=0;
    if(!practice)sync();
    document.dispatchEvent(new Event("tera-mode"));
  }
  $q("#training").onclick=()=>toggle(true);
  function resume(){
    if(document.hidden||home.classList.contains("hidden")) {
      if(busy && game)render();
    } else sync();
  }
  document.addEventListener("visibilitychange",resume);
  new MutationObserver(resume).observe(home,{attributeFilter:["class"]});
  window.addEventListener("online",sync);
  setInterval(()=>{if(!home.classList.contains("hidden"))sync();},20000);
  sync();
  root.advise=()=>{
    if(root.classList.contains('in-town'))return root.lessonHint?.();
    if(!game)return;
    if(game.phase!=="battle")return [lines[game.phase][1],lines[game.phase][2]];
    const [word,kana,meaning,example,translation]=game.deck[game.turn%4];
    return [example,word+" ("+kana+") · "+meaning+" — "+translation];
  };
  return root;
}
