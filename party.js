function partyMenu(roster,canvas,quest,react){
  const current=roster.actors.find(a=>a.id===roster.active);
  const panel=document.createElement("dialog");
  panel.id="party-menu";
  panel.innerHTML=`
    <form method="dialog"><button aria-label="仲間メニューを閉じる">×</button></form>
    <h2></h2><p id="party-line" role="status" lang="ja">何をする？</p>
    <div id="interactions">
      <button id="hello">あいさつ</button><button id="advice">ヒントを聞く</button>
      <button id="party-chat">会話する</button><button id="party-voice">電話する</button>
    </div>
    <details id="memories"><summary>ふたりの記憶</summary><div></div></details>
    <details id="wardrobe"><summary>Live2Dの仲間を変える</summary>
      <label>仲間<select id="actors"></select></label>
      <button id="switch-actor">この仲間にする</button>
      <p>使ってもよい、安全なCubismランタイムのZIPを選んでください。.model3.json を一つと、その .moc3、テクスチャが必要です。ファイルはこのPCの中だけに保存されます。</p>
      <label>仲間の名前<input id="new-name" maxlength="20" placeholder="文字だけ"></label>
      <input id="new-actor" type="file" accept=".zip,application/zip" aria-label="Live2DのZIP">
      <button id="import-actor">仲間に加える</button>
      <p id="party-error" role="status"></p>
    </details>`;
  document.body.append(panel);
  const el=s=>panel.querySelector(s),select=el("select"),message=el("#party-error");
  el("h2").textContent=current.name+"・月のまほうつかい";
  for(const actor of roster.actors) select.add(new Option(actor.name,actor.id));
  select.value=current.id;
  const memories=memoryBook(el("#memories"),current.id,react);
  function open(picker=false){
    if(call.active)return;
    if(panel.open)return;
    el("#memories").open=false;
    el("#wardrobe").open=picker;
    el("#advice").disabled=quest.hidden||(!$("#party-slot").contains(canvas)&&!quest.lessonTopic?.());
    el("#party-voice").disabled=!!state.session;
    el("#party-chat").disabled=!!state.session;
    el("#party-line").textContent=state.session?"今の会話が終わってから、仲間の変更や電話ができます。":"何をする？";
    react();
    panel.showModal();
  }
  canvas.setAttribute("role","button");
  canvas.tabIndex=0;
  canvas.onclick=()=>open();
  canvas.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open();}};
  const launch=document.createElement("button");
  launch.textContent="仲間";
  launch.onclick=()=>open();
  quest.querySelector("header").append(launch);
  const settings=document.createElement("button");
  settings.textContent="Live2Dの仲間・"+current.name;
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
  el("#hello").onclick=async()=>{
    const callback=await memories.greeting();
    if(panel.open)reply([callback||"一緒に冒険しよう！"]);
  };
  el("#advice").onclick=()=>reply(quest.advise());
  el("#party-chat").onclick=()=>{panel.close();$("#camp-chat").click();};
  el("#party-voice").onclick=()=>{panel.close();$("#card-call").click();};
  el("#import-actor").onclick=async e=>{
    const b=e.currentTarget,file=el("#new-actor").files[0];
    if(!file||file.size>96*1024*1024){message.textContent="96 MiBまでのZIPを選んでください。";return;}
    b.disabled=true;
    message.textContent="パッケージを確認しています…";
    try{
      const form=new FormData();
      form.append("model",file);
      form.append("name",el("#new-name").value.trim());
      const r=await fetch("/companions",{method:"POST",body:form});
      const actor=await r.json();
      if(!r.ok)throw Error(typeof actor.detail==="string"?actor.detail:"仲間の名前を入れて、ファイルがそろったパッケージを選んでください。");
      if(!roster.actors.some(a=>a.id===actor.id)){
        roster.actors.push(actor);
        select.add(new Option(actor.name,actor.id));
      }
      select.value=actor.id;
      message.textContent=actor.name+"を加えました。「この仲間にする」で変えられます。";
    }catch(e){message.textContent=e.message;}
    finally{b.disabled=false;}
  };
  el("#switch-actor").onclick=async e=>{
    const chosen=roster.actors.find(a=>a.id===select.value),b=e.currentTarget;
    if(state.session){message.textContent="今の会話が終わってから変えてください。";return;}
    if(chosen.id===current.id){panel.close();return;}
    b.disabled=true;
    try{
      message.textContent="モデルを確認しています…";
      if(chosen.id!=="mao"){
        const preview=await PIXI.live2d.Live2DModel.from(chosen.url,{autoInteract:false,autoUpdate:false});
        preview.destroy({children:true,texture:true,baseTexture:true});
      }
      const saved=await api.post("/api/settings",{tera_actor:chosen.id});
      if(saved.tera_actor!==chosen.id)throw Error();
      location.reload();
    }catch{
      message.textContent="このモデルは読みこめませんでした。前の仲間のままです。";
      b.disabled=false;
    }
  };
}
