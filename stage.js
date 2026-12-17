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
  let react = () => {};
  const challenge = adventure(mood => react(mood));
  const credit = document.createElement("small");
  stage.lastElementChild.append(credit);
  let previousVoice;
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
    let mood, mouth = 0;
    model.internalModel.on("beforeModelUpdate", () => {
      const audio = call.active ? call.audio : state.audio;
      const speaking = audio && !audio.paused && !audio.ended;
      const next = speaking ? "joy" : state.busy ? "smirk" : "neutral";
      if (next !== mood) {
        mood = next;
        react(mood);
        status.textContent = speaking ? "Speaking…" : state.busy ? "Thinking…" : "Ready to practice?";
      }
      const voice = state.settings?.voice || "vv:8";
      if (voice !== previousVoice) {
        previousVoice = voice;
        const names = {"vv:8":"春日部つむぎ","vv:2":"四国めたん","vv:3":"ずんだもん","vv:10":"雨晴はう","vv:14":"冥鳴ひまり"};
        credit.textContent = names[voice] ? "VOICEVOX:" + names[voice] : "Open JTalk";
      }
      mouth += ((speaking ? mouthLevel(audio) : 0) - mouth) * .65;
      model.internalModel.coreModel.setParameterValueById("ParamMouthOpenY", mouth);
      canvas.dataset.mouth = mouth.toFixed(2);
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
