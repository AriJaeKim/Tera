function village(root,name,getGame,send,react){
  const town=document.createElement("div");
  town.id="town";
  town.innerHTML=`<div id="town-scene"></div>
    <div id="town-title"><small>第一章　·　月の誓い</small><h2>星川の里</h2><span>ほしかわのさと</span></div>
    <div id="purse"></div>
    <div id="town-talk"><div id="town-portrait"></div><div id="villager"></div></div>`;
  root.querySelector("header").after(town);
  const jump=document.createElement("button");
  jump.id="town-link";jump.textContent="村";
  root.querySelector("header").append(jump);
  const line=town.querySelector("#villager");
  let world,selected=null,loading=false;
  let lesson,guided=true,journey;
  function roam(p){
    guided=false;
    selected=null;
    lesson.stop();
    journey.start(p);
  }
  function explore(){
    journey.end();
    guided=false;
    lesson.stop();
    world.guide(null);
    welcome();
  }
  function study(){
    journey.end();
    guided=true;
    selected=null;
    lesson.start();
  }
  const words=[["森","もり"],["鍵","かぎ"],["月","つき"]];
  function options(who,jp,note,items){
    line.replaceChildren();
    const speaker=document.createElement("strong");speaker.textContent=who;
    const speech=document.createElement("p");speech.lang="ja";speech.textContent=jp;
    const gloss=document.createElement("small");gloss.lang="ja";gloss.textContent=note;
    const actions=document.createElement("div");
    for(const [label,handler] of items){
      const b=document.createElement("button");b.textContent=label;b.onclick=handler;actions.append(b);
    }
    const listen=document.createElement("button");listen.textContent="♪";listen.title="日本語で聞く";listen.setAttribute("aria-label","日本語で聞く");
    listen.onclick=()=>playTTS(jp,1);
    line.append(speaker,listen,speech,gloss,actions);
    if(selected)playTTS(jp,1);
  }
  function welcome(){
    selected=null;
    const s=getGame();
    if(!s)return;
    const next=s.phase==="victory"?"エピローグ":s.phase==="battle"?"たたかいにもどる":s.phase==="fallen"?"立て直す":"物語を続ける";
    options(name+"・あなたの仲間","どこに行こうか？","かんばんをタップすると、そこまで歩くよ。WASDで歩いて、Eで話せる。",[
      ["レッスン",study],["行き先",()=>options(name,"どこに行こうか？","行きたい場所を選んでね。すぐに着くよ。",[
        ...[["店","store"],["宿","inn"],["ユイ","child"],["宝箱","chest"],["門","gate"]].map(([label,id])=>[label,()=>{
          world.guide(id,true);
          world.guide(null);
          visit(id);
        }]),["もどる",welcome]
      ])],[next+" →",()=>toggle(false)],["話す",()=>root.querySelector("#camp-chat").click()],
      ["練習",()=>{toggle(false);root.querySelector("#training").click();}]
    ]);
  }
  const leave=["はなれる",welcome];
  async function claim(action,answer,label,jp,note){
    const prior=getGame().rev;
    await send(action,answer);
    if(getGame().rev===prior){visit(selected);return;}
    options(label,jp,note,[leave]);
  }
  function visit(id){
    if(guided||!getGame()||town.hidden)return;
    selected=id;
    const s=getGame();
    const done=(who,jp,note)=>options(who,jp,note,[leave]);
    if(id==="gate"){
      options("レイ・門番","準備はいい？",(root.placeName?.()||"冒険")+"へ出発するよ。",[["はい",()=>toggle(false)],["まだ",welcome]]);
    }else if(id==="chest"){
      if(s.chest)return done("古い宝箱","空っぽだ。","もう何も入っていない。");
      options("古い宝箱","宝箱を開ける？","中に何かあるかもしれない。",[["開ける",()=>claim("chest","","古い宝箱","金貨を八枚見つけた！","+8 G")],leave]);
    }else if(id==="inn"){
      if(s.hp===s.maxhp)return done("ハナ・宿の人","元気そうだね！","HPはもういっぱいだよ。");
      if(s.hp===0)return done("ハナ・宿の人","仲間を呼んで！","仲間のところにもどって、立て直そう。");
      if(s.coins<3)return done("ハナ・宿の人","また来てね。","部屋は3 Gです。ユイを手伝うと、お金がもらえるよ。");
      options("ハナ・宿の人","泊まりますか？","3 Gで、HPがぜんぶ回復します。",[["泊まる・3 G",()=>claim("inn","","ハナ・宿の人","おはようございます！","よく休んだ。HPがぜんぶ回復した。")],leave]);
    }else if(id==="store"){
      if(s.coins<5)return done("ソラ・薬屋","お金が足りない。","薬は5 Gです。橋の近くの宝箱を探してみて。");
      options("ソラ・薬屋","薬はいかがですか？","薬を使うと、HPが6回復します。",[["一つください・5 G",()=>claim("buy","","ソラ・薬屋","ありがとう！","薬が一つふえた。")],leave]);
    }else if(id==="child"){
      if(s.errands.includes(s.chapter))return done("ユイ・手紙の配達","ありがとう、助かったよ！","次のボスをたおしたら、また来てね。");
      const [word,kana]=words[s.chapter];
      const choose=k=>k===kana?claim("errand",k,"ユイ・手紙の配達","そうだね！","手紙を正しく読めた。+5 G"):
        options("ユイ・手紙の配達","もう一度、お願い。","ヒント：「"+kana+"」と読むよ。",[["もう一度読む",()=>visit("child")],leave]);
      options("ユイ・手紙の配達","「"+word+"」って、どう読むの？","手紙に「"+word+"」と書いてある。読み方を選んでね。",
        [...words.map(([,k])=>[k,()=>choose(k)]),leave]);
    }
  }
  function visibility(){
    const visible=!town.hidden&&!root.hidden&&!root.closest(".view").classList.contains("hidden")&&!document.hidden;
    world?.show(visible);
    if(!lesson||!guided)return;
    if(!visible)lesson.stop();
    else if(!lesson.active())study();
  }
  function toggle(on){
    town.hidden=!on;
    root.classList.toggle("in-town",on);
    jump.textContent=on?"冒険":"村";
    state.audio?.pause();
    if(on&&journey.active())study();
    else if(on)guided?study():welcome();
    else lesson.stop();
    document.dispatchEvent(new Event("tera-mode"));
    visibility();$("#main").scrollTop=0;
  }
  jump.onclick=()=>toggle(town.hidden);
  document.addEventListener("visibilitychange",visibility);
  document.addEventListener("tera-mode",visibility);
  new MutationObserver(visibility).observe(root.closest(".view"),{attributeFilter:["class"]});
  town.hidden=true;
  function refresh(){
    const s=getGame();
    town.querySelector("#purse").textContent="HP "+s.hp+"/"+s.maxhp+"　薬 "+s.potions+"個　"+s.coins+" G";
    town.querySelector("#town-title small").textContent="第"+["一","二","三"][s.chapter]+"章　·　月の誓い";
    world?.chest(s.chest);
    if(!guided&&!selected&&!journey?.active())welcome();
  }
  async function start(){
    if(loading)return;
    loading=true;
    try{
      world=await (await import("/studio/town.js")).buildTown(town.querySelector("#town-scene"),visit);
      journey=expedition(town,line,world,name,study,explore);
      lesson=lessonGuide(line,name,world,explore,react,roam);
      root.lessonHint=lesson.hint;
      root.lessonTopic=lesson.topic;
      refresh();
      if(!root.hidden && !document.querySelector("#valley[open]") && !root.closest(".view").classList.contains("hidden"))toggle(true);
    }catch(e){console.error(e);town.hidden=true;jump.hidden=true;}
  }
  jump.hidden=true;
  return ()=>{refresh();if(!loading)start().then(()=>{jump.hidden=!world;});};
}
