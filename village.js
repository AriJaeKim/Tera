function village(root,name,getGame,send,react){
  const town=document.createElement("div");
  town.id="town";
  town.innerHTML=`<div id="town-scene"></div>
    <div id="town-title"><small>CHAPTER I　·　月の誓い</small><h2>Hoshikawa</h2><span>星川の里</span></div>
    <div id="purse"></div>
    <div id="town-talk"><div id="town-portrait"></div><div id="villager"></div></div>`;
  root.querySelector("header").after(town);
  const jump=document.createElement("button");
  jump.id="town-link";jump.textContent="Village";
  root.querySelector("header").append(jump);
  const line=town.querySelector("#villager");
  let world,selected=null,loading=false;
  let lesson,guided=true;
  function explore(){
    guided=false;
    lesson.stop();
    world.guide(null);
    welcome();
  }
  function study(){
    guided=true;
    selected=null;
    lesson.start();
  }
  const words=[["森","もり","forest"],["鍵","かぎ","key"],["月","つき","moon"]];
  function options(who,jp,en,items){
    line.replaceChildren();
    const speaker=document.createElement("strong");speaker.textContent=who;
    const speech=document.createElement("p");speech.lang="ja";speech.textContent=jp;
    const gloss=document.createElement("small");gloss.textContent=en;
    const actions=document.createElement("div");
    for(const [label,handler] of items){
      const b=document.createElement("button");b.textContent=label;b.onclick=handler;actions.append(b);
    }
    const listen=document.createElement("button");listen.textContent="♪";listen.title="Listen in Japanese";listen.setAttribute("aria-label","Listen in Japanese");
    listen.onclick=()=>playTTS(jp,1);
    line.append(speaker,listen,speech,gloss,actions);
    if(selected)playTTS(jp,1);
  }
  function welcome(){
    selected=null;
    const s=getGame();
    if(!s)return;
    const next=s.phase==="victory"?"Epilogue":s.phase==="battle"?"Resume battle":s.phase==="fallen"?"Regroup":"Continue story";
    options(name+" · Your companion","どこに行こうか？","Where shall we go? Tap a sign to walk there, or use WASD and E.",[
      ["Guided lesson",study],["Destinations",()=>options(name,"どこに行こうか？","Choose a stop to go there now.",[
        ...[["Shop","store"],["Inn","inn"],["Yui","child"],["Chest","chest"],["Gate","gate"]].map(([label,id])=>[label,()=>{
          world.guide(id,true);
          world.guide(null);
          visit(id);
        }]),["Back",welcome]
      ])],[next+" →",()=>toggle(false)],["Talk",()=>root.querySelector("#camp-chat").click()],
      ["Train",()=>{toggle(false);root.querySelector("#training").click();}]
    ]);
  }
  const leave=["Leave",welcome];
  async function claim(action,answer,label,jp,en){
    const prior=getGame().rev;
    await send(action,answer);
    if(getGame().rev===prior){visit(selected);return;}
    options(label,jp,en,[leave]);
  }
  function visit(id){
    if(guided||!getGame()||town.hidden)return;
    selected=id;
    const s=getGame();
    const done=(who,jp,en)=>options(who,jp,en,[leave]);
    if(id==="gate"){
      options("Rei · Gatekeeper","準備はいい？","Ready to leave for "+s.area+"?",[["はい · Depart",()=>toggle(false)],["まだ · Not yet",welcome]]);
    }else if(id==="chest"){
      if(s.chest)return done("Old coffer","空っぽだ。","The chest is empty.");
      options("Old coffer","宝箱を開ける？","Open the treasure chest?",[["開ける · Open",()=>claim("chest","","Old coffer","金貨を八枚見つけた！","You found 8 gold coins.")],leave]);
    }else if(id==="inn"){
      if(s.hp===s.maxhp)return done("Hana · Innkeeper","元気そうだね！","You look well. Your HP is full.");
      if(s.hp===0)return done("Hana · Innkeeper","仲間を呼んで！","Return to your party to regroup.");
      if(s.coins<3)return done("Hana · Innkeeper","また来てね。","A room costs 3 gold. Try helping Yui.");
      options("Hana · Innkeeper","泊まりますか？","Would you like to stay? Recover all HP for 3 gold.",[["泊まる · 3 G",()=>claim("inn","","Hana · Innkeeper","おはようございます！","Good morning! Your health is restored.")],leave]);
    }else if(id==="store"){
      if(s.coins<5)return done("Sora · Apothecary","お金が足りない。","You need 5 gold. Look for the chest near the bridge.");
      options("Sora · Apothecary","薬はいかがですか？","A potion heals 6 HP. Would you like one?",[["一つください · 5 G",()=>claim("buy","","Sora · Apothecary","ありがとう！","One potion added to your bag.")],leave]);
    }else if(id==="child"){
      if(s.errands.includes(s.chapter))return done("Yui · Courier","ありがとう、助かったよ！","Thanks for your help! Come back after the next boss.");
      const [word,kana,meaning]=words[s.chapter];
      const choose=k=>k===kana?claim("errand",k,"Yui · Courier","そうだね！","You read the letter correctly. +5 gold."):
        options("Yui · Courier","もう一度、お願い。","Listen for "+kana+" in the letter.",[["Read again",()=>visit("child")],leave]);
      options("Yui · Courier","「"+word+"」って、どう読むの？","The letter says “"+meaning+"”. How do you read it?",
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
    jump.textContent=on?"Adventure":"Village";
    state.audio?.pause();
    if(on)guided?study():welcome();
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
    town.querySelector("#purse").textContent=s.hp+"/"+s.maxhp+" HP　"+s.potions+" potions　"+s.coins+" G";
    town.querySelector("#town-title small").textContent="CHAPTER "+["I","II","III"][s.chapter]+"　·　月の誓い";
    world?.chest(s.chest);
    if(!guided&&!selected)welcome();
  }
  async function start(){
    if(loading)return;
    loading=true;
    try{
      world=await (await import("/studio/town.js")).buildTown(town.querySelector("#town-scene"),visit);
      lesson=lessonGuide(line,name,world,explore,react);
      root.lessonHint=lesson.hint;
      root.lessonTopic=lesson.topic;
      refresh();
      if(!root.hidden && !document.querySelector("#valley[open]") && !root.closest(".view").classList.contains("hidden"))toggle(true);
    }catch(e){console.error(e);town.hidden=true;jump.hidden=true;}
  }
  jump.hidden=true;
  return ()=>{refresh();if(!loading)start().then(()=>{jump.hidden=!world;});};
}
