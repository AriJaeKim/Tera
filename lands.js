import * as T from "./three.module.min.js";

// Expedition sets share the village renderer, party, light sprites and atlases.
// Instance repeated masonry, planks and foliage; only one set is resident.
export function buildLand(id,{paint,glow,water,climate,seed,open=false}){
  const root=new T.Group(), batches=new Map(), temp=new T.Object3D();
  const cube=new T.BoxGeometry(), gem=new T.OctahedronGeometry();
  // Keep shared paint maps alive while disposing each streamed geometry batch.
  const surfaces=new Map();
  for(const name of ["stone","meadow","timber","roof","plaster","leaves"]){
    const geometry=name==="leaves"?new T.PlaneGeometry():new T.BoxGeometry();
    geometry.userData.surface=name;
    surfaces.set(name,geometry);
  }
  const painted=(name,...v)=>put(surfaces.get(name),...v);
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  function put(shape,color,x,y,z,w,h,d,rz=0,ry=0){
    if(!batches.has(shape))batches.set(shape,[]);
    temp.position.set(x,y,z);temp.rotation.set(0,ry,rz);temp.scale.set(w,h,d);
    temp.updateMatrix();
    batches.get(shape).push([temp.matrix.clone(),new T.Color(color)]);
  }
  const box=(...v)=>put(cube,...v);
  const stone=0x736980,ink=0x30273e,wood=0x844e37,gold=0xe6ab4f,ivory=0xffe2ad;
  const flare=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,transparent:true,depthWrite:false});
  function lamp(x,y,z,size=1.6){
    box(0xffe18c,x,y,z,.21,.32,.21);
    const s=new T.Sprite(flare);s.position.set(x,y,z+.1);s.scale.setScalar(size);root.add(s);
  }
  const floor=[0x495b58,0x39684e,0x414167,0x356961,0x585667,0x64676b,0x65586b,0x71443a,0x34304b,0xc88b4b,0x34385c,0x655965,0x47506a,0x504853,0x598b79][id];
  const woods=[1,2,3,13,14].includes(id),inside=[7,10,11].includes(id);
  const sea=[0,4,5,8,14].includes(id);
  const fluid=water.clone();
  if(sea){
    fluid.position.set(0,-.27,0);fluid.scale.y=32/2.4;
    root.add(fluid);
  }else box(floor,0,-.22,0,32,.4,32);
  function plank(x,z,w,d){
    painted("timber",rand()>.5?0xdf9c6e:0xbf865f,x,-.09,z,w,.16,d);
    for(const sign of [-1,1])box(ink,x+sign*(w/2-.13),0,z,.05,.02,.05);
  }
  if(sea){
    for(let j=-40;j<=40;j++){
      const z=j*.35;
      if(id===14)box(0x90a995,0,-.1,z,3.6,.19,.335);
      else plank(0,z,id===4?5:3.4,.335);
      if(j%5===0)for(const side of [-1,1]){
        const x=side*(id===4?2.5:1.76);
        box(ink,x,.25,z,.18,1,.18);
        box(gold,x,.73,z,.22,.09,.22);
        if(j%10===0)lamp(x,.92,z);
      }
    }
    for(const sign of [-1,1])for(let i=0;i<25;i++)plank(sign*(id===4?3.48:2.68),-2+i*.28,1.94,.267);
    if(id===0||id===5)box(floor,0,-.38,-9,32,.55,12);
  }else{
    for(let i=-15;i<=15;i++)for(let j=-15;j<=15;j++){
      const path=Math.abs(j)<2||Math.abs(i)<2||inside;
      const c=path?(woods?0x98674a:inside?wood:id===9?0xe8b763:stone):floor;
      const surface=inside?"timber":woods&&!path?"meadow":id===9?null:"stone";
      put(surface?surfaces.get(surface):cube,new T.Color(c).multiplyScalar(1.22+rand()*.35),j,-.091,i,1,.17,1);
      if(!inside&&rand()<.42)box(path?0xb09a77:0x66856b,j+rand()*.4,.01,i,.18,.03,.07);
    }
  }
  function tree(x,z,h,n){
    painted("timber",0x7c5449,x,h*.31,z,.34,h*.62,.35);
    const tint=id===2?0xc590ca:id===13?0xd47346:[0x8cb95b,0x419372,0xa7cb71][n%3];
    for(let k=0;k<3;k++){
      const cx=x+Math.sin(k*2.1)*h*.2,cy=h*(k?.59:.81);
      for(const angle of [0,1.57])
        painted("leaves",tint,cx,cy,z+.36*k,h*.57,h*.61,1,k*.24,angle);
    }
  }
  for(let i=0;i<110;i++){
    const x=rand()*35-17.5,z=rand()*27-17;
    if(Math.abs(x)<5.6&&z>-7 || inside || Math.abs(z-3)<2.1 || Math.abs(x+4)<1.95 || Math.abs(x)>15 || Math.abs(z)>15)continue;
    if(sea&&z>-3){
      if(id===0||id===14){
        // Floating lily pads and flowers, away from the walking surface.
        if(Math.abs(x)<8&&z<8){
          for(let n=0;n<4;n++){
            const dx=x+.36*Math.sin(n*2.4),dz=z+.42*Math.cos(n*2.4);
            put(gem,n%2?0x51a67b:0x308a71,dx,-.248,dz,.29,.04,.24,.01,n);
            if(!n)for(let k=0;k<5;k++)put(gem,0xffbcd5,dx+.09*Math.sin(k*1.26),-.17,dz+.09*Math.cos(k*1.26),.08,.115,.07,.25,k);
          }
        }
      }
      continue;
    }
    if(woods&&id!==3||id===0&&z<-4)tree(x,z,3+rand()*5,i);
    else if(id===3){
      const h=3+rand()*6;
      box(0x477d52,x,h/2,z,.19,h,.19);
      for(let k=1;k<h;k++)box(0x99b66a,x,k,z,.25,.06,.25);
      for(let k=0;k<3;k++)put(gem,0x669743,x+.36*k,h-k*.5,z,1,.25,.34,.34);
    }else{
      const h=(id===9?2:1)+rand()*5;
      put(gem,id===9?0xb16b43:stone,x,-.45,z,1+rand()*1.9,h,2,.14);
    }
  }
  function arch(x,z,w,c){
    for(const side of [-1,1]){
      box(c,x+side*w/2,1.66,z,.36,3.4,.5);
      box(ink,x+side*w/2,.4,z,.63,.8,.72);
      lamp(x+side*w/2,2.4,z+.39);
    }
    box(c,x,3.3,z,w+1,.38,.72);
    box(ink,x,3.62,z,w+1.8,.22,.89);
    box(gold,x,3.02,z+.38,.62,.61,.12,Math.PI/4);
  }
  function stall(x,z,c){
    for(const s of [-1,1])box(wood,x+s*1.37,1.1,z,.14,2.2,.14);
    for(let j=-4;j<=4;j++){
      box(j%2?c:ivory,x+j*.35,2.2,z,.354,.24,2.2);
      box(j%2?c:ivory,x+j*.35,1.97,z+1,.355,.43,.15);
      box([0xef734a,0xffbd4a,0x70a25e][(j+4)%3],x+j*.3,1.03,z+.68,.27,.3,.26);
    }
    box(wood,x,.44,z+.65,3.05,.9,.74);
    lamp(x,1.56,z+.87);
  }
  function cottage(x,z){
    painted("plaster",0xffdeb2,x,1.3,z,4.4,2.6,3);
    for(const side of [-1,1]){
      painted("timber",wood,x+side*2.12,1.32,z+1.52,.22,2.7,.21);
      box(ink,x+side*1.38,1.39,z+1.52,.89,1.13,.14);
      box(0xffdb80,x+side*1.38,1.39,z+1.61,.74,.98,.08);
      box(wood,x+side*1.38,1.39,z+1.68,.08,1,.06);
    }
    painted("timber",wood,x,1,z+1.58,1.1,2,.16);
    for(let i=0;i<7;i++)painted("roof",i%2?0x9f4459:0xbf6558,x,2.6+i*.17,z,5.3-i*.36,.21,3.9-i*.38);
    for(const s of [-1,1])lamp(x+s*1.4,1.3,z+1.58,2.6);
  }
  function disk(x,y,z,r,c,n=28){
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      box(c,x+Math.cos(a)*r,y+Math.sin(a)*r,z,.14,2*Math.PI*r/n+.02,.16,a);
    }
  }
  function star(x,y,z,r){
    for(let i=0;i<4;i++)box(gold,x,y,z,.09,r,.1,i*Math.PI/4);
    lamp(x,y,z+.1,r*2);
  }
  function shelves(x,z){
    box(ink,x,2.7,z,4.8,5.4,.72);
    for(let k=0;k<6;k++){
      for(let j=0;j<19;j++){
        const h=.35+rand()*.41;
        box([0xb55343,0x368481,0xbc8547,0x735393,0x566898][Math.floor(rand()*5)],x-2.13+j*.236,.2+h/2+k*.87,z+.39,.195,h,.35);
      }
      box(wood,x,.13+k*.87,z+.4,4.9,.13,.64);
    }
  }
  function plinth(x,z,h=1){
    box(stone,x,h/2,z,1,h,1);
    for(const y of [.18,h])box(0xa28d86,x,y,z,1.26,.2,1.2);
  }
  function boat(x,z){
    for(let i=-4;i<=4;i++)box(wood,x,.04,z+i*.56,2.1-Math.abs(i)*.3,.53,.6);
    box(ink,x,2,z,.12,4.1,.12);
    for(let i=0;i<10;i++)box(i===6?0xc84b42:ivory,x+.15+i*.09,3.8-i*.26,z,.3+i*.18,.27,.12);
  }
  switch(id){
    case 0:
      stall(-3.3,-4.7,0x337988);stall(3.3,-4.7,0xac3b3a);
      arch(0,-6,3,0xc05234);box(0xc33e31,0,.78,-2.3,.73,1.62,.63);
      box(ink,0,1.2,-1.97,.45,.14,.06);break;
    case 1:
      cottage(2.35,-5);tree(-3,-2,5,0);
      for(let i=0;i<95;i++){
        const x=rand()*12-6,z=rand()*9-3;
        if(Math.abs(x)>1.7)put(gem,i%2?0xf69bba:0xffd367,x,.19,z,.09,.18,.09);
      }
      break;
    case 2:
      disk(0,2.65,-4.7,1.85,ivory,56);lamp(0,2.65,-4.7,6);
      plinth(2.6,-1.8);box(ivory,2.6,1.54,-1.8,1.4,1,1);
      box(gold,2.6,1.6,-1.8,.18,1.1,1.1);break;
    case 3:arch(0,-3.8,3.7,0x548442);box(0xcf3438,0,2.34,-3.8,.67,1.6,.15);break;
    case 4:boat(3.6,-3.15);boat(-6.8,-5);box(ink,-2.97,1.8,-1.7,.12,3.7,.1);box(0xee613c,-2.3,3.3,-1.7,1.3,.78,.15);break;
    case 5:
      for(let i=0;i<13;i++)box(i%4<2?ivory:0xb9433e,1.9,.22+i*.42,-4,2.65-i*.1,.43,2.65-i*.1);
      box(ink,1.9,5.54,-4,2.2,.2,2.2);lamp(1.9,4.8,-3.1,6);break;
    case 6:
      for(let i=-2;i<=2;i++)stall(i*3.6,-3.4,[0x3298b2,0xcb4632,0x475ccc,0xd1aa75,0x884398][i+2]);break;
    case 7:
      for(let i=-3;i<=3;i++)shelves(i*4.99,-5);
      for(const x of [-5,5])shelves(x,-.9);
      box(wood,0,.74,-2,4,.23,1.25);lamp(0,1.32,-2);break;
    case 8:
      arch(0,-3,4,stone);
      for(let i=-10;i<=10;i++)box(ink,i*.25,1+i*i*.009,-2.6,.27,.14,.22,i%2*.7);
      break;
    case 9:
      for(let i=0;i<17;i++){
        const w=.24+Math.abs(i-8)*.29;
        box(i<8?0xf5aa45:0x997359,0,.16+i*.26,-3,w,.258,w);
      }
      for(const h of [.2,4.5])box(wood,0,h,-3,3.45,.24,3.45);
      for(const x of [-1.52,1.52])box(gold,x,2.25,-2,.17,4.5,.17);break;
    case 10:
      disk(0,2.36,-4,2.18,gold);disk(0,2.36,-4,1.7,ivory);
      box(0x364e70,-2.4,2,-1.7,3,.82,.85,-.6);plinth(-2.4,-1.7,1.48);
      star(0,2.36,-3.9,1.5);break;
    case 11:
      for(let i=-5;i<=5;i++){plinth(i*2.4,-5,4.9);box(gold,i*2.4,4.4,-5,1.2,.2,1.2);}
      for(let i=-3;i<=3;i++)box(wood,i*1.4,1,-2.1+i*i*.13,1.35,2,1);
      box(0xa44046,0,.018,2,2.4,.03,8);break;
    case 12:
      for(const z of [-3,-7,-11])arch(0,z,4.6,0x586586);
      for(let j=-4;j<=4;j++)box(ink,j*.47,1.56,-3,.14,3.21,.24);break;
    case 13:
      for(let i=-2;i<=2;i++){plinth(i*2.5,-3.8,2.7-Math.abs(i)*.4);star(i*2.5,2.1-Math.abs(i)*.4,-3.14,.6);}
      break;
    case 14:
      arch(0,-4,4.4,ivory);
      for(let i=0;i<36;i++)star(rand()*14-7,rand()*4,-rand()*6-2,.15+rand()*.63);
      break;
  }
  if(open){
    // Two roads meet in each region. The causeways cross even the flooded tiles.
    for(let i=-16;i<16;i++){
      for(const [x,z,w,d] of [[i+.5,3,.99,2.6],[-4,i+.5,2.6,.99]]){
        const base=sea?0x92593e:inside?0x924046:0xaa835a;
        box(base,x,z===3?.02:.035,z,w,.06,d);
      }
      if(i%5===0){
        for(const [x,z] of [[i,4.43],[-5.47,i]]){
          box(wood,x,.38,z,.16,.86,.16);lamp(x,.93,z);
        }
      }
    }
  }
  for(const [shape,instances] of batches){
    const name=shape.userData.surface;
    const material=new T.MeshLambertMaterial({map:paint[name]||null});
    if(name==="leaves"){
      material.alphaTest=.44;material.side=T.DoubleSide;
      material.onBeforeCompile=shader=>{
        shader.uniforms.wind=climate.wind;
        shader.uniforms.elapsed=climate.t;
        shader.vertexShader="uniform float elapsed,wind;\n"+shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
          transformed.x+=sin(elapsed*1.7+instanceMatrix[3].x)*(.012+wind*.009)*uv.y;`);
      };
    }
    const mesh=new T.InstancedMesh(shape,material,instances.length);
    instances.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
  }
  return {root,dispose(){
    root.traverse(o=>{
      if(o===fluid)return;
      if(o.isInstancedMesh)o.dispose();
      if(o.isMesh)o.material.dispose();
    });
    for(const obj of [cube,gem,flare,...surfaces.values()])obj.dispose();
  }};
}
