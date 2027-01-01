import * as T from './three.module.min.js';
import {gunSize,restHeight} from './world3d.js';
import {createGrip} from './grip3d.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1),sight=V(0,.8);
const ease=t=>T.MathUtils.smoothstep(t,0,1);
const player={handColor:0x583224,cuffColor:0xbb7f38,sleeveColor:0x193f43};
const worldPoint=(actor,point)=>point.clone().applyMatrix4(actor.root.matrixWorld);

// A little of the same pen hatching as the jackets, attached to the cloth.
function tailoring(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ink=canvas.getContext('2d');
  ink.fillStyle='#fff';ink.fillRect(0,0,512,256);
  for(let i=0;i<34;i++){
    const x=i*512/34,y=i%3?0:256;
    const d=(y?-1:1)*(27+68*Math.sin(i*31)**2);
    ink.fillStyle=i%4?'#39271a65':'#271705a0';
    ink.beginPath();ink.moveTo(x-4,y);ink.quadraticCurveTo(x+1,y+d*.4,x-9,y+d);
    ink.lineTo(x+3,y);ink.fill();
  }
  for(const end of [12,234]){
    ink.fillStyle='#301b11c8';ink.fillRect(0,end,512,9);
    ink.fillStyle='#ecd7ae';ink.fillRect(0,end+8,512,2);
  }
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

function bones(scene,gun,cloth,stitch){
  const glove=createGrip(cloth);
  gun.add(glove.root);
  const root=new T.Group();root.name='Sleeve';scene.add(root);
  const name=cloth.root?.name,owl=name==='Owl',ox=name==='Bison',fox=name==='Fox';
  const {sleeveColor,handColor,cuffColor}=cloth;
  const lower=ox?handColor:owl?cuffColor:sleeveColor;
  // Pen marks and pinstripes run along the cloth, so they stretch with
  // the arm rather than sliding over its surface during the draw.
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=384;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(stitch.image,0,0,512,384);
  let seed=855;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let j=0;j<24_000;j++){
    ctx.fillStyle=j%3?'#3c1c0742':'#8a4a2642';
    ctx.fillRect(roll()*512,roll()*384,roll()*4,1);
  }
  for(let i=0;i<1100;i++){
    const x=roll()*512,y=roll()*384;
    ctx.save();ctx.translate(x,y);ctx.rotate(roll()*.45+(i%4?1.1:-.84));
    ctx.strokeStyle=i%4?'#49342351':'#fae6c645';ctx.lineWidth=1.15;
    ctx.beginPath();
    for(let j=0;j<3;j++){
      ctx.moveTo(roll()*4,j*3);
      ctx.quadraticCurveTo(8,j*3+roll()*3,roll()*13+5,j*3);
    }
    ctx.stroke();ctx.restore();
  }
  const threads=owl?5:ox||fox?14:9;
  for(let j=0;j<threads;j++){
    const x=j*512/threads;
    ctx.beginPath();ctx.moveTo(x,0);
    ctx.bezierCurveTo(x+11,108,x-10,137,x+3,178);
    if(!owl&&!ox)ctx.bezierCurveTo(x+5,244,x-6,291,x+6,384);
    ctx.lineWidth=owl?4.2:2.7;ctx.strokeStyle=owl?'#160f17ef':'#522714c2';ctx.stroke();
    for(let k=0;k<19;k++){
      const px=x+roll()*18,y=roll()*358,reach=roll()*31+12;
      ctx.beginPath();ctx.moveTo(px,y);ctx.quadraticCurveTo(px-4,y+reach*.4,px+3,y+reach);
      ctx.lineWidth=1.2+roll();ctx.strokeStyle=k%3?'#331b125c':'#f9d4a45a';ctx.stroke();
    }
  }
  for(const y of [159,176,186]){
    ctx.strokeStyle='#37251d92';ctx.lineWidth=y===159?3.5:2;
    ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(166,y+8,378,y-13,512,y);ctx.stroke();
  }
  const fabric=new T.CanvasTexture(canvas);
  fabric.colorSpace=T.SRGBColorSpace;
  function surface(map){
    const material=new T.MeshPhongMaterial({map,vertexColors:true,shininess:15,specular:0x241a12});
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
        float facing = max(0., dot(normalize(vViewPosition), normal));
        outgoingLight = mix(vec3(.009,.004,.003),1.19*outgoingLight,smoothstep(.055,.32,facing));
        #include <opaque_fragment>
      `);
    };
    return material;
  }
  // One continuous, pleated tube from the shoulder cap to the wrist.
  // Stations 0, 1 and 2 correspond to the shoulder, elbow and wrist.
  // Negative stations round off the shoulder in world units.
  const w=ox ? .037 : 0;
  const folds=owl?[
    [-.175,.017],[-.158,.124],[-.09,.194],[0,.235],[.14,.26],[.28,.255],[.385,.215],
    [.424,.167],[.452,.19,0x153033],[.48,.181,0x2d5d59],[.513,.17,0x132525]
  ]:[
    [-.176,.012],[-.146,.133+w],[-.068,.178+w],[0,.191+w],[.125,.204+w],[.237,.185+w],[.302,.206+w],
    [.36,.198+w],[.423,.17+w],[.455,.186+w],[.495,.209+w],[.539,.196+w],[.562,.173+w,0x694633],
    [.593,.199+w,cuffColor],[.625,.209+w,0xffdaaa],[.644,.199+w,0x94633f],[.677,.187+w,cuffColor]
  ];
  if(!name)folds.splice(12,5,[.564,.17],[.635,.191],[.69,.177]);
  if(owl)folds.push([.529,.166,cuffColor],[.61,.17,cuffColor]);
  const rings=[...folds,[.696,.173,ox||fox?0x67422a:lower],[.713,.17,lower],[.79,.174,lower],[.87,.179,lower],[.94,.184,lower],
    [1,.186,lower],[1.055,.184,lower],[1.114,.19,lower],[1.19,.189,lower],[1.27,.17,lower],
    [1.336,.182,lower],[1.428,.174,lower],[1.52,.15,lower],[1.582,.164,lower],
    [1.66,.156,lower],[1.783,.141,lower],[1.91,.127,lower],[1.98,.124,lower]];
  const sides=40,vertices=rings.length*sides;
  const geometry=new T.BufferGeometry(),indices=[];
  const p=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage);
  const rgb=new T.BufferAttribute(new Float32Array(vertices*3),3);
  const uv=new T.BufferAttribute(new Float32Array(vertices*2),2);
  const radial=new Float32Array(vertices*2),tone=new T.Color();
  for(let i=0;i<rings.length;i++){
    const [t,r,color=sleeveColor]=rings[i];
    for(let j=0;j<sides;j++){
      const k=i*sides+j,h=i*sides+(j+1)%sides;
      if(i+1<rings.length)indices.push(k,h,h+sides,k,h+sides,k+sides);
      const u=j/sides,angle=u*2*Math.PI;
      const gathered=owl&&t<.45;
      const pleat=Math.cos((gathered?10:7)*angle+Math.sin(t*8)*.52);
      const radius=r*(1+pleat*(gathered ? .081 : .024)+.013*Math.sin(angle*3-t*13));
      radial[2*k]=radius*Math.cos(angle);radial[2*k+1]=radius*Math.sin(angle);
      const shade=1.02+pleat*(gathered ? .27 : .087)+.06*Math.sin(angle*3+t*8);
      tone.setHex(color).multiplyScalar(shade);
      rgb.setXYZ(k,tone.r,tone.g,tone.b);
      uv.setXY(k,1-Math.abs(u*2-1),1-(t+.176)/2.156);
    }
  }
  geometry.setIndex(indices);geometry.setAttribute('position',p);
  geometry.setAttribute('color',rgb);geometry.setAttribute('uv',uv);
  const sleeve=new T.Mesh(geometry,surface(fabric));
  sleeve.frustumCulled=false;root.add(sleeve);

  // A turned-back cuff with stitched edges. Keep its end plane exactly
  // at the hand socket, even for the bartender's uncovered forearm.
  const cuffTone=owl?0x20474a:ox?0x5d3421:cuffColor,edge=name?0x6e492c:0x241414;
  const seam=name?0xe5bc7f:0xe4a74b;
  const profile=ox?[
    [.123,handColor],[.141,cuffTone],[.148,0x432521],[.153,cuffTone],[.15,handColor]
  ]:[
    [.124,cuffTone],[.143,cuffTone],[.152,edge],[.162,seam],[.16,cuffTone],[.159,cuffTone],[.164,cuffTone],
    [.17,cuffTone],[.172,edge],[.176,seam],[.177,seam],[.173,edge],[.161,cuffTone]
  ];
  const tube=new T.CylinderGeometry(.124,profile.at(-1)[0],1,32,profile.length-1);
  const rim=tube.attributes.position,paint=new T.BufferAttribute(new Float32Array(rim.count*3),3);
  for(let i=0;i<rim.count;i++){
    const row=Math.round((.5-rim.getY(i))*(profile.length-1)),[radius,color]=profile[row];
    const x=rim.getX(i),z=rim.getZ(i),d=Math.hypot(x,z);
    if(d>0)rim.setXYZ(i,x*radius/d,rim.getY(i),z*radius/d);
    tone.setHex(color);paint.setXYZ(i,tone.r,tone.g,tone.b);
  }
  tube.setAttribute('color',paint);tube.computeVertexNormals();
  const cuff=new T.Mesh(tube,surface(stitch));
  root.add(cuff);
  const upper=V(),fore=V(),tangent=V(),across=V(),outward=V(),center=V(),hand=V(),end=V(),cross=V();
  function shape(a,elbow,b){
    upper.subVectors(elbow,a);fore.subVectors(b,elbow);
    across.crossVectors(upper,fore).normalize();
    if(!across.lengthSq())across.set(1,0,0);
    // The cuff follows the angle of the glove as the wrist turns. Fold
    // the fabric in behind it instead of exposing a flat end cap.
    const length=Math.min(ox ? .115 : .157,fore.length()*.417);
    hand.set(-1,0,0).applyQuaternion(gun.quaternion);
    end.copy(fore).normalize().lerp(hand,.36).normalize();
    cuff.scale.y=length;
    cuff.position.copy(b).addScaledVector(end,-length*.5);
    cuff.quaternion.setFromUnitVectors(up,end);
    for(let i=0;i<rings.length;i++){
      const t=rings[i][0];
      if(t<.75){
        tangent.copy(upper).normalize();
        center.copy(a).addScaledVector(t<0?tangent:upper,t);
      }else if(t>1.25){
        tangent.copy(fore).normalize();
        const twist=T.MathUtils.smoothstep(t,1.33,1.88);
        center.copy(elbow).addScaledVector(fore,t-1);
        center.lerp(hand.copy(b).addScaledVector(end,-length*(2-t)*3.35),twist);
        tangent.lerp(end,twist).normalize();
      }else{
        // A quadratic fillet rounds the elbow. Both end tangents meet
        // the straight portions, with no joint sphere or cut between them.
        const v=(t-.75)*2;
        tangent.lerpVectors(upper,fore,v).normalize();
        center.copy(elbow).addScaledVector(upper,-.25*(1-v)**2).addScaledVector(fore,.25*v*v);
      }
      outward.crossVectors(tangent,across).normalize();
      cross.crossVectors(outward,tangent);
      for(let j=0;j<sides;j++){
        const k=i*sides+j,x=radial[2*k],z=radial[2*k+1];
        p.setXYZ(k,center.x+cross.x*x+outward.x*z,center.y+cross.y*x+outward.y*z,center.z+cross.z*x+outward.z*z);
      }
    }
    p.needsUpdate=true;geometry.computeVertexNormals();
  }
  const length=name ? .86 : 1.22;
  function limit(a,b){
    // Keep a slight bend even at full extension. Apply this to the grip
    // before positioning the weapon so the palm never slips off the stock.
    return b.sub(a).clampLength(0,1.96*length).add(a);
  }
  function fit(a,b,sign,self){
    // The elbow can only move around the intersection of two spheres.
    // Pick its angle on that circle without changing either bone length.
    const axis=b.clone().sub(a),d=axis.length();axis.normalize();
    const bend=Math.sqrt(Math.max(0,length*length-.25*d*d));
    const elbow=V().lerpVectors(a,b,.5);
    if(self){
      const pole=V(1,-.38,.18);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      elbow.addScaledVector(pole,bend);
    }else{
      const side=V().crossVectors(up,axis).normalize().multiplyScalar(sign);
      const vertical=V().crossVectors(axis,side).multiplyScalar(sign);
      // Roll the elbow outwards as it meets the felt.
      const down=T.MathUtils.clamp((elbow.y-.19)/Math.max(.001,bend*vertical.y),0,.9);
      elbow.addScaledVector(vertical,-bend*down).addScaledVector(side,bend*Math.sqrt(1-down*down));
    }
    shape(a,elbow,b);
  }
  function show(visible){root.visible=glove.root.visible=visible}
  show(false);
  return {glove,show,limit,fit};
}

export function createDraw({scene,table,gun,cast,camera}){
  const stitch=tailoring();
  const arms=[player,...cast.slice(1)].map(colors=>bones(scene,gun.root,colors,stitch));
  const prop=gun.root,from=V(),oldRotation=new T.Euler(0,0,0,'YXZ');
  let owner=-1,passedAt=0;
  const rest=V(),flat=new T.Quaternion();
  const pivot=V();
  function update(id,now,firing,t,part,aim,trigger,view){
    const self=id===0,actor=cast[id],sign=self||actor.root.scale.x>0?1:-1;
    const {still,focal,center,short,ray}=view;
    const turn=actor?actor.root.rotation.y:0;
    const shoulder=self?V(1.46,.51,5.02):worldPoint(actor,actor.shoulder);
    if(owner!==id){
      passedAt=owner<0||still?now-1:now;
      owner=id;from.copy(prop.position);oldRotation.setFromQuaternion(prop.quaternion);
    }
    // The revolver slides into reach before the fingers close. After a
    // release it can travel across the table independently of the wrist.
    const near=firing?part(0,.15)*(1-part(.938,1)):0;
    if(self)rest.set(.04,restHeight,.87+near*2.04);
    else{
      rest.copy(actor.root.position).add(V(.025*sign,0,2.11-.72*near).applyAxisAngle(up,turn));
      rest.y=restHeight;
      if(actor.root.position.x>0)rest.x-=.23*(1-near);
    }
    // Once struck, the gun tumbles inward, clear of the folded sleeves.
    // During the wind-up the trajectory is identical for every outcome.
    const struck=firing&&aim.live&&!aim.dodge&&t>.68;
    const loose=struck?part(.71,.94):view.out.has(id)?1:0;
    if(!self&&loose)rest.lerp(V(actor.root.position.x*.28,restHeight,.54),loose);
    const yaw=turn+(sign<0?-Math.PI:0)+sign*.16;
    flat.setFromEuler(new T.Euler(-1.09*sign,yaw,0,'YXZ'));
    const slide=firing?1:ease((now-passedAt)/.42);
    prop.position.lerpVectors(from,rest,slide);
    // Slide across the felt on the shortest horizontal arc. A single
    // quaternion blend between opposite grips can bury the barrel.
    const delta=yaw-oldRotation.y;
    const bearing=oldRotation.y+Math.atan2(Math.sin(delta),Math.cos(delta))*slide;
    const bank=T.MathUtils.lerp(oldRotation.x,-1.09*sign,slide);
    prop.rotation.set(bank,bearing,0,'YXZ');
    if(slide<1)prop.position.y=Math.max(prop.position.y,gunSize*(.75*Math.cos(bank)+.24*Math.abs(Math.sin(bank))));
    prop.scale.set(gunSize,gunSize,sign*gunSize);
    table.gunShade.position.set(prop.position.x,.012,prop.position.z-.095);
    table.gunShade.rotation.z=bearing;
    table.gunShade.material.opacity=.84;
    for(let i=0;i<arms.length;i++){
      arms[i].show(firing&&id===i);
      if(i)cast[i].shootingArm.visible=!firing||id!==i;
    }
    if(!firing)return;

    const reach=part(0,.157)*(1-(struck?part(.717,.9):part(.935,1)));
    const curl=part(.104,.231)*(1-(struck?part(.727,.83):part(.9,.974)));
    const raise=part(.2,.495)*(1-(struck?part(.713,.906):part(.765,.928)));
    // The coat follows the forward roll of the shooting shoulder.
    if(!self)shoulder.addScaledVector(V(.075*sign,.015,.16).applyAxisAngle(up,turn),raise);
    const orient=part(.265,.5)*(1-(struck?part(.721,.88):part(.784,.924)));
    const push=part(.4,.677)*(1-part(.73,.86));
    const recoil=part(.68,.714)*(1-part(.714,.81))*(aim.live?1:.11);
    const lift=part(.18,.31)*(1-part(.86,.933));
    table.gunShade.material.opacity=.84-.81*lift;
    const arm=arms[id],hand=arm.glove;
    hand.update(curl,trigger);
    const grip=hand.wrist.clone().multiply(prop.scale);
    const atRest=grip.clone().applyQuaternion(flat).add(rest);
    let direction,anchor;
    if(self){
      // The barrel approaches the camera along a real ray; the near end
      // stays in front of the near plane even at the peak of the push.
      const hold=part(.47,.62)*(1-part(.65,.675));
      const tremor=hold*(.005*Math.sin(now*11.3)+.0025*Math.sin(now*37.5));
      const gaze=ray(center.x+short*(.008*Math.sin(t*17)+.002*Math.sin(t*83)+tremor),
        center.y-short*(.047+.008*Math.cos(t*14)+.006*hold*Math.sin(now*6)));
      direction=gaze.clone();
      const targetDiameter=short*(.123+.264*push+.004*hold*Math.sin(4.6*now));
      const depth=gunSize*(2.99+.424*focal/targetDiameter);
      anchor=camera.position.clone().addScaledVector(gaze,depth);
    }else{
      // Do not follow a dodge with the muzzle. It must clear the old line
      // of sight while the barrel continues towards the original aim.
      const eye=worldPoint(actor,actor.face);
      if(!aim.locked||t<.51)aim.locked=eye.clone();
      const target=aim.dodge||struck?aim.locked:eye;
      direction=V(sign,-.072,.74).applyAxisAngle(up,turn).normalize();
      anchor=target.clone().addScaledVector(direction,gunSize*3+.27);
    }
    const z=V().crossVectors(direction,up).normalize(),y=V().crossVectors(z,direction);
    const sighted=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(direction,y,z));
    const roll=self?-.5+.32*push+.024*Math.sin(19*t):sign*.46;
    sighted.multiply(new T.Quaternion().setFromAxisAngle(V(1),roll));
    prop.quaternion.slerpQuaternions(flat,sighted,orient);
    prop.rotateZ(-.158*recoil);
    // Interpolate wrist positions. Rotating around the barrel would swing
    // the grip in a wide arc past the reach of the forearm.
    anchor.add(hand.wrist.clone().sub(sight).multiply(prop.scale).applyQuaternion(sighted));
    pivot.lerpVectors(atRest,anchor,raise);
    pivot.y+=.09*reach*(1-lift);
    if(struck)pivot.y+=.045*Math.sin(Math.PI*part(.91,.986));
    pivot.y+=Math.sin(Math.PI*raise)*(self ? .48 : .29);
    if(self){
      // The wrist leads, so the hand remains visible while turning the gun.
      pivot.x+=.31*Math.sin(raise*Math.PI);
      if(aim.dodge)pivot.x-=.46*part(.64,.678)*(1-part(.76,.889));
    }
    pivot.addScaledVector(direction,recoil*(self ? .39 : .175));
    const gripPoint=arm.limit(shoulder,pivot.clone());
    const locked=pivot.lerp(gripPoint,curl);
    prop.position.copy(locked).sub(grip.applyQuaternion(prop.quaternion));
    const wrist=self?V(1.84,.31,4.04):worldPoint(actor,actor.wrist);
    wrist.lerp(gripPoint,reach);
    wrist.y+=.25*Math.sin(reach*Math.PI);
    arm.limit(shoulder,wrist);
    hand.root.position.copy(wrist).sub(locked).applyQuaternion(prop.quaternion.clone().invert()).divide(prop.scale);
    arm.fit(shoulder,wrist,sign,self);
  }
  return {update,reset(){owner=-1;for(const arm of arms)arm.show(false)}};
}
