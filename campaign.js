function campaign(react, training, name) {
  const root = document.createElement("section");
  root.id = "quest";
  training.before(root);
  root.innerHTML = `
    <header><span><b>TERA</b> <small>月の誓い</small></span><span id="save-state" role="status"></span><button id="journal">冒険の記録</button></header>
    <div id="scene">
      <div id="sky"></div><div id="stars"></div>
      <div id="party-slot"></div><div id="spirit"></div><div id="impact"></div>
      <div id="location"></div><div id="foe"></div><div id="player"></div>
    </div>
    <article id="story"></article>
    <div class="camp-menu"><button id="camp-chat">${name}と話す</button><button id="training">練習場</button></div>
    <dialog id="book"><form method="dialog"><button>閉じる</button></form><div></div></dialog>`;
  const areas=["ともしびの森","うつろの城","月落ちの山"], foes=["火のきつね","鉄の番人","月食の竜"];
  root.placeName=()=>game?areas[game.chapter]:"";
  const $q = s => root.querySelector(s);
  const story=$q("#story"), saveState=$q("#save-state");
  let game, busy=false, turn, skill="strike";
  const refreshTown=village(root,name,()=>game,send,react);
  for(let n=0;n<30;n++){
    const light=document.createElement("i");
    light.style.cssText="left:"+((n*37)%99)+"%;top:"+((n*73)%90+5)+"%;animation-delay:-"+(n%9)+"s";
    $q("#stars").append(light);
  }
  const explore=button("神社を調べる",async()=>{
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
    }catch(e){console.error(e);saveState.textContent="3Dが使えません";}
    finally {explore.disabled=false;}
  },$q(".camp-menu"));
  const skills={echo:"こだま：2ダメージを2回。2回つづけて正しく読むと使える。",strike:"こうげき：2ダメージ。MPが1ふえる。",ward:"まもり：1ダメージ。敵のこうげきを全部ふせぐ。",burst:"ばくはつ：4ダメージ。MPを2使う。"};
  const replies={enter:"任せて！",pact:"一緒に行こう。",blade:"剣をください。",rest:"火をつけよう。",charm:"お守りを作ろう。",retry:"負けない！",again:"もう一度、冒険しよう！"};
  const lines={
    intro:[name+"・月のまほうつかい","助けて！","きつねが月の火を取ったの。火が消えたら、村はずっとねむってしまう。つえの文字を読んでくれる？"],
    fox:["火のきつね","友達になろう。","竜から守るために、火を取ったんだ。いっしょに旅をする？ それとも、ぼくのきばで剣を作る？"],
    camp:[name+"・月のまほうつかい","少し休もう。","番人が月の石を落としたよ。火に入れて温まる？ それとも、お守りを作る？ 上で竜が待っている。"],
    fallen:[name+"・月のまほうつかい","もう一度！","あぶなかったね。覚えた言葉はなくならないよ。強いこうげきの前に「まもり」を使おう。"],
    victory:[name+"・月のまほうつかい","朝が来た！","竜はたくさんの星になった。村に最初の明かりがついたよ。あなたが朝を取りもどした。"]
  };
  function speak(text, speed=1) {playTTS(text,speed);}
  function effect(last,action) {
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target=$q(last.correct?"#spirit":"#party-slot");
    const impact=$q("#impact");
    impact.textContent=last.correct?"−"+last.hit:"ミス";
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
    $q("#location").textContent="0"+(s.chapter+1)+"  /  "+areas[s.chapter];
    $q("#player").innerHTML=gauge(name+"とあなた",s.hp,s.maxhp,"life")+
      `<small>MP ${"◆".repeat(s.mana)}${"◇".repeat(3-s.mana)}　${s.xp} XP</small>`;
    $q("#foe").innerHTML=gauge(foes[s.chapter],s.enemy,s.maxEnemy,"foe-life")+
      `<small>${s.attack ? "次のこうげき："+s.attack+"ダメージ" : "力をためている・ダメージなし"}</small>`;
  }
  function feedback() {
    const last=game.last;
    if(!last) return "";
    const [word,kana]=game.deck[last.slot];
    return `<div class="outcome ${last.correct?"":"miss"}">${last.correct?"あたり −"+last.hit:"ミス"}${last.loss?"・"+last.loss+"ダメージを受けた":""}${last.earned?"・+"+last.earned+" XP":""}　${word} ・ ${kana}
      <button id="store">言葉を保存</button></div>`;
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
        store.textContent="保存した ✓"; refreshDueBadge();
      }catch{store.textContent="もう一度保存";store.disabled=false;}
    };
  }
  function storyBeat(){
    const [name,ja,text]=lines[game.phase];
    story.innerHTML=`${feedback()}<div class="speaker">${name}</div>
      <div class="spoken"><strong lang="ja">${ja}</strong> <button id="replay">聞く</button></div>
      <p class="narration" lang="ja">${text}</p><div id="paths"></div>`;
    $q("#replay").onclick=()=>speak(ja);
    const options={
      intro:[["enter","つえを持って、たたかう"]],
      fox:[["pact","まもりでHPが1回復"],["blade","ばくはつのダメージ+1"]],
      camp:[["rest","HPがぜんぶ回復"],["charm","最大HP+4、HPが4回復"]],
      fallen:[["retry","HPがぜんぶ回復・薬1個"]],
      victory:[["again","最初から始める・保存した言葉は消えない"]]
    };
    for(const [action,description] of options[game.phase]){
      const b=button(replies[action],()=>send(action),$q("#paths"),"gold");
      const hint=document.createElement("small"); hint.textContent=description;b.append(hint);
    }
  }
  function battle(){
    const s=game;
    const [word,kana,,example]=s.deck[s.turn%4];
    const clue = s.attack>=3 ? "強いこうげきが来る！「まもり」でふせごう。" : s.attack===0 ? "敵は力をためている。今がチャンス！" :
      ["火を守ろう！","番人のまほうをやぶろう！","朝を取りもどそう！"][s.chapter];
    story.innerHTML=`${feedback()}<div class="speaker">${name} <span>ターン${s.turn+1}</span></div>
      <div class="line"><b>${clue}</b> <span>文字を読んで、まほうを使おう。こだま ${s.combo}/2</span></div>
      <div id="battle-tools"></div><p id="skill-info"></p>
      <div id="rune"><strong lang="ja">${word}</strong><div><div lang="ja">${example}</div></div>
      <button id="hint">聞く</button></div>
      <div id="runes"></div><div id="comment" role="status"></div>
      <div id="voice-tools"><button id="chant">声で読む</button><button id="slow-spell">ゆっくり</button><button id="potion">薬 ×${s.potions}</button></div>`;
    const info=$q("#skill-info"), tools=$q("#battle-tools"), response=$q("#comment");
    function choose(key){
      skill=key;
      for(const b of tools.children) b.setAttribute("aria-pressed",String(b.dataset.skill===skill));
      info.textContent = skills[key]+(key==="ward"&&s.bond==="pact"?"HPが1回復。":"")+(key==="burst"&&s.bond==="blade"?"きばの剣でダメージ+1。":"");
    }
    for(const key of Object.keys(skills)){
      if(key==="echo" && s.combo<2)continue;
      const b=button({echo:"♫ こだま ×2",strike:"✦ こうげき",ward:"◇ まもり",burst:"✧ ばくはつ・2 MP"}[key],()=>choose(key),tools);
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
    potion.title="ターンを使わないで、HPが6回復する";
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
        response.textContent="「"+text+"」と聞こえた ";
        button("使う",()=>{lock(false);send(skill,text);},response);
        button("もう一度",()=>render(),response);
      }catch(e){
        if(!signal.aborted) {
          render();
          $q("#comment").textContent=e.name==="NotAllowedError"?"マイクが使えません。読み方をタップしてください。":e.message;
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
    saveState.textContent="保存済み";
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
      if(!signal.aborted){lock(false);saveState.textContent="つなぎ直しています…";sync();}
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
      saveState.textContent="保存済み";
    }catch{ saveState.textContent="オフライン・もう一度ためします"; }
  }
  $q("#journal").onclick=()=>{
    if(!game)return;
    $q("#book div").innerHTML=`<h2>月の誓い</h2>
      <p>${areas.map((name,i)=>(i<game.chapter||game.phase==="victory"?"✓ ":i===game.chapter?"◆ ":"◇ ")+name).join(" · ")}</p>
      <p>${game.xp} XP・覚えた文字 ${game.known.length}/12・薬 ${game.potions}個</p>
      <p>${({pact:"きつねの友達・まもりでHPが1回復",blade:"きばの剣・ばくはつが5ダメージ"})[game.bond]||"月のつえ"}${game.relic==="charm"?"・月のお守り":""}</p>
      <p>まほうを選んで、漢字を読もう。まちがえると、HPが1多くへる。薬はターンを使わないで、HPが6回復する。新しい文字で10 XP、勝つと20 XPもらえる。</p>
      <p lang="ja">${game.known.join("　")}</p>`;
    $q("#book").showModal();
  };
  $q("#camp-chat").onclick=()=>{
    if(!game)return;
    state.audio?.pause();
    const lesson=root.lessonTopic?.();
    const word=lesson?.word??game.deck[game.turn%4][0];
    const tier=/^N[1-5]$/.test(lesson?.tier)?lesson.tier:"N5";
    const area=areas[game.chapter];
    const bond={pact:"きつねと友達になった",blade:"きばの剣を持っている"}[game.bond]||"旅を始めたばかりの仲間";
    startSession("roleplay",{custom:{title:lesson?.title||"月のまほうつかい・"+area,
      setting:lesson?lesson.place+"。"+(lesson.history||[]).slice(-2).map(e=>e.speaker+"「"+e.line+"」あなた「"+e.answer+"」"+e.speaker+"「"+e.reply+"」").join("")+(lesson.beat?lesson.beat+" ":"")+"この場面をいっしょに練習する：「"+lesson.jp+"」"
        :area+"での冒険。"+(lines[game.phase]?.[2]||foes[game.chapter]+"とたたかっている。")+" 二人の今："+bond+"。",
      ai_role:name+"。いっしょに旅をする月のまほうつかい",user_role:"文字を読んでまほうを使う冒険者",
      description:"日本語だけで話してください。英語、ローマ字、翻訳は使わないでください。JLPT "+tier+"レベルの言葉と文法で、短い文で話してください。まず今の場面が分かるように一文で言ってから、「"+word+"」を使った短い質問を一つだけしてください。役のまま、私の返事を待ってください。"}});
  };
  const home=$("#view-home");
  const extra=document.createElement("div");
  extra.id="practice";
  const back=button("← 冒険にもどる",()=>toggle(false),extra);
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
    const [word,kana,,example]=game.deck[game.turn%4];
    return [example,word+"（"+kana+"）"];
  };
  return root;
}
