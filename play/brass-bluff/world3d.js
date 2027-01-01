import * as T from './three.module.min.js';
import {createSaloon} from './saloon3d.js';
import {createOutlaw} from './cast3d.js';
import {createTable} from './felt3d.js';
import {createRevolver} from './prop.js';

export const gunSize=.255;
export const restHeight=gunSize*.55;
export function placeOutlaw(actor,index,total){
  const side=index-(total-1)/2;
  const x=side*(total===2?3.52:2.43);
  const group=actor.root;
  group.position.set(x,0,-2.42+.105*x*x);
  group.rotation.y=-x*.142;
  group.scale.x=x>0?-1:1;
  group.updateMatrixWorld(true);
}
export function createWorld(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1.92,.032,70);
  camera.position.set(0,3.1,6.8);camera.rotation.x=-.29;
  scene.background=new T.Color(0x201518);
  const lantern=new T.DirectionalLight(0xffddaf,2.08),moon=new T.DirectionalLight(0x77ccfc,2.35);
  const fill=new T.HemisphereLight(0xffead1,0xb97650,1.09);
  lantern.position.set(-4,5,4);moon.position.set(3,4,-4);
  scene.add(lantern,moon,fill);
  const saloon=createSaloon(),table=createTable(),gun=createRevolver();
  saloon.root.name='Midnight saloon';
  scene.add(saloon.root,table.root,gun.root,gun.glow);
  gun.root.scale.setScalar(gunSize);gun.root.position.set(.04,restHeight,.87);
  gun.root.rotation.set(-1.09,.16,0,'YXZ');
  gun.animate('rest',1,()=>1,null,1);
  table.gunShade.scale.setScalar(gunSize/.308);
  table.gunShade.position.set(0,.008,.85);table.gunShade.rotation.z=.18;
  table.arrangeDeck(2.02,1.08,18);
  const cast=[null,...[1,2,3].map(id=>{
    const actor=createOutlaw(id);
    actor.root.name=['','Owl','Bison','Fox'][id];
    scene.add(actor.root);
    placeOutlaw(actor,id-1,3);
    actor.shade=table.shadow(2.3,.78,.7);
    actor.shade.position.copy(actor.root.position);
    actor.shade.position.y=.008;
    actor.shade.position.z+=.64;
    return actor;
  })];
  return {scene,camera,saloon,table,gun,cast,fill,moon,lantern};
}
