function memoryBook(details,actor,react){
  const view=details.querySelector("div");
  let query="",offset=0,request=0;
  function add(parent,tag,value=""){
    const e=document.createElement(tag);
    e.textContent=value;
    parent.append(e);
    return e;
  }
  function button(parent,label,fn){
    const b=add(parent,"button",label);
    b.onclick=fn;
    return b;
  }
  async function api(path,method="GET",data){
    const res=await fetch("/memory"+path,{method,cache:"no-store",
      headers:{"Content-Type":"application/json"},body:data?JSON.stringify({...data,actor}):undefined});
    if(!res.ok)throw Error();
    const result=await res.json();
    if(result.actor&&result.actor!==actor)throw Error();
    return result;
  }
  async function save(path,method,data){
    view.querySelectorAll("button").forEach(b=>b.disabled=true);
    try{
      const result=await api(path,method,data);
      if(result.saved)react();
      await load();
    }catch{
      view.replaceChildren();
      add(view,"p","保存できませんでした。記録を確認してね。");
      button(view,"読み直す",load);
    }
  }
  function editor(parent,text,accept){
    const input=add(parent,"textarea");
    input.maxLength=200;
    input.placeholder="覚えていてほしいこと";
    input.value=text;
    button(parent,"保存",()=>{if(input.value.trim())accept(input.value.trim());});
  }
  async function load(){
    const id=++request;
    view.textContent="読み込み中…";
    let book;
    try{
      book=await api("?q="+encodeURIComponent(query)+"&offset="+offset);
    }catch{
      if(id===request)view.textContent="記録を開けません。ページを更新してね。";
      return;
    }
    if(id!==request)return;
    view.replaceChildren();
    add(view,"p","この仲間とだけ共有。記録はこの家の端末で共通です。");
    const scene=add(view,"section");
    if(!book.chosen){
      add(scene,"strong",book.question);
      button(scene,"♪",()=>playTTS(book.question,1));
      book.options.forEach((label,option)=>button(scene,label,()=>save("/moment","POST",{arc:book.arc,option})));
    }else{
      add(scene,"strong",book.callback||"覚えておくね。少し進んだら、またあいさつしてね。");
      if(book.callback)button(scene,"♪",()=>playTTS(book.callback,1));
    }
    editor(view,"",text=>{offset=0;query="";save("","POST",{text});});
    const input=add(view,"input");
    input.placeholder="記憶を探す";
    input.maxLength=80;
    input.value=query;
    const search=()=>{query=input.value.trim();offset=0;load();};
    input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)search();};
    button(view,"検索",search);
    if(query)button(view,"すべて",()=>{input.value="";search();});
    for(const item of book.items){
      const row=add(view,"section");
      const path="/"+item.id+"?version="+item.version;
      add(row,"p",(item.pinned?"★ ":"")+item.body);
      button(row,item.pinned?"固定を外す":"固定",()=>save(path,"PUT",{text:item.body,pinned:!item.pinned}));
      if(item.arc===null)button(row,"編集",()=>{
        row.replaceChildren();
        editor(row,item.body,text=>save(path,"PUT",{text,pinned:!!item.pinned}));
        button(row,"戻る",load);
      });
      button(row,"忘れる",()=>{
        row.replaceChildren();
        add(row,"p","この記録を消しますか？　会話の履歴は残ります。");
        button(row,"消す",()=>save(path+"&actor="+encodeURIComponent(actor),"DELETE"));
        button(row,"戻る",load);
      });
    }
    if(offset)button(view,"前へ",()=>{offset-=20;load();});
    if(book.more)button(view,"次へ",()=>{offset+=20;load();});
  }
  details.ontoggle=()=>{if(details.open){query="";offset=0;load();}};
  return {greeting:async()=>{
    try{return (await api("")).callback;}catch{return "";}
  }};
}
