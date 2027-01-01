import * as T from './three.module.min.js';

// Paint the metal and wood once in local UV space. The grain, scratches
// and cut highlights then stay attached during the close-up and recoil.
const tau=Math.PI*2;
function finish(paint){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=512;
  const c=sheet.getContext('2d');
  let seed=123;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.save();paint(c,rand);c.restore();
  for(let i=0;i<3200;i++){
    const x=rand()*512,y=rand()*512,d=rand()**5*53;
    c.strokeStyle=i%3?'#120f1dc0':'#ffe6b5';
    c.globalAlpha=.06+.34*rand();
    c.lineWidth=rand()*2;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*3+d*.15,y+2+d);c.stroke();
  }
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function star(c,x,y,r){
  c.beginPath();
  for(let i=0;i<16;i++){
    const a=i*tau/16,l=r*(i%2 ? .23 : i%4 ? .57 : 1);
    c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);
  }
  c.closePath();c.lineWidth=3;c.strokeStyle='#160f12';c.stroke();
  c.fillStyle='#ffd787';c.fill();
}

// A turned brass ring with an engraved steel inset, repeated six times
// around the cylinder face. The same tooling surrounds the bore and primer.
function medallion(kind){
  return finish((c,rand)=>{
    c.translate(256,256);
    const brass=c.createConicGradient(-.74,0,0),steel=c.createConicGradient(.38,0,0);
    const stops=['#ffcc67','#864623','#fbb651','#ffd677','#fff9ca','#d4762a','#ad602d','#ffcc67'];
    const blue=['#334553','#171b28','#7b8e8b','#3c5158','#1d2532','#253544','#617679','#334553'];
    for(let i=0;i<8;i++){
      brass.addColorStop(i/7,stops[i]);steel.addColorStop(i/7,blue[i]);
    }
    function circle(x,y,r,color,w){
      c.beginPath();c.arc(x,y,r,0,tau);
      if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
      else{c.fillStyle=color;c.fill()}
    }
    circle(0,0,364,brass);
    const ring=kind==='muzzle'?191:216;
    circle(0,0,ring+4,'#1a1318',6);
    circle(0,0,ring,kind==='primer'?brass:steel);
    circle(0,0,ring-4,'#fbd281',2);
    for(let i=0;i<920;i++){
      const a=rand()*tau,r=rand()*256;
      c.beginPath();c.arc(0,0,r,a,a+rand()*.46);
      c.strokeStyle=i%3?'#18101b88':'#ffedaf6b';c.lineWidth=rand()*2;c.stroke();
    }
    for(let i=0;i<6;i++){
      if(kind==='wheel'){
        circle(0,146,76,'#17101b');
        circle(0,146,74,brass,3);
        circle(0,146,71,'#0b090d');
        for(const s of [-1,1]){
          c.save();c.scale(s,1);
          c.beginPath();c.moveTo(0,66);c.quadraticCurveTo(20,52,62,81);
          c.quadraticCurveTo(30,66,0,66);c.fillStyle=brass;c.fill();c.restore();
        }
      }
      c.rotate(tau/12);
      const cut=kind==='wheel'?181:kind==='muzzle'?211:148;
      star(c,0,cut,kind==='wheel'?26:kind==='muzzle'?19:39);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        c.beginPath();c.moveTo(12,cut);
        c.quadraticCurveTo(50,cut-22,82,cut-12);
        c.quadraticCurveTo(49,cut-15,12,cut);
        c.fillStyle=kind==='muzzle'?'#4c241c':brass;c.fill();c.restore();
      }
      c.rotate(-tau/12);
      for(let j=0;j<20;j++){
        c.rotate(tau/120);
        c.fillStyle='#331616';c.fillRect(0,228,2,j%4?11:16);
        c.fillStyle='#ffeeb0';c.fillRect(2,228,1.8,j%4?10:14);
      }
    }
    if(kind==='pin'){
      circle(0,0,84,brass);
      star(c,0,0,76);
    }
  });
}

function fluting(c){
  const steel=c.createLinearGradient(0,0,0,512);
  for(const [n,tone] of [[0,'#161626'],[.13,'#7c8c8c'],[.25,'#354450'],[.63,'#54606c'],[.83,'#454455'],[1,'#121220']])
    steel.addColorStop(n,tone);
  c.fillStyle=steel;c.fillRect(0,0,512,512);
  const flute=c.createLinearGradient(-21,0,21,0);
  for(const [n,tone] of [[0,'#8c928d'],[.12,'#394958'],[.58,'#181929'],[1,'#0d0e1c']])flute.addColorStop(n,tone);
  for(let i=-1;i<6;i++){
    c.save();c.translate((i+.5)*512/6,0);
    c.beginPath();c.roundRect(-21,77,42,358,20);
    c.fillStyle=flute;c.fill();
    c.strokeStyle='#100f19';c.lineWidth=5;c.stroke();
    c.strokeStyle='#d8a45a';c.lineWidth=2;c.stroke();
    c.translate(512/12,256);
    star(c,0,0,19);
    for(const s of [-1,1]){
      c.save();c.scale(1,s);
      c.beginPath();c.moveTo(0,22);c.bezierCurveTo(-18,122,20,111,0,180);
      c.bezierCurveTo(10,104,-24,106,0,22);
      c.fillStyle='#edb359';c.fill();
      c.beginPath();c.moveTo(0,165);c.quadraticCurveTo(2,112,-15,113);
      c.quadraticCurveTo(-5,127,0,165);c.fill();c.restore();
    }
    c.restore();
  }
}

function walnutGrain(c,rand){
  c.fillStyle='#913816';c.fillRect(0,0,512,512);
  for(let i=-450;i<600;i+=2){
    const k=Math.sin(i/81)*47;
    c.strokeStyle=i%6?'#381213':'#ffd798';
    c.lineWidth=rand()*4;c.globalAlpha=.06+rand()*.48;
    c.beginPath();c.moveTo(i,0);
    c.bezierCurveTo(i+60+k,127,i+290-k,223,i+317,512);c.stroke();
  }
  c.globalAlpha=1;
  c.beginPath();c.moveTo(57,44);c.lineTo(119,51);c.lineTo(228,133);
  c.lineTo(458,472);c.lineTo(270,465);c.lineTo(219,296);c.lineTo(93,214);
  c.closePath();c.strokeStyle='#311318';c.lineWidth=14;c.stroke();
  c.strokeStyle='#d58246';c.lineWidth=4;c.stroke();c.clip();
  c.translate(281,310);c.rotate(-.58);
  for(let i=-160;i<160;i+=17){
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(i,0);c.lineTo(i+92*s,143);
      c.lineWidth=8;c.strokeStyle='#cf7746';c.stroke();
      c.lineWidth=5;c.strokeStyle='#331413';c.stroke();
    }
  }
}

function sidePlate(c){
  const steel=c.createLinearGradient(0,10,232,487);
  for(const [p,color] of [[0,'#788388'],[.28,'#465969'],[.62,'#222738'],[1,'#0f0d1a']])
    steel.addColorStop(p,color);
  c.fillStyle=steel;c.fillRect(0,0,512,512);
  c.beginPath();c.moveTo(44,36);c.lineTo(335,98);c.lineTo(454,393);
  c.lineTo(289,462);c.lineTo(46,483);c.closePath();
  c.strokeStyle='#141222';c.lineWidth=19;c.stroke();
  c.strokeStyle='#ffc464';c.lineWidth=7;c.stroke();
  c.translate(222,253);c.scale(1,.5);
  for(let i=0;i<8;i++){
    c.rotate(tau/8);
    c.beginPath();c.moveTo(0,46);
    c.quadraticCurveTo(36,136,0,154);c.quadraticCurveTo(15,138,0,46);
    c.fillStyle='#ffcb70';c.fill();
  }
  star(c,0,0,113);
}

// Alternate dark lands and glints inside the recessed muzzle. The texture
// converges into black at the back, even under the strongest lantern.
function innerWall(c){
  const falloff=c.createLinearGradient(0,0,0,512);
  falloff.addColorStop(0,'#4e565b');falloff.addColorStop(.37,'#212128');falloff.addColorStop(1,'#06060b');
  c.fillStyle=falloff;c.fillRect(0,0,512,512);
  for(let i=-3;i<10;i++){
    c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64+61,512);
    c.strokeStyle='#09060e';c.lineWidth=24;c.stroke();
    c.strokeStyle='#d7ae7155';c.lineWidth=3;c.stroke();
  }
}

export function createRevolver(){
  const grain=finish(c=>{c.fillStyle='#f5eeee';c.fillRect(0,0,512,512)});
  const metal=(color,shine=40,map=grain)=>new T.MeshPhongMaterial({
    color,map,shininess:shine,specular:0x847b6c,specularMap:map
  });
  const gold=metal(0xab6320), brass=metal(0x965124), bright=metal(0xebad46,70),
    shade=metal(0x331c1b,60), iron=metal(0x38404f,35), walnut=metal(0xffffff,45,finish(walnutGrain));
  function add(parent,shape,m,x=0,y=0,z=0){
    const obj=new T.Mesh(shape,m);
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  const drum=(p,m,x,y,z,r,h,horizontal=false)=>{
    const ob=add(p,new T.CylinderGeometry(r,r,h,48),m,x,y,z);
    if(horizontal) ob.rotation.z=Math.PI/2;
    return ob;
  };
  function plate(p,points,m,depth,bevel=.05,rounding=0) {
    const path=points.map(([x,y])=>new T.Vector2(x,y));
    const shape=new T.Shape();
    if(rounding){
      for(const [i,b] of path.entries()){
        const a=b.clone().lerp(path.at(i-1),rounding),d=b.clone().lerp(path[(i+1)%path.length],rounding);
        if(i)shape.lineTo(a.x,a.y);else shape.moveTo(a.x,a.y);
        shape.quadraticCurveTo(b.x,b.y,d.x,d.y);
      }
      shape.closePath();
    }else shape.setFromPoints(path);
    const g=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:4});
    g.computeBoundingBox();
    const {min,max}=g.boundingBox,{uv,position}=g.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)-min.x)/(max.x-min.x),(position.getY(i)-min.y)/(max.y-min.y));
    return add(p,g,m,0,0,-depth/2);
  }
  const stud=new T.SphereGeometry(1,12,8);
  const dot=(p,m,x,y,z,r)=>add(p,stud,m,x,y,z).scale.setScalar(r);

  const root=new T.Group(),barrel=new T.Group(),wheel=new T.Group(),round=new T.Group();
  barrel.name='barrel';
  root.name="revolver";root.add(barrel,wheel);wheel.add(round);
  const black=metal(0x100d0e,8);
  const voidMat=new T.MeshBasicMaterial({color:0x060406});
  const rim=(parent,m,x,y,z,r,w)=>{
    const ring=add(parent,new T.TorusGeometry(r,w,10,64),m,x,y,z);
    ring.rotation.y=Math.PI/2;
  };
  // Curved walnut handle with inset grip and rivets.
  plate(barrel,[[.71,.91],[1.07,.86],[1.58,.67],[1.95,.4],[2.68,-.55],[2.57,-.69],[1.71,-.64],[1.55,-.18],[1.19,.07],[.72,.1]],gold,.32,.05,.18);
  plate(barrel,[[1.26,.58],[1.55,.54],[1.84,.33],[2.49,-.48],[1.86,-.46],[1.73,-.09],[1.43,.13]],walnut,.46,.05,.16);
  for(const side of [-1,1]) {
    drum(barrel,brass,1.66,.27,side*.28,.094,.012).rotation.x=Math.PI/2;
    dot(barrel,bright,1.66,.27,side*.27,.067);
    dot(barrel,gold,2.24,-.35,side*.27,.048);
  }
  const loop=add(barrel,new T.TorusGeometry(.4,.052,10,40),gold,1.015,-.17);
  loop.scale.set(1.18,.78,1);
  const trigger=plate(barrel,[[.83,.18],[.97,.16],[.9,-.04],[.79,-.15],[.74,-.16],[.81,0]],bright,.09,.02);
  const hammer=plate(barrel,[[.72,.92],[.79,1.23],[1.12,1.32],[.96,1.14],[.91,.86]],bright,.14,.026);
  trigger.geometry.translate(-.9,-.15,0);trigger.position.set(.9,.15,-.045);
  hammer.geometry.translate(-.86,-.98,0);hammer.position.set(.86,.98,-.07);
  // The frame surrounds the cylinder with an open window. Its outer
  // radius (including the engraving) stays inside the window at all angles.
  plate(barrel,[[-1.04,1.16],[-.91,1.27],[.74,1.27],[.86,1.16]],gold,.24,.01);
  plate(barrel,[[-.97,-.06],[.635,-.06],[.545,-.175],[-.84,-.175]],gold,.24,.009);
  plate(barrel,[[-1.05,1.19],[-.83,1.19],[-.83,-.15],[-1.01,.12]],iron,.39,.015);
  plate(barrel,[[.64,1.14],[1.06,.98],[1.21,.17],[.99,.04],[.64,.11]],metal(0xffffff,26,finish(sidePlate)),.44,.02);
  const tube=add(barrel,new T.CylinderGeometry(.21,.21,2.034,48,1,true),iron,-1.97,.8);
  tube.rotation.z=Math.PI/2;
  drum(barrel,brass,-1.515,.51,0,.105,1.03,true);
  // Recess the dark bore behind a worn, engraved brass lip. Draw the wear
  // once in object space so it follows the light and never crawls on zoom.
  const engraving=medallion('muzzle');
  const lip=add(barrel,new T.RingGeometry(.148,.212,96),
    metal(0xffffff,28,engraving),-2.991,.8);
  lip.rotation.y=-Math.PI/2;
  const bore=add(barrel,new T.CylinderGeometry(.145,.115,.54,64,1,true),
    new T.MeshBasicMaterial({map:finish(innerWall),side:T.BackSide}),-2.71,.8);
  bore.rotation.z=Math.PI/2;
  drum(barrel,voidMat,-2.444,.8,0,.12,.02,true);
  rim(barrel,black,-2.88,.8,0,.137,.002);
  for(const x of [-2,-1.94,-1.25,-1.12])rim(barrel,bright,x,.51,0,.103,.01);
  rim(barrel,bright,-2.034,.51,0,.086,.011);
  drum(barrel,iron,-2.04,.51,0,.065,.012,true);
  dot(barrel,bright,-1.07,.19,0,.068);
  rim(barrel,brass,-2.976,.8,0,.2,.017);
  rim(barrel,bright,-2.99,.8,0,.204,.006);
  rim(barrel,black,-2.991,.8,0,.186,.002);
  rim(barrel,gold,-2.991,.8,0,.159,.003);
  rim(barrel,iron,-2.984,.8,0,.146,.009);
  for(const x of [-2.9,-2.76,-2.22,-1.4,-1.09])rim(barrel,bright,x,.8,0,.207,.021);
  plate(barrel,[[-2.8,1],[-2.77,1.1],[-2.56,1]],iron,.06,.014);
  dot(barrel,bright,-2.772,1.085,0,.032);
  for(const side of [-1,1]){
    for(const y of [.27,.83]){
      const cap=drum(barrel,bright,-.936,y,.22*side,.073,.028);
      cap.rotation.x=Math.PI/2;
      const slot=add(barrel,new T.BoxGeometry(.107,.018,.01),shade,-.936,y,.237*side);
      slot.rotation.z=.6;
    }
    for(const y of [.756,.864])
      add(barrel,new T.BoxGeometry(1.69,.014,.016),bright,-1.94,y,side*.204);
    add(barrel,new T.BoxGeometry(1.73,.017,.012),bright,-.087,1.219,side*.132);
    add(barrel,new T.BoxGeometry(1.45,.018,.012),bright,-.135,-.109,side*.13);
    for(let i=0;i<7;i++){
      const ornament=add(barrel,new T.BoxGeometry(.043,.043,.017),gold,-2.535+i*.186,.81,side*.21);
      ornament.rotation.z=.78;
    }
  }
  // Bore the six voids in the geometry itself, so a cartridge never
  // crosses a painted disc or a solid end cap during the opening close-up.
  const profile=new T.Shape();
  profile.absarc(0,0,.56,0,2*Math.PI,false);
  for(let i=0;i<6;i++){
    const hole=new T.Path(),a=i*Math.PI/3;
    hole.absarc(-.319*Math.sin(a),.319*Math.cos(a),.148,0,2*Math.PI,true);
    profile.holes.push(hole);
  }
  const shell=new T.ExtrudeGeometry(profile,{depth:1.18,bevelEnabled:false,curveSegments:22});
  shell.translate(0,0,-.59);shell.rotateY(Math.PI/2);
  const {position,uv,normal}=shell.attributes;
  const sides=shell.groups[1];
  for(let i=0;i<sides.start;i++)uv.setXY(i,.5+uv.getX(i)/1.12,.5+uv.getY(i)/1.12);
  // The extruded outside runs from the first side triangle to the first
  // chamber wall. Wrap the flutes around it and smooth the cylinder normals.
  const radius=i=>Math.hypot(position.getY(i),position.getZ(i));
  const angle=i=>Math.atan2(position.getY(i),position.getZ(i))/tau;
  let end=sides.start;
  while(end<position.count&&radius(end)>.55){
    const a=angle(end);
    for(let j=end;j<end+3;j++){
      const r=radius(j),u=angle(j);
      uv.setXY(j,u+Math.round(a-u),.5+position.getX(j)/1.18);
      normal.setXYZ(j,0,position.getY(j)/r,position.getZ(j)/r);
    }
    end+=3;
  }
  shell.clearGroups();
  shell.addGroup(0,sides.start,0);
  shell.addGroup(sides.start,end-sides.start,1);
  shell.addGroup(end,position.count-end,2);
  const pin=metal(0xffffff,32,medallion('pin'));
  add(wheel,shell,[metal(0xffffff,44,medallion('wheel')),metal(0xffffff,40,finish(fluting)),
    new T.MeshPhongMaterial({color:0x16171d,specular:0x25180d,shininess:8})]);
  for(const side of [-1,1]){
    for(const x of [.42,.48,.55])rim(wheel,x===.48?gold:bright,x*side,0,0,.56,x===.48?.019:.009);
    drum(wheel,gold,.6*side,0,0,.127,.024,true);
    drum(wheel,pin,.619*side,0,0,.113,.022,true);
    rim(wheel,bright,side*.59,0,0,.513,.012);
    rim(wheel,brass,side*.59,0,0,.488,.005);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,y=.319*Math.cos(a),z=.319*Math.sin(a);
      if(side===1)drum(wheel,voidMat,-.56,y,z,.147,.01,true);
      rim(wheel,gold,.59*side,y,z,.153,.006);
    }
  }
  drum(round,bright,-.31,0,0,.128,.58,true);
  drum(round,gold,-.11,0,0,.134,.16,true);
  drum(round,metal(0xffffff,32,medallion('primer')),-.025,0,0,.142,.044,true);
  drum(round,shade,.003,0,0,.062,.014,true);
  dot(round,metal(0xea4619),.013,0,0,.051);
  rim(round,bright,-.154,0,0,.135,.009);
  rim(round,brass,-.556,0,0,.127,.01);
  const nose=add(round,stud,brass,-.61,0,0);nose.scale.set(.18,.12,.12);
  rim(round,brass,.002,0,0,.106,.006);
  const glow=new T.PointLight(0xffae31,0,5);
  const flare=new T.Group();
  barrel.add(flare);flare.position.set(-3.01,.8,0);
  const flame=new T.MeshBasicMaterial({color:0xffaf3d,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
  const core=add(flare,stud,new T.MeshBasicMaterial({color:0xfff3b6}),-.17);
  core.scale.set(.43,.21,.21);
  for(let i=0;i<9;i++){
    const a=2*Math.PI*i/9;
    const ray=add(flare,new T.ConeGeometry(.13,.88+(i%3)*.18,5),flame,-.38,.22*Math.cos(a),.22*Math.sin(a));
    ray.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-1,.63*Math.cos(a),.63*Math.sin(a)).normalize());
  }
  const introduction=new T.OrthographicCamera(-4,4,2,-2,.1,50);
  introduction.position.z=12;
  function animate(type,t,part,aim,ratio){
    const intro=type==='intro', fire=type==='fire';
    const drop=part(.11,.32);
    if(intro){
      // One world unit must occupy the same pixel span on both axes of the
      // full canvas. The poster and captions leave the middle half for props.
      const face=part(.17,.41),reveal=part(.75,.77),settle=part(.765,.98);
      const portrait=1-T.MathUtils.smoothstep(ratio,.43,1.28);
      const load=Math.max(1.51,1.58/ratio);
      const spin=Math.max(1.29,.82/ratio)*(1+.1*part(.54,.75));
      const full=Math.max(2.73+1.63*portrait,(3.2-.42*portrait)/ratio);
      const half=T.MathUtils.lerp(T.MathUtils.lerp(load,spin,face),full,reveal);
      Object.assign(introduction,{top:half,bottom:-half,left:-half*ratio,right:half*ratio});
      introduction.updateProjectionMatrix();
      root.scale.setScalar(1);
      // Let the cartridge seat in profile, then turn the cylinder exactly
      // face-on. Cut directly to the entire weapon behind the CSS shutter.
      // On narrow phones the reload caption wraps to an extra line.
      const lift=(1-T.MathUtils.smoothstep(ratio,.67,.94))*(.05+.06*T.MathUtils.smoothstep(ratio,.43,.67));
      root.position.set(-.42*(1-drop)+.08*reveal,half*lift-.35*reveal,0);
      const yaw=-Math.PI/2+.98*(1-face)+reveal*(.77+.57*settle);
      const bank=-.14*(1-face)-reveal*(.11+.36*portrait+.09*(1-settle));
      root.rotation.set(0,yaw,bank,'ZYX');
      glow.position.set(Math.cos(t*8),1.15,1.3);
    }
    // Only open the frame for the loading close-up. Hide the cartridge
    // during the shutter so no player can read the live slot from the model.
    barrel.visible=!intro||t>=.77;
    wheel.position.set(barrel.visible ? -.13 : 0,barrel.visible ? .56 : 0,0);
    round.visible=intro&&t<.76;
    round.position.set(.619+(1-drop)*Math.min(1.27,.83+ratio*.62),.319,0);
    wheel.rotation.x=intro?part(.35,.83)*Math.PI*9-.4*(1-drop):type==='spin'?part(0,1)*Math.PI*6:fire?part(.24,.46)*Math.PI/3:0;
    const pull=fire?part(.5,.68)*(1-part(.74,.83)):0;
    trigger.rotation.z=.5*pull;
    hammer.rotation.z=fire?-.49*part(.24,.46)*(1-part(.658,.68)):0;
    const flash=fire&&aim.live?part(.68,.692)*(1-part(.692,.754)):0;
    flare.visible=flash>0;
    flare.scale.setScalar(flash*(aim?.self ? .47 : .8));
    glow.intensity=intro?Math.max(0,1-Math.abs(t-.33)*17)*4+Math.sin(t*Math.PI)*.7:flash*3;
    if(flash)glow.position.set(-3.2,.8,0).applyMatrix4(root.matrixWorld);
    return pull;
  }
  return {root,glow,animate,introduction};
}
