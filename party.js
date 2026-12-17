function partyMenu(roster,canvas,quest,react){
  const current=roster.actors.find(a=>a.id===roster.active);
  const panel=document.createElement("dialog");
  panel.id="party-menu";
  panel.innerHTML=`
    <form method="dialog"><button aria-label="Close companion menu">×</button></form>
    <h2></h2><p id="party-line" role="status">What would you like to do?</p>
    <div id="interactions">
      <button id="hello">Greet</button><button id="advice">Ask for a hint</button>
      <button id="party-chat">Talk in character</button><button id="party-voice">Voice call</button>
    </div>
    <details id="wardrobe"><summary>Change Live2D companion</summary>
      <label>Party member<select id="actors"></select></label>
      <button id="switch-actor">Use companion</button>
      <p>Import a trusted Cubism runtime ZIP you have permission to use. Include one .model3.json, its .moc3 and textures. Files stay on your host PC.</p>
      <label>Companion name<input id="new-name" maxlength="20" placeholder="Letters only"></label>
      <input id="new-actor" type="file" accept=".zip,application/zip" aria-label="Live2D ZIP">
      <button id="import-actor">Add to party</button>
      <p id="party-error" role="status"></p>
    </details>`;
  document.body.append(panel);
  const el=s=>panel.querySelector(s),select=el("select"),message=el("#party-error");
  el("h2").textContent=current.name+" · Moon mage";
  for(const actor of roster.actors) select.add(new Option(actor.name,actor.id));
  select.value=current.id;
  function open(picker=false){
    if(call.active)return;
    if(panel.open)return;
    el("#wardrobe").open=picker;
    el("#advice").disabled=quest.hidden||(!$("#party-slot").contains(canvas)&&!quest.lessonHint?.());
    el("#party-voice").disabled=!!state.session;
    el("#party-chat").disabled=!!state.session;
    el("#party-line").textContent=state.session?"Finish this session before switching or starting a call.":"What would you like to do?";
    react();
    panel.showModal();
  }
  canvas.setAttribute("role","button");
  canvas.tabIndex=0;
  canvas.onclick=()=>open();
  canvas.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}};
  const launch=document.createElement("button");
  launch.textContent="Party";
  launch.onclick=()=>open();
  quest.querySelector("header").append(launch);
  const settings=document.createElement("button");
  settings.textContent="Live2D companion · "+current.name;
  settings.className="btn small";
  settings.onclick=()=>open(true);
  $("#view-settings h1").after(settings);
  const credit=document.createElement("p");
  credit.textContent="This content uses sample data owned and copyrighted by Live2D Inc. The sample data are utilized in accordance with terms and conditions set by Live2D Inc. This content itself is created at the author’s sole discretion.";
  settings.after(credit);
  function reply(line){
    if(!line)return;
    el("#party-line").textContent=line.join("  ");
    playTTS(line[0],1);
  }
  el("#hello").onclick=()=>reply(["一緒に冒険しよう！","Let’s go on an adventure together!"]);
  el("#advice").onclick=()=>reply(quest.advise());
  el("#party-chat").onclick=()=>{panel.close();$("#camp-chat").click();};
  el("#party-voice").onclick=()=>{panel.close();$("#card-call").click();};
  el("#import-actor").onclick=async e=>{
    const b=e.currentTarget,file=el("#new-actor").files[0];
    if(!file||file.size>96*1024*1024){message.textContent="Choose a ZIP up to 96 MiB.";return;}
    b.disabled=true;
    message.textContent="Checking the runtime package…";
    try{
      const form=new FormData();
      form.append("model",file);
      form.append("name",el("#new-name").value.trim());
      const r=await fetch("/companions",{method:"POST",body:form});
      const actor=await r.json();
      if(!r.ok)throw Error(typeof actor.detail==="string"?actor.detail:"Enter a companion name and choose a complete package.");
      if(!roster.actors.some(a=>a.id===actor.id)){
        roster.actors.push(actor);
        select.add(new Option(actor.name,actor.id));
      }
      select.value=actor.id;
      message.textContent="Added "+actor.name+". Choose Use companion to switch.";
    }catch(e){message.textContent=e.message;}
    finally{b.disabled=false;}
  };
  el("#switch-actor").onclick=async e=>{
    const chosen=roster.actors.find(a=>a.id===select.value),b=e.currentTarget;
    if(state.session){message.textContent="Finish the active session before switching.";return;}
    if(chosen.id===current.id){panel.close();return;}
    b.disabled=true;
    try{
      message.textContent="Checking the model…";
      if(chosen.id!=="mao"){
        const preview=await PIXI.live2d.Live2DModel.from(chosen.url,{autoInteract:false,autoUpdate:false});
        preview.destroy({children:true,texture:true,baseTexture:true});
      }
      const saved=await api.post("/api/settings",{tera_actor:chosen.id});
      if(saved.tera_actor!==chosen.id)throw Error();
      location.reload();
    }catch{
      message.textContent="Couldn’t load this model. Your previous companion is still selected.";
      b.disabled=false;
    }
  };
}
