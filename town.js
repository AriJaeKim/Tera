import * as T from "./three.module.min.js";
import {worldClock,commute} from "./worldclock.js";
import {buildLand} from "./lands.js";

// The town lives in the XZ plane. Its pixel-art residents face a tilted camera.
export async function buildTown(container, visit) {
  const atlas=new Image();
  atlas.src="/studio/town.png";
  await atlas.decode();
  const paint={},loader=new T.TextureLoader();
  await Promise.all(["leaves","stone","roof","timber","water","meadow","plaster"].map(async key=>{
    const map=await loader.loadAsync("/studio/"+key+".png");
    if(key!=="water")map.colorSpace=T.SRGBColorSpace;
    if(key!=="leaves")map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=4;
    paint[key]=map;
  }));
  const renderer=new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:"low-power"});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.3,80);
  scene.background=new T.Color(0xf4c095);
  scene.fog=new T.FogExp2(0xffc6b0,.011);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  container.prepend(renderer.domElement);
  const sun=new T.DirectionalLight(0xffd08e,2.5);
  sun.position.set(-10,13,-9);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.1,far:55});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias=-.0006;
  sun.shadow.normalBias=.018;
  const sky=new T.HemisphereLight(0xfff0fc,0x9e779f,1.28);
  sun.layers.enable(2);sky.layers.enable(2);
  scene.add(sun,sky);
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),groups=new Map();
  const temp=new T.Object3D(), textures=new Map(),materials=new Map();
  let seed=862;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  function texture(key,w,h,draw){
    if(!textures.has(key)){
      const c=document.createElement("canvas");c.width=w;c.height=h;
      const ctx=c.getContext("2d");ctx.imageSmoothingEnabled=false;
      draw(ctx);
      const map=new T.CanvasTexture(c);
      map.colorSpace=T.SRGBColorSpace;
      map.magFilter=T.NearestFilter;map.minFilter=T.NearestFilter;
      textures.set(key,map);
    }
    return textures.get(key);
  }
  function tile(ctx,x,y,dx=0,dy=0){
    ctx.drawImage(atlas,x*17,y*17,16,16,dx,dy,16,16);
  }
  function surface(key,geo,x,y,z,w,h,d,rx=0,ry=0,rz=0,color=0xffffff){
    const id=String(key.uuid ?? key)+geo.type;
    if(!materials.has(id)){
      const opt=typeof key==="number"?{color:key}:{map:key,alphaTest:.38,side:T.DoubleSide};
      materials.set(id,new T.MeshLambertMaterial(opt));
    }
    const mat=materials.get(id);
    if(!groups.has(mat))groups.set(mat,{geo,instances:[]});
    temp.position.set(x,y,z);temp.rotation.set(rx,ry,rz);temp.scale.set(w,h,d);temp.updateMatrix();
    groups.get(mat).instances.push([temp.matrix.clone(),new T.Color(color)]);
  }
  function box(color,x,y,z,w,h,d,rx=0,ry=0,rz=0){surface(color,cube,x,y,z,w,h,d,rx,ry,rz);}
  function panel(map,x,y,z,w,h,angle=0,tint=0xffffff){surface(map,plane,x,y,z,w,h,1,angle,0,0,tint);}
  const terrain=texture("ground",512,512,c=>{
    for(let j=0;j<32;j++)for(let i=0;i<32;i++){
      const x=i-16,z=j-16;
      const path=(Math.abs(x+.5)<1.25||Math.abs(z+.5)<1.45||Math.abs(z-5.5)<.8);
      const stone=path&&random()<.18;
      tile(c,path?1:random()<.08?2:random()<.4?1:0,path?2:0,i*16,j*16);
      if(stone)tile(c,7,3,i*16,j*16);
      c.fillStyle=path?"#8a5d442b":"#15333f52";
      c.fillRect(i*16,j*16,16,16);
      for(let n=0;n<6;n++){
        c.fillStyle=random()<.5?"#59334420":"#ffdf8525";
        c.fillRect(i*16+Math.floor(random()*15),j*16+Math.floor(random()*15),2,1);
      }
    }
  });
  panel(terrain,0,-.02,0,32,32,-Math.PI/2);
  const waterUniform={t:{value:0},ripples:{value:paint.water},daylight:{value:1},wind:{value:0}};
  const river=new T.Mesh(new T.PlaneGeometry(32,2.4),new T.ShaderMaterial({
    uniforms:waterUniform,
    vertexShader:`varying vec3 surface;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        surface=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 surface;
    uniform float t,daylight,wind;
    uniform sampler2D ripples;
    void main(){
      vec2 p=surface.xz;
      vec3 a=texture2D(ripples,p*.11+vec2(.016,.012)*t).rgb;
      vec3 b=texture2D(ripples,p.yx*.17-vec2(.009,.014)*t).rgb;
      vec2 n=(a.rg+b.gr-1.)*(.7+wind*.22);
      vec3 normal=normalize(vec3(n.x,1.,n.y));
      vec3 eye=normalize(cameraPosition-surface);
      vec3 ray=reflect(-eye,normal);
      float rim=pow(1.-max(dot(eye,normal),0.),3.);
      float sun=pow(max(dot(ray,normalize(vec3(-.28,.56,-.83))),0.),42.);
      vec3 deep=mix(vec3(.012,.028,.095),vec3(.016,.16,.21),daylight);
      vec3 c=mix(deep,vec3(.24,.63,.71),clamp(rim+ray.y*.21,0.,1.));
      c+=mix(vec3(.46,.67,1.),vec3(1.,.74,.36),daylight)*sun;
      c+=vec3(.22,.43,.45)*smoothstep(.89,1.32,a.b+b.b*.4);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  river.rotation.x=-Math.PI/2;river.position.set(0,.013,3.45);scene.add(river);
  for(const side of [-1,1]){
    for(let n=-15;n<=15;n++){
      if(Math.abs(n)<2) continue;
      box(0x61515e,n,.06,3.45+side*1.22,.99,.24,.23);
    }
    box(0x713f32,side*1.12,.46,3.45,.11,.12,3.4);
    for(let j=0;j<5;j++)box(0x53323b,side*1.12,.31,1.85+j*.8,.15,.73,.15);
  }
  for(let n=0;n<16;n++)box(n%3?0xaa6741:0xc88954,0,.095,1.91+n*.205,2.22,.18,.194);
  const glow=texture("glow",96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,"#fff3ad");g.addColorStop(.22,"#ff963b99");g.addColorStop(1,"#ff691000");
    c.fillStyle=g;c.fillRect(0,0,96,96);
  });
  const aura=new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.85});
  function light(x,y,z,w){
    const sprite=new T.Sprite(aura);sprite.scale.set(w,w,1);sprite.position.set(x,y,z);
    scene.add(sprite);
  }
  function lantern(x,z){
    box(0x392739,x,.79,z,.11,1.62,.11);
    box(0x533449,x,1.9,z,.5,.09,.46);
    box(0xffd780,x,1.62,z,.29,.5,.3);light(x,1.68,z+.22,2);
    box(0x5a3342,x,1.36,z,.45,.08,.43);
    box(0xaa7345,x,.2,z,.26,.4,.26);
  }
  const roofs=[0x384664,0x78403e];
  function house(x,z,style){
    const wall=texture("wall"+style,80,48,c=>{
      for(let row=0;row<3;row++)for(let col=0;col<5;col++){
        const n=style?0:4;
        tile(c,n+(row===0?1:col===2?2:0),row===0?6:7,col*16,row*16);
      }
    });
    const roof=texture("roof"+style,96,48,c=>{
      for(let j=0;j<3;j++)for(let i=0;i<6;i++)tile(c,(style?4:0)+(i===0?0:i===5?2:1),j===2?5:4,i*16,j*16);
    });
    box(style?0xc38756:0xcac2ac,x,1.15,z,4.8,2.3,3.6);
    panel(wall,x,1.16,z+1.81,4.82,2.33);
    for(const side of [-1,1]){
      const angle=side===1?-.98:.98;
      box(roofs[style],x,3,z+side*1.11,5.55,.21,2.85,-angle*.60);
      if(side===1)panel(roof,x,3.1,z+1.19,5.6,2.87,angle);
      box(0x352a37,x+side*2.36,1.22,z+1.84,.16,2.46,.16);
      box(0x463041,x+side*1.47,1.19,z+1.87,.91,.92,.09);
      box(0xffc568,x+side*1.47,1.19,z+1.94,.73,.72,.06);
      box(0x693c33,x+side*1.47,1.19,z+1.99,.065,.76,.05);
      box(0x693c33,x+side*1.47,1.19,z+1.99,.77,.06,.05);
      light(x+side*1.47,1.19,z+2.05,2.3);
    }
    box(0x51333a,x,3.9,z,5.75,.22,.29);
    box(0x613b34,x,2.23,z+2.36,5.64,.17,.22);
    box(0x4c3c44,x,1.02,z+1.92,1.04,2.04,.17);
    for(let i=-2;i<=2;i++)box(0x915337,x+i*.17,.93,z+2.02,.156,1.84,.12);
    box(0xeab771,x+.24,.95,z+2.11,.09,.09,.1);
    box(0x94818a,x,.12,z+2.21,1.47,.24,.61);
    box(0x655163,x+1.55,3.78,z-.39,.62,1.49,.68);
    box(0x473844,x+1.55,4.52,z-.39,.84,.22,.85);
  }
  house(-4.5,-4,1);house(4.5,-4,0);house(-8.7,7.4,0);house(8.7,7.4,1);
  for(const x of [-1.34,1.34])for(const z of [1.94,5.06,-3.9])lantern(x,z);
  for(const x of [-1.75,1.75]){
    box(0x963736,x,1.75,-6.7,.3,3.5,.32);
    box(0x30293a,x,.41,-6.7,.43,.82,.49);
    box(0xe5a75c,x,.86,-6.7,.44,.09,.48);
  }
  box(0xc04430,0,3.46,-6.7,4.95,.32,.48);
  box(0x35293a,0,3.7,-6.7,5.43,.19,.54);
  box(0xb5422a,0,2.8,-6.7,4.45,.16,.28);
  box(0xe7b055,0,3.1,-6.44,.54,.66,.14);
  for(let i=0;i<10;i++)box(0x757486,0,.1+i*.18,-7.5-i*.47,3.35,.22,.52);
  const trees=[0,1,2].map(id=>texture("tree"+id,48,64,c=>{
    c.fillStyle="#50303a";c.fillRect(20,25,8,39);c.fillRect(16,61,16,3);
    for(const [dx,dy] of [[4,23],[14,30],[26,24],[8,13],[23,10],[16,1]]){
      c.drawImage(atlas,5*17,0,16,16,dx,dy,22,23);
    }
    if(id===1){
      c.globalCompositeOperation="source-atop";
      c.fillStyle="#ed633a96";c.fillRect(0,0,48,51);
    }
  }));
  for(let i=0;i<140;i++){
    const x=random()*30-15,z=random()*28-15;
    if(Math.abs(x)<6.7&&z>-9 || Math.abs(z-3.45)<1.7)continue;
    const size=2.2+random()*3.7;
    panel(trees[i%3],x,size*.48,z,size*.75,size,-.18,i%3===0?0x719da2:0xffdda6);
  }
  for(const [x,z] of [[-6,1.1],[5.8,1.4],[-4,6.3],[4,6.1],[-4.8,8.8],[4.6,8.8],[-2.3,-7],[2.3,-7]]){
    panel(trees[x>0?0:1],x,1.55,z,2.6,3.35,-.15);
  }
  const flower=texture("flower",16,16,c=>tile(c,5,2));
  for(let i=0;i<185;i++){
    const x=random()*17-8.5,z=random()*18-9;
    if(Math.abs(x)<1.5||Math.abs(z)<1.1||Math.abs(z-3.45)<1.4)continue;
    panel(flower,x,.14,z,.42,.44,-.2,random()<.5?0xffdec4:0xe4b4ff);
  }
  for(const [mat,{geo,instances}] of groups){
    const mesh=new T.InstancedMesh(geo,mat,instances.length);
    instances.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.receiveShadow=true;mesh.castShadow=mat.map!==terrain;
    scene.add(mesh);
  }
  const chest=new T.Sprite(new T.SpriteMaterial({map:texture("chest",16,16,c=>tile(c,10,7))}));
  chest.position.set(-2.65,.48,5.55);scene.add(chest);
  const dust=new T.BufferGeometry(),coords=new Float32Array(330);
  for(let i=0;i<coords.length;i+=3){coords[i]=random()*15-7.5;coords[i+1]=random()*3+.1;coords[i+2]=random()*16-8;}
  dust.setAttribute("position",new T.BufferAttribute(coords,3));
  const motes=new T.Points(dust,new T.PointsMaterial({map:glow,transparent:true,size:.18,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(motes);
  // Hand-drawn sprites, two stepping frames plus a resting pose.
  function actor(color,hair,x,z,cloak=false){
    const frames=[0,1,2].map(f=>texture(color+f,24,32,c=>{
      function rect(fill,x,y,w,h){c.fillStyle=fill;c.fillRect(x,y,w,h);}
      const ink="#271e38",skin="#ffd69c";
      rect(ink,6,19,12,10);rect(ink,5,28-(f===1?2:0),6,4);rect(ink,13,28-(f===2?2:0),6,4);
      rect("#804537",7,28-(f===1?2:0),4,2);rect("#804537",14,28-(f===2?2:0),4,2);
      rect(ink,3,17,18,10);rect(color,4,17,16,8);rect("#fff1c6",10,19,4,6);
      rect("#da9754",6,24,12,2);rect(skin,3,22,3,3);rect(skin,18,22,3,3);
      rect(ink,3,5,18,12);rect(ink,5,3,14,16);rect(ink,7,1,10,4);
      rect(hair,4,6,16,10);rect(hair,6,4,12,12);rect(hair,8,2,8,6);
      rect(skin,7,10,10,8);rect(hair,6,8,10,4);rect(hair,7,10,3,4);
      rect("#fff0bd",6,7,3,1);rect("#fff0bd",10,5,4,1);
      rect(ink,9,13,2,3);rect(ink,15,13,2,3);rect("#fff",9,13,1,1);rect("#fff",15,13,1,1);
      rect("#ff9588",7,16,2,1);rect("#ff9588",16,16,2,1);
      if(cloak){rect("#8b2b38",5,18,14,3);rect("#ffc167",6,18,11,1);rect("#cc5151",1,19,5,3);}
      else {rect(color,3,6,18,2);rect("#ffdfa5",17,4,3,4);}
    }));
    const sprite=new T.Sprite(new T.SpriteMaterial({map:frames[0],alphaTest:.4,transparent:false}));
    sprite.scale.set(1.14,1.52,1);sprite.position.set(x,.78,z);
    const shadow=new T.Mesh(new T.CircleGeometry(.48,20),new T.MeshBasicMaterial({color:0x231d32,opacity:.48,transparent:true}));
    shadow.rotation.x=-Math.PI/2;shadow.scale.y=.62;shadow.position.set(x,.038,z);
    scene.add(shadow,sprite);
    return {sprite,shadow,frames};
  }
  const firstParty=scene.children.length;
  const hero=actor("#31599b","#583344",0,5.8,true);
  const friend=actor("#6bbada","#e8e0fa",.9,6.59);
  const scout=actor("#488458","#f4a95f",-1,6.4,true);
  const guard=actor("#815ab5","#292543",1,7.4);
  actor("#ca7050","#653b36",-3.56,-.92);
  actor("#739550","#412e37",3.56,-.92);
  actor("#b54a79","#f7be64",2.64,5.54);
  actor("#794d81","#413659",0,-5.1);
  const village=new T.Group();
  // Only the party members, lights and particles travel.
  scene.children.slice().forEach((obj,i)=>{
    if(!obj.isLight&&obj!==motes&&(i<firstParty||i>=firstParty+8))village.add(obj);
  });
  scene.add(village);
  let animateHero=null,portrait=false;
  import("./traveler.js").then(module=>module.traveler(scene)).then(update=>{
    animateHero=update;
    container.dataset.avatar="aster";
  }).catch(error=>console.warn("Using the travel sprite",error));
  const commuters=[actor("#942f5c","#403453",0,0),actor("#387469","#deb881",0,0),actor("#ad6942","#524765",0,0)];
  let land=null,area=-1,roaming=false,onEnter=null;
  const chunks=new Map();
  const worldX=id=>id%3*32,worldZ=id=>Math.floor(id/3)*32;
  const worldId=(x,z)=>Math.floor((x+16)/32)+3*Math.floor((z+16)/32);
  const makeLand=(id,open)=>buildLand(id,{paint,glow,water:river,climate:waterUniform,seed:852+id*97,open});
  function roster(crew){
    for(const [key,actor] of [["scout",scout],["guard",guard]]){
      actor.sprite.visible=actor.shadow.visible=crew.includes(key);
    }
  }
  function stream(id){
    portrait=false;
    const wanted=new Set();
    for(let n=0;n<15;n++){
      if(Math.abs(worldX(n)-worldX(id))>32||Math.abs(worldZ(n)-worldZ(id))>32)continue;
      wanted.add(n);
      if(chunks.has(n))continue;
      const chunk=makeLand(n,true);
      chunk.root.position.set(worldX(n),0,worldZ(n));
      scene.add(chunk.root);chunks.set(n,chunk);
    }
    for(const [n,chunk] of chunks)if(!wanted.has(n)){
      scene.remove(chunk.root);chunk.dispose();chunks.delete(n);
    }
    area=id;container.dataset.area=id;
    sun.position.set(worldX(id)-10,13,worldZ(id)-9);
    sun.target.position.set(worldX(id),0,worldZ(id));
    sun.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate=true;
    onEnter(id);
  }
  function leaveWorld(){
    if(!roaming)return;
    for(const chunk of chunks.values()){scene.remove(chunk.root);chunk.dispose();}
    chunks.clear();roaming=false;area=-2;onEnter=null;
    sun.position.set(-10,13,-9);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();
    motes.position.set(0,0,0);
  }
  const sites=[[-3,-1.4],[0,-2.5],[3,-1.4]];
  const pins=sites.map((_,i)=>{
    const b=document.createElement("button");
    b.className="landmark";b.hidden=true;b.dataset.site=i;container.append(b);return b;
  });
  function travel(id){
    leaveWorld();
    if(id===area)return;
    if(land){scene.remove(land.root);land.dispose();land=null;}
    area=id;
    village.visible=id===-1;
    container.dataset.area=id;
    if(id>=0){
      land=makeLand(id,false);
      scene.add(land.root);
    }
    lastArea=null;
    renderer.shadowMap.needsUpdate=true;
    pins.forEach(b=>b.hidden=true);
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches)
      renderer.domElement.animate([{opacity:.12},{opacity:1}],{duration:500});
  }
  // Screen-space tilt shift and warm highlights on the sunlit plane.
  const target=new T.WebGLRenderTarget(1,1);
  const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const shader=new T.ShaderMaterial({
    uniforms:{time:waterUniform.t,rain:{value:0},exposure:waterUniform.daylight,world:{value:target.texture},px:{value:new T.Vector2(1,1)}},
    vertexShader:"varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:`uniform sampler2D world;uniform vec2 px;varying vec2 v;
      uniform float time,rain,exposure;
      float drops(vec2 p,float speed){
        p.x+=p.y*.22;
        p*=vec2(95.,6.);
        p.y+=time*speed;
        vec2 cell=floor(p);
        float chance=fract(sin(dot(cell,vec2(17.23,67.91)))*4178.3);
        vec2 d=fract(p)-.5;
        return step(.87,chance)*(1.-smoothstep(.015,.17,length(d*vec2(2.5,1.))));
      }
      void main(){
        float blur=smoothstep(.17,.53,abs(v.y-.48));
        vec3 c=texture2D(world,v).rgb;
        vec3 sum=c;
        for(int i=0;i<8;i++){
          float a=float(i)*2.39996;
          sum+=texture2D(world,v+vec2(cos(a),sin(a))*px*(.5+float(i)*.41)*blur).rgb;
        }
        c=mix(c,sum/9.,min(1.,blur*1.8));
        c*=1.05-0.95*dot(v-.5,v-.5);
        if(rain>.01)c+=vec3(.42,.54,.7)*rain*(drops(v,5.)+drops(v*1.47,6.7));
        c+=mix(vec3(.018,.035,.09),vec3(.18,.09,.035),exposure)*pow(max(0.,1.-distance(v,vec2(.11,1.))),3.);
        c=pow(c/(c+vec3(.86)) * 1.54,vec3(1.14));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  const resize=new ResizeObserver(()=>{
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,1.55,1536/Math.max(w,h));
    renderer.setSize(w*ratio,h*ratio,false);
    target.setSize(Math.round(w*ratio),Math.round(h*ratio));
    shader.uniforms.px.value.set(1/(w*ratio),1/(h*ratio));
    camera.aspect=w/h;
    camera.fov=camera.aspect<.8?43:32;
    camera.updateProjectionMatrix();
  });
  resize.observe(container);
  const stops=[["inn",-3.56,-.92,"宿"],["store",3.56,-.92,"店"],["child",2.64,5.54,"！ユイ"],["chest",-2.65,5.55,"宝箱"],["gate",0,-5.1,"↑ 門"]];
  let leader=hero,follower=friend,pos=leader.sprite.position,goal=pos.clone(),guided=false;
  let route=[],dest=null,previous=0,visible=false;
  function go(x,z,where=null){
    dest=where;route=[];
    z=T.MathUtils.clamp(z,-4.85,6.8);
    x=T.MathUtils.clamp(x,-4.48,4.48);
    if(z>1.75&&z<5.05)x=T.MathUtils.clamp(x,-.77,.77);
    if(z<-1.42)x=T.MathUtils.clamp(x,-1.3,1.3);
    if(pos.z>=5.05&&z<5.05)route.push([0,5.2]);
    if(pos.z<=1.75&&z>1.75)route.push([0,1.48]);
    if(pos.z>1.75&&z<=1.75)route.push([0,1.48]);
    if(pos.z<5.05&&z>=5.05)route.push([0,5.2]);
    if(z<-1.42&&pos.z>=-1.42)route.push([0,-1.2]);
    if(z>=-1.42&&pos.z<-1.42)route.push([0,-1.2]);
    route.push([x,z]);goal.copy(pos);
  }
  const markers=stops.map(([id,x,z,label])=>{
    const b=document.createElement("button");b.textContent=label;b.dataset.place=id;
    b.onclick=()=>go(x<0?x+.72:x>0?x-.72:x,z+.48,id);
    container.append(b);return b;
  });
  const keys=new Set(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  const direction=e=>e.key.toLowerCase().replace("arrow","");
  function keyboard(){return !guided&&visible&&!document.querySelector("dialog[open],.modal:not(.hidden)")&&!document.hidden;}
  window.addEventListener("keydown",e=>{
    if(!keyboard()||e.ctrlKey||e.altKey||e.metaKey||e.target.matches("input,textarea,select"))return;
    const k=direction(e);
    if(["w","a","s","d","up","left","down","right"].includes(k)){e.preventDefault();keys.add(k);}
    if(k==="e"&&!e.repeat&&!roaming){
      const near=stops.find(([,x,z])=>Math.hypot(x-pos.x,z-pos.z)<1.8);
      if(near)visit(near[0]);
    }
  });
  window.addEventListener("keyup",e=>keys.delete(direction(e)));
  window.addEventListener("blur",()=>keys.clear());
  renderer.domElement.onpointerdown=e=>{
    if(guided)return;
    const r=renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),camera);
    const hit=ray.ray.intersectPlane(floor,new T.Vector3());
    if(hit&&roaming){
      route=[];goal.set(hit.x,pos.y,hit.z);
    }else if(hit)go(hit.x,hit.z);
  };
  const projected=new T.Vector3();
  const follow=new T.Vector3(0,0,3.5);
  let lastSecond=-1,lastArea=null,clock;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const cold=new T.Color(0x819be8),warm=new T.Color(0xffca82);
  function atmosphere(now,dt){
    // Shared epoch keeps desktop and phone in sync across fast travel and reloads.
    const seconds=Date.now()/1000;
    const indoor=[7,10,11].includes(area);
    if(Math.floor(seconds)!==lastSecond||area!==lastArea){
      lastSecond=Math.floor(seconds);lastArea=area;
      clock=worldClock(lastSecond);
      container.dataset.weather=clock.weather;
      container.dataset.period=clock.phase;
      container.dataset.forecast=clock.label;
      if(roaming){
        const caption=container.closest("#town").querySelector("#town-title small");
        if(caption)caption.textContent=clock.label;
      }
      const twilight=[2,7,8,10,12,13].includes(area);
      const light=.5-.5*Math.cos(clock.time*Math.PI/120);
      const day=twilight?.1+light*.24:.12+light*.88;
      const wet=indoor?0:clock.weather;
      waterUniform.daylight.value=day;
      waterUniform.wind.value=reduced.matches?0:wet;
      sun.color.copy(cold).lerp(warm,day);
      sun.intensity=(1.28+day*1.52)*(1-wet*.115);
      sky.color.set(0xa4beff).lerp(new T.Color(0xfff3e9),day);
      sky.intensity=1.05+day*.52;
      scene.fog.color.set(0x292451).lerp(new T.Color(0xffc6b0),day);
      scene.fog.density=(area===6?.03:.009)+.012*(1-day)+wet*.003;
    }
    const rain=indoor||reduced.matches?0:Math.max(0,clock.weather-1)*.5;
    shader.uniforms.rain.value+=(rain-shader.uniforms.rain.value)*dt*2;
    for(const [i,npc] of commuters.entries()){
      npc.sprite.visible=npc.shadow.visible=roaming;
      if(!roaming)continue;
      const route=commute({...clock,time:seconds%240},i);
      const x=worldX(area)+route.x,z=worldZ(area)+route.z;
      const p=npc.sprite.position;
      if(Math.abs(x-p.x)>15||Math.abs(z-p.z)>6)p.set(x,.83,z);
      const velocity=T.MathUtils.clamp(x-p.x,-dt*1.25,dt*1.25);
      p.x+=velocity;p.z=z;
      npc.shadow.position.set(p.x,.075,p.z);
      if(velocity)npc.sprite.scale.x=Math.sign(velocity)*1.14;
      npc.sprite.material.map=npc.frames[velocity?1+Math.floor(now/155)%2:0];
    }
  }
  function tick(now){
    if(!visible)return;
    requestAnimationFrame(tick);
    const dt=Math.min(.08,(now-previous)/1000);
    if(dt<.03||document.hidden)return;
    previous=now;
    const prevX=pos.x,prevZ=pos.z;
    if(!keyboard())keys.clear();
    if(keys.size){
      const dx=+(keys.has("right")||keys.has("d"))-+(keys.has("left")||keys.has("a"));
      const dz=+(keys.has("down")||keys.has("s"))-+(keys.has("up")||keys.has("w"));
      route=[];dest=null;
      if(roaming){
        goal.set(pos.x+dx,pos.y,pos.z+dz);
      }else{
      const z=T.MathUtils.clamp(pos.z+dz*dt*3.9,-4.85,6.8);
      const bound=z>1.75&&z<5.05?.78:z< -1.42?1.3:4.48;
      pos.x=T.MathUtils.clamp(pos.x+dx*dt*3.9,-4.48,4.48);
      if(Math.abs(pos.x)<=bound)pos.z=z;
      else if(pos.z>1.75&&pos.z<5.05||pos.z< -1.42)pos.x=prevX;
      goal.copy(pos);
      }
    }
    if(Math.hypot(goal.x-pos.x,goal.z-pos.z)<.045){
      if(route.length){const [x,z]=route.shift();goal.set(x,pos.y,z);}
      else if(dest){const id=dest;dest=null;visit(id);}
    }
    const distance=Math.hypot(goal.x-pos.x,goal.z-pos.z);
    pos.lerp(goal,Math.min(1,dt*(roaming?7.5:5.2)/Math.max(.001,distance)));
    if(roaming){
      const walkable=(x,z)=>{
        if(x< -15||x>79||z< -15||z>143)return false;
        const n=worldId(x,z),u=x-worldX(n),v=z-worldZ(n);
        if(Math.abs(u+4)<1.15||Math.abs(v-3)<1.15)return true;
        if([0,4,5,8,14].includes(n))return Math.abs(u)<1.35&&v>-.95&&v<12||Math.abs(u)<3.55&&v>=-1&&v<4.8;
        return Math.abs(u)<13&&v>=-1&&v<13;
      };
      if(!walkable(pos.x,pos.z)){
        if(walkable(prevX,pos.z))pos.x=prevX;
        else if(walkable(pos.x,prevZ))pos.z=prevZ;
        else {pos.x=prevX;pos.z=prevZ;}
        if(!keys.size){goal.copy(pos);route=[];}
      }
      const next=worldId(pos.x,pos.z);
      if(next!==area)stream(next);
      motes.position.x=pos.x;motes.position.z=pos.z;
    }
    const walking=Math.hypot(pos.x-prevX,pos.z-prevZ)>.002;
    const buddy=follower.sprite.position;
    if(Math.hypot(pos.x-buddy.x,pos.z-buddy.z)>1.5)buddy.lerp(pos,Math.min(1,dt*3.3));
    for(const [companion,side] of [[scout,-1],[guard,1]]){
      const pt=companion.sprite.position;
      const x=pos.x+side*1.15,z=pos.z+1.46;
      pt.lerp(new T.Vector3(x,pt.y,z),Math.hypot(x-pt.x,z-pt.z)>5?1:Math.min(1,dt*6));
    }
    for(const person of [hero,friend,scout,guard]){
      const p=person.sprite.position;
      const h=area===-1&&p.z>1.75&&p.z<5.05?.23:.04;
      p.y=h+.76+(walking?.045*Math.abs(Math.sin(now*.014)):0);
      person.shadow.position.set(p.x,h,p.z);
      person.sprite.material.map=person.frames[walking?1+Math.floor(now/145)%2:0];
    }
    if(pos.x!==prevX)leader.sprite.scale.x=pos.x<prevX?-1.14:1.14;
    follow.lerp(roaming?new T.Vector3(pos.x,0,pos.z-.5):area===-1?new T.Vector3(pos.x*.48,0,pos.z-1.1):new T.Vector3(pos.x*.19,0,-.64+pos.z*.21),Math.min(1,dt*4));
    const close=portrait&&roaming&&animateHero;
    hero.sprite.visible=!animateHero;
    animateHero?.(hero.sprite.position,dt,close,reduced.matches);
    const near=close?3.24:.3;
    if(camera.near!==near){
      camera.near=near;
      camera.updateProjectionMatrix();
      for(const actor of [friend,scout,guard,...commuters]){
        actor.sprite.layers.set(close?1:0);
        actor.shadow.layers.set(close?1:0);
      }
    }
    if(close){
      camera.position.set(pos.x+.32,1.32,pos.z+3.9);
      camera.lookAt(pos.x,.99,pos.z);
    }else{
      camera.position.set(follow.x+1.2,11.2,follow.z+14.2);
      camera.lookAt(follow);
    }
    camera.updateMatrixWorld();
    atmosphere(now,dt);
    waterUniform.t.value=reduced.matches?0:now*.001;motes.position.y=.14*Math.sin(now*.0015);
    const width=container.clientWidth,height=container.clientHeight;
    stops.forEach(([,x,z],i)=>{
      projected.set(x,i===3?1.2:1.85,z).project(camera);
      const px=(projected.x+1)*width/2,py=(1-projected.y)*height/2;
      const b=markers[i];b.hidden=guided||roaming||py<5||py>height-35||px<5||px>width-5;
      b.style.left=Math.min(width-41,Math.max(41,px))+"px";b.style.top=py+"px";
    });
    pins.forEach((b,i)=>{
      if(b.hidden)return;
      const [x,z]=sites[i];
      projected.set(x,1.34,z).project(camera);
      b.style.left=(width<560?(i+.5)*width/3:Math.min(width-60,Math.max(60,(projected.x+1)*width/2)))+"px";
      b.style.top=Math.max(109,(1-projected.y)*height/2)+"px";
    });
    renderer.setRenderTarget(target);
    camera.layers.set(0);
    if(!close)camera.layers.enable(2);
    renderer.render(scene,camera);
    if(close){
      // The portrait stays in front of lanterns and railings on narrow causeways.
      const background=scene.background;
      scene.background=null;
      renderer.autoClear=false;
      renderer.clearDepth();
      camera.layers.set(2);
      renderer.render(scene,camera);
      camera.layers.set(0);
      renderer.autoClear=true;
      scene.background=background;
    }
    renderer.setRenderTarget(null);renderer.render(post,ortho);
  }
  return {
    roam(id,change,crew){
      roster(crew);
      if(!roaming){
        travel(-1);village.visible=false;roaming=true;guided=false;
        leader=hero;follower=friend;pos=hero.sprite.position;
      }
      onEnter=change;
      keys.clear();dest=null;route=[];
      pos.set(worldX(id)-2,.8,worldZ(id)+3);
      goal.copy(pos);follow.set(pos.x,0,pos.z-.5);
      friend.sprite.position.set(pos.x+1,.8,pos.z+.05);
      stream(id);
    },
    portrait(){
      portrait=!portrait;
      return portrait;
    },
    walkTo(id){
      if(!roaming)return;
      keys.clear();
      const x=worldX(area)-4,z=worldZ(area)+3;
      const points=Math.abs(pos.x-x)<1.15?[[x,z]]:[[pos.x,z],[x,z]];
      points.push([x,worldZ(id)+3],[worldX(id)-2,worldZ(id)+3]);
      route=points;goal.copy(pos);
    },
    region(p,onSite){
      roster(p.crew);
      const changed=roaming||area!==p.arc;
      travel(p.arc);
      guided=true;leader=friend;follower=hero;pos=leader.sprite.position;
      const idx=stops.findIndex(s=>s[0]===p.location);
      const [x,z]=p.stage===5?[0,3.1]:[[-2.3,.25],[2.25,.5],[.3,2.25],[-1.7,2.5],[0,.5]][idx];
      route=[];dest=null;goal.set(x,.8,z);
      if(changed||p.preview){
        pos.copy(goal);hero.sprite.position.set(x>.5?x-1.15:x+1.15,.8,z+.65);
        follow.set(x*.19,0,-.64+z*.21);
      }
      pins.forEach((b,i)=>{
        b.hidden=p.stage!==5;
        b.textContent="✦ "+p.objects[i];
        b.onclick=()=>onSite(p.objects[i]);
      });
    },
    approach(i){
      const [x,z]=sites[i];
      goal.set(x*.82,.8,z+1.55);
      pins.forEach(b=>b.hidden=true);
    },
    arrive(){pos.copy(goal);follower.sprite.position.set(pos.x>0?pos.x-1:pos.x+1,.8,pos.z+.4);},
    guide(id,instant=false){
      roster([]);
      if(roaming||area!==-1){
        travel(-1);
        hero.sprite.position.set(0,.8,5.8);friend.sprite.position.set(.9,.8,6.59);
        follow.set(0,0,4.7);
      }
      guided=!!id;
      leader=guided?friend:hero;follower=guided?hero:friend;
      pos=leader.sprite.position;goal.copy(pos);route=[];dest=null;
      if(!id)return;
      const [,x,z]=stops.find(s=>s[0]===id);
      const endX=x*.67,endZ=z+.35;
      if(instant){
        pos.set(endX,.8,endZ);
        follower.sprite.position.set(endX+(x>0?-1.4:1.4),.8,endZ+.42);
        goal.copy(pos);follow.set(endX*.48,0,endZ-1.1);
      }else go(endX,endZ);
    },
    show(on){if(on===visible)return;visible=on;if(on)requestAnimationFrame(tick);else{keys.clear();route=[];dest=null;goal.copy(pos);}},
    chest(taken){chest.visible=!taken;markers[3].textContent=taken?"空っぽ":"宝箱";}
  };
}
