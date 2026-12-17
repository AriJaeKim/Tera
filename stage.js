(async () => {
  const stage = document.createElement("div");
  stage.id = "mao";
  stage.innerHTML = '<canvas aria-label="Mao, Japanese tutor"></canvas><div><strong>まお先生</strong><small>Loading…</small></div>';
  const style = document.createElement("style");
  style.textContent = `
    #mao{display:flex;align-items:center;justify-content:center;gap:12px;background:linear-gradient(115deg,#f4dedc,#fff3de 55%,#d8ece7);border-radius:20px;overflow:hidden;margin-bottom:14px;color:#42303a;flex:none}
    #mao canvas{height:clamp(130px,23dvh,225px);width:auto;cursor:pointer}
    #mao strong,#mao small{display:block}#mao strong{font-size:1.22rem;letter-spacing:.06em}
    #mao small{margin-top:5px;max-width:140px}
    #view-chat #mao{margin:0;border-radius:0}
    #view-chat #mao canvas{height:clamp(85px,18dvh,205px)}
    #call-avatar:has(#mao) .call-face,#call-avatar #mao div{display:none}
    #call-avatar #mao{border-radius:50%;margin:0}#call-avatar #mao canvas{height:150px}
    @media(max-height:520px){#view-chat #mao{display:none}}
  `;
  document.head.append(style);
  const status = stage.querySelector("small");
  const canvas = stage.querySelector("canvas");
  const deck = [
    ["電車","でんしゃ","train","電車で行きます。"],
    ["駅","えき","station","駅はどこですか。"],
    ["切符","きっぷ","ticket","切符を買います。"],
    ["入口","いりぐち","entrance","入口はここです。"],
    ["出口","でぐち","exit","出口はあちらです。"],
    ["学校","がっこう","school","学校に着きました。"]
  ];
  const challenge = document.createElement("section");
  challenge.style.cssText = "padding:16px;border:1px solid #decfbe;border-radius:16px;margin-bottom:16px";
  $("#srs-banner").before(challenge);
  let react = () => {};
  function quiz(i) {
    const [word,reading,meaning,example] = deck[i];
    challenge.innerHTML = `<small>TRAIN TRIP · ${i+1} / ${deck.length}</small>
      <h3>How do you read ${word}?</h3><div class="grade-row" style="flex-wrap:wrap"></div><p aria-live="polite"></p>`;
    const feedback = challenge.querySelector("p");
    const choices = [reading,deck[(i+1)%deck.length][1],deck[(i+3)%deck.length][1]];
    choices.splice(Math.floor(Math.random()*3),0,choices.shift());
    for (const answer of choices) {
      const button = document.createElement("button");
      button.className = "btn small";
      button.style.cssText = "background:#245c59;color:white;padding:9px 11px";
      button.textContent = answer;
      challenge.querySelector("div").append(button);
      button.onclick = () => {
        if (answer !== reading) {
          button.disabled = true;
          feedback.textContent = `Try again. ${word} means “${meaning}”.`;
          react("sadness");
          return;
        }
        react("joy");
        playTTS(example,1);
        challenge.querySelector("div").remove();
        feedback.textContent = `${word} · ${reading} · ${meaning}　${example} `;
        const save = document.createElement("button");
        save.className = "btn small";
        save.textContent = "Save for review";
        save.onclick = async () => {
          save.disabled = true;
          try {
            const {vocab} = await api.get("/api/vocab");
            if (!vocab.some(v => v.word === word)) {
              const result = await api.post("/api/vocab",{word,reading,meaning,example});
              if (!result.id) throw Error();
            }
            save.textContent = "Saved";
            refreshDueBadge();
          } catch { save.disabled = false; save.textContent = "Retry save"; }
        };
        const next = document.createElement("button");
        next.className = "btn small";
        next.textContent = i+1 === deck.length ? "Play again" : "Next →";
        next.onclick = () => quiz((i+1)%deck.length);
        challenge.append(save, " ", next);
      };
    }
  }
  quiz(0);
  const slots = ["#call-overlay","#view-chat","#view-review","#view-home"];
  function place() {
    const view = slots.find(s => !$(s).classList.contains("hidden"));
    if (view === "#call-overlay") $("#call-avatar").append(stage);
    else if (view === "#view-chat") $("#messages").before(stage);
    else if (view === "#view-review") $("#review-area").before(stage);
    else challenge.before(stage);
  }
  const observer = new MutationObserver(place);
  slots.forEach(s => observer.observe($(s),{attributeFilter:["class"]}));
  place();
  try {
    window.PIXI = PIXI;
    const app = new PIXI.Application({view:canvas,width:500,height:500,backgroundAlpha:0,antialias:true});
    app.ticker.maxFPS = 30;
    const [actor] = await api.get("/cast");
    const model = await PIXI.live2d.Live2DModel.from(actor.url,{autoInteract:false});
    model.anchor.set(.5,0);
    model.scale.set(1100/model.height);
    model.position.set(250,-25);
    app.stage.addChild(model);
    react = mood => model.expression(actor.emotionMap[mood]);
    canvas.onclick = () => react("joy");
    let mood;
    model.internalModel.on("beforeModelUpdate", () => {
      const audio = call.active ? call.audio : state.audio;
      const speaking = audio && !audio.paused && !audio.ended;
      const next = speaking ? "joy" : state.busy ? "smirk" : "neutral";
      if (next !== mood) {
        mood = next;
        react(mood);
        status.textContent = speaking ? "Speaking…" : state.busy ? "Thinking…" : "Ready to practice?";
      }
      if (speaking) model.internalModel.coreModel.setParameterValueById("ParamMouthOpenY",
        .15 + .65 * Math.abs(Math.sin(audio.currentTime*15)));
    });
    document.addEventListener("click", e => {
      const grade = e.target.closest("#grades button");
      if (grade) react(grade.matches(".g-good,.g-easy") ? "joy" : "surprise");
    });
    canvas.dataset.ready = "true";
  } catch(error) {
    console.error(error);
    canvas.hidden = true;
    status.textContent = "Avatar unavailable · lessons still work";
  }
})();
