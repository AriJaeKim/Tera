import * as T from "./three.module.min.js";

// One short, seeded shrine road per chapter. Batch the scenery by geometry.
export function walk(root, game, offer) {
  const renderer = new T.WebGLRenderer({antialias:true,alpha:true});
  const dialog=document.createElement("dialog");
  dialog.id="valley";
  dialog.innerHTML=`<div id="vista"></div><header><b>${game.area} · 参道</b><button>Return</button></header>
    <div id="shrine-action"><p role="status"></p><div></div></div>`;
  root.append(dialog);
  dialog.showModal();
  const $v=s=>dialog.querySelector(s);
  $v("header button").onclick=()=>dialog.close();
  const vista=$v("#vista"), hint=$v("p"), controls=$v("#shrine-action div");
  vista.style.backgroundImage="url(/landscape/"+game.chapter+")";
  vista.append(renderer.domElement);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(61,1,.08,95);
  scene.fog=new T.FogExp2([0x486098,0xbd8199,0x3864ab][game.chapter],.038);
  const hemi=new T.HemisphereLight(0xcbdcff,0x8875a9,1.55);
  const sun=new T.DirectionalLight(0xffdfba,2.15);
  sun.position.set(-8,14,-6);
  scene.add(hemi,sun);
  let seed=12671+game.chapter*37;
  const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
  const box=new T.BoxGeometry(), rock=new T.DodecahedronGeometry(1,0),
        cloud=new T.IcosahedronGeometry(1,1), pole=new T.CylinderGeometry(.8,1,1,10),
        grass=new T.ConeGeometry(.5,1,3);
  const batches=new Map(), dummy=new T.Object3D();
  function add(geo,color,x,y,z,w,h,d,tilt=0,yaw=0) {
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,yaw,tilt);
    dummy.updateMatrix();
    if(!batches.has(geo))batches.set(geo,[]);
    batches.get(geo).push([dummy.matrix.clone(),new T.Color(color)]);
  }
  const moss=[0x316963,0x315b61,0x407667,0x639969];
  const leaves=[[0xe991b7,0xffb2c3,0xc55c99,0xf9b4c9],[0xec8750,0xedb047,0xd65552,0xffba6c],[0x7c8fcf,0x9daae0,0x615ba2,0xa6c7f6]][game.chapter];
  const pick=a=>a[Math.floor(rand()*a.length)];
  add(box,0x264854,0,-.45,0,66,.72,80);
  for(let i=0;i<62;i++){
    const z=19-i*.74;
    for(let j=-1;j<=1;j++)add(box,pick([0x767891,0x656c86,0x81839a,0x6e7692]),j*1.18,.004,z,1.155,.09,.709,0,(rand()-.5)*.025);
    for(const side of [-1,1]){
      const x=side*(2.5+rand()*4);
      add(rock,pick(moss),x,-.35,z,Math.min(1.8,Math.abs(x)-1.8),.55+rand()*.45,1.3);
      for(let j=0;j<23;j++){
        const xx=side*(1.77+rand()*2.95);
        add(grass,pick(moss),xx,.13+rand()*.14,z+rand(),.15,.22+rand()*.58,.14,rand()-.5);
        if(rand()<.09)add(rock,pick(leaves),xx,.32+rand()*.24,z,.056,.045,.06);
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<23;i++){
      const x=side*(4+rand()*7),z=18-i*2.5+rand(),h=3.8+rand()*4;
      add(pole,0x422f4c,x,h*.5,z,.18+rand()*.27,h,.29,side*.12);
      for(let j=0;j<6;j++){
        const offset=rand()*5-2.5;
        add(pole,0x493650,x+offset*.5,h-.95,z,.105,2.9,.11,-offset*.38);
        add(cloud,pick(leaves),x+offset,h+rand()*1.6-.6,z+rand()*2-1,1.7+rand(),.75+rand(),2.1,rand()*.3);
      }
    }
  }
  // A curved lintel built from short tangent segments, with a gilded crest.
  function gate(z,scale) {
    const beam=(c,x,y,w,h,d,angle=0)=>add(box,c,x*scale,y*scale,z,w*scale,h*scale,d*scale,angle);
    for(const side of [-1,1]){
      beam(0xc63f32,side*2.1,2.32,.36,4.64,.4,side*.045);
      beam(0x242139,side*2.19,.43,.48,.86,.51);
      beam(0xeabd68,side*2.17,.87,.44,.07,.45);
      beam(0x28213b,side*2.02,4.32,.59,.3,.55);
    }
    beam(0xc74a3b,0,3.6,5.55,.24,.34);
    beam(0xd05440,0,4.48,6.25,.24,.5);
    for(let n=-8;n<=8;n++){
      beam(0x27273d,n*.4,4.64+n*n*.0043,.428,.23,.67,n*.021);
      beam(0xe7ad60,n*.4,4.52+n*n*.0043,.428,.042,.68,n*.021);
    }
    add(box,0xffcc74,0,4.02*scale,z+.25*scale,.62*scale,.93*scale,.16);
    add(box,0x2c2440,0,4.02*scale,z+.36*scale,.51*scale,.81*scale,.15);
    add(box,0xffd56b,0,4.02*scale,z+.46*scale,.24*scale,.24*scale,.1,.785);
  }
  gate(5,1);gate(-5,.97);gate(-16,1.25);
  const glowCanvas=document.createElement("canvas");glowCanvas.width=glowCanvas.height=128;
  const brush=glowCanvas.getContext("2d"),gradient=brush.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,"#fffadb");gradient.addColorStop(.16,"#ffc56baa");gradient.addColorStop(1,"#ff923300");
  brush.fillStyle=gradient;brush.fillRect(0,0,128,128);
  const tex=new T.CanvasTexture(glowCanvas);
  const aura=new T.SpriteMaterial({map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const lamp=new T.BoxGeometry();
  aura.opacity=.34;
  for(let z=13;z>=-22;z-=4)for(const side of [-1,1]){
    const x=side*1.98;
    add(box,0x272438,x,.62,z,.17,1.25,.17);
    add(box,0x373048,x,1.16,z,.5,.09,.5);
    add(lamp,0xffdd91,x,1.45,z,.37,.55,.37);
    add(box,0x312d49,x,1.78,z,.6,.12,.6);
    add(rock,0xb18754,x,1.9,z,.12,.15,.12);
    for(const dx of [-.19,.19])add(box,0x42324a,x+dx,1.45,z+.18,.04,.56,.04);
    const light=new T.Sprite(aura);light.position.set(x,1.44,z+.23);light.scale.setScalar(1.85);scene.add(light);
  }
  for(let i=0;i<320;i++){
    const x=(rand()-.5)*3.5;
    add(rock,pick(leaves),x,.062,rand()*37-20,.017+rand()*.03,.009,.048,0,rand()*6);
  }
  const ramp=new T.DataTexture(new Uint8Array([62,118,189,250]),4,1,T.RedFormat);
  ramp.needsUpdate=true;
  const toon=new T.MeshToonMaterial({gradientMap:ramp}), lit=new T.MeshBasicMaterial();
  for(const [geo,list] of batches){
    const mesh=new T.InstancedMesh(geo,geo===lamp?lit:toon,list.length);
    list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    scene.add(mesh);
  }
  const dust=new T.BufferGeometry(), coords=new Float32Array(900);
  for(let i=0;i<coords.length;i+=3){
    coords[i]=rand()*10-5;coords[i+1]=rand()*7;coords[i+2]=rand()*39-23;
  }
  dust.setAttribute("position",new T.BufferAttribute(coords,3));
  const petals=new T.PointsMaterial({color:leaves[1],size:.055,map:tex,transparent:true,opacity:.88,depthWrite:false});
  scene.add(new T.Points(dust,petals));
  const rune=new T.Mesh(new T.OctahedronGeometry(.41),new T.MeshBasicMaterial({color:0xffdf84,wireframe:true}));
  rune.position.set(0,1.45,-15);scene.add(rune);
  const halo=new T.Sprite(aura.clone());halo.material.opacity=1;halo.position.copy(rune.position);halo.scale.setScalar(3.5);scene.add(halo);
  const target=new T.Vector3(0,1.55,14), keys=new Set();
  camera.position.copy(target);
  const controller=new AbortController(), opts={signal:controller.signal};
  window.addEventListener("keydown",e=>{if(["ArrowUp","ArrowLeft","ArrowDown","ArrowRight"].includes(e.key))e.preventDefault(); keys.add(e.key.toLowerCase());},opts);
  window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()),opts);
  window.addEventListener("blur",()=>keys.clear(),opts);
  const ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0);
  renderer.domElement.addEventListener("pointerdown",e=>{
    const box=renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2(2*(e.clientX-box.left)/box.width-1,1-2*(e.clientY-box.top)/box.height),camera);
    const hit=ray.ray.intersectPlane(ground,new T.Vector3());
    if(hit)target.set(hit.x,1.55,hit.z);
    else target.z=-13;
  },opts);
  const resize=new ResizeObserver(()=>{
    const w=vista.clientWidth,h=vista.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
    renderer.setSize(w,h);
    camera.aspect=w/h;camera.updateProjectionMatrix();
  });
  resize.observe(vista);
  let near=null, claimed=game.shrines.includes(game.chapter), submitting=false;
  function updatePrompt(atShrine){
    near=atShrine;
    controls.replaceChildren();
    if(!near){
      hint.textContent="Tap the path or use WASD to walk to the glowing seal.";
      const b=document.createElement("button");
      b.textContent="Walk to the seal";
      b.onclick=()=>target.set(0,1.55,-13);
      controls.append(b);
    } else if(claimed) hint.textContent="The shrine is quiet. You claimed its potion.";
    else {
      const [word,kana,meaning]=game.deck[3];
      hint.textContent="Read "+word+" ("+meaning+") to receive a potion.";
      for(const [,reading] of game.deck){
        const b=document.createElement("button");b.textContent=reading;
        b.onclick=async()=>{
          if(submitting)return;
          if(reading!==kana){hint.textContent="The seal stays dark. Try "+word+" again.";return;}
          submitting=true;claimed=await offer(reading);submitting=false;
          hint.textContent=claimed?"Seal restored! +1 potion.":"Couldn’t save. Return and try again.";
          if(claimed)controls.replaceChildren();
        };
        controls.append(b);
      }
    }
  }
  let last=performance.now();
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setAnimationLoop(now=>{
    const dt=Math.min(.06,(now-last)/1000);
    if(dt<.025)return;
    last=now;
    const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
    const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
    if(dx||dz)target.set(camera.position.x+dx,1.55,camera.position.z+dz);
    target.x=T.MathUtils.clamp(target.x,-1.35,1.35);target.z=T.MathUtils.clamp(target.z,-13,14);
    const distance=camera.position.distanceTo(target);
    camera.position.lerp(target,Math.min(1,dt*5.5/Math.max(distance,.001)));
    camera.lookAt(camera.position.x*.86,1.68,camera.position.z-6);
    const arrived=camera.position.z<-11;
    if(arrived!==near&&!submitting)updatePrompt(arrived);
    if(!reduced){
      rune.rotation.y=now*.001;
      for(let i=1;i<coords.length;i+=3){
        coords[i]-=dt*.54;
        if(coords[i]<0)coords[i]=7;
      }
      dust.attributes.position.needsUpdate=true;
    }
    renderer.render(scene,camera);
  });
  dialog.addEventListener("close",()=>{
    renderer.setAnimationLoop(null); controller.abort(); resize.disconnect();
    scene.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
    for(const geo of batches.keys())geo.dispose();
    for(const obj of [rune.geometry,rune.material,dust,petals,ramp,toon,lit,tex,aura,halo.material])obj.dispose();
    renderer.dispose();renderer.forceContextLoss();dialog.remove();
  },{once:true});
}
