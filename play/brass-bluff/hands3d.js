import * as T from './three.module.min.js';

const V=(...v)=>new T.Vector3(...v);
const smooth=T.MathUtils.smoothstep;

// The player looks down at the backs of the gloves. The knuckles wrap
// behind the fan while the thumbs press its two outer edges. A unit here
// is one hundredth of a card width, with the paper on the XY plane.
function leather(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  let seed=1345;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#eee0cb';ctx.fillRect(0,0,512,512);
  for(let i=0;i<24000;i++){
    ctx.fillStyle=i%2?'#faf6ecdc':'#2b120b66';
    ctx.fillRect(rand()*512,rand()*512,1+rand()*4,1+rand()*2);
  }
  for(let i=0;i<1150;i++){
    const x=rand()*512,y=rand()*512,d=rand()*18+4;
    ctx.strokeStyle=i%5?'#28151963':'#fff5e1';ctx.lineWidth=rand()*1.8+.55;
    ctx.beginPath();
    for(let j=0;j<3;j++){
      ctx.moveTo(x+j*3,y);
      ctx.quadraticCurveTo(x+d*.25+j*3,y+d*.3,x+d*.6+j*3,y+d);
    }
    ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const material=new T.MeshPhongMaterial({map,vertexColors:true,specular:0x4a3325,shininess:19});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing = max(0.,dot(normalize(vViewPosition), normal));
      outgoingLight = mix(vec3(.012,.005,.004),outgoingLight,smoothstep(.065,.32,facing));
      #include <opaque_fragment>
    `);
  };
  return material;
}

function glove(){
  const root=new T.Group(),material=leather();
  const points=[],paint=[],uv=[],indices=[];
  const ink=0x22151a,hide=0x543127,light=0x784538,gold=0xffbe61,brass=0x854514;
  const tone=new T.Color();
  const center=V(),axis=V(),side=V(),front=V(),v=V();
  function mesh(name,x=0,y=0,z=0){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(paint,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    points.length=paint.length=uv.length=indices.length=0;
    geo.translate(-x,-y,-z);
    const part=new T.Mesh(geo,material);part.name=name;part.position.set(x,y,z);root.add(part);
    return part;
  }
  // Sweep oval sections along the phalanges. A narrow dark ring paired
  // with a raised lip gives the pressed leather a fold at each bend.
  function sweep(rows,color,{steps=3,sides=20,seams=[],pleats=0}={}){
    const spine=new T.CatmullRomCurve3(rows.map(r=>V(...r.slice(0,3))),false,'catmullrom',.4);
    const len=rows.length-1,n=steps*len,start=points.length/3;
    for(let i=0;i<=n;i++){
      const tr=i/n,j=Math.min(len-1,Math.floor(i/steps)),f=i/steps-j;
      const a=rows[j],b=rows[j+1],mix=T.MathUtils.lerp;
      const w=mix(a[3],b[3],f),h=mix(a[4]??a[3],b[4]??b[3],f);
      const shade=mix(a[5]??1,b[5]??1,f);
      spine.getPoint(tr,center);spine.getTangent(tr,axis);
      side.set(axis.y,-axis.x,0).normalize();
      front.crossVectors(side,axis);
      for(let k=0;k<sides;k++){
        const angle=Math.PI*2*k/sides;
        const fold=pleats*Math.sin(8*angle+tr*4)*Math.cos(13*tr+angle);
        const edge=seams.includes(k),d=1+.07*fold+(edge?.033:0);
        v.copy(center).addScaledVector(side,Math.cos(angle)*w*d)
          .addScaledVector(front,Math.sin(angle)*h*d);
        points.push(v.x,v.y,v.z);
        const seam=edge&&i>1&&i<n-1;
        tone.setHex(seam?(i%3?0xda9b62:ink):a[6]??color);
        tone.multiplyScalar(shade*(1+.32*fold+.065*Math.sin(angle*3+tr*7)));
        paint.push(tone.r,tone.g,tone.b);
        uv.push(Math.abs(k/sides*2-1)*.92,tr);
        const q=start+i*sides+k,r=start+i*sides+(k+1)%sides;
        if(i<n)indices.push(q,q+sides,r,r,q+sides,r+sides);
      }
    }
  }
  // Tailored sleeve, cuff and leather fastening around the wrist.
  sweep([[-208,-188,34,32,29],[-132,-110,21,25,22],[-113,-98,18,25,23,.68],
    [-108,-94,15,27,22],[-103,-90,13,24,21,.6],[-97,-84,12,26,22],
    [-91,-79,10,24,20],[-86,-75,9,21,18,.44]],0x193f43,{pleats:1,sides:32});
  sweep([[-98,-85,12,21,18],[-95,-82,11,27,23,.65,ink],[-94,-81,11,27,23,1,gold],
    [-92,-80,10,26,22,1,ink],[-90,-78,10,25,21,.6],[-85,-74,9,24,21],
    [-83,-72,9,24,21,1,ink],[-82,-71,9,24,21,1,gold],[-81,-70,8,23,20],
    [-80,-69,8,18,15,.45]],0x4c291a,{steps:2,sides:36});
  sweep([[-88,-77,9,20,16],[-80,-69,8,21,17,.8],[-76,-65,6,20,16,.48],
    [-73,-62,6,22,17],[-70,-60,6,21,16,.48],[-67,-57,6,23,16],
    [-64,-54,5,22,16,.7],[-59,-49,4,26,17],[-52,-40,2,30,17],
    [-46,-31,0,31,16],[-39,-23,-2,30,14],[-35,-18,-4,26,11],
    [-31,-14,-6,19,8,.7],[-30,-13,-6,1,2,.42]],hide,{sides:40,seams:[4,16],pleats:.55});
  // Raised ribs run from the gathered leather at the wrist towards the knuckles.
  for(const k of [-1,0,1]){
    const rib=[[-70+5*k,-60-5*k,21-Math.abs(k)*1.2,.12],
      [-61+6*k,-50-5*k,21.2-Math.abs(k)*1.4,1.6],
      [-51+7*k,-40-6*k,19-Math.abs(k)*1.2,1.9],
      [-43+9*k,-31-7*k,15.1-Math.abs(k)*1.2,1.55],
      [-37+10*k,-21-9*k,10,.11]];
    sweep(rib,light,{sides:9});
  }
  const stud=new T.SphereGeometry(1,24,14);
  for(const [z,w,h,color] of [[30,7,2,ink],[31,6,2,gold],[32.3,4.9,1.6,brass],[33.3,3.9,1.5,0xf5b754]]){
    const base=points.length/3,p=stud.attributes.position;
    for(let i=0;i<p.count;i++){
      points.push(-92+p.getX(i)*w,-73+p.getY(i)*w,z+p.getZ(i)*h);
      tone.setHex(color);paint.push(tone.r,tone.g,tone.b);
      uv.push(stud.attributes.uv.getX(i)*.18,stud.attributes.uv.getY(i)*.18);
    }
    for(const j of stud.index.array)indices.push(base+j);
  }
  stud.dispose();
  mesh('Cuff and palm');
  // The index arches highest, then each successive finger closes a little
  // earlier. The backs of the distal joints sit on the far side of the card.
  const fingers=[
    [[-35,-29,0],[-26,-9,-1],[-20,7,-4],[-12,15,-10],[2,20,-12],[15,20,-11],[26,15,-10]],
    [[-43,-25,-3],[-42,-6,-5],[-35,9,-10],[-23,21,-16],[-8,28,-19],[6,28,-19],[20,26,-16]],
    [[-53,-28,-7],[-54,-12,-10],[-49,3,-15],[-36,17,-23],[-23,23,-24],[-10,23,-23],[2,21,-21]],
    [[-59,-35,-9],[-65,-22,-13],[-61,-7,-17],[-54,5,-21],[-43,13,-25],[-34,15,-26],[-25,12,-24]]
  ];
  fingers.forEach((joints,k)=>{
    const r=[9.85,9.5,8.85,7.8][k],rows=[];
    const sample=(i,t,width,shade=1)=>{
      const a=V(...joints[i]).lerp(V(...joints[i+1]),t);
      rows.push([...a.toArray(),width*r,width*r*.94,shade]);
    };
    sample(0,0,1.08,.58);sample(0,.76,1.14);sample(1,.12,1.16);
    sample(1,.38,1,.6);sample(1,.66,1.045);sample(2,.13,.94);
    sample(2,.65,.88,.63);sample(2,.9,1.01);sample(3,.18,1.035);
    sample(3,.43,.89,.6);sample(4,0,.9);sample(4,.75,.82,.67);
    sample(5,.04,.88);sample(5,.55,.84);sample(5,.83,.61);sample(5,1,.07,.8);
    sweep(rows,k===0?hide:0x4d2b22,{seams:[3],pleats:.45});
  });
  mesh('Fingers',-43,-22,-3);
  sweep([[-55,-52,7,6],[-48,-46,8,13,12],[-40,-39,10,14,13],[-34,-32,12,13,12],
    [-30,-26,13,11,11,.8],[-26,-22,14,12],[-21,-17,14,11],
    [-15,-11,14,9.4,9.8,.55],[-12,-8,13.6,10.9],[-8,-5,13,11],
    [-4,-3,12.3,10,10,.79],[2,-1,11.7,10,9.8],[7,-.4,11.5,9.6,9.4],
    [11,0,11.6,8.4,8.6],[14,0,11.7,5.6,6],[15.4,0,11.7,1]],0x64392a,
    {sides:28,seams:[3,11],pleats:.35});
  mesh('Thumb',-46,-43,8);
  return root;
}

export function createPlayerHands(scene){
  const main=new T.DirectionalLight(0xffe1bd,2.45),rim=new T.DirectionalLight(0xffbb71,2.12);
  main.position.set(-2,4,3);rim.position.set(2,3,-3);
  scene.add(main,rim,new T.HemisphereLight(0xffefe1,0xaa6b48,1.2));
  // Soft contact under the thumb on the illustration and under the
  // knuckles on the felt. Both shadows share one radial falloff.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'),fade=c.createRadialGradient(32,32,2,32,32,32);
  fade.addColorStop(0,'#140709df');fade.addColorStop(.61,'#14070973');fade.addColorStop(1,'#14070900');
  c.fillStyle=fade;c.fillRect(0,0,64,64);
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
  const left=glove(),patch=new T.Mesh(new T.PlaneGeometry(),mat);
  patch.name='Contact';left.add(patch);
  const right=left.clone();
  left.name='Raven · left hand';right.name='Raven · right hand';
  scene.add(left,right);
  const previous=V();
  let area,sidePanel,lastFrame=0;
  function resize(stage,box,room){
    area={x:box.left-stage.left,y:box.top-stage.top,w:box.width,h:box.height};
    sidePanel=room.right<=box.left+1;
    if(sidePanel)area={x:room.left-stage.left,y:room.bottom-stage.top-room.height*.32,w:room.width,h:room.height*.32};
  }
  function update(time,mode,t,view,focal,slots,hide){
    const self=mode==='fire'&&document.body.dataset.turn==='0';
    const seated=!view.out.has(0)&&document.body.dataset.phase!=='end'&&mode!=='intro';
    const flinch=mode==='fire'&&!self&&!view.still?smooth(t,.66,.704)*(1-smooth(t,.71,.9)):0;
    const idle=view.still?0:Math.sin(time*1.88);
    const {width,height}=view;
    const visible=slots.filter(s=>s.mesh.visible);
    const step=1-Math.exp(-22*Math.max(.001,time-lastFrame));
    lastFrame=time;
    function position(group,sign,slot){
      const right=sign<0;
      const moving=group.visible&&group.userData.width===width&&group.userData.height===height;
      previous.copy(group.position);
      group.userData.width=width;group.userData.height=height;
      group.visible=seated&&!(self&&(right||hide>=1));
      if(!group.visible)return;
      const held=slot&&!sidePanel;
      const {x,y,w,h}=area;
      const sway=(right?-1:1)*idle;
      const s=Math.min(1.66,h*.0066,w*.0025);
      const shadow=group.getObjectByName('Contact');
      if(held){
        const mesh=slot.mesh;
        // Locate the actual edge of the tilted card in its camera frame.
        // On narrow screens roll the wrists underneath the card fan.
        const room=right?width-slot.x-slot.w*.5:slot.x-slot.w*.5;
        const narrow=1-smooth(room/slot.w,.35,1.1);
        const cradle=room<slot.w*.33&&h>slot.w*2;
        const amount=Math.min(s,slot.w*(cradle?.014:.011));
        const edge=V(-sign*(cradle?.18:.5),cradle?-.772:(right?.055:.17)+.016*sway-.045*flinch,0).multiply(mesh.scale)
          .applyQuaternion(mesh.quaternion).add(mesh.position);
        group.position.copy(edge);
        group.scale.setScalar(amount*(-edge.z)/focal);
        const tilt=cradle?1.01:narrow*.58-(right?.26:.12);
        group.rotation.set(-.025,0,slot.angle+sign*(tilt+.018*sway+.034*flinch));
        shadow.position.set(0,-3,2.1);shadow.scale.set(43,29,1);
      }else{
        // Empty hands rest on the felt. Landscape phones keep the buttons
        // in a side tray, so the gloves stay on the camera side of the table.
        const unit=4/focal;
        const reach=sidePanel?.331:.29;
        group.scale.setScalar((sidePanel?s*1.19:Math.min(s*1.16,w*.00264))*unit);
        group.position.set((x+w*(right?1-reach:reach)-width/2)*unit,
          (height/2-y-h*((sidePanel?.69:.48)+.019*sway+.04*flinch)-hide*h)*unit,-4);
        group.rotation.set(-.56,sign*.17,sign*(-.16+.04*sway));
        shadow.position.set(-35,-17,-37);shadow.scale.set(145,107,1);
      }
      // Close the gap after a card is dealt, exchanged or played. Follow
      // the card's depth immediately, so the thumb cannot sink through it.
      if(moving&&!view.still&&!self){
        if(Math.abs(previous.x-group.position.x)>.001)
          group.position.x=T.MathUtils.lerp(previous.x,group.position.x,step);
      }
      group.scale.x*=sign;
      const flex=held?(1-slot.hover)*.03:.385;
      group.getObjectByName('Thumb').rotation.z=-flex;
      group.getObjectByName('Fingers').rotation.z=held?.01*sway:-.195+.035*sway;
    }
    position(left,1,visible[0]);position(right,-1,visible.at(-1));
    return left.visible||right.visible;
  }
  return {resize,update};
}
