function lessonGuide(line,name,world,explore,react,roam){
  let session,current,assisted=false;
  const previewChoices=new Map();
  let demo=new URLSearchParams(location.search).get("preview")==="1";
  function leavePreview(){
    previewChoices.clear();
    demo=false;
    const url=new URL(location.href);
    for(const key of ["preview","arc","scene","exercise"])url.searchParams.delete(key);
    history.replaceState(null,"",url);
    start();
  }
  async function preview(arc=0,mission=0,index=0,stage=0,scene=null){
    session?.abort();
    session=new AbortController();
    const {signal}=session;
    state.audio?.pause();
    demo=true;
    current=null;
    line.textContent="Loading preview…";
    banner.replaceChildren();
    try{
      const query=new URLSearchParams({arc,mission,index,stage});
      if(scene!==null)query.set("scene",scene);
      const res=await fetch("/lesson/preview?"+query,{signal});
      if(!res.ok)throw Error();
      const p=await res.json();
      if(signal.aborted)return;
      const url=new URL(location.href);
      if(p.callback&&previewChoices.has(p.callback[0])){
        p.jp=p.callback[1+previewChoices.get(p.callback[0])]+"　"+p.jp;
      }
      url.searchParams.set("arc",p.arc);
      if(scene===null&&p.stage===8)url.searchParams.set("exercise","vocab");
      else url.searchParams.delete("exercise");
      if(scene===null)url.searchParams.delete("scene");
      else url.searchParams.set("scene",scene);
      history.replaceState(null,"",url);
      show(p,true);
    }catch{
      if(signal.aborted)return;
      line.textContent="Preview unavailable.";
      button(line,"Resume lesson",leavePreview);
    }
  }
  function storyStep(p,delta){
    const next=p.order.indexOf(p.scene)+delta;
    if(next===p.order.length){
      if(p.finished)previewChoices.clear();
      return preview((p.arc+1)%p.route.length,0,0,0,0);
    }
    if(next<0)return preview(p.arc-1,0,0,0,10);
    return preview(p.arc,0,0,0,p.order[next]);
  }
  function skip(p){
    if(p.scene!=null)return storyStep(p,1);
    if(p.stage===8){
      if(p.index+1<p.batch_size)return preview(p.arc,p.mission,p.index+1,8);
      if(p.mission+1<p.route[p.arc].missions)return preview(p.arc,p.mission+1,0,8);
      return preview((p.arc+1)%p.route.length,0,0,8);
    }
    if(p.stage>=3)return preview((p.arc+1)%p.route.length);
    const index=p.index;
    const size=p.team.length;
    if(index+1<size)return preview(p.arc,p.mission,index+1,p.stage);
    if(p.mission+1<p.route[p.arc].missions)return preview(p.arc,p.mission+1);
    return preview(p.arc,0,0,3);
  }
  const town=line.closest("#town");
  const scene=town.querySelector("#town-scene");
  const overlay=document.createElement("div");
  overlay.id="region-hud";
  scene.append(overlay);
  const banner=document.createElement("aside");
  banner.id="chapter-banner";
  banner.lang="ja";
  town.querySelector("#town-scene").after(banner);
  const journal=document.createElement("dialog");
  journal.id="roadbook";
  journal.lang="ja";
  town.append(journal);

  function element(parent,tag,text){
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }
  function button(parent,label,fn){
    const b=element(parent,"button",label);
    b.onclick=fn;
    return b;
  }
  function shuffle(values){
    const rest=[...values],out=[];
    while(rest.length)out.push(...rest.splice(Math.floor(Math.random()*rest.length),1));
    return out;
  }
  function stop(){
    session?.abort();
    session=current=null;
    banner.replaceChildren();
    town.classList.remove("studying");
    overlay.replaceChildren();
    journal.close();
  }
  function partyVoice(speaker,text,speed){
    const voice={"レン":"vv:3","シオン":"vv:2","ユイ":"vv:14"}[speaker];
    if(!voice)return playTTS(text,speed);
    state.audio?.pause();
    state.audio=new Audio("/api/tts?"+new URLSearchParams({voice,text,speed}));
    state.audio.sidekick=true;
    state.audio.play().catch(()=>{});
  }
  function book(p){
    journal.replaceChildren();
    button(journal,"閉じる",()=>journal.close());
    element(journal,"h2","旅の記録");
    element(journal,"p","語彙　"+p.vocab_seen+" / "+p.vocab_total+"　・　一週間後 "+p.vocab_retained);
    element(journal,"p","読み　"+p.mastered+" / "+p.total+" 語　·　"+p.completed+" 冊 完了");
    element(journal,"p","一週間後の復習までできた言葉　"+p.retained+" / "+p.total+" 語");
    element(journal,"small","復習の目安　10分 → 1日 → 7日 → 30日 → 90日");
    element(journal,"p","① 聞く　② 読む　③ 思い出す");
    element(journal,"small","すべての言葉に ◆ が三つそろうと、次の巻へ進めるよ。");
    for(const card of p.team){
      element(journal,"p",(card.review?"↻ ":"")+card.word+"　"+"◆".repeat(card.level)+"◇".repeat(3-card.level));
    }
    element(journal,"h3","旅の仲間");
    element(journal,"p","あなた ・ 子どものとき、宿で字をならった。今は、字が読めない人に手紙を読んであげる。");
    element(journal,"p","ミアラ ・ 宿の娘。母がわすれた人をさがす。MP +1");
    if(p.crew.includes("scout"))element(journal,"p","レン ・ 手紙をはこぶ少年。父が帰らない。攻撃 +2");
    if(p.crew.includes("guard"))element(journal,"p","シオン ・ 門を守っていた騎士。地図をかいた兄をさがす。３ターンごとに守る。");
    if(p.arc>=2)element(journal,"p","ユイ ・ 小さいとき、山で道がわからなくなった。おばあちゃんの歌を聞いて、家に帰った。今は自分が歌う。");
    if(p.arc>=5)element(journal,"p","ミアラの母 ・ 宿の窓から見えない灯台を、毎晩かいていた。");
    if(p.arc>=8)element(journal,"p","橋守 ・ 洪水の夜から、橋を渡る人の名前を一人ずつ覚えてきた。");
    if(p.arc>=11)element(journal,"p","レンの父 ・ 自ら記憶の運び手を志願した。息子には一通の手紙を残した。");
    if(p.arc>=12)element(journal,"p","シオンの兄 ・ 逃げる人々の足取りを隠すため、自分の地図に嘘を描いた。");
    if(p.conversations){
      const notes=element(journal,"section","");
      const load=button(notes,"旅の会話 ・ "+p.conversations,async()=>{
        load.disabled=true;
        try{
          const res=await fetch("/lesson/journal",{signal:session.signal});
          if(!res.ok)throw Error();
          const entries=await res.json();
          for(const e of entries.reverse()){
            const item=element(notes,"details","");
            element(item,"summary",p.route[e.arc].title+" ・ "+e.volume+" ・ "+e.speaker);
            element(item,"p",e.line);
            element(item,"p","「"+e.answer+"」");
            element(item,"p",e.reply);
            button(item,"♪",()=>partyVoice(e.speaker,e.reply,1));
          }
          load.remove();
        }catch{load.disabled=false;}
      });
    }
    for(const event of p.history.filter(e=>!e.volume)){
      const entry=element(journal,"details","");
      element(entry,"summary",event.speaker+" ・ "+event.line);
      element(entry,"p","「"+event.answer+"」");
      element(entry,"p",event.reply);
    }
    if(p.request)element(journal,"p",p.request);
    if(p.fight)element(journal,"p","Lv."+p.fight.level+"　"+p.fight.xp+" XP　勝ち "+p.fight.wins+"　薬 "+p.fight.potions);
    if(p.treasures.length)element(journal,"p","宝物　"+p.treasures.join(" ・ "));
    element(journal,"h3","星川の旅路");
    for(const [i,arc] of p.route.entries()){
      if(i%3===0)element(journal,"h3",arc.tier+" ・ "+arc.chapter);
      const cleared=i<p.arc||p.finished;
      const row=element(journal,"p",(cleared?"✓ ":i===p.arc?"▶ ":"◇ ")+arc.tier+"　"+arc.title+"　"+(cleared?arc.missions:i===p.arc?p.mission:0)+"/"+arc.missions);
      if(i===p.arc)row.className="here";
    }
    element(journal,"h3","これまでの物語");
    for(const chapter of [...p.archive].reverse()){
      const entry=element(journal,"details","");
      element(entry,"summary",chapter.title);
      for(const beat of chapter.beats)element(entry,"p",beat);
      if(chapter.ending)element(entry,"p",chapter.ending);
    }
    if(p.credit)element(journal,"small","例文の出典 · "+p.credit+" · www.manythings.org/anki");
    journal.showModal();
    journal.scrollTop=0;
  }
  async function start(){
    stop();
    if(demo){
      const query=new URLSearchParams(location.search);
      return preview(Number(query.get("arc")),0,0,query.get("exercise")==="vocab"?8:0,query.get("scene"));
    }
    session=new AbortController();
    const {signal}=session;
    line.textContent="旅の記録を開いています…";
    try{
      const res=await fetch("/lesson",{signal,cache:"no-store"});
      if(!res.ok)throw Error();
      const p=await res.json();
      if(signal.aborted)return;
      const url=new URL(location.href);
      if(p.callback&&previewChoices.has(p.callback[0])){
        p.jp=p.callback[1+previewChoices.get(p.callback[0])]+"　"+p.jp;
      }
      url.searchParams.set("arc",p.arc);
      if(scene===null&&p.stage===8)url.searchParams.set("exercise","vocab");
      else url.searchParams.delete("exercise");
      if(scene===null)url.searchParams.delete("scene");
      else url.searchParams.set("scene",scene);
      history.replaceState(null,"",url);
      show(p,true);
    }catch{
      if(!signal.aborted){
        line.textContent="記録を開けません。";
        button(line,"もう一度",start);
        button(line,"散歩",explore);
      }
    }
  }
  function show(p,instant=false,keepHint=false){
    const {signal}=session;
    if(!keepHint)assisted=!p.preview&&localStorage.getItem("tera-hint")===String(p.rev);
    current=p;
    town.classList.add("studying");
    let skill="strike",locked=false;
    world.region(p,answer);
    if(instant)world.arrive();
    function hud(data){
      overlay.replaceChildren();
      const arc=data.route[data.arc];
      const location=element(overlay,"section","");
      element(location,"small",arc.tier+"　"+arc.chapter+" ・ "+arc.part+"/3");
      element(location,"b",data.place);
      if(data.trial){
        element(location,"small","復習　"+data.trial+"語");return;
      }
      if(data.stage>=3)return;
      const f=data.fight;
      const stats=element(overlay,"aside","Lv."+f.level+"　♡ "+f.hp+"/"+f.maxhp+"　MP "+f.mana);
      element(stats,"small",({mage:name,scout:"レン",guard:"シオン"})[data.support]+"　"+(3-f.turn%3)+"T");
      if(!f.enemy){
        element(stats,"small","✦ 勝利　"+f.xp+" XP");return;
      }
      const foe=element(overlay,"article","");
      const art=element(foe,"div","");
      art.innerHTML=spiritArt(f.kind).replaceAll('id="fur"','id="roam-fur"').replaceAll('id="iron"','id="roam-iron"').replaceAll("#fur","#roam-fur").replaceAll("#iron","#roam-iron");
      element(foe,"b",(f.boss?"★ ":"")+f.name+" "+f.enemy+"/"+f.total);
      const hp=element(foe,"progress","");
      hp.max=f.total;hp.value=f.enemy;
      element(foe,"small",f.incoming?"次の攻撃 −"+f.incoming:"休み");
    }
    hud(p);
    function progress(data){
      const arc=data.route[data.arc];
      banner.replaceChildren();
      const label=data.scene!=null?"物語 "+(data.order.indexOf(data.scene)+1)+"/"+data.order.length:data.stage===11?"第"+data.mission+"巻 ・ 会話":data.stage===9?"聴解":data.stage===10?"文の組み立て":data.stage===8?"語彙 "+data.vocab_seen+"/"+data.vocab_total:data.stage===7?"ことばの使い方":data.trial?"章の復習":data.stage===6?"出会い":data.stage===5?"探索 "+(data.field+1)+"/3":data.stage===4?"終章":data.stage===3?"分かれ道":"第"+(data.mission+1)+"巻 / "+arc.missions;
      const title=element(banner,"b",data.tier+"　"+data.title+"　"+label);
      title.lang="ja";
      const count=data.team.length?data.team.filter(c=>c.level===3).length+"/"+data.team.length+" ◆　":"";
      if(!data.preview){
        const beads=button(banner,count+"旅の記録",()=>book(data));
        beads.setAttribute("aria-label","旅の記録");
      }
      const narration=data.opening&&data.stage<3?data.request:data.beat;
      const beat=element(banner,"span",narration);
      button(beat,"♪",()=>playTTS(narration,1)).setAttribute("aria-label","物語を聞く");
    }
    progress(p);
    if(p.preview){
      const bar=element(banner,"section","");
      bar.id="preview-controls";
      element(bar,"b","Preview · no saves");
      button(bar,"Resume lesson",leavePreview);
      const chapters=element(bar,"select","");
      chapters.setAttribute("aria-label","Preview chapter");
      p.route.forEach((arc,i)=>chapters.add(new Option(arc.tier+" · "+arc.title,i)));
      chapters.value=p.arc;
      chapters.onchange=()=>preview(Number(chapters.value),0,0,0,p.scene==null?null:0);
      if(p.scene!=null){
        const scenes=element(bar,"select","");
        scenes.setAttribute("aria-label","Story scene");
        const labels=["Party","Landmark 1","Story 1","Landmark 2","Story 2","Story 3","Story 4","Story 5","Landmark 3","Decision","Outcome"];
        p.order.forEach((id,i)=>scenes.add(new Option((i+1)+" · "+(labels[id]||"Conversation "+(id-10)),id)));
        scenes.value=p.scene;
        scenes.onchange=()=>preview(p.arc,0,0,0,Number(scenes.value));
        button(bar,"← Back",()=>storyStep(p,-1)).disabled=p.arc===0&&p.scene===0;
        button(bar,p.finished?"Restart story":"Next scene →",()=>storyStep(p,1));
        button(bar,"Exercises",()=>preview(p.arc));
        button(bar,"Next arc",()=>preview((p.arc+1)%p.route.length,0,0,0,0));
      }else{
      const type=element(bar,"select","");
      type.setAttribute("aria-label","Exercise");
      ["Listen","Read","Recall","Story decision"].forEach((label,i)=>type.add(new Option(label,i)));
      type.add(new Option("Field quest",5));
      type.add(new Option("Party scene",6));
      type.add(new Option("Grammar",7));
      type.add(new Option("Vocabulary",8));
      type.add(new Option("Listening comprehension",9));
      type.add(new Option("Sentence order",10));
      type.value=p.stage;
      type.onchange=()=>preview(p.arc,p.stage===3?0:p.mission,p.stage===8?0:p.index,Number(type.value));
      button(bar,"Next mission",()=>p.mission+1<p.route[p.arc].missions?
        preview(p.arc,p.mission+1):preview((p.arc+1)%p.route.length));
      button(bar,"Next chapter",()=>preview((p.arc+1)%p.route.length));
      button(bar,"Story walkthrough",()=>preview(p.arc,0,0,0,0));
      }
    }
    line.lang="ja";
    line.innerHTML='<strong></strong><p lang="ja"></p><small role="status"></small><div id="lesson-options"></div><div id="lesson-tools"></div>';
    const title=line.querySelector("strong"),phrase=line.querySelector("p"),status=line.querySelector("small");
    const choices=line.querySelector("#lesson-options"),tools=line.querySelector("#lesson-tools");
    title.textContent=p.speaker||name+" · "+["聞く","読み方","思い出す","決断","旅の終わり","さがそう","","文法","語彙","聴解","文の組み立て"][p.stage];
    if(p.narration)title.textContent=p.finished?"旅の終わり":p.title;
    function sentence(){
      if(p.stage>=3){phrase.textContent=p.cue||p.jp;return;}
      const [before,after]=p.jp.split(p.word);
      phrase.replaceChildren(before);
      element(phrase,"mark",p.stage===0?"＿＿":p.word);
      phrase.append(after);
    }
    sentence();
    status.textContent=p.ask||"おかえりなさい。";
    if(p.stage===8&&p.due*1000>Date.now())status.textContent+="　練習 ・ 次の復習 "+new Date(p.due*1000).toLocaleString();
    if(p.trial){
      const due=new Date(p.due*1000);
      status.textContent+=due>Date.now()?"　次の復習 "+due.toLocaleString()+" ・ Practice until then":"　残り "+p.trial;
    }
    if(p.stage<3&&p.fight?.enemy&&!p.preview){
      const bar=element(line,"nav","");
      bar.id="field-skills";
      choices.before(bar);
      const f=p.fight;
      for(const [id,label] of [["strike","⚔ 攻撃 +1 MP"],["ward","◇ 守る"],["burst","✦ 大技 −2 MP"],["potion","薬 ×"+f.potions]]){
        const b=button(bar,label,()=>{
          skill=id;
          for(const item of bar.children)item.setAttribute("aria-pressed",String(item===b));
        });
        b.dataset.move=id;
        b.disabled=id==="burst"&&f.mana<2||id==="potion"&&(!f.potions||f.hp>=f.maxhp);
        b.setAttribute("aria-pressed",String(id==="strike"));
      }
    }
    const lock=()=>{
      locked=true;
      line.querySelectorAll("button,input").forEach(b=>b.disabled=true);
    };
    async function answer(text,spoken=false){
      if(!text.trim()||locked&&!spoken)return;
      if(p.preview){
        const correct=p.replies||p.stage>=3&&p.options[0]===text||p.stage<3&&[p.word,p.kana,p.jp,p.reading].includes(text.trim());
        status.textContent=(correct?"Correct! ":"Try again. ")+p.english;
        if(p.replies){
          if(p.event)previewChoices.set(p.event,p.options.indexOf(text));
          status.textContent=p.replies[p.options.indexOf(text)];
          partyVoice(p.speaker,status.textContent,1);
        }
        react(correct?"joy":"surprise");
        if(p.stage===5&&correct)world.approach(p.objects.indexOf(text));
        if(spoken){choices.replaceChildren();button(choices,"Next →",()=>skip(p));}
        return;
      }
      lock();
      state.audio?.pause();
      try{
        const res=await fetch("/lesson",{method:"POST",signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({rev:p.rev,text,spoken,assisted,skill,lex_id:p.lex_id,trial_word:p.trial?p.word:null})});
        if(res.status===409)return start();
        if(!res.ok)throw Error();
        const {correct,next,feedback,advanced,combat}=await res.json();
        if(signal.aborted)return;
        localStorage.removeItem("tera-hint");
        react(correct?"joy":"surprise");
        if(p.stage===5)world.approach(p.objects.indexOf(text));
        line.querySelector("#field-skills")?.remove();
        current=next;
        if(p.stage<3&&!advanced)hud(next);
        if(combat)overlay.querySelector("article")?.animate([{transform:"translateX(-10px)",filter:"brightness(2)"},{transform:"translateX(0)"}],{duration:330});
        phrase.textContent=p.jp;
        title.textContent=p.stage===6||p.stage===11?p.speaker:advanced?(p.stage===3?(p.arc%3===2?"✦ "+p.tier+" クリア！":"✦ 旅の宝物！"):"✦ 一巻、完成！"):correct?"正解！":"もう一度やってみよう。";
        status.textContent=(combat?combat+" ・ ":"")+feedback+(correct&&assisted?"　今度はヒントなしで！":"");
        choices.replaceChildren();
        tools.replaceChildren();
        progress(next);
        if(advanced&&p.stage!==3){
          const beat=banner.querySelector("span");
          beat.textContent=p.reward;
          beat.className="restored";
          button(beat,"♪",()=>playTTS(p.reward,1)).setAttribute("aria-label","仲間の声");
        }
        button(choices,advanced?"先へ進む →":"次へ →",()=>show(next));
        playback(false);
        partyVoice(p.speaker,p.stage===6||p.stage===7||p.stage===11?feedback:p.jp,1);
      }catch{
        if(signal.aborted)return;
        status.textContent="保存を確認できません。";
        choices.replaceChildren();
        button(choices,"読み直す",start);
      }
    }
    for(const option of shuffle(p.stage===5?p.objects:p.options)){
      const choice=button(choices,option,()=>answer(option));
      if(p.furigana?.[option]){
        choice.setAttribute("aria-label",option);
        choice.replaceChildren();
        const ruby=element(choice,"ruby",option);
        element(ruby,"rt",p.furigana[option]);
      }
    }
    if(p.kana_context){
      element(phrase,"small",p.kana_context);
    }
    if(p.stage===4&&p.overdue)button(choices,"星の復習 ・ "+p.overdue+"語",async()=>{
      const response=await fetch("/lesson?review=true",{signal});
      if(response.ok)show(await response.json());
    });
    if(p.stage===2){
      const input=element(choices,"input","");
      input.placeholder="ひらがな";
      input.setAttribute("aria-label","読み方");
      input.maxLength=80;
      input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)answer(input.value);};
      button(choices,"決定",()=>answer(input.value));
      button(choices,"消す",()=>{input.value=input.value.slice(0,-1);});
      const pad=element(choices,"section","");
      const extras=shuffle([..."あいうえおかさたなはまやらわんつ"]).slice(0,4);
      for(const k of shuffle(new Set([...p.kana,...extras])))button(pad,k,()=>{if(input.value.length<80)input.value+=k;});
    }
    function english(){
      line.querySelector(".english-help")?.remove();
      const help=element(line,"small","");
      help.className="english-help";
      choices.before(help);
      help.lang="en";
      help.hidden=true;
      help.textContent=["Listen and choose the missing word.","Choose the reading.","Enter the reading in hiragana.","Story clue","","Tap a location.","Choose a reply.","Fill the gap.","Choose the matching word or meaning.","Listen and answer.","Choose the third part of the sentence.","Both replies continue the story."][p.stage]+" "+p.english;
      const toggle=button(tools,"English hint",()=>{
        help.hidden=!help.hidden;
        if(!help.hidden&&(p.stage<3||[8,9,10].includes(p.stage))&&current===p)markHint();
        toggle.textContent=help.hidden?"English hint":"Hide English";
      });
    }
    function playback(question){
      function listen(speed){
        if(question&&[1,2,8,10].includes(p.stage)){
          markHint();
          status.textContent="音を聞いて練習しよう。あとでもう一度。";
        }
        partyVoice(p.speaker,p.jp,speed);
      }
      button(tools,"▶ 聞く",()=>listen(1));
      button(tools,"ゆっくり",()=>listen(.72));
      if(!p.preview)button(tools,"散歩",explore);
      button(tools,"世界地図",()=>roam(current));
      if(p.english)english();
      if(p.preview)button(tools,"Skip →",()=>skip(p));
    }
    if(p.stage<3){
      const mic=button(tools,"話す",async()=>{
        lock();
        try{
          const text=await listenForAnswer(mic,msg=>status.textContent=msg,signal);
          if(signal.aborted)return;
          status.textContent="「"+text+"」でいい？";
          choices.replaceChildren();
          button(choices,"決定",()=>answer(text,true));
          button(choices,"やり直す",()=>show(p,true,true));
        }catch(e){
          if(signal.aborted)return;
          show(p,true,true);
          line.querySelector("small").textContent=(e.name==="NotAllowedError"?"マイクを許可してね。":"音声を確認できません。")+p.ask;
        }
      });
    }
    playback(true);
    if(p.stage!==4)button(tools,"ヒント",()=>{
      if([8,9,10].includes(p.stage))markHint();
      if(p.stage>=3){status.textContent=p.ask+"　"+p.hint;return;}
      if(p.stage>0)markHint();
      status.textContent=p.word+"（"+p.kana+"）　"+p.hint+(p.stage>0?"　練習中":"");
      playTTS(p.hint,1);
    });
    if(!p.preview&&p.stage<3)button(tools,"移動を省く",()=>world.arrive());
  }
  function markHint(){
    assisted=true;
    if(!current.preview)localStorage.setItem("tera-hint",String(current.rev));
  }
  function hint(){
    if(!current)return null;
    if([1,2,8,9,10].includes(current.stage))markHint();
    return [current.jp,current.kana?current.word+"（"+current.kana+"）　"+current.hint:current.hint||current.beat];
  }
  return {start,stop,active:()=>!!session,topic:()=>current,hint};
}