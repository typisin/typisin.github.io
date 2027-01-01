import * as T from './three.module.min.js';

// Static scenery is batched by surface so the little bits of joinery, nails,
// bottle necks and window leading don't each cost a draw call on mobile.
function surface(parent,material){
  const xyz=[],normals=[],colors=[],uv=[],index=[];
  const matrix=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3(),pigment=new T.Color();
  return {
    add(shape,color,position,scale,rotation,offset=0){
      matrix.compose(position,rotation,scale);
      normal.getNormalMatrix(matrix);
      pigment.set(color);
      const base=xyz.length/3,a=shape.attributes;
      for(let i=0;i<a.position.count;i++){
        v.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
        xyz.push(v.x,v.y,v.z);
        v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
        normals.push(v.x,v.y,v.z);
        colors.push(pigment.r,pigment.g,pigment.b);
        if(material.map)uv.push(a.uv.getX(i)+offset,a.uv.getY(i));
      }
      if(shape.index)for(const j of shape.index.array)index.push(base+j);
      else for(let j=0;j<a.position.count;j++)index.push(base+j);
    },
    done(){
      const geometry=new T.BufferGeometry();
      for(const [name,buffer] of [['position',xyz],['color',colors],['normal',normals],['uv',uv]]){
        if(buffer.length)geometry.setAttribute(name,new T.Float32BufferAttribute(buffer,name==='uv'?2:3));
      }
      geometry.setIndex(index);
      const mesh=new T.Mesh(geometry,material);
      xyz.length=normals.length=colors.length=uv.length=index.length=0;
      mesh.name='Saloon · '+material.name;
      parent.add(mesh);
    }
  };
}

function paint(w,h,draw){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function createSaloon(){
  const root=new T.Group();
  root.name='Midnight saloon';
  const PI=Math.PI,V=T.Vector3,Q=T.Quaternion;
  // Scenery never samples the game's deck or cylinder random sequence.
  let seed=61263;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const choose=a=>a[Math.floor(rand()*a.length)];
  function line(ctx,color,width,pts){
    ctx.beginPath();
    for(const p of pts)ctx.lineTo(...p);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  // Broad stains, mottling and grit at three different scales. Reuse the
  // same small noise tile for paint, moon rock and oxidized window glass.
  const tile=document.createElement('canvas');
  tile.width=tile.height=128;
  const tc=tile.getContext('2d'),noise=tc.createImageData(128,128);
  for(let i=0;i<noise.data.length;i+=4){
    const value=rand()<.48?0:255;
    noise.data.set([value,value,value,rand()*255],i);
  }
  tc.putImageData(noise,0,0);
  function weather(ctx,k){
    const {width:w,height:h}=ctx.canvas;
    ctx.save();
    for(const [size,opacity] of [[13,.54],[58,.33],[128,.41]]){
      ctx.globalAlpha=k*opacity;
      ctx.drawImage(tile,0,0,size,size,0,0,w,h);
    }
    ctx.restore();
  }
  const grain=paint(512,112,ctx=>{
    ctx.fillStyle='#d8b999';ctx.fillRect(0,0,512,112);
    weather(ctx,.76);
    // Cut the grain around an off-center knot, with ink in the grooves
    // and a narrow light lip. Each beam samples a different length.
    for(let i=0;i<110;i++){
      const y=i+rand()*4-1,points=[];
      for(let x=0;x<=512;x+=8){
        const dy=y-46;
        const knot=23*Math.sign(dy)*Math.exp(-((x-292)**2/6100+dy*dy/580));
        points.push([x,y+knot+2*Math.sin(x*.025+y*.18)+rand()*1.9]);
      }
      const a=Math.floor(rand()*27),b=a+9+Math.floor(rand()*32);
      line(ctx,i%3?'#230f089a':'#000b',.6+rand()**2*3.2,points.slice(a,b));
      if(i%3===0)line(ctx,'#ffe5b2d9',1.3,points.slice(0,a));
    }
    for(let i=0;i<5;i++){
      ctx.beginPath();ctx.ellipse(292,46,i*11+5,i*3+3,-.045,0,PI*2);
      ctx.lineWidth=2;ctx.strokeStyle='#2d140ec5';ctx.stroke();
    }
    for(let i=0;i<300;i++){
      const x=rand()*512,y=rand()*112;
      line(ctx,i%3?'#2e140d97':'#fff8d4db',1.4,[[x,y],[x+7+rand()*28,y+rand()*2]]);
      if(y<28||y>76)line(ctx,'#0c080ab0',1.8,[[x,y],[x-12,y+21]]);
    }
    const edge=ctx.createLinearGradient(0,0,0,112);
    for(const [y,c] of [[0,'#090508'],[.04,'#080508e5'],[.05,'#ffe5ab'],[.10,'#0000'],[.65,'#0000'],[.93,'#13070499'],[1,'#070508']])edge.addColorStop(y,c);
    ctx.fillStyle=edge;ctx.fillRect(0,0,512,112);
  });
  grain.wrapS=T.RepeatWrapping;
  const glass=paint(320,544,ctx=>{
    ctx.fillStyle='#16776f60';ctx.fillRect(0,0,320,544);
    weather(ctx,.34);
    // Grime gathers against the leading. A few broken panes have lost
    // whole shards, exposing the silhouettes in the desert beyond.
    for(const x of [0,160,320]){
      const shadow=ctx.createLinearGradient(x-56,0,x+56,0);
      for(const [u,c] of [[0,'#0000'],[.42,'#0914145e'],[.5,'#0c1114a8'],[.64,'#02151557'],[1,'#0000']])shadow.addColorStop(u,c);
      ctx.fillStyle=shadow;ctx.fillRect(x-56,0,112,544);
    }
    for(let i=0;i<500;i++){
      const x=320*rand(),y=544*rand();
      line(ctx,i%4?'#040d1859':'#cce4ba66',.3+rand()*2,[[x,y],[x-rand()*7,y+rand()*17]]);
    }
    function crack(x,y,a,l,steps){
      const nx=x+l*Math.cos(a),ny=y+l*Math.sin(a);
      line(ctx,'#081417',steps*.72,[[x,y],[nx,ny]]);
      if(steps>1){
        crack(nx,ny,a+rand()-.52,l*.86,steps-1);
        if(rand()<.56)crack(nx,ny,a+1.4,l*.61,steps-1);
      }
    }
    for(const [x,y,a] of [[157,155,2.38],[305,351,3.6],[14,352,-.48],[157,528,-1.08],[55,106,1.85]]){
      const shape=[[x-9,y-1],[x+17,y+5],[x+21,y+27],[x+27,y+30],[x+9,y+74],[x+11,y+36],[x-3,y+20]];
      ctx.save();ctx.translate(x,y);ctx.rotate(a-1.45);ctx.translate(-x,-y);
      line(ctx,'#071417',7,shape);
      ctx.closePath();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='#fff';ctx.fill();
      ctx.globalCompositeOperation='source-over';line(ctx,'#c3e5bfdf',2.5,shape.slice(2,5));
      ctx.restore();
      crack(x,y,a,32,5);
    }
    crack(119,144,1.94,29,4);crack(167,369,3.96,43,4);
  });
  const lunar=paint(224,112,ctx=>{
    ctx.fillStyle='#fae0a1';ctx.fillRect(0,0,224,112);
    for(let i=0;i<180;i++){
      const x=rand()*224,y=rand()*112,r=1+rand()**4*9;
      ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fillStyle=i%4?'#4553424d':'#fff6b8ac';ctx.fill();
    }
    weather(ctx,.49);
  });
  const plaster=paint(320,512,ctx=>{
    const tint=ctx.createRadialGradient(166,159,9,166,159,318);
    for(const [t,c] of [[0,'#d79040'],[.25,'#a66835'],[.56,'#533620'],[1,'#1c1816']])tint.addColorStop(t,c);
    ctx.fillStyle=tint;ctx.fillRect(0,0,320,512);
    weather(ctx,.57);
    for(let i=0;i<950;i++){
      const x=rand()*320,y=rand()*512;
      line(ctx,i%5?'#10080957':'#ffe2a440',rand()*2,[[x,y],[x+3+rand()*12,y-3-rand()*21]]);
    }
    // Crazing, gouges and the hatching of the charred plaster.
    for(let i=0;i<14;i++){
      let x=rand()*320,y=rand()*480-40;
      for(let j=0;j<11;j++){
        const a=x+(rand()-.5)*26,b=y+rand()*17;
        line(ctx,'#0c0907bb',1+rand()*2.4,[[x,y],[a,b]]);
        line(ctx,'#ffc272a8',.9,[[x+1.6,y],[a+2,b]]);
        x=a;y=b;
      }
    }
    for(let i=0;i<360;i++){
      const x=(i%2?320:0)+(rand()-.5)*62,y=rand()*512;
      line(ctx,'#130a0aa7',.8+rand()*2,[[x,y],[x+(i%2?-1:1)*rand()*53,y-rand()*58]]);
    }
    // Chipped plaster reveals the real horizontal laths of the side walls.
    for(const [x,y,r] of [[112,232,55],[49,284,10],[53,297,19],[267,132,42],[272,352,29],[239,318,9]]){
      const outline=[];
      for(let i=0;i<38;i++){
        const a=i/38*PI*2,d=r*(.74+.44*rand());
        const u=Math.cos(a)*d,v=Math.sin(a)*d;
        outline.push([x+u-v*.36,y+v*1.38]);
      }
      outline.push(outline[0]);
      line(ctx,'#dab87c',5,outline);line(ctx,'#0d0806',3,outline);
      ctx.globalCompositeOperation='destination-out';ctx.fill();
      ctx.globalCompositeOperation='source-over';
    }
  });
  seed=942769103;
  const halo=paint(128,128,ctx=>{
    const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [t,alpha] of [[0,1],[.12,.69],[.32,.24],[.64,.065],[1,0]])gradient.addColorStop(t,'rgba(255,255,255,'+alpha+')');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  });
  function glow(x,y,z,size,color,opacity){
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map:halo,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false
    }));
    sprite.scale.setScalar(size);sprite.position.set(x,y,z);root.add(sprite);
    return sprite;
  }
  const wood=surface(root,new T.MeshLambertMaterial({name:'pine',map:grain,vertexColors:true}));
  const iron=surface(root,new T.MeshPhongMaterial({name:'hardware',vertexColors:true,shininess:23,specular:0x533726,flatShading:true}));
  const dark=surface(root,new T.MeshLambertMaterial({name:'masonry',vertexColors:true}));
  const night=surface(root,new T.MeshBasicMaterial({name:'exterior',vertexColors:true,side:T.DoubleSide,fog:false}));
  const glints=surface(root,new T.MeshBasicMaterial({name:'glass and flame',vertexColors:true}));
  const panes=surface(root,new T.MeshBasicMaterial({name:'blown glass',map:glass,transparent:true,opacity:.52,depthWrite:false}));
  const stucco=surface(root,new T.MeshLambertMaterial({name:'limewash',map:plaster,vertexColors:true,alphaTest:.38}));
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,10,7),cylinder=new T.CylinderGeometry(1,1,1,9);
  const axis=new V(1,0,0),up=new V(0,1,0),identity=new Q();
  function box(batch,c,x,y,z,w,h,d,angle=0){
    const rotation=angle?new Q().setFromAxisAngle(new V(0,0,1),angle):identity;
    batch.add(cube,c,new V(x,y,z),new V(w,h,d),rotation,batch===wood?rand():0);
  }
  function rod(batch,c,p1,p2,r,rect=false){
    const a=new V(...p1),b=new V(...p2),delta=b.clone().sub(a),len=delta.length();
    const rotation=new Q().setFromUnitVectors(rect?axis:up,delta.normalize());
    batch.add(rect?cube:cylinder,c,a.lerp(b,.5),rect?new V(len,r,r):new V(r,len,r),rotation);
  }
  const sphere=(batch,c,x,y,z,w,h=w,d=w)=>batch.add(ball,c,new V(x,y,z),new V(w,h,d),identity);
  const drum=(batch,c,x,y,z,r,h)=>batch.add(cylinder,c,new V(x,y,z),new V(r,h,r),identity);
  const board=(x,y,z,width,height,depth,c)=>box(wood,c,x,y,z,width,height,depth);
  const post=(x,y,z,width,height,depth,c)=>box(wood,c,x,y,z,height,width,depth,PI/2);
  const wall=-5.4;
  const pine=[0x875941,0x956645,0x754c39,0x633f30,0x7b5745,0x945032];
  const trim=0x6c4936,black=0x201616,brass=0xa87d4d;
  const sides=[-1,1];
  // A graduated sky dome and several separately positioned silhouettes leave
  // a real view through the arches when the camera moves between seats.
  const dome=new T.SphereGeometry(34,32,24);
  const pos=dome.attributes.position,col=[];
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    const color=new T.Color(0x020d18).lerp(new T.Color(0x0a685e),T.MathUtils.smoothstep(-y,-5,4));
    color.lerp(new T.Color(0x55ac87),T.MathUtils.smoothstep(-y,3,11));
    col.push(color.r,color.g,color.b);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const sky=new T.Mesh(dome,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false}));
  sky.position.z=3;root.add(sky);
  const spark=new T.PlaneGeometry(1,1);
  for(let i=0;i<440;i++){
    const size=.018+.045*rand()**3;
    night.add(spark,choose([0x65a7a5,0x409497,0x98c9ab,0xbdb59a]),new V((rand()-.5)*22,rand()*8-4,-21),new V(size,size,1),identity);
  }
  const moon=new V(-3.74,-.45,-19.5);
  const moonRock=new T.Mesh(new T.SphereGeometry(.63,28,18),new T.MeshBasicMaterial({name:'Moon rock',map:lunar}));
  moonRock.name='Moon';moonRock.position.copy(moon);root.add(moonRock);
  glow(moon.x,moon.y,moon.z+.7,5.2,0xffef9e,.31);
  // A handful of drifting, gauzy cloud ribbons in front of the moon.
  const mist=new T.Group();root.add(mist);
  const haze=surface(mist,new T.MeshBasicMaterial({
    name:'clouds',vertexColors:true,transparent:true,opacity:.22,depthWrite:false,fog:false
  }));
  for(let i=0;i<27;i++){
    const x=(rand()-.5)*14,y=rand()*6-3,z=-16-rand()*2;
    sphere(haze,0x326264,x,y,z,1.1+rand()*1.12,.035+rand()*.097,.1);
  }
  haze.done();
  function ridge(z,c,height){
    const path=new T.Shape();
    path.moveTo(-20,-16);
    for(let x=-20;x<20;x+=.28+rand()*.73)path.lineTo(x,height+.35*Math.sin(x*1.2)+.52*Math.cos(x*2.4)-.44*rand());
    path.lineTo(20,-16);path.closePath();
    night.add(new T.ShapeGeometry(path),c,new V(0,0,z),new V(1,1,1),identity);
  }
  ridge(-18.5,0x36646a,-3.7);ridge(-15,0x254948,-3.6);ridge(-12,0x122d30,-3.5);
  // Small saguaro silhouettes and the broken branches of a mesquite.
  for(const [x,z,h] of [[-3.23,-8,2.95],[-2.24,-7,2.2],[2.1,-8.25,3.28],[3.59,-9,2.42]]){
    const y=-2.61,r=h*.029,c=0x0b2022;
    drum(night,c,x,y+h/2,z,r,h);sphere(night,c,x,y+h,z,r);
    for(const sign of sides){
      const start=y+h*(.39+rand()*.16),dx=sign*h*.113,end=start+h*(.13+.17*rand());
      const points=[[x,start,z],[x+dx*.7,start+.02,z],[x+dx,start+.15,z],[x+dx,end,z]];
      const elbow=new T.CatmullRomCurve3(points.map(a=>new V(...a)));
      night.add(new T.TubeGeometry(elbow,8,r*.68,5),c,new V(),new V(1,1,1),identity);
      sphere(night,c,x+dx,end,z,r*.68);
    }
  }
  function branch(a,b,r,depth){
    const tip=new V(...b),base=new V(...a),delta=tip.clone().sub(base);
    const rot=new Q().setFromUnitVectors(up,delta.clone().normalize());
    const twig=new T.CylinderGeometry(r*.49,r,delta.length()+r*.4,5);
    night.add(twig,0x0b2227,base.lerp(tip,.5),new V(1,1,1),rot);
    if(depth>0)for(const sign of sides){
      const angle=(rand()*.81+.12)*sign;
      const fork=delta.clone().applyAxisAngle(new V(0,0,1),angle).multiplyScalar(.49+.44*rand());
      fork.z+=rand()*.2;
      branch(b,fork.add(tip).toArray(),r*.48,depth-1);
    }
  }
  branch([4.46,-1,-7.1],[3.85,.42,-7.1],.113,4);
  branch([1.1,3.8,-7.9],[1.75,2.68,-7.9],.102,4);
  branch([-4.2,3.7,-7.1],[-3.54,2.69,-7.1],.083,4);
  // Leave the openings physically cut out. The gothic profile is a pair of
  // quadratic arches, edged with raised mahogany and thin brass inlay.
  const arch=2.04,half=1.02,sill=-.63,spring=1.48,tip=2.9;
  const archCurve=(x,side,t)=>new V(x+side*half*(1-t*t),spring+(tip-spring)*(t*1.33-t*t*.33),wall+.11);
  function raven(x,y,facing){
    const z=wall+.07,ink=0x05090d;
    const body=(dx,dy,dz,w,h,d,angle,c=ink)=>{
      night.add(ball,c,new V(x+dx*facing,y+dy,z+dz),new V(w,h,d),
        new Q().setFromAxisAngle(new V(0,0,1),angle*facing));
    };
    const feather=(dx,dy,ex,ey,r,dz,c=ink)=>{
      const a=new V(x+dx*facing,y+dy,z+dz),b=new V(x+ex*facing,y+ey,z+dz);
      const vector=b.clone().sub(a);
      night.add(new T.CylinderGeometry(.004,r,vector.length(),6),c,a.lerp(b,.5),new V(1,1,1),
        new Q().setFromUnitVectors(up,vector.normalize()));
    };
    for(const leg of [-.076,.046]){
      rod(night,ink,[x+leg,y+.155,z],[x+leg-.04*facing,y+.021,z],.014);
      feather(leg*facing-.04,.024,leg*facing+.07,-.015,.022,.018);
    }
    body(-.01,.215,0,.218,.133,.114,.49);
    body(.133,.30,.006,.092,.132,.096,-.23);
    body(.141,.415,.008,.109,.099,.096,.25);
    body(.119,.457,0,.097,.048,.069,.21);
    feather(.209,.429,.366,.38,.052,.012);
    feather(.213,.406,.34,.382,.034,.008);
    for(let i=0;i<4;i++)feather(-.10,.203,-.378+i*.023,.046-i*.007,.056,.02*i);
    body(-.082,.237,.065,.179,.09,.071,.46,0x0b1418);
    for(let i=0;i<5;i++)feather(.016,.227+.016*i,-.27+i*.018,.08+i*.029,.024,.117,0x071014);
    feather(-.017,.318,-.164,.271,.011,.123,0x30504a);
    body(.184,.435,.098,.012,.012,.006,0,0xffce71);
  }
  function windowBay(x){
    const side=Math.sign(x),perch=x<0?.52:.64;
    const pane=new T.PlaneGeometry(2.04,3.58);
    if(x<0){
      const uv=pane.attributes.uv;
      for(let k=0;k<uv.count;k++)uv.setX(k,1-uv.getX(k));
    }
    panes.add(pane,0xffffff,new V(x,1.14,wall-.13),new V(1,1,1),identity);
    raven(x-side*.306,perch+.049,-side);
    const shape=new T.Shape();
    shape.moveTo(-half,3.35);shape.lineTo(-half,spring);
    for(let i=0;i<=24;i++){
      const a=archCurve(0,i<12?-1:1,1-Math.abs(12-i)/12);
      shape.lineTo(a.x,a.y);
    }
    shape.lineTo(half,3.35);shape.closePath();
    dark.add(new T.ExtrudeGeometry(shape,{depth:.1,bevelEnabled:false}),0x422a22,new V(x,0,wall-.06),new V(1,1,1),identity);
    for(const side of sides){
      const left=x+side*half,h=spring-sill;
      post(left,sill+h/2,wall+.11,.21,h+.08,.24,trim);
      post(left-side*.1,sill+h/2,wall+.1,.035,h,.09,brass);
      const curve=new T.CatmullRomCurve3(Array.from({length:14},(_,i)=>archCurve(x,side,i/13)));
      for(const [r,dz,c,layer] of [[.13,0,trim,wood],[.017,.125,brass,iron],[.047,-.11,black,dark]]){
        layer.add(new T.TubeGeometry(curve,16,r,7,false),c,new V(0,0,dz),new V(1,1,1),identity);
      }
      board(left,spring,wall+.13,.32,.1,.32,0x995734);
    }
    post(x,(tip+sill)/2,wall-.04,.058,tip-sill,.09,black);
    box(dark,0x3c4338,x+.03,(tip+sill)/2,wall+.01,.012,tip-sill,.015);
    for(const [y,w] of [[perch,2.02],[1.91,1.95]]){
      box(wood,black,x,y,wall-.036,w,.067,.082,side*.024);
      box(iron,0x6c6250,x,y+.024,wall+.007,w,.012,.014,side*.024);
    }
    board(x,sill,wall+.2,2.54,.17,.51,0x95512a);
    board(x,sill-.145,wall+.08,2.34,.14,.27,trim);
    box(wood,0xa65d30,x,tip+.02,wall+.14,.23,.23,.33,PI/4);
    sphere(iron,brass,x,tip+.02,wall+.31,.051);
  }
  for(const side of sides)windowBay(side*arch);
  // Back walls and an overhead gallery.
  for(let i=-20;i<=20;i++){
    const x=i*.32,base=Math.abs(Math.abs(x)-arch)<half+.08?3.26:-3.05;
    post(x,(base+7)/2,wall-.11,.318,7-base,.21,choose(pine));
    if(base>0)post(x,-1.92,wall-.11,.318,2.53,.21,choose(pine));
  }
  for(const y of [-.99,3.33,3.61,5.72])board(0,y,wall+.2,13.28,.25,.44,trim);
  for(const side of sides){
    for(const x of [.87,3.32,5.87]){
      post(side*x,1.5,wall+.27,.33,8,.36,choose(pine));
      for(const y of [-.46,2.51,3.17,3.63]){
        box(iron,0x452f29,side*x,y,wall+.28,.371,.15,.4);
        for(const sign of sides)sphere(iron,brass,side*x+sign*.105,y,wall+.49,.024);
      }
    }
    for(const x of [.02,2.45]){
      rod(wood,trim,[side*(x+.87),2.45,wall+.25],[side*(x+1.85),3.42,wall+.25],.23,true);
      rod(wood,trim,[side*(x+.87),2.45,wall+.25],[side*(x-.04),3.42,wall+.25],.23,true);
    }
    for(let i=0;i<23;i++)box(wood,choose(pine),side*6.22,-3.1+i*.43,0,.27,.421,13.6);
  }
  for(let i=-16;i<=16;i++)box(wood,choose(pine),i*.39,5.89,0,.38,.29,15);
  for(let i=0;i<6;i++)board(0,5.54,-5.2+i*2.1,13,.54,.52,trim);
  for(let i=-10;i<=10;i++)board(0,-2.54,i*.62,14,.3,.609,choose(pine));
  // Continue the floor under the spectator camera. Do not advance the
  // seeded stream used to dress the room in the first-person shot.
  for(let i=11;i<=18;i++)board(0,-2.54,i*.62,16,.3,.609,pine[i%pine.length]);
  board(0,-2.73,2.4,18,.14,19,0x271512);
  // The threads are attached to the woodwork and hang in front of the
  // cabinets so the strands shift against the bottles as the view pans.
  function web(x,y,z,sign,radius){
    const threads=(a,b,r=.005)=>rod(night,0x775939,a.toArray(),b.toArray(),r,true);
    const point=(a,r)=>new V(x-sign*Math.cos(a)*r*radius,y-Math.sin(a)*r*radius,
      z-(1-r)*.11+.05*Math.sin(a*4));
    const hub=point(0,0);
    let prev;
    for(let i=0;i<=7;i++){
      const a=i*PI/14+.036*Math.sin(i);
      const next=point(a,1+.07*Math.cos(i*6.8));
      threads(hub,next,.008);
      if(prev){
        for(const k of [.25,.42,.62,.83,1]){
          if(Math.cos(k*18+i*2)>.84)continue;
          const start=hub.clone().lerp(prev,k),end=hub.clone().lerp(next,k);
          const mid=start.clone().lerp(end,.49);
          mid.y-=k*.064;mid.x-=sign*k*.022;
          threads(start,mid);threads(mid,end);
        }
      }
      prev=next;
    }
  }
  for(const side of sides){
    const panel=new T.PlaneGeometry(4.35,5.2);
    const inward=new Q().setFromAxisAngle(up,-side*PI/2);
    stucco.add(panel,0xc0a78b,new V(side*6.06,1.36,-3.02),new V(1,1,1),inward);
    post(side*5.99,1.5,-1.0,.31,8,.35,trim);
    rod(wood,trim,[side*5.99,1.53,-1.05],[side*5.99,3.72,-3.4],.23,true);
    rod(wood,trim,[side*5.98,1.41,-5.01],[side*5.98,3.12,-3.11],.26,true);
    for(const [y,r,c] of [[-.76,.27,0x865b3b],[-.67,.3,0x65412a],[-.48,.085,brass]]){
      rod(wood,c,[side*5.98,y,-5.41],[side*5.98,y,.85],r,true);
    }
    web(side*5.8,2.42+(side>0?.04:-.21),-4.47,side,side>0?1.33:1.02);
  }
  web(3.52,2.59,-4.6,-1,1.16);
  // Bottle silhouettes vary independently of their paper labels.
  function bottle(x,y,z,h,c){
    const radius=h*(.106+rand()*.053);
    drum(iron,c,x,y+h*.31,z,radius,h*.62);
    sphere(iron,c,x,y+h*.6,z,radius,h*.155,radius);
    drum(iron,c,x,y+h*.821,z,radius*.45,h*.27);
    drum(iron,c,x,y+h*.956,z,radius*.56,h*.061);
    drum(dark,0x896349,x,y+h*.99,z,radius*.32,h*.062);
    if(rand()<.69){
      drum(dark,choose([0xa17c57,0x6d472d,0xddb166]),x,y+h*.34,z,radius*1.06,h*.23);
      drum(dark,0x472320,x,y+h*.395,z,radius*1.09,h*.026);
      drum(dark,0x482518,x,y+h*.271,z,radius*1.08,h*.017);
      iron.add(cylinder,0x793116,new V(x,y+h*.331,z+radius*1.055),new V(radius*.365,.012,h*.043),
        new Q().setFromAxisAngle(axis,PI/2));
    }
    box(iron,0x977e58,x-radius*.46,y+h*.53,z+radius*.84,radius*.107,h*.108,radius*.1);
    box(iron,0xb0884f,x-radius*.23,y+h*.812,z+radius*.39,radius*.1,h*.181,radius*.09);
  }
  for(const sign of sides){
    const x=4.68*sign;
    box(dark,0x1c1012,x,1.1,wall+.1,2.33,4.1,.09);
    stucco.add(new T.PlaneGeometry(2.33,4.1),0x936b4d,new V(x,1.1,wall+.15),new V(1,1,1),identity);
    for(const y of [-.57,.21,1.04,1.9,2.73]){
      board(x,y,wall+.36,2.34,.11,.56,0x74461f);
      board(x,y+.039,wall+.66,2.35,.028,.04,0xd8985b);
      box(dark,0x201314,x,y-.086,wall+.17,2.33,.12,.029);
      for(const s of sides){
        rod(wood,trim,[x+s*.89,y-.26,wall+.2],[x+s*.89,y-.058,wall+.59],.082,true);
        sphere(iron,brass,x+s*.89,y-.013,wall+.65,.016);
      }
      if(y>2.65)continue;
      for(let i=-4;i<=4;i++){
        if(rand()<.25)continue;
        bottle(x+i*.242,y+.053,wall+.33+rand()*.1,.32+rand()*.34,choose([0x16423a,0x251f1e,0x4b2929,0x26342a,0x5c2d14]));
      }
    }
  }
  const lamps=[];
  for(const sign of sides){
    const x=4.73*sign,y=1.66,z=-4.03;
    rod(iron,black,[x,y-.46,wall+.11],[x,y-.46,z],.054);
    rod(iron,brass,[x,y-.92,wall+.15],[x,y-.46,z-.17],.033);
    for(const [dy,r,h,c] of [[-.42,.23,.11,black],[-.32,.25,.09,brass],[-.255,.17,.057,black],[.26,.225,.08,brass],[.33,.168,.08,black],[.39,.12,.11,brass]]){
      drum(iron,c,x,y+dy,z,r,h);
    }
    const handle=new T.TorusGeometry(.107,.019,5,15);
    iron.add(handle,brass,new V(x,y+.507,z),new V(1,1,1),identity);
    for(const s of sides){
      rod(iron,black,[x+s*.19,y-.32,z],[x+s*.25,y-.1,z],.03);
      rod(iron,black,[x+s*.25,y-.1,z],[x+s*.17,y+.27,z],.03);
    }
    // Brass cap ridges catch the firelight. The glass chimney has a narrow
    // waist so that the flame and cage stay legible at phone resolution.
    for(const dy of [-.37,-.27,.216,.3])drum(iron,0xeda64e,x,y+dy,z,dy<0?.258:.227,.019);
    for(const theta of [-.51,.51]){
      const ring=new T.TorusGeometry(.207,.009,4,28);
      iron.add(ring,0x40261a,new V(x,y,z),new V(1,1.09,1),new Q().setFromEuler(new T.Euler(PI/2,theta,0,'YXZ')));
    }
    const chimney=new T.LatheGeometry([[-.255,.129],[-.222,.16],[-.095,.2],[.029,.18],[.158,.114],[.24,.112]]
      .map(([height,radius])=>new T.Vector2(radius,height)),16);
    glints.add(chimney,0xe0761c,new V(x,y,z),new V(1,1,1),identity);
    sphere(glints,0xffbc4b,x,y-.043,z+.056,.148,.191,.153);
    sphere(glints,0xfff0af,x,y-.029,z+.112,.091,.16,.112);
    sphere(glints,0xfffcda,x-.017,y+.012,z+.147,.034,.12,.054);
    lamps.push(glow(x,y,z+.24,2.22,0xff9428,.82));
    glow(x,y,z-.25,3.35,0xff8523,.62);
  }
  // The clock behind the bison is revealed when the seats close up. Its
  // hands are fixed at midnight, the hour of the saloon's first deal.
  const center=1.12;
  const dial=new Q().setFromAxisAngle(axis,PI/2);
  for(const [r,z,c] of [[.61,.24,black],[.55,.34,trim],[.491,.37,brass],[.446,.4,black],[.411,.42,0xc49555]]){
    iron.add(new T.CylinderGeometry(r,r,.15,32),c,new V(0,center,wall+z),new V(1,1,1),dial);
  }
  for(let i=0;i<12;i++){
    const angle=i*PI/6;
    box(dark,black,Math.sin(angle)*.324,center+Math.cos(angle)*.324,wall+.507,.023,i%3?.068:.094,.023,-angle);
  }
  box(dark,black,0,center+.116,wall+.524,.034,.362,.033);
  sphere(iron,brass,0,center,wall+.54,.036);
  for(const side of sides){
    post(side*.34,center-.88,wall+.27,.1,.95,.16,trim);
    sphere(iron,brass,side*.343,center-1.33,wall+.287,.061);
  }
  post(0,center-.81,wall+.14,.643,.957,.08,black);
  board(0,center-1.34,wall+.24,.979,.137,.46,trim);
  const pendulum=new T.Group();root.add(pendulum);
  pendulum.position.set(0,center-.41,wall+.339);
  const pendulumMetal=surface(pendulum,new T.MeshPhongMaterial({name:'pendulum',vertexColors:true,shininess:18}));
  drum(pendulumMetal,brass,0,-.36,0,.024,.62);
  sphere(pendulumMetal,0xb88a41,0,-.626,0,.138,.138,.06);
  pendulumMetal.done();
  for(const batch of [wood,iron,dark,night,glints,panes,stucco])batch.done();
  const flecks=new T.BufferGeometry(),locations=[];
  for(let i=0;i<90;i++)locations.push((rand()-.5)*11,rand()*6-1,-4+rand()*3.6);
  flecks.setAttribute('position',new T.Float32BufferAttribute(locations,3));
  const dust=new T.Points(flecks,new T.PointsMaterial({
    map:halo,size:.072,color:0xffcb7a,transparent:true,opacity:.51,depthWrite:false,blending:T.AdditiveBlending
  }));
  dust.name='Lamplight dust';root.add(dust);
  return {root,update(time,still){
    const t=still?0:time;
    pendulum.rotation.z=.22*Math.sin(t*3.13);
    mist.position.x=.88*Math.sin(t*.085);
    dust.rotation.z=.175*Math.sin(t*.15);dust.position.set(.22*Math.cos(t*.28),.18*Math.sin(t*.55),0);
    for(const [i,light] of lamps.entries())light.material.opacity=.64+.059*Math.sin(7*t+i*3.1)+.044*Math.cos(17*t+i);
  }};
}
