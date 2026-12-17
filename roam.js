// One coordinate system for free travel. Story progression remains on the server.
function expedition(town,line,world,name,study,home){
  const map=document.createElement("dialog");
  map.id="atlas";
  town.append(map);
  const scene=town.querySelector("#town-scene");
  const dock=document.createElement("nav");
  dock.id="wayfinder";
  scene.after(dock);
  const crew={
    mage:{name,role:"魔法使い",effect:"MP +1",voice:null,speed:1},
    scout:{name:"レン",role:"道案内",effect:"攻撃 +2",voice:"vv:3",speed:1.13},
    guard:{name:"シオン",role:"騎士",effect:"守り",voice:"vv:2",speed:.91}
  };
  // Ren notices opportunities and speaks casually. Shion is careful and polite.
  const lines=[
    ["おっ、魚だ！　見える？","橋の上では、ゆっくり歩きましょう。"],
    ["いいにおい！　パン、ある？","朝ごはんのあとで行きましょう。"],
    ["ねえ、あの白い箱、何？","ユイさんを待ちましょう。"],
    ["おい、鈴の音だ！","何回聞こえましたか。"],
    ["旗を見て！　まだだめだ。","風が弱くなるまで待ちましょう。"],
    ["あの光、海の上まで行くぞ！","大切な人の声を聞いてください。"],
    ["赤い店から見ようぜ。","品物に印がないか確認しましょう。"],
    ["見てよ、この本、まだあったかい！","紙を破らないよう、気をつけてください。"],
    ["あいつ、何か隠してるな。","まずは最後までお話を伺いましょう。"],
    ["砂が上に流れてるぞ！","焦っては、かえって遠回りです。"],
    ["二枚とも本物ってことはないよな？","星の位置を照らし合わせてみましょう。"],
    ["みんな、本当は話したいんだろ？","発言の意図を慎重に読み取りましょう。"],
    ["思い出に値段なんてつくかよ。","例外の規定を見落とさないでください。"],
    ["今さら謝られてもなあ。","悔いを言葉にするのにも勇気が要ります。"],
    ["やっと朝だ。長かったな！","共に歩めたことを誇りに思います。"]
  ];
  let data,here=0,roaming=false,saving=false;
  function el(parent,tag,text){
    const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  }
  function button(parent,text,act){
    const b=el(parent,"button",text);b.onclick=act;return b;
  }
  function say(id,text){
    const member=crew[id];
    if(!member.voice)return playTTS(text,1);
    state.audio?.pause();
    const url=new URLSearchParams({voice:member.voice,speed:member.speed,text});
    state.audio=new Audio("/api/tts?"+url);
    state.audio.sidekick=true;
    state.audio.play().catch(()=>{});
  }
  function speech(id){
    if(id==="mage")return here===data.arc?data.beat:"ここもきれいだね。少し歩こうか。";
    if(Math.floor(here/3)>Math.floor(data.arc/3))return id==="scout"?"わあ、遠くまで来たね！":"きれいですね。少し休みましょうか。";
    return lines[here][id==="scout"?0:1];
  }
  function talk(id,play=true){
    const member=crew[id],text=speech(id);
    line.replaceChildren();
    el(line,"strong",member.name+" ・ "+member.role);
    button(line,"♪",()=>say(id,text));
    el(line,"p",text);
    el(line,"small","３ターンごとに "+member.effect+"　・　"+(data.visits[here]?"休みました":"初めての休み　+5 XP・薬 +1"));
    const actions=el(line,"div","");
    for(const key of data.crew)button(actions,crew[key].name,()=>talk(key));
    if(!data.preview)button(actions,member.name+"と休む",()=>rest(id)).id="camp-rest";
    if(play)say(id,text);
  }
  async function rest(id){
    if(saving)return;
    saving=true;
    const place=here,save=data;
    try{
      const res=await fetch("/lesson/camp",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({rev:save.rev,region:place,support:id})});
      if(!res.ok)throw Error();
      const result=await res.json();
      if(!roaming||data!==save)return;
      if(localStorage.getItem("tera-hint")===String(save.rev))localStorage.setItem("tera-hint",String(result.rev));
      Object.assign(data,result);
      if(here!==place)return;
      talk(id,false);
      const reply={mage:"いっしょに行こうね。",scout:"よし、ぼくにまかせて！",guard:"私がお守りします。"}[id];
      line.querySelector("p").textContent=reply;
      line.querySelector("small").textContent=(result.first?"薬 +1　5 XP ・ ":"")+crew[id].effect;
      say(id,reply);
    }catch{
      if(roaming)line.querySelector("small").textContent="保存できません。旅にもどってください。";
    }finally{saving=false;}
  }
  function observe(){
    const period=Number(scene.dataset.period||0),weather=Number(scene.dataset.weather||0);
    const lines=["朝ごはんを作るよ。","店に行こう。","お昼だよ。パンを食べよう。","そろそろ家に帰ろう。","もう夜だね。おやすみ。"];
    const rain=["空が青いね。","風が気持ちいいね。","雨だ。かさを持って行こう。","風が強いよ。家にいよう。"];
    const night=period===0||period===4;
    const text=weather>1?rain[weather]:night?lines[period]:weather===1?rain[1]:lines[period];
    line.replaceChildren();
    el(line,"strong",name+" ・ "+scene.dataset.forecast);
    el(line,"p",text);
    button(line,"▶ 聞く",()=>say("mage",text));
    button(line,"仲間",()=>talk(data.support,false));
    say("mage",text);
  }
  function openMap(){
    map.replaceChildren();
    button(map,"閉じる",()=>map.close());
    el(map,"h2","星川の世界");
    el(map,"p",scene.dataset.forecast||"");
    el(map,"p","✦ 物語　◆ 今ここ　✓ 休んだ場所");
    const grid=el(map,"section","");
    data.atlas.forEach((label,id)=>{
      const b=button(grid,(id===data.arc?"✦ ":"")+(id===here?"◆ ":"")+(data.visits[id]?"✓ ":"")+label,()=>{
        map.close();world.roam(id,enter,data.crew);
      });
      b.dataset.region=id;
    });
    el(map,"p","場所を選ぶとすぐに移動します。物語は進みません。");
    map.showModal();
  }
  function enter(id){
    here=id;
    town.querySelector("#town-title small").textContent="星川　・　"+(data.visits[id]?"✓":"◇");
    town.querySelector("#town-title h2").textContent=data.atlas[id];
    dock.replaceChildren();
    button(dock,"地図",openMap);
    button(dock,"空を見る",observe);
    const camera=button(dock,"旅人",()=>{camera.textContent=world.portrait()?"全体":"旅人";});
    for(const [label,delta,ok] of [["←",-1,id%3>0],["↑",-3,id>=3],["↓",3,id<12],["→",1,id%3<2]]){
      if(ok)button(dock,label+" "+data.atlas[id+delta],()=>world.walkTo(id+delta)).dataset.walk=id+delta;
    }
    button(dock,"村",home);
    button(dock,"物語に戻る",study);
    talk(data.support,false);
  }
  return {
    start(p){roaming=true;data=p;town.classList.add("roaming");world.roam(p.arc,enter,p.crew);},
    end(){roaming=false;map.close();town.classList.remove("roaming");dock.replaceChildren();},
    active:()=>roaming
  };
}
