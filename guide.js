function lessonGuide(line,name,world,explore,react){
  const places={child:"Bridge",store:"Shop",inn:"Inn",gate:"Gate",chest:"Coffer"};
  let session, current, round=[];
  function stop(){
    session?.abort();
    session=null;
    current=null;
  }
  function button(parent,label,handler){
    const b=document.createElement("button");
    b.textContent=label;
    b.onclick=handler;
    parent.append(b);
    return b;
  }
  async function start(){
    stop();
    if(round.length===5)round=[];
    session=new AbortController();
    const {signal}=session;
    line.textContent="Opening your lesson…";
    try{
      const res=await fetch("/lesson",{signal,cache:"no-store"});
      if(!res.ok)throw Error();
      const p=await res.json();
      if(!signal.aborted)show(p,true);
    }catch{
      if(!signal.aborted){
        line.textContent="Lesson unavailable. ";
        button(line,"Retry",start);
        button(line,"Explore",explore);
      }
    }
  }
  function show(p,instant=false){
    const {signal}=session;
    current=p;
    world.guide(p.location,instant);
    line.innerHTML='<strong></strong><p lang="ja"></p><small role="status"></small><div id="lesson-options"></div><div id="lesson-tools"></div>';
    const title=line.querySelector("strong"),phrase=line.querySelector("p"),status=line.querySelector("small");
    const choices=line.querySelector("#lesson-options"),tools=line.querySelector("#lesson-tools");
    title.textContent=name+" · "+places[p.location]+" · "+(round.length+1)+"/5";
    phrase.textContent=p.stage===2?p.jp.replace(p.word,"＿＿")+" · "+p.en:p.jp;
    status.textContent=p.ask;
    const lock=()=>line.querySelectorAll("button").forEach(b=>b.disabled=true);
    async function answer(text){
      lock();
      state.audio?.pause();
      try{
        const res=await fetch("/lesson",{method:"POST",signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({rev:p.rev,text})});
        if(res.status===409)return start();
        if(!res.ok)throw Error();
        const {correct,next}=await res.json();
        if(signal.aborted)return;
        round.push({word:p.word,kana:p.kana,correct});
        react(correct?"joy":"surprise");
        phrase.textContent=p.jp;
        status.textContent=(correct?"正解！ ":"Let’s revisit this. ")+p.word+" ("+p.kana+") · "+p.meaning+" — "+p.en;
        choices.replaceChildren();
        tools.replaceChildren();
        button(choices,round.length===5?"Recap":"Next →",()=>{
          if(round.length<5)return show(next);
          title.textContent=round.filter(r=>r.correct).length+" / 5 correct";
          phrase.textContent=round.map(r=>(r.correct?"✓ ":"↻ ")+r.word+"・"+r.kana).join("　");
          status.textContent="Missed words return sooner. Your progress is saved.";
          round=[];
          choices.replaceChildren();
          tools.replaceChildren();
          button(choices,"Keep going",()=>show(next));
          button(choices,"Explore",explore);
        });
        playback();
        playTTS(p.jp,1);
      }catch{
        if(signal.aborted)return;
        status.textContent="Couldn’t confirm your save.";
        choices.replaceChildren();
        button(choices,"Reload lesson",start);
      }
    }
    const options=[...p.options];
    while(options.length){
      const [label]=options.splice(Math.floor(Math.random()*options.length),1);
      button(choices,label,()=>answer(label));
    }
    function playback(){
      button(tools,"Listen",()=>playTTS(p.jp,1));
      button(tools,"Slow",()=>playTTS(p.jp,.72));
      button(tools,"Explore",explore);
    }
    const mic=button(tools,"Speak",async()=>{
      lock();
      try{
        const text=await listenForAnswer(mic,msg=>status.textContent=msg,signal);
        if(signal.aborted)return;
        status.textContent="Heard “"+text+"”";
        choices.replaceChildren();
        button(choices,"Submit",()=>answer(text));
        button(choices,"Retry",()=>show(p,true));
      }catch(e){
        if(signal.aborted)return;
        show(p,true);
        line.querySelector("small").textContent=(e.name==="NotAllowedError"?"Microphone blocked.":e.message)+" "+p.ask;
      }
    });
    playback();
    button(tools,"Skip travel",()=>world.guide(p.location,true));
  }
  return {start,stop,active:()=>!!session,topic:()=>current,hint:()=>current?[current.jp,current.word+" · "+current.kana+" · "+current.meaning]:null};
}
