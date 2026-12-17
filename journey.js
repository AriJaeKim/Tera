function adventure(react, name) {
  const panel = document.createElement("section");
  panel.id = "journey";
  panel.innerHTML = `
    <div class="journey-head"><b>山の旅 · Mountain trail</b><span id="route-status" role="status">Connecting…</span></div>
    <div id="rewards"></div><nav id="stops" aria-label="Journey stops"></nav>
    <div id="mission"></div>`;
  $("#srs-banner").before(panel);
  let data, index, active, busy=false, revealed=false;
  const connection = $("#route-status"), mission = $("#mission");
  function refresh() {
    const count = data.daily.length;
    panel.dataset.level = Math.min(data.level,4);
    const rank = ["Seed","Sprout","Sapling","Blossom"][Math.min(3,data.level-1)];
    $("#rewards").innerHTML = `<div><b>Lv. ${data.level} · ${rank}</b>　${data.xp} XP</div>
      <svg class="sapling" viewBox="0 0 70 55" aria-label="Your growing tree" role="img">
        <ellipse cx="34" cy="49" rx="29" ry="4" fill="#16443e"/>
        <path d="M35 49V27m0 14-11-8m11 3 8-7" fill="none" stroke="#e9b475" stroke-width="4" stroke-linecap="round"/>
        <path d="M34 37Q18 40 17 25Q35 25 34 37M35 32Q35 19 50 20Q49 33 35 32" fill="#b8e59a"/>
        <g class="sprout" fill="#6abda0"><circle cx="23" cy="25" r="12"/><circle cx="46" cy="24" r="14"/><circle cx="34" cy="16" r="13"/></g>
        <g class="fruit" fill="#ffd589"><circle cx="24" cy="26" r="4"/><circle cx="41" cy="14" r="4"/></g>
        <g class="bloom" fill="#ffbdc3"><circle cx="18" cy="19" r="5"/><circle cx="48" cy="27" r="6"/><circle cx="31" cy="9" r="5"/></g>
      </svg>
      <progress aria-label="Level progress" max="60" value="${data.xp%60}"></progress>
      <div>Today · ${Math.min(count,3)}/3 words ${count>=3?"✓":""}　${data.streak} day trail streak</div>`;
    $("#stops").replaceChildren();
    data.places.forEach(([title],n) => {
      const b = document.createElement("button");
      const earned = data.solved.filter(i => Math.floor(i/4)===n).length;
      b.textContent = n>=data.unlocked ? title+" · Locked" : title+" · "+earned+"/4";
      b.disabled = n>=data.unlocked || busy;
      b.setAttribute("aria-pressed",String(n===Math.floor(index/4)));
      b.onclick = () => showCard(firstAt(n));
      $("#stops").append(b);
    });
  }
  function firstAt(n) {
    const choices = [0,1,2,3].map(i => n*4+i);
    return choices.find(i=>!data.solved.includes(i)) ?? choices.find(i=>!data.daily.includes(i)) ?? choices[0];
  }
  function showCard(i) {
    active?.abort();
    active = new AbortController();
    const {signal} = active;
    state.audio?.pause();
    index=i; busy=false; revealed=false;
    refresh();
    const [word,reading,meaning,example,translation] = data.cards[i];
    const group = Math.floor(i/4);
    const options = [0,1,2,3].map(j=>data.cards[group*4+j][1]);
    for (let j=3;j>0;j--) {
      const k=Math.floor(Math.random()*(j+1));
      [options[j],options[k]]=[options[k],options[j]];
    }
    mission.innerHTML = `<div class="objective">${data.places[group][1]} · ${i%4+1}/4</div>
      <div class="question"><strong lang="ja">${word}</strong>
      <div><b>How do you read ${word}?</b><p lang="ja">${example}</p></div></div>
      <div id="answers"></div><div id="coach-tools">
      <button id="hear">Listen</button><button id="slow">Slow</button>
      <button id="say">Speak answer</button></div>
      <p id="response" role="status">Say the word or choose its reading.</p><div id="after"></div>`;
    const report = message => { if(!signal.aborted) $("#response").textContent=message; };
    const say = $("#say");
    function freeze(on) {
      busy=on;
      mission.querySelectorAll("button").forEach(b=>b.disabled=on);
      refresh();
    }
    $("#hear").onclick = () => playTTS(example,1);
    $("#slow").onclick = () => playTTS(example,.73);
    async function attempt(answer, spoken=false) {
      freeze(true);
      const heard = spoken ? "Heard “"+answer+"”. " : "";
      try {
        const res = await fetch("/adventure",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({card:i,answer}),signal});
        if(!res.ok) throw Error();
        const result = await res.json();
        if(signal.aborted) return;
        Object.assign(data,result);
        freeze(false);
        if(!result.correct) {
          react("sadness");
          report(heard+"Try again. "+word+" means “"+meaning+"”.");
          return;
        }
        revealed=true;
        react("joy");
        $("#answers").replaceChildren();
        say.hidden=true;
        const bonus = result.earned>10 ? " · Stop cleared!" : "";
        report(heard+(result.earned ? "+"+result.earned+" XP" : "Practiced today ✓")+bonus+" · "+reading+" · "+meaning+" — "+translation);
        playTTS(example,1);
        $("#after").innerHTML = '<button id="save-word">Save for review</button><button id="role">Roleplay with ' + name + '</button><button id="advance">Next →</button>';
        $("#advance").onclick=()=>{
          const next = (i+1)%(data.unlocked*4);
          showCard(next);
        };
        $("#role").onclick=()=> {
          state.audio?.pause();
          startSession("roleplay",{custom:{title:data.places[group][0]+" · "+word,
            description:"Help me use "+word+" ("+meaning+") in a short dialogue. Ask one question at a time.",
            ai_role:"Friendly local guide",user_role:"Traveler",setting:data.places[group][1]}});
        };
        $("#save-word").onclick=async e=>{
          const b=e.currentTarget; b.disabled=true;
          try {
            const {vocab}=await api.get("/api/vocab");
            if(!vocab.some(v=>v.word===word)){
              const saved=await api.post("/api/vocab",{word,reading,meaning,example,example_en:translation});
              if(!saved.id) throw Error();
            }
            b.textContent="Saved ✓"; refreshDueBadge();
          } catch { b.disabled=false; b.textContent="Retry save"; }
        };
      } catch {
        if(!signal.aborted){freeze(false);report("Connection lost. Reconnect and try again. XP counts once.");}
      }
    }
    for(const answer of options){
      const b=document.createElement("button");
      b.textContent=answer; b.lang="ja"; b.onclick=()=>attempt(answer);
      $("#answers").append(b);
    }
    say.onclick=async function record(){
      freeze(true);
      report("Waiting for microphone…");
      try {
        const answer=await listenForAnswer(say,report,signal);
        if(!signal.aborted) await attempt(answer,true);
      } catch(e) {
        if(!signal.aborted){
          freeze(false);
          report(e.name==="NotAllowedError" ? "Microphone blocked. Allow access or tap a reading." : e.message);
        }
      } finally {
        say.onclick=record;
        say.textContent="Speak answer";
      }
    };
  }
  async function sync() {
    if(document.hidden || busy) return;
    try {
      const response=await fetch("/adventure",{cache:"no-store",signal:AbortSignal.timeout(5000)});
      if(!response.ok) throw Error();
      const fresh=await response.json();
      if(busy) return;
      const changed=!data || fresh.day!==data.day || fresh.xp!==data.xp;
      data=fresh;
      connection.textContent="Synced";
      if(changed && !revealed) {
        const next=data.cards.findIndex((_,i)=>!data.solved.includes(i));
        showCard(next>=0 ? next : firstAt(0));
      } else refresh();
    } catch { connection.textContent="Offline · retrying"; }
  }
  new MutationObserver(()=>{
    if($("#view-home").classList.contains("hidden")){
      if(busy) {active.abort();showCard(index);}
      state.audio?.pause();
    } else sync();
  }).observe($("#view-home"),{attributeFilter:["class"]});
  window.addEventListener("online",sync);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden && busy){active.abort();showCard(index);}
    else sync();
  });
  setInterval(()=>{if(!$("#view-home").classList.contains("hidden")) sync();},20000);
  sync();
  return panel;
}
