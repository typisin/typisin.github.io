import * as T from './three.module.min.js';

function printed(w,h,draw){
  const paper=document.createElement('canvas');
  paper.width=w;paper.height=h;
  draw(paper.getContext('2d'),w,h);
  const map=new T.CanvasTexture(paper);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
function grain(ctx,w,h,amount){
  const data=ctx.getImageData(0,0,w,h),a=data.data;
  let seed=34931;
  for(let p=0;p<a.length;p+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const n=1+seed/2147483648*amount;
    a[p]*=n;a[p+1]*=n;a[p+2]*=n;
  }
  ctx.putImageData(data,0,0);
}
function path(c,points){
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.stroke();
}
function rose(c,n,r){
  const v=(i,f)=>[Math.cos(i*Math.PI/n)*f*r,Math.sin(i*Math.PI/n)*f*r];
  for(let i=0;i<2*n;i+=2){
    path(c,[v(i,1),v(i-1,.17),v(i,.3),v(i+1,.17)]);
    c.beginPath();c.moveTo(...v(i,1));c.lineTo(...v(i,.3));c.stroke();
  }
}
function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

function velvet(c,w,h){
  const rand=seeded(94573),r=w/2;
  const g=c.createRadialGradient(r*.95,r*.75,0,r,r,r*.97);
  for(const [p,k] of [[0,'#871c20'],[.42,'#75121b'],[.79,'#5e0814'],[.93,'#4e0813'],[.98,'#330710'],[1,'#130508']])g.addColorStop(p,k);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  // The long nap catches the light in streaks. Larger patches of wear
  // stay visible as the fine fibres disappear into the texture mipmaps.
  const tile=document.createElement('canvas');
  tile.width=tile.height=192;
  const tc=tile.getContext('2d'),noise=tc.createImageData(192,192);
  for(let i=0;i<noise.data.length;i+=4){
    noise.data[i]=rand()>.5?236:18;
    noise.data[i+1]=noise.data[i+2]=noise.data[i]*.2;
    noise.data[i+3]=rand()*236;
  }
  tc.putImageData(noise,0,0);
  for(const [size,opacity] of [[17,.065],[58,.08],[192,.12]]){
    c.globalAlpha=opacity;c.drawImage(tile,0,0,size,size*.87,0,0,w,h);
  }
  c.globalAlpha=1;
  for(let i=0;i<6500;i++){
    const x=rand()*w,y=rand()*h,len=rand()*9+1;
    c.strokeStyle=i%4?'#29041468':'#ffad7639';c.lineWidth=.75+rand()*1.8;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y-len*(.34+rand()*.45));c.stroke();
  }
  c.translate(r,r);
  function circle(radius,width){
    c.lineWidth=width;c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  }
  // A double impression leaves a thin dark groove on the raised edge.
  function stamp(color,offset){
    c.save();c.translate(0,offset);c.strokeStyle=c.fillStyle=color;
    circle(711,3);circle(705,1.6);circle(680,2);
    for(let i=0;i<64;i++){
      c.rotate(Math.PI/32);
      if(i%4===0)path(c,[[-15,692],[0,684],[15,692],[0,700]]);
      else c.fillRect(-1.5,691,3,3);
    }
    c.scale(.69,1);
    circle(368,3);circle(361,1.5);circle(331,2);
    for(let i=0;i<48;i++){
      c.rotate(Math.PI/24);c.fillRect(-1,334,2,i%6?7:18);
    }
    rose(c,8,321);circle(180,3);circle(173,1.8);circle(62,2);
    c.rotate(Math.PI/8);rose(c,8,162);
    c.restore();
  }
  stamp('#26070dc2',2.5);stamp('#da9a526e',0);
  for(let i=0;i<2900;i++){
    const a=rand()*Math.PI*2,d=rand()*(i%2?369:702);
    c.fillStyle='#57071655';c.fillRect(Math.cos(a)*d*(i%2?.69:1),Math.sin(a)*d,rand()*11+1,rand()*4+1);
  }
  grain(c,w,h,.28);
}

// A single repeating walnut veneer follows the moulded edge of the oval.
// Two passes of the same scroll simulate dark cuts and a polished lip.
function walnut(c,w,h){
  const rand=seeded(73169);
  c.fillStyle='#784124';c.fillRect(0,0,w,h);
  for(let i=0;i<520;i++){
    const y=rand()*h,x=rand()*w,len=rand()*270+37;
    c.strokeStyle=i%4?'#280f0cb0':'#f3aa5463';c.lineWidth=.6+rand()*2.75;
    c.beginPath();
    for(let j=0;j<=len;j+=6){
      const a=x+j;
      c.lineTo(a,y+7*Math.sin(a*.014+y*.02)+3*Math.cos(a*.031)+rand());
    }
    c.stroke();
  }
  const g=c.createLinearGradient(0,0,0,h);
  for(const [p,k] of [[0,'#0f0605'],[.11,'#ffd89265'],[.2,'#160804a3'],[.51,'#1c09086b'],[.77,'#0d0404b8'],[.9,'#ffbc5f8c'],[1,'#140507']])g.addColorStop(p,k);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.translate(w/2,h/2);
  function scroll(){
    c.beginPath();
    c.moveTo(0,22);c.bezierCurveTo(32,-37,78,-30,126,0);
    c.bezierCurveTo(194,49,209,-20,182,-17);c.bezierCurveTo(165,-16,170,2,182,1);
    c.moveTo(34,12);c.bezierCurveTo(88,-33,118,27,91,16);
    c.moveTo(126,0);c.quadraticCurveTo(152,15,152,-13);
    c.moveTo(19,-2);c.quadraticCurveTo(3,-20,24,-23);
    c.moveTo(200,-4);c.quadraticCurveTo(214,-1,223,10);
    c.stroke();
  }
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    for(const [dy,width,color] of [[1,13,'#140505'],[-2,8,'#915631'],[-4,3,'#e5a257']]){
      c.save();c.translate(0,dy);c.lineWidth=width;c.strokeStyle=color;scroll();c.restore();
    }
    c.restore();
  }
  c.strokeStyle='#c58948';c.lineWidth=3;path(c,[[0,-23],[7,-7],[0,12],[-7,-7]]);
  grain(c,w,h,.23);
}

// Face and reeded edge share an atlas. The star and inset border read at
// table distance, while the bevels carry moving highlights on close-ups.
function mint(c,w,h){
  const rand=seeded(7833);
  c.fillStyle='#af662e';c.fillRect(0,0,w,h);
  c.save();c.translate(128,128);
  const g=c.createConicGradient(-.7,0,0);
  for(const [i,k] of ['#c77b32','#e8b362','#9a4c1b','#ffdc89','#b2671d','#e2a94e','#c77b32'].entries())g.addColorStop(i/6,k);
  c.fillStyle=g;c.fillRect(-128,-128,256,256);
  for(const [r,n,k] of [[114,6,'#ffdc81'],[105,6,'#50240b'],[94,8,'#79411b'],[86,3,'#fed77c'],[79,4,'#603418']]){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=k;c.lineWidth=n;c.stroke();
  }
  for(let i=0;i<36;i++){
    c.rotate(Math.PI/18);c.fillStyle='#ffe49a';c.fillRect(-3,91,5,9);
  }
  const tips=Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6,r=i%2?38:75;
    return [Math.sin(a)*r,Math.cos(a)*r];
  });
  c.lineWidth=13;c.strokeStyle='#4a240f';path(c,tips);c.fillStyle='#fbd078';c.fill();
  for(let i=0;i<12;i+=2){
    c.beginPath();c.moveTo(...tips[i]);c.lineTo(...tips[i+1]);c.lineTo(0,0);
    c.closePath();c.fillStyle='#975018';c.fill();
  }
  for(let i=0;i<160;i++){
    const x=rand()*256-128,y=rand()*214-120;
    c.strokeStyle=i%2?'#38141046':'#fff8af85';c.lineWidth=rand()*1.6;
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*32,y+rand()*14);c.stroke();
  }
  c.restore();
  for(let x=0;x<w;x+=16){
    c.fillStyle='#4a1d0a';c.fillRect(x,256,6,64);
    c.fillStyle='#ffda73';c.fillRect(x+6,256,4,64);
  }
  grain(c,w,h,.13);
}

const radiusX=4.68,radiusZ=3.23;
const perimeter=(r,a)=>[Math.sin(a)*radiusX*r,-Math.cos(a)*radiusZ*r];

// Turn a series of stepped sections around an ellipse. Profiles describe
// the radius, height, texture row and relative brightness at each step.
function turned(profiles,segments,project){
  const xyz=[],uv=[],shade=[],index=[];
  for(const rows of profiles)for(const [i,[r,y,v,tone=1]] of rows.entries()){
    for(let k=0;k<=segments;k++){
      const n=xyz.length/3,t=k/segments,a=t*Math.PI*2;
      const [x,z,u,b]=project(typeof r==='number'?r:r(a),a,t,v);
      xyz.push(x,y,z);uv.push(u,b);shade.push(tone,tone,tone);
      if(i&&k){
        const j=n-segments-2;
        index.push(j,j+1,n-1,n-1,j+1,n);
      }
    }
  }
  const shape=new T.BufferGeometry();
  for(const [name,data,n] of [['position',xyz,3],['uv',uv,2],['color',shade,3]])shape.setAttribute(name,new T.Float32BufferAttribute(data,n));
  shape.setIndex(index);shape.computeVertexNormals();
  return shape;
}
function frame(root,bronze){
  const grainMap=printed(512,160,walnut);grainMap.wrapS=T.RepeatWrapping;
  const wood=new T.MeshPhongMaterial({name:'Carved walnut',map:grainMap,vertexColors:true,specular:0x432617,shininess:20});
  const sections=18;
  function rim(material,label,profiles){
    const geo=turned(profiles,sections*10,(r,a,t,v)=>[...perimeter(r,a),t*sections+.5,v]);
    const mesh=new T.Mesh(geo,material);mesh.name=label;mesh.position.z=1.05;root.add(mesh);
  }
  rim(wood,'Carved walnut rail',[[
    [.941,-.06,0,.25],[.941,.019,.056,.4],[.947,.045,.101,1.35],
    [.955,.05,.14,.8],[.962,.041,.21,.52],[.966,.049,.265],
    [.988,.088,.48,1.19],[1.012,.094,.73,1.14],[1.019,.091,.8,.45],
    [1.024,.101,.84],[1.035,.105,.89,1.22],[1.046,.074,.96],
    [1.047,-.135,1,.64],[1.036,-.175,.91,.8],[1.022,-.186,.74],
    [1.017,-.219,.53,.54],[1.024,-.245,.2,.9],[1.015,-.267,0,.56],[.991,-.267,0,.4]
  ]]);
  const bands=[[.947,.042,.003],[1.027,.1,.0048],[1.047,-.024,.0029],[1.042,-.15,.0038]];
  rim(bronze,'Brass stringing',bands.map(([r,y,d])=>[
    [r-d,y,0,.61],[r-d*.49,y+.012,.27,1.17],[r+d*.54,y+.012,.7,1.2],[r+d,y,1,.49],[r,y-.012,0,.53]
  ]));
  // The raised view from behind Raven also sees the underside of the table.
  rim(wood,'Walnut apron',[[
    [.974,-.253,0,.46],[.965,-.282,.12,.7],[.956,-.295,.18,.46],
    [.952,-.37,.74,.52],[.967,-.395,.84,.78],[.959,-.42,.97,.57],[.875,-.42,1,.24]
  ]]);
  const leg=turned([[
    [.394,-.255,0,.33],[.368,-.482,.14,.46],[.282,-.691,.3,.72],
    [.314,-.763,.74,.84],[.285,-.811,.79,.55],[.18,-.907,.89,.46],
    [.227,-1.05,.16,.91],[.171,-1.261,.2,.77],[.144,-1.874,.24,.48],
    [.196,-1.915,.33,.58],[.185,-1.98,.58,.7],[.149,-2.05,.78,.47],
    [.235,-2.15,.43,.62],[.194,-2.276,.73,.56],[.216,-2.303,.78,.41],[.22,-2.39,.91,.34]
  ]],28,(r,a,t,v)=>[Math.sin(a)*r,-Math.cos(a)*r,t*2,v]);
  for(const x of [-2.64,2.64])for(const z of [-.96,3.06]){
    const foot=new T.Mesh(leg,wood);foot.name='Turned walnut leg';
    foot.position.set(x,0,z);root.add(foot);
  }
  const studs=new T.InstancedMesh(new T.LatheGeometry([
    new T.Vector2(.046,0),new T.Vector2(.045,.012),new T.Vector2(.03,.017),
    new T.Vector2(.024,.028),new T.Vector2(.012,.033),new T.Vector2(0,.033)
  ],12),bronze,sections);
  studs.name='Rail pins';root.add(studs);
  for(let i=0;i<sections;i++){
    const angle=(i+.5)*Math.PI*2/sections,[x,z]=perimeter(.993,angle);
    studs.setMatrixAt(i,new T.Matrix4().makeTranslation(x,.089,1.05+z));
  }
}

function coinPiles(root,shadowMap){
  const map=printed(256,320,mint);map.wrapS=T.RepeatWrapping;
  const bronze=new T.MeshPhongMaterial({name:'Minted brass',map,vertexColors:true,specular:0x745532,shininess:56});
  // Intersect the die's two alternating radii with each lathe meridian.
  // This lifts the six-pointed star a little above the recessed field.
  function badge(a){
    const half=Math.PI/6,u=Math.abs((a+half)%(2*half)-half);
    return .098*.049*.5/(.098*Math.sin(u)+.049*Math.sin(half-u));
  }
  const disc=turned([[
    [0,.036,0],[badge,.034,0],[a=>badge(a)+.005,.029,0,.62],[.122,.032,0],[.136,.028,0,.64],[.143,.037,0],
    [.153,.037,0,1.1],[.16,.032,.17,1.14],[.16,.009,.04,.77],[.154,.002,.015,.42],[0,.002,.01,.35]
  ]],36,(r,a,t,v)=>{
    const x=r*Math.sin(a),z=-r*Math.cos(a);
    return [x,z,v?t*4:.5+x*3,v||.6-z*2.4];
  });
  const piles=[[-3.045,-.54,5],[3.06,-.53,3],[-3.69,1.68,3],[3.75,1.62,5]];
  const count=piles.reduce((sum,[,,height])=>sum+height+1,0);
  const coins=new T.InstancedMesh(disc,bronze,count);coins.name='Minted tokens';root.add(coins);
  const shade=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.94,depthWrite:false});
  const shadows=new T.InstancedMesh(new T.PlaneGeometry(.71,.69),shade,piles.length*2);root.add(shadows);
  let index=0;
  for(const [j,[x,z,h]] of piles.entries()){
    const looseX=x+Math.sign(x)*(z<0?.367:.304),looseZ=z+(z<0?-.009:.208);
    for(let i=0;i<=h;i++){
      const m=new T.Matrix4().makeRotationY(.34*i+3.2*j);
      if(!i)m.setPosition(looseX,0,looseZ);
      else m.setPosition(x+.018*Math.cos(i*4+j),.035*(i-1),z+.016*Math.sin(i*5+j));
      coins.setMatrixAt(index++,m);
    }
    for(const [k,[cx,cz]] of [[x+.042,z+.018],[looseX+.014,looseZ+.005]].entries()){
      shadows.setMatrixAt(j*2+k,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(cx,.006,cz));
    }
  }
}
function back(c,w,h){
  const grad=c.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'#401017');grad.addColorStop(.47,'#98291f');grad.addColorStop(1,'#430d13');
  c.fillStyle=grad;c.fillRect(0,0,w,h);c.strokeStyle='#390811aa';c.lineWidth=2;
  for(let i=-h;i<h+w;i+=20){
    c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(w-i,0);c.lineTo(w-i-h,h);c.stroke();
  }
  const foil=c.createLinearGradient(0,0,w,h);
  for(const [p,color] of [[0,'#e6a452'],[.33,'#ffeba6'],[.67,'#c3853a'],[1,'#ffe3a7']])foil.addColorStop(p,color);
  c.strokeStyle=foil;c.lineWidth=5;c.strokeRect(4,4,w-8,h-8);
  c.lineWidth=2;c.strokeRect(13,13,w-26,h-26);c.strokeRect(18,18,w-36,h-36);
  for(const x of [36,w-36])for(const y of [36,h-36])path(c,[[x-14,y],[x,y-14],[x+14,y],[x,y+14]]);
  c.translate(w/2,h/2);c.beginPath();c.arc(0,0,75,0,7);c.stroke();rose(c,8,63);
  grain(c,w,h,.12);
}

// Slightly offset packets suggest separate cards. Share one index range
// for the paper edge and another for the printed backs.
function drawPile(edges,reverse){
  const xyz=[],uv=[],sides=[],faces=[];
  const shape=new T.Shape();
  for(const [x,z,start] of [[.34,-.49,0],[.34,.49,1],[-.34,.49,2],[-.34,-.49,3]]){
    shape.absarc(x,z,.035,(start-1)*Math.PI/2,start*Math.PI/2);
  }
  shape.closePath();
  const corners=shape.getPoints(2);
  for(const [base,top,angle] of [[0,.76,0],[.76,.84,.028],[.84,.92,-.015],[.92,1,.009]]){
    const centre=xyz.length/3;
    xyz.push(0,top,0);uv.push(.5,.5);
    for(const [i,p] of corners.entries()){
      const x=p.x*Math.cos(angle)-p.y*Math.sin(angle),z=p.x*Math.sin(angle)+p.y*Math.cos(angle);
      const n=xyz.length/3;
      xyz.push(x,top,z,x,top,z,x,base,z);
      uv.push(.5+p.x/.75,.5-p.y/1.05,i/4,top,i/4,base);
      if(i){
        faces.push(centre,n,n-3);
        sides.push(n-2,n+1,n-1,n-1,n+1,n+2);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(sides.concat(faces));geo.computeVertexNormals();
  geo.addGroup(0,sides.length,0);geo.addGroup(sides.length,faces.length,1);
  const stack=new T.Mesh(geo,[edges,reverse]);stack.name='Rounded cards';
  return stack;
}
export function createTable(){
  const root=new T.Group();root.name='The Raven’s table';
  function place(shape,material,y=0,x=0,z=1.05){
    const o=new T.Mesh(shape,material);o.position.set(x,y,z);root.add(o);return o;
  }
  const bronze=new T.MeshPhongMaterial({name:'Rail brass',color:0xb98039,specular:0xeaba77,shininess:45});
  const edge=new T.MeshPhongMaterial({name:'Dark wood',color:0x29100e,shininess:15});
  const cloth=new T.RingGeometry(0,1,144,12);
  const p=cloth.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),r=Math.hypot(x,y),a=Math.atan2(y,x);
    if(r>.9)p.setZ(i,(r-.9)*(.07+.042*Math.cos(a*49)+.04*Math.sin(a*23)));
  }
  cloth.computeVertexNormals();
  const felt=place(cloth,new T.MeshLambertMaterial({name:'Crimson velvet',map:printed(1536,1536,velvet)}));
  felt.rotation.x=-Math.PI/2;felt.scale.set(radiusX,radiusZ,1);felt.name='Crimson felt';
  const base=place(new T.CylinderGeometry(1,1,.26,120),edge,-.135);
  base.scale.set(4.73,1,3.3);
  frame(root,bronze);
  const shadowMap=printed(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#210701');g.addColorStop(.48,'#160501bc');g.addColorStop(1,'#15050000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function shadow(w,h,strength){
    const blob=place(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:strength}),.009);
    blob.rotation.x=-Math.PI/2;
    return blob;
  }
  const shade=shadow(13.4,9.4,.95);
  shade.name='Table shadow';shade.position.y=-2.381;
  for(const foot of root.children.filter(item=>item.name==='Turned walnut leg')){
    const contact=shadow(1.3,1.04,.93);
    contact.position.set(foot.position.x,-2.375,foot.position.z);
  }
  const deck=new T.Group();root.add(deck);deck.name='Draw pile';
  const stock=printed(64,256,(c,w,h)=>{
    for(let i=0;i<h;i++){c.fillStyle=['#c88c51','#ffdb90','#512013','#99582d'][i%4];c.fillRect(0,i,w,1)}
    grain(c,w,h,.21);
  });
  stock.wrapS=stock.wrapT=T.RepeatWrapping;stock.repeat.y=.28;
  const edges=new T.MeshLambertMaterial({name:'Card edges',map:stock});
  const reverse=new T.MeshLambertMaterial({name:'Card back',map:printed(320,448,back)});
  const stack=drawPile(edges,reverse);
  deck.add(stack);
  const deckShade=shadow(1.45,1.75,.8);
  const gunShade=shadow(2.55,.96,.88);
  coinPiles(root,shadowMap);
  function arrangeDeck(x,z,left){
    const height=.015+.0105*left;
    stack.scale.y=height;
    deck.position.set(x,0,z);deck.rotation.y=-.22;
    deckShade.position.set(x+.065,.007,z+.065);
    deck.visible=deckShade.visible=left>0;
    return height;
  }
  const flying=Array.from({length:6},()=>{
    const card=place(new T.BoxGeometry(.66,.92,.02),[edges,edges,edges,edges,reverse,reverse]);
    card.name='Flying skill';card.visible=false;return card;
  });
  return {root,deck,arrangeDeck,gunShade,shadow,flying};
}
