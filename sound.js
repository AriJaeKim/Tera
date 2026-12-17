// Reuse one Web Audio graph per player, including the persistent call player.
const speechMeters = new WeakMap();
let playerContext;
function unlockSound() {
  if (!window.AudioContext) return;
  playerContext ??= new AudioContext();
  if (playerContext.state === "suspended") playerContext.resume().catch(() => {});
}
document.addEventListener("pointerdown", unlockSound, true);
document.addEventListener("keydown", unlockSound, true);
function trackSpeech(audio) {
  if (!playerContext || playerContext.state !== "running" || speechMeters.has(audio)) return;
  const meter = playerContext.createAnalyser();
  meter.fftSize = 512;
  const source = playerContext.createMediaElementSource(audio);
  source.connect(meter);
  meter.connect(playerContext.destination);
  speechMeters.set(audio, {meter, samples:new Float32Array(meter.fftSize)});
}
function mouthLevel(audio) {
  const entry = speechMeters.get(audio);
  if (!entry) return .32;
  entry.meter.getFloatTimeDomainData(entry.samples);
  let power = 0;
  for (const sample of entry.samples) power += sample*sample;
  return Math.min(1, Math.sqrt(power/entry.samples.length)*8);
}

// Record only on an explicit tap. Keep recordings in memory and release the
// microphone before waiting for Whisper, even if the server is unavailable.
async function listenForAnswer(button, report, signal) {
  if (!navigator.mediaDevices?.getUserMedia) throw Error("Use the secure phone link or tap a reading.");
  state.audio?.pause();
  const ctx = new AudioContext();
  let stream, timer, node;
  const chunks = [];
  try {
    await ctx.resume();
    stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    signal.throwIfAborted();
    const source = ctx.createMediaStreamSource(stream);
    node = ctx.createScriptProcessor(2048,1,1);
    source.connect(node);
    node.connect(ctx.destination);
    button.textContent = "Stop";
    button.disabled = false;
    report("Listening… Say the word or the whole sentence.");
    await new Promise(resolve => {
      let silence = 0, voiced = 0;
      button.onclick = resolve;
      signal.addEventListener("abort",resolve,{once:true});
      timer = setTimeout(resolve,8500);
      node.onaudioprocess = e => {
        const data = new Float32Array(e.inputBuffer.getChannelData(0));
        chunks.push(data);
        let power = 0;
        for (const x of data) power += x*x;
        if (Math.sqrt(power/data.length) > .014) { voiced += data.length; silence = 0; }
        else silence += data.length;
        if (voiced > ctx.sampleRate*.12 && silence > ctx.sampleRate*.85) resolve();
      };
    });
  } finally {
    clearTimeout(timer);
    node?.disconnect();
    stream?.getTracks().forEach(t => t.stop());
    await ctx.close();
    button.disabled = true;
  }
  signal.throwIfAborted();
  if (!chunks.length) throw Error("No audio. Try again or tap a reading.");
  report("Checking with Whisper…");
  const form = new FormData();
  form.append("audio",new Blob([encodeWav(chunks,ctx.sampleRate)],{type:"audio/wav"}),"answer.wav");
  const res = await fetch("/api/stt",{method:"POST",body:form,signal});
  if (!res.ok) throw Error("Whisper unavailable. Tap a reading instead.");
  const {text} = await res.json();
  if (!text) throw Error("I didn't catch that. Try again or tap a reading.");
  return text;
}
