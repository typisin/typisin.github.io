import * as T from './three.module.min.js';

// Grain runs from the wrist to the fingertip, following the bend. Reuse
// the ink strokes across the cast, but keep Raven's stitched kid leather
// distinct from the rivals' shorter, directional fur.
const patterns=new Map();
function tooling(kind){
  if(patterns.has(kind))return patterns.get(kind);
  const back=kind==='back',fur=kind==='fur';
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const ramp=ctx.createLinearGradient(0,0,0,256);
  for(const [t,tone] of [[0,'#88766a'],[.24,'#d4c6b6'],[.4,'#fff2dd'],[.64,'#eee7de'],[1,'#a59282']])
    ramp.addColorStop(t,tone);
  ctx.fillStyle=ramp;ctx.fillRect(0,0,256,256);
  let seed=3781;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function line(x,y,dx,dy,bow,width,color){
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.46-dy*bow,y+dy*.46+dx*bow,x+dx,y+dy);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  for(let i=0;i<(fur?1770:3650);i++){
    const x=rand()*264-8,y=rand()*256;
    const width=fur?8+rand()*27:2+rand()*9;
    const angle=fur ? .24*Math.sin(x*.05+y*.03)+rand()*.24-.12 : rand()-.5;
    line(x,y,width,angle*width,.05,.55+rand()*1.6,i%3?'#3117103c':'#fff4bfbe');
  }
  if(back){
    for(let i=-1;i<=1;i++){
      const y=126+19*i;
      line(101,y,90,i*20,.032*i,6,'#281b1898');
      line(101,y-3,90,i*20,.032*i,3,'#fff4ca');
    }
    // Leather gathers at the wrist.
    for(let k=0;k<5;k++){
      const x=44+10*k;
      line(x+2,31,19,176,.08+.055*k,6,'#3d1d15b0');
      line(x-2,31,19,176,.08+.055*k,3,'#fff4c4d9');
    }
  }else if(!fur){
    for(const x of [55,118,187]){
      line(x,54,6,157,.062,7,'#2e190e99');
      line(x+4,54,6,157,.062,3,'#ffe7bbd0');
      line(x-9,63,7,66,.011,3,'#2e190eb5');
    }
  }
  if(!fur){
    for(const s of [-1,1]){
      const y=128+s*(back?66:52),slope=s*(back?8:0);
      line(16,y,214,slope,-s*.053,12,'#27140fde');
      line(16,y-2,214,slope,-s*.053,6,'#b47147');
      ctx.setLineDash([5,4]);
      line(16,y-3,214,slope,-s*.053,3,'#fff6db');
      ctx.setLineDash([]);
    }
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  patterns.set(kind,texture);
  return texture;
}

// The hand and revolver share the grip's local axes. Only the digits curl;
// moving the wrist is the job of the arm rig, including during recoil.
export function createGrip({handColor=0x59352a,cuffColor=0x895330,mirror=false,root:owner}={}){
  const root=new T.Group();
  root.name='glove';
  const side=mirror?-1:1;
  root.scale.z=side;
  const wrist=new T.Vector3(3.03,-.4,.27*side);
  const raven=!owner,fox=owner?.name==='Fox',bison=owner?.name==='Bison';
  const leather=new T.MeshPhongMaterial({color:handColor,map:tooling(raven?'finger':'fur'),vertexColors:true,
    specular:raven?0x4a3325:0x2d201c,shininess:19});
  const palm=leather.clone();if(raven)palm.map=tooling('back');
  for(const skin of [leather,palm])skin.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing = max(0., dot(normalize(vViewPosition), normal));
      outgoingLight = mix(vec3(.009,.004,.003),outgoingLight,smoothstep(.05,.35,facing));
      #include <opaque_fragment>
    `);
  };
  const tipShade=fox ? .81 : bison ? .35 : raven ? 0 : .48;
  const strap=new T.MeshPhongMaterial({color:cuffColor,vertexColors:true,specular:0x4b2a12,shininess:21});
  const bronze=new T.MeshPhongMaterial({color:0xb67432,specular:0xf2c68a,shininess:45});
  const seam=new T.MeshPhongMaterial({color:0x281409,specular:0x24180a,shininess:12});
  function mesh(geometry,material){
    const part=new T.Mesh(geometry,material);
    root.add(part);
    return part;
  }

  // A continuous tapered surface passes over the knuckles. Its seam stays
  // on the same side through a bend, unlike a generic Frenet frame.
  const up=new T.Vector3(0,1,0);
  const tangent=new T.Vector3(),v=new T.Vector3(),u=new T.Vector3(),p=new T.Vector3();
  function form(path,material,open=null,squeeze=null,lift=0,thumbPad=false){
    const radial=16,steps=(path.length-1)*4,n=(steps+1)*radial;
    const geometry=new T.BufferGeometry(),indices=[];
    const pos=new T.BufferAttribute(new Float32Array(n*3),3);
    const uv=new T.BufferAttribute(new Float32Array(n*2),2);
    const colors=new T.BufferAttribute(new Float32Array(n*3),3);
    const line=new T.CatmullRomCurve3(path.map(()=>new T.Vector3()));
    const centers=Array.from({length:steps+1},()=>new T.Vector3());
    const radius=path.map(r=>new T.Vector3(r[3],r[4]??r[3],r[5]??1));
    const profile=new T.CatmullRomCurve3(radius,false,'catmullrom',.35);
    const widths=centers.map((_,i)=>profile.getPoint(i/steps));
    for(let i=0;i<=steps;i++){
      const tip=material===leather?T.MathUtils.smoothstep(i/steps,.59,.95):0;
      const light=widths[i].z*(material===strap?1:raven?1.47:1.32);
      const shade=light*(1-tipShade*tip);
      for(let j=0;j<radial;j++){
        const k=i*radial+j,h=i*radial+(j+1)%radial;
        if(i<steps)indices.push(k,h,h+radial,k,h+radial,k+radial);
        colors.setXYZ(k,shade,shade,shade);
        uv.setXY(k,i/steps,Math.abs(1-j*2/radial));
      }
    }
    geometry.setIndex(indices);
    geometry.setAttribute('position',pos);
    geometry.setAttribute('uv',uv);
    geometry.setAttribute('color',colors);
    mesh(geometry,material);
    let lastCurl,lastPress;
    function shape(curl=1,press=0){
      if(curl===lastCurl&&(!squeeze||press===lastPress))return;
      lastCurl=curl;lastPress=press;
      for(let i=0;i<path.length;i++){
        const q=line.points[i],bent=path[i];
        if(open){
          const start=open[i];
          q.set(start[0]+(bent[0]-start[0])*curl,start[1]+(bent[1]-start[1])*curl,
            start[2]+(bent[2]-start[2])*curl);
        }else q.set(bent[0],bent[1],bent[2]);
        // Arc around the guard before the fingertips touch the other side.
        const bend=4*curl*(1-curl)*Math.max(0,(i-2)/(path.length-3));
        q.y+=lift*bend;
        if(squeeze){
          const inside=1-T.MathUtils.smoothstep(Math.abs(q.z),.082,.205);
          q.x=T.MathUtils.lerp(q.x+.16*bend,.687,inside)+press*squeeze[i];
          q.y=T.MathUtils.lerp(q.y,-.226,inside);
        }
      }
      for(let i=0;i<=steps;i++)line.getPoint(i/steps,centers[i]);
      for(let i=0;i<=steps;i++){
        tangent.subVectors(centers[Math.min(i+1,steps)],centers[Math.max(0,i-1)]).normalize();
        if(material===palm||material===strap)tangent.set(-1,0,0);
        v.crossVectors(tangent,up).normalize();
        u.crossVectors(v,tangent);
        const compression=squeeze?T.MathUtils.smoothstep(Math.abs(centers[i].z),.03,.17):1;
        const t=i/steps;
        // Soften the palm into four metacarpals, flattening the inside of
        // each finger slightly where the pad bears against the grip.
        const fan=material===palm?Math.sin(Math.PI*t)**2:0;
        const heel=thumbPad?curl*Math.exp(-(((t-.266)/.151)**2)):0;
        const scale=1+(material===leather&&bison&&!thumbPad ? .041*(1-T.MathUtils.smoothstep(t,.12,.28)):0)
          +(squeeze ? .39*(1-T.MathUtils.smoothstep(curl,.18,.53))*T.MathUtils.smoothstep(t,.43,.72):0);
        for(let j=0;j<radial;j++){
          const a=j*Math.PI*2/radial;
          const ca=Math.cos(a),sa=Math.sin(a);
          const ridge=fan*.048*Math.cos(8*a+.6)*Math.min(sa,0);
          const radialScale=scale*(1+.055*compression*Math.sin(2*a)**2);
          p.copy(centers[i]).addScaledVector(u,widths[i].x*(.85+.15*compression)*ca*radialScale)
            .addScaledVector(v,widths[i].y*(.78+.22*compression)*sa*(radialScale+ridge));
          if(thumbPad){
            // The lower half of the thumb continues down into the heel
            // of the hand, with a shallow crease at its first joint.
            const pad=heel*Math.max(0,-ca)**1.35;
            p.x+=.075*pad;
            p.y-=.153*pad;
            p.z-=.111*pad;
          }
          pos.setXYZ(i*radial+j,p.x,p.y,p.z);
        }
      }
      pos.needsUpdate=true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    }
    shape();
    return shape;
  }

  // The heel of the hand rests behind the walnut. At the finger roots the
  // palm broadens towards the index, then sweeps back to the little finger.
  form([
    [3.32,-.4,.27,.02],[3.21,-.4,.27,.34],[3.02,-.4,.27,.434],
    [2.85,-.376,.303,.457,.413],[2.68,-.35,.476,.501,.213,.9],
    [2.48,-.326,.505,.561,.221],[2.31,-.305,.511,.626,.216,.93],
    [2.09,-.282,.513,.654,.214],[1.895,-.2,.497,.523,.19],
    [1.765,-.131,.473,.422,.17],[1.646,-.11,.458,.24,.122],[1.59,-.08,.461,.037,.04]
  ],palm);
  // The thumb folds over the backstrap as a unit with the fleshy base.
  // Its last joint turns down onto the wood, leaving the frame clear.
  const thumb=form([
    [3.008,-.341,.107,.217,.221],[2.819,-.196,.033,.323,.303],[2.568,.034,-.022,.302,.296],
    [2.339,.222,-.214,.248,.25],[2.198,.201,-.371,.228,.174,.91],
    [2.068,.158,-.473,.208,.188],[1.917,.081,-.481,.165,.171,.71],
    [1.797,.039,-.491,.188,.172],[1.647,-.023,-.442,.159,.151,.83],
    [1.546,-.072,-.402,.148,.128],[1.467,-.094,-.382,.103,.097],[1.414,-.1,-.361,.005]
  ],leather,[
    [3.008,-.341,.107],[2.842,-.099,.074],[2.615,.141,.045],[2.449,.386,.011],[2.283,.583,-.074],
    [2.093,.71,-.145],[1.957,.776,-.229],[1.792,.807,-.314],[1.648,.813,-.361],
    [1.524,.786,-.401],[1.444,.729,-.425],[1.416,.705,-.437]
  ],null,.355,true);
  const index=form([
    [2.24,.071,.475,.114],[1.901,.147,.493,.187,.202],[1.664,.136,.488,.149,.156,.74],
    [1.379,.131,.436,.151,.157],[1.065,.095,.408,.145,.148,.85],[.811,-.004,.328,.154,.142],
    [.685,-.139,.179,.101,.109,.82],[.69,-.211,.005,.076,.067],
    [.694,-.204,-.134,.078,.068,.77],[.776,-.171,-.22,.089],[.872,-.156,-.264,.005]
  ],leather,[
    [2.24,.071,.475],[1.901,.147,.493],[1.664,.171,.507],[1.38,.215,.513],[1.13,.218,.529],
    [.866,.187,.583],[.693,.145,.627],[.541,.062,.616],[.426,-.029,.597],[.328,-.118,.573],[.304,-.192,.568]
  ],[0,0,0,.017,.039,.072,.111,.135,.137,.131,.131],-.164);

  // Each digit has its own contact arc. The little finger supports the butt
  // from underneath, while the other two stop at the wooden front strap.
  const fingers=[
    [[2.14,-.172,.496],[1.747,-.163,.511],[1.567,-.199,.469],[1.421,-.347,.34],[1.384,-.478,.215],[1.433,-.596,.037],[1.471,-.584,-.152],[1.58,-.501,-.292],[1.75,-.418,-.409],[1.876,-.397,-.437],[1.948,-.375,-.426]],
    [[2.293,-.462,.513],[1.844,-.483,.507],[1.651,-.552,.437],[1.568,-.633,.318],[1.552,-.745,.213],[1.587,-.824,.034],[1.655,-.843,-.13],[1.717,-.80,-.275],[1.896,-.678,-.373],[2.015,-.624,-.382],[2.064,-.603,-.368]],
    [[2.418,-.684,.478],[2.04,-.762,.461],[1.859,-.822,.397],[1.805,-.91,.29],[1.778,-.991,.165],[1.799,-1.053,.033],[1.865,-1.053,-.109],[1.975,-.982,-.211],[2.06,-.848,-.275],[2.158,-.791,-.28],[2.213,-.75,-.262]]
  ].map((points,k)=>{
    const size=[.161,.153,.136][k];
    const radii=[.84,1.104,.913,1.085,.919,.975,.926,.89,.914,.685,.035];
    const folds=[.93,1.08,.71,1.1,1,.82,1,.78,1,1,.8];
    const closed=points.map((p,i)=>[...p,radii[i]*size,radii[i]*size,folds[i]]);
    const open=points.map((p,i)=>{
      if(i<2)return p;
      const t=[0,0,.156,.296,.44,.59,.72,.835,.91,.965,1][i];
      return [points[1][0]-t*(1.64-.16*k)+t**3*(.29+.045*k),
        points[1][1]-.067*t-(.337+.048*k)*t*t,points[1][2]+.126*Math.sin(t*Math.PI)-.09*t*t];
    });
    return form(closed,leather,open,null,-.434);
  });

  form([[3.19,-.4,.27,.37],[3.162,-.4,.27,.46,.463,.16],[3.142,-.4,.27,.467,.467,1.22],
    [3.12,-.4,.27,.465,.465,.25],[3.035,-.4,.27,.469,.469,.46],[2.971,-.398,.275,.474,.471,.24],
    [2.951,-.397,.276,.48,.476,1.21],[2.936,-.393,.28,.477,.471,.12],[2.924,-.389,.28,.414]],strap);
  const pin=new T.SphereGeometry(1,12,8);
  for(const z of [-1,1]){
    const boss=mesh(pin,bronze);
    boss.position.set(3.046,-.4,.27+z*.474);
    boss.scale.set(.083,.083,.035);
    const rivet=mesh(pin,seam);
    rivet.position.set(3.046,-.4,.27+z*.51);
    rivet.scale.set(.029,.029,.008);
  }
  const clamp=x=>Math.min(1,Math.max(0,x));
  function update(clasp=1,trigger=0){
    thumb(clamp(clasp*1.2));
    index(clamp((clasp-.12)/.88),clamp(trigger));
    fingers.forEach((finger,i)=>finger(clamp(clasp*1.09-.045*i)));
  }
  return {root,wrist,update};
}
