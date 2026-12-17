// Elnath's bundled Aster and Breeze share a skeleton and rest pose.
// GLTFLoader handles their glTF skin, meshes and rotation channels.
import * as T from "./three.module.min.js";
import {GLTFLoader} from "./GLTFLoader.js";

export async function traveler(scene){
  const loader=new GLTFLoader();
  const [model,motion]=await Promise.all(["vrm","vrma"].map(ext=>loader.loadAsync("/studio/traveler."+ext)));
  const body=model.scene;
  const bone=name=>body.getObjectByName(name);
  const legs=["left","right"].map(side=>({
    thigh:bone(side+"UpperLeg"),knee:bone(side+"LowerLeg"),arm:bone(side+"UpperArm")
  }));
  const materials=new Map();
  body.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.frustumCulled=false;
    mesh.layers.set(2);
    const source=mesh.material;
    if(!materials.has(source)){
      materials.set(source,new T.MeshToonMaterial({
        color:source.color,map:source.map,side:source.side,
        emissive:source.color.clone().multiplyScalar(.13),emissiveMap:source.map
      }));
    }
    mesh.material=materials.get(source);
  });
  const mixer=new T.AnimationMixer(body);
  mixer.clipAction(motion.animations[0]).play();
  scene.add(body);
  let phase=0,stride=0,initialized=false;
  return function update(position,dt,close,reduced){
    const dx=position.x-body.position.x,dz=position.z-body.position.z;
    const distance=Math.hypot(dx,dz),moving=initialized&&distance>.001&&distance<1;
    const angle=moving?Math.atan2(dx,dz):close?-.15:0;
    const delta=angle-body.rotation.y;
    body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*10);
    body.position.set(position.x,position.y-.76,position.z);
    initialized=true;
    mixer.update(reduced?0:dt);
    stride+=((moving&&!reduced?1:0)-stride)*Math.min(1,dt*14);
    if(moving)phase+=distance*4.6;
    legs.forEach(({thigh,knee,arm},i)=>{
      const gait=phase+i*Math.PI;
      thigh.rotation.x=-Math.sin(gait)*stride*.53;
      knee.rotation.x=Math.max(0,Math.cos(gait))*stride*.62;
      arm.rotation.x=Math.sin(gait)*stride*.32;
    });
  };
}
