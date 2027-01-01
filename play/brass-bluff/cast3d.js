// Carved saloon puppets. Bake each rigid part into a single indexed mesh,
// retaining hinges for the eyes, hats, shoulders, jaw and card fan.
import * as T from './three.module.min.js';

const ink=0x1b1215,ebony=0x150e10,ivory=0xffdfad,linen=0xe8c096,gilt=0xcb8537,shine=0xffce6d;
const sphere=new T.SphereGeometry(1,16,10),pearl=new T.SphereGeometry(1,8,5),box=new T.BoxGeometry(1,1,1);
const hoop=new T.TorusGeometry(1,.046,6,40);
// Only the outward hemisphere is visible through the socket.
const lid=new T.SphereGeometry(1,16,12,0,Math.PI);
// A broad, curved upper lid and a rounder lower edge.
for(let i=0;i<lid.attributes.position.count;i++){
  const p=lid.attributes.position;
  if(p.getY(i)>0)p.setY(i,p.getY(i)*(.67-.17*p.getY(i)));
}
lid.computeVertexNormals();
const vec=(x,y,z)=>new T.Vector3(x,y,z);
function hinge(parent,name,x=0,y=0,z=0){
  const group=new T.Group();
  group.name=name;group.position.set(x,y,z);parent.add(group);return group;
}

// Two scales of stipple and curling pen marks. Keep the ink in puppet space
// so it moves with the timber under changing saloon lights.
let paper;
function hatching(){
  if(paper)return paper;
  const canvas=document.createElement('canvas');
  const n=canvas.width=canvas.height=768,ctx=canvas.getContext('2d');
  let seed=30081;
  const roll=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const grain=ctx.createImageData(n,n);
  for(let i=0;i<grain.data.length;i+=4){
    grain.data[i]=135+119*(roll()*2-1);
    grain.data[i+1]=grain.data[i+2]=grain.data[i+3]=255;
  }
  ctx.putImageData(grain,0,0);
  ctx.globalCompositeOperation='multiply';
  for(let i=0;i<3900;i++){
    const x=roll()*n,y=roll()*n,angle=(i%3 ? .92 : -1.06)+.35*Math.sin(y*.08)+roll()*.35;
    const len=4+roll()*24;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    ctx.strokeStyle=i%5?'rgba(255,0,255,.74)':'rgba(255,255,0,.95)';
    const strokes=2+Math.floor(roll()*4);
    for(let j=0;j<strokes;j++){
      ctx.lineWidth=.75+roll()*1.7;
      ctx.beginPath();ctx.moveTo(roll()*3,j*3);
      ctx.quadraticCurveTo(len/2,j*3+roll()*3,len+roll()*8,j*3+roll());ctx.stroke();
    }
    ctx.restore();
  }
  paper=new T.CanvasTexture(canvas);
  paper.wrapS=paper.wrapT=T.RepeatWrapping;
  return paper;
}

// Directional down, laid along each lock from root to tip. A small shared
// texture supplies the short fibres; the silhouette is real geometry.
let downMap;
function downTexture(){
  if(downMap)return downMap;
  const sheet=document.createElement('canvas'),w=sheet.width=512,h=sheet.height=256;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#858585';ctx.fillRect(0,0,w,h);
  let seed=50432;
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<1350;i++){
    const x=w*next(),y=next()*h-76,l=18+next()*118,d=6*next()-3;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+d,y+.22*l,x-d*2,y+.51*l,x+.7*d,y+l);
    ctx.quadraticCurveTo(x+d+1+next()*4,y+.47*l,x,y);
    ctx.fillStyle=i%2?'#191919':'#f4f4f4';ctx.globalAlpha=.18+next()*.66;ctx.fill();
  }
  downMap=new T.CanvasTexture(sheet);
  downMap.wrapS=T.RepeatWrapping;
  return downMap;
}

function woodcut(motion){
  const paint=new T.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x1d1918});
  paint.onBeforeCompile=shader=>{
    shader.uniforms.etching={value:hatching()};
    shader.uniforms.downMap={value:downTexture()};
    shader.uniforms.motion={value:motion};
    const coords='varying vec2 vEtch; varying vec3 vNap;\n';
    shader.vertexShader=coords+'attribute vec4 nap; uniform vec4 motion;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vEtch = vec2(position.x + position.z * .41, position.y - position.z * .37);
      vNap = vec3(nap.x*.29 + nap.w, nap.y, step(.001,nap.z));
      if(nap.z>0.){
        // The root is pinned. Long guard hairs respond more slowly than
        // short down. All fibres on a lock share the same bending phase.
        float t = motion.x - .25*nap.y;
        float phase = 2.3*t + nap.w*3.4 + position.x*2.65;
        float flex = nap.z*nap.y*nap.y*motion.y;
        vec2 drift = vec2(.018*sin(phase)+.007*sin(1.7*phase),
                          .016*cos(phase*.84)+.006*sin(phase*1.94));
        transformed.xy += flex*(motion.zw+drift);
        transformed.z += flex*(.009*sin(phase)+motion.w*.28);
      }
    `);
    shader.fragmentShader=coords+'uniform sampler2D etching,downMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 strokes = texture2D(etching,vEtch * .458).rgb;
      vec3 fibre = texture2D(etching,vEtch * .249).rgb;
      float facing = clamp(dot(normalize(vViewPosition), normal), 0., 1.);
      float lines = 1.-strokes.g*fibre.b;
      float grain = (strokes.r+fibre.r-1.)*.46;
      float shade = 1.-smoothstep(.16,.94,facing);
      // A broad paper midtone. Break into short pen marks at the turn of
      // each form, leaving the pupils and warm eye whites clean.
      float gloss = smoothstep(.66,.81,diffuseColor.g);
      float ink = smoothstep(.008,.052,max(diffuseColor.r,diffuseColor.g));
      float wash = 1.16 + grain - lines*(.36+.47*shade) - .16*shade*shade;
      vec3 pigment = diffuseColor.rgb;
      outgoingLight = max(outgoingLight, pigment * (.32+.62*gloss));
      outgoingLight = (outgoingLight + pigment * vec3(.054,.068,.105) * ink) * mix(wash,1.03,gloss);
      // Light bouncing from the two windows catches the outer edge of
      // the felt and fur. Keep the very last contour in dark ink.
      float rim = smoothstep(.54,.94,abs(normal.x)+normal.y*.19) * shade;
      outgoingLight += vec3(.054,.095,.117) * rim * ink * (.81-.46*lines);
      float napTone = texture2D(downMap, vNap.xy).r-.5;
      vec3 hard = mix(vec3(.009,.004,.004),outgoingLight,smoothstep(.07,.25,facing+.18*grain));
      vec3 soft = mix(outgoingLight,pigment*vec3(.87,.81,.77),.26+.22*shade);
      float pale = smoothstep(.14,.55,pigment.g);
      soft *= (.72+.32*smoothstep(0.,.58,vNap.y))*(1.+napTone*(1.43-.82*pale));
      soft = mix(soft,soft/(1.+.18*soft),pale);
      outgoingLight = mix(hard,soft,vNap.z);
      #include <opaque_fragment>
    `);
  };
  return paint;
}

function carver(){
  const parts=new Map(),tint=new T.Color(),normal=new T.Vector3(),point=new T.Vector3();
  const matrix=new T.Matrix4(),m3=new T.Matrix3(),quat=new T.Quaternion(),euler=new T.Euler();
  function batch(parent){
    if(!parts.has(parent))parts.set(parent,{p:[],idx:[],rgb:[],n:[],lines:[],locks:[]});
    return parts.get(parent);
  }
  // Slight pigment variation keeps adjacent tufts and folds distinct at
  // a distance, without a texture that swims during a change of pose.
  function vertex(b,v,n,gain){
    b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);
    b.rgb.push(tint.r*gain,tint.g*gain,tint.b*gain);
  }
  function stamp(parent,geo,c,x,y,z,sx,sy,sz,rz=0,ry=0,rx=0){
    const b=batch(parent),offset=b.p.length/3;
    const {position,normal:n}=geo.attributes;
    tint.setHex(c);
    quat.setFromEuler(euler.set(rx,ry,rz,'ZYX'));
    matrix.compose(point.set(x,y,z),quat,normal.set(sx,sy,sz));
    m3.getNormalMatrix(matrix);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(n,i).applyMatrix3(m3).normalize();
      vertex(b,point,normal,.95+.10*normal.y+.02*Math.cos(i*13.3));
    }
    const idx=geo.index.array,faces=geo===pearl||geo===lid?b.lines:b.idx;
    for(let i=0;i<idx.length;i++)faces.push(idx[i]+offset);
  }
  const mass=(parent,c,...params)=>stamp(parent,sphere,c,...params);
  const bead=(parent,c,x,y,z,r,ry=r,rz=r,a=0)=>stamp(parent,pearl,c,x,y,z,r,ry,rz,a);
  const ring=(parent,c,x,y,z,r,ry=r,w=r,a=0)=>stamp(parent,hoop,c,x,y,z,r,ry,w,a);
  const slab=(parent,c,...params)=>stamp(parent,box,c,...params);

  // Sample fabric or a facial plane once. Derive both tangents from its
  // neighbours so the light follows the actual folds, even at the edges.
  function drape(parent,cols,rows,sample){
    const b=batch(parent),base=b.p.length/3,points=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)points.push(sample(i/cols,j/rows));
    const dx=new T.Vector3(),dy=new T.Vector3();
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=j*(cols+1)+i,[x,y,z,color,gain=1]=points[k];
      const l=points[i?k-1:k],r=points[i<cols?k+1:k];
      const lo=points[j?k-cols-1:k],hi=points[j<rows?k+cols+1:k];
      dx.set(r[0]-l[0],r[1]-l[1],r[2]-l[2]);
      dy.set(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
      normal.crossVectors(dx,dy).normalize();
      tint.setHex(color);vertex(b,point.set(x,y,z),normal,gain);
      const a=base+k;
      if(i&&j)b.idx.push(a-cols-2,a-cols-1,a-1,a-1,a-cols-1,a);
    }
  }

  // Sweep variable, elliptical cross-sections along a spine. The final
  // two entries at each station are its half-width and optional depth.
  function sweep(parent,c,path,sides=8,stripes=0,soft=false){
    const b=batch(parent),offset=b.p.length/3;
    const faces=soft?b.lines:b.idx;
    tint.setHex(c);
    const u=vec(0,0,0),v=vec(0,0,0),axis=vec(0,0,0);
    const centres=path.map(([x,y,z])=>vec(x,y,z));
    let guide=vec(0,0,1);
    for(let i=0;i<path.length;i++){
      const next=Math.min(path.length-1,i+1),prev=Math.max(0,i-1);
      axis.subVectors(centres[next],centres[prev]).normalize();
      if(Math.abs(axis.dot(guide))>.98)guide=vec(0,1,0);
      u.crossVectors(guide,axis).normalize();
      v.crossVectors(axis,u).normalize();
      guide=v;
      const rx=path[i][3],ry=path[i][4]??rx;
      const slope=(path[prev][3]-path[next][3])/centres[next].distanceTo(centres[prev]);
      for(let j=0;j<sides;j++){
        const angle=j*Math.PI*2/sides,ca=Math.cos(angle),sa=Math.sin(angle);
        point.copy(centres[i]).addScaledVector(u,ca*rx).addScaledVector(v,sa*ry);
        normal.copy(u).multiplyScalar(ca).addScaledVector(v,sa*rx/ry).addScaledVector(axis,slope).normalize();
        vertex(b,point,normal,.9+.11*normal.y+.055*Math.sin(j*11));
        if(!i)continue;
        const k=offset+(i-1)*sides,a=k+j,d=k+(j+1)%sides;
        faces.push(a,d,a+sides,d,d+sides,a+sides);
      }
    }
    if(stripes){
      // Pinstripes hug the actual folds, including the far side of a
      // sleeve exposed when the character slumps onto the table.
      for(let j=0;j<stripes;j++){
        const line=[];
        for(let i=0;i<path.length;i++){
          const k=(j+.12*Math.sin(i*1.67+j*.38))*sides/stripes;
          const v0=(Math.floor(k)+sides)%sides,u=k-Math.floor(k);
          const a=3*(offset+i*sides+v0),d=3*(offset+i*sides+(v0+1)%sides);
          line.push([0,1,2].map(q=>(b.p[a+q]+b.n[a+q]*.006)*(1-u)+(b.p[d+q]+b.n[d+q]*.006)*u));
        }
        stroke(parent,j%3?0xb1805b:0x8c6041,.0039,line);
      }
    }
  }
  // Tapered, slightly lifted ink strokes. Stroke width tapers to a point
  // at each end, following the front of each lock of fur in local space.
  function stroke(parent,c,w,path){
    const b=batch(parent),base=b.p.length/3;
    tint.setHex(c);normal.set(0,0,1);
    for(let i=0;i<path.length;i++){
      const [x,y,z]=path[i],prev=path[Math.max(0,i-1)],next=path[Math.min(path.length-1,i+1)];
      const dx=next[0]-prev[0],dy=next[1]-prev[1],l=Math.hypot(dx,dy)||1;
      const r=w*(.075+Math.sin(i*Math.PI/(path.length-1)));
      vertex(b,point.set(x+dy*r/l,y-dx*r/l,z),normal,1);
      vertex(b,point.set(x-dy*r/l,y+dx*r/l,z),normal,1);
      const a=base+2*i;
      if(i)b.lines.push(a-2,a,a-1,a-1,a,a+1);
    }
  }
  // Soften the silhouette of a lock with a quadratic corner cut. Preserve
  // the endpoints so adjacent locks share roots, but not identical tips.
  function comb(path){
    if(path.length<3)return path;
    const line=[path[0]];
    for(let i=1;i<path.length-1;i++)for(const u of [-1,1]){
      const a=path[i],p=path[i+u];
      line.push([0,1,2,3,4].map(j=>(a[j]??a[3])*.77+(p[j]??p[3])*.23));
    }
    line.push(path[path.length-1]);
    return line;
  }
  // Individual tapered hairs curl off a clump in the same direction as
  // its spine. Seeded variation gives the two sides different stray hairs.
  let fibre=15421;
  const rand=()=>((fibre=Math.imul(1664525,fibre)+1013904223)>>>0)/4294967296;
  function hair(parent,c,path,light,k=9,shade=0x231415,crown=false){
    if(crown){
      // Rotate the brush into the tangent plane of the crown. Its fine
      // streaks should run across the top rather than through the head.
      const b=batch(parent),start=b.p.length;
      hair(parent,c,path.map(([x,y,z,...r])=>[x,-z,y,...r]),light,k,shade);
      for(const v of [b.p,b.n])for(let i=start;i<v.length;i+=3){
        const y=v[i+1];v[i+1]=v[i+2];v[i+2]=-y;
      }
      return;
    }
    const soft=['head','jaw','brow'].includes(parent.name);
    const b=batch(parent),phase=rand();
    // Quadratic splines share tangents at the midpoint of each pair of
    // control points. Keep the volume broad at the root, then feather
    // the tips away into individual wisps.
    const curve=[];
    let length=0;
    for(let j=1;j<path.length;j++)length+=Math.hypot(...path[j].slice(0,3).map((x,i)=>x-path[j-1][i]));
    const flex=Math.min(1,.19+length*.97)*(parent.name==='brow'?.27:1);
    const steps=path.length===3?4:length>.41?3:2;
    for(let j=1;j<path.length-1;j++){
      const prev=path[j-1],p=path[j],q=path[j+1];
      for(let i=0;i<steps;i++){
        const v=i/steps;
        const a=(1-v)**2*(j===1?1:.5),d=v*v*(j===path.length-2?1:.5);
        curve.push([0,1,2,3,4].map(n=>(prev[n]??prev[3])*a+(p[n]??p[3])*(1-a-d)+(q[n]??q[3])*d));
      }
    }
    curve.push(path.at(-1));
    const register=(cols,weight)=>{
      if(soft)b.locks.push({base:b.p.length/3,cols,rows:curve.length,phase,flex:weight});
    };
    const sides=soft&&length<.37?6:7;
    register(sides,flex);
    sweep(parent,c,curve,sides,0,soft);
    const count=soft?Math.max(4,k):k;
    const loose=soft?Math.min(1,length*2.13):1;
    for(let i=0;i<count;i++){
      const line=[],edge=i===0||i===count-1,s=(i+rand())/count*2-1;
      const spread=.79+rand()*.28,drift=(rand()-.5)*(soft?.115:.053)*loose;
      const tip=((edge?.034:.005)+rand()*(soft?.048:.032))*loose;
      const split=rand()-.5,curl=rand()*Math.PI*2;
      for(let j=0;j<curve.length;j++){
        const [x,y,z,r,d=r]=curve[j],t=j/(curve.length-1);
        const p=curve[Math.max(0,j-1)],q=curve[Math.min(curve.length-1,j+1)];
        const a=Math.atan2(q[1]-p[1],q[0]-p[0]),sn=Math.sin(a),cs=Math.cos(a);
        const u=s*spread+.092*Math.sin(t*5+curl);
        const off=u*r+drift*t*t+split*t*Math.sin(Math.PI*t)*.078*loose;
        const end=tip*t*t*t;
        line.push([x+sn*off+cs*end,y-cs*off+sn*end,z+d*Math.sqrt(Math.max(0,1-u*u))+.009+t*t*.013]);
      }
      // Smooth the individual guard hairs too, especially on tight curls
      // where the tangent near a tip can turn through a large angle.
      if(soft)for(let j=1;j<line.length-1;j++){
        for(let d=0;d<3;d++)line[j][d]=.57*line[j][d]+.215*(line[j-1][d]+line[j+1][d]);
      }
      register(2,Math.min(1,flex*(1.02+rand()*.17)));
      const pigment=i%3===1?light:i%3===2&&soft?c:shade;
      stroke(parent,pigment,(soft?.0018:.0028)+.0031*rand(),line);
    }
  }
  // Fine curved guard hairs outside the larger lock. Individual paths can
  // also be sampled directly on the owl's disc or inside the fox's ears.
  function filament(parent,color,width,line,flex=.32){
    const b=batch(parent);
    b.locks.push({base:b.p.length/3,cols:2,rows:line.length,phase:rand(),flex});
    stroke(parent,color,width,line);
  }
  // Broken edges along the outer coat. Group neighbouring strands in
  // small fans, each curving out from under the previous lock.
  function fringe(parent,palette,path,spread,flex=.64){
    const [a,b,c,d]=path;
    for(let i=0;i<7;i++){
      const finish=.74+rand()*.32,bow=(rand()-.5)*spread,tip=(rand()-.5)*spread;
      const dz=.018*rand(),line=[];
      for(let j=0;j<=8;j++){
        const t=finish*j/8,u=1-t;
        const [x,y,z]=a.map((n,k)=>u**3*n+3*u*u*t*b[k]+3*u*t*t*c[k]+t**3*d[k]);
        line.push([x+bow*t*t,y+tip*t*t+bow*Math.sin(Math.PI*t),z+dz]);
      }
      filament(parent,palette[i%palette.length],.0018+rand()*.0017,line,flex*(.79+rand()*.21));
    }
  }
  // Two overlapping flounces. The gathered inside edge opens into
  // alternating high and low folds, with a rolled hem on each one.
  function ruff(parent){
    for(let tier=0;tier<2;tier++){
      function cloth(u,v){
        const a=2*u-1,t=Math.abs(a),flare=1-v;
        const wave=a*8.4*Math.PI+tier*2.82+.57*Math.sin(a*14);
        const roll=Math.sin(wave),fold=Math.cos(wave);
        const x=a*(.43+(.17+.034*tier)*flare)+.042*fold*flare+.027*roll*(1-t)*v;
        const y=.579+.158*t*t+.158*t+.118*tier+(.303+.042*tier)*v+.056*roll*flare+.015*Math.cos(10*a);
        const z=.39-.177*t*t+.139*flare+.05*tier+.051*fold*flare-.303*v*v;
        return [x,y,z,v<.16 ? 0xffdfac : 0xf4cd97,(.86+.26*roll+.17*fold)*(.58+.47*flare)];
      }
      drape(parent,132,5,cloth);
      for(let j=0;j<17;j++){
        const from=(j-.14)/17;
        for(const [v,color,width] of [[0,0x361c18,.011],[.095,0xffefc9,.008],[.18,0x855332,.004]]){
          const seam=[];
          for(let i=0;i<=11;i++){
            const [x,y,z]=cloth(from+i*.0062,v);
            seam.push([x,y,z+.008]);
          }
          stroke(parent,color,width,seam);
        }
        for(let i=0;i<3;i++){
          const crease=[];
          for(let k=0;k<5;k++){
            const [x,y,z]=cloth(from+.018+i*.004,.21+k*.155);
            crease.push([x,y,z+.009]);
          }
          stroke(parent,i===2?0x703b21:0x9c603b,.005,crease);
        }
      }
    }
    // Piped curls facing the beak, with a shaded hollow in each fold.
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const x=.051+j*.116,y=.769+.231*x+.45*x*x,z=.553-.52*x*x;
      const curl=[[x-.073,y+.113,z-.097,.029],[x-.058,y+.037,z-.043,.051],
        [x-.042,y,z,.044],[x+.025,y+.008,z+.01,.034],
        [x+.047,y+.064,z-.006,.027],[x+.016,y+.078,z,.014],[x-.021,y+.045,z+.01,.002]];
      sweep(parent,0xffe1ab,comb(curl.map(([x,y,z,r])=>[x*s,y,z,r,r*.58])),8);
      stroke(parent,0x76412b,.007,curl.map(([x,y,z,r])=>[x*s,y,z+r*.67+.006]));
    }
    // Brass setting at the meeting point of the two folded sides.
    for(let j=0;j<12;j++){
      const t=j*Math.PI/6;
      bead(parent,0x97582b,Math.cos(t)*.103,.59+Math.sin(t)*.115,.589,.025,.031,.023,t);
    }
    mass(parent,0x532916,0,.586,.603,.108,.128,.046);
    ring(parent,shine,0,.586,.64,.093,.111,.124);
    mass(parent,0xe59232,0,.589,.634,.079,.099,.043);
    mass(parent,0x9e4616,0,.59,.662,.058,.081,.036);
    bead(parent,0xffe992,-.014,.62,.693,.021,.03,.012,-.56);
  }
  // Bake the warm shadow under the brim, chin and cuffs into the local
  // pigments. The moving eyes and the hat itself stay independent.
  function shadeCreases(id,parent,{p,rgb}){
    const soft=T.MathUtils.smoothstep;
    const head=parent.name==='head',body=parent.name==='body',arm=parent.name.endsWith('-arm');
    if(!head&&!body&&!arm)return;
    for(let k=0;k<p.length;k+=3){
      const x=p[k],y=p[k+1],z=p[k+2];
      let shade;
      if(head){
        if(id===2){
          const side=soft(Math.abs(x),.37,.72);
          shade=side*(1-soft(y,-.14,.21))*.49+.39*soft(y,.007,.174)*(1-soft(y,.175,.39))*(1-side);
        }else{
          const brim=id===1 ? y-.316*x : y+.372*x;
          const inside=1-soft(Math.abs(x),id===1?.54:.31,id===1?.69:.53);
          shade=inside*.61*soft(brim,.183,.434)*(1-soft(z,.408,.548));
        }
      }else if(body){
        // Catch the little occluded areas between collar and neck, and
        // where the forearms rest against the waistcoat.
        shade=.42*soft(y,.611,1.052)+.44*(1-soft(y,.016,.42));
      }else{
        shade=.44*(1-soft(y,-.62,-.44))+.28*(1-soft(z,.025,.235));
      }
      rgb[k]*=1-.91*shade;rgb[k+1]*=1-shade;rgb[k+2]*=1-.74*shade;
    }
  }
  function finish(id,motion){
    // Separate materials per puppet let elimination drain its colour.
    const material=woodcut(motion);
    const outline=new T.MeshBasicMaterial({color:0x180e11,side:T.BackSide});
    outline.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*.005;');
    };
    for(const [parent,b] of parts){
      shadeCreases(id,parent,b);
      const geo=new T.BufferGeometry();
      for(const [key,data] of [['position',b.p],['normal',b.n],['color',b.rgb]])
        geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
      // Four bytes per vertex. Non-fur surfaces have zero weight.
      const nap=new Uint8Array(4*b.p.length/3);
      for(const {base,rows,cols,phase,flex} of b.locks){
        for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
          const k=(base+j*cols+i)*4;
          nap[k]=cols===2 ? 128 : Math.round(127.5+127.5*Math.cos(i*2*Math.PI/cols));
          nap[k+1]=Math.round(255*j/(rows-1));
          nap[k+2]=Math.round(255*flex);nap[k+3]=Math.round(255*phase);
        }
      }
      geo.setAttribute('nap',new T.Uint8BufferAttribute(nap,4,true));
      geo.setIndex(b.idx.concat(b.lines));geo.computeBoundingSphere();
      if(b.locks.length)geo.boundingSphere.radius+=.13;
      const mesh=new T.Mesh(geo,material);
      mesh.name=parent.name+'-carving';
      mesh.receiveShadow=true;mesh.castShadow=true;parent.add(mesh);
      if(parent.name!=='pupil'&&b.idx.length){
        // Flat calligraphy already has a tapered edge, so only outline
        // the physical carving. Reuse the same GPU vertex buffers.
        const shell=new T.BufferGeometry();
        shell.setAttribute('position',geo.attributes.position);
        shell.setAttribute('normal',geo.attributes.normal);
        shell.setIndex(b.idx);shell.boundingSphere=geo.boundingSphere;
        const edge=new T.Mesh(shell,outline);
        edge.name=parent.name+'-ink';parent.add(edge);
      }
    }
    parts.clear();return material;
  }
  return {mass,bead,ring,slab,sweep,stroke,hair,filament,fringe,ruff,drape,finish,lid:(parent,c,...params)=>stamp(parent,lid,c,...params)};
}

// Gloves are modelled around the same wrist socket the gun rig takes
// over. Positive X measurements run outwards on both sides of the body.
function cardHand(c,arm,s,id,tone){
  const {drape,sweep,stroke}=c;
  const owl=id===1,ox=id===2;
  const hand=hinge(arm,'card-hand',-s*.18,-.47,.5),contacts=[];
  const shadow=owl?0x67412c:ox?0x281312:0x391611;
  const light=owl?0xffe6ba:ox?0xa36c4b:0xf58a3a;
  const tip=owl?0x4d3124:ox?0x3a211a:0x2b1717;
  const size=owl ? .9 : ox?1.085:1;
  // The wrists stay in the cuffs. The owl holds its cards a little
  // lower, below the pendant, and each hand sits at a different height.
  const point=([x,y,z,...r])=>{
    const w=T.MathUtils.smoothstep(.5-x,0,.25);
    const lift=(owl?-.034:ox ? .013 : .004)-s*(ox ? .014 : .019);
    return [s*(x-.47),y-.21+w*(lift+(size-1)*(y-.25)),z-.54,...r];
  };
  const line=(color,w,path)=>stroke(hand,color,w,path.map(point));
  const skin=(color,path,n=10)=>sweep(hand,color,path.map(point),n);
  // One uninterrupted heel and metacarpal arch from the cuff to the
  // knuckles. The thumb forks off underneath, on the far side of the fan.
  const arch=[
    [.536,.208,.494,.085,.08],[.481,.209,.534,.108,.092],
    [.441,.213,.561,.127,.106],[.404,.226,.589,.133,.106],
    [.36,.244,.616,.141,.093],[.316,.249,.631,.149,.077],
    [.278,.25,.631,.147,.062],[.254,.25,.624,.113,.046],[.24,.25,.62,.002,.002]
  ];
  drape(hand,22,arch.length-1,(u,v)=>{
    const [x,y,z,ry,rz]=arch[Math.round(v*(arch.length-1))];
    const angle=u*s*2*Math.PI,up=Math.sin(angle),front=Math.cos(angle);
    const knuckle=Math.sin(v*Math.PI)*(.012+up*.032);
    return point([x-knuckle,y+ry*up,z+rz*front,tone,.82+.14*up+.17*front]);
  });
  skin(tone,[[.461,.222,.53,.073],[.417,.247,.497,.074],
    [.372,.289,.456,.063],[.333,.311,.44,.048],[.276,.321,.443,.052],
    [.209,.314,.454,.052],[.153,.302,.474,.043],[.12,.297,.499,.023],[.102,.293,.504,.003]]);
  // The underside of the thumb pad is also part of the resting contact.
  contacts.push(point([.195,.319,.405]),point([.138,.303,.438]));
  // Separate lengths and flexion for all three phalanges. The fingertips
  // curl back to the card stock instead of ending at the knuckle depth.
  for(let j=0;j<4;j++){
    const [root,base,apex,bend,end,y,thick]=[
      [.285,.352,.218,.409,.098,.337,.043],
      [.267,.277,.195,.313,.064,.267,.044],
      [.278,.206,.21,.228,.093,.201,.04],
      [.298,.14,.234,.154,.161,.129,.034]
    ][j];
    const r=thick*size,z=[.65,.674,.671,.648][j];
    const x=end+(ox ? .013 : 0)+(s>0 ? .012 : 0),d=.568+s*.005;
    const points=[[.36,base-.025,.612,r*.76],[root+.03,base-.006,z-.012,r*1.13],
      [root,base,z,r*1.17],[apex+.034,bend-.013,z+.002,r],
      [apex,bend-.004,z-.006,r*1.07],[apex-.027,bend-.009,z-.016,r*.98],
      [x+.049,y+.029,d+.068,r*.86],[x+.022,y+.017,d+.039,r*.91],
      [x+.004,y+.006,d+.016,r*.76],[x,y,d+.004,r*.39],[x,y-.003,d,.002]];
    skin(tone,points,12);
    line(shadow,.005,points.slice(1,9).map(([x,y,z,r])=>[x,y-r*.63,z+r*.82]));
    line(light,.003,points.slice(2,7).map(([x,y,z,r])=>[x,y+r*.38,z+r*.966]));
    for(const [px,py,pz,pr] of [points[2],points[4]]){
      line(shadow,.0027,[[px+.015,py+pr*.8,pz+pr*.55],
        [px,py+pr*.34,pz+pr*1.015],[px-.003,py-pr*.26,pz+pr*.97]]);
    }
    const len=ox ? .026 : owl ? .042 : .038;
    contacts.push(point([x-len,y-.033,d-.026]));
    skin(tip,[[x+.049,y+.024,d+.063,.003],[x+.023,y+.022,d+.058,r*.58,r*.39],
      [x+.003,y+.014,d+.049,r*.73,r*.48],[x-.016,y+.002,d+.036,r*.61,r*.42],
      [x-len*.91,y-.014,d+.001,r*.36,r*.23],[x-len,y-.033,d-.026,.002]],9);
    line(ox?0xc69062:0xc58651,.003,[[x+.018,y+.021,d+.08],[x-.01,y+.018,d+.069],
      [x-len*.68,y,d+.045]]);
  }
  return {hand,contacts};
}

const wardrobe=[
  null,
  {sleeveColor:0x264d50,handColor:0xd2ae7a,cuffColor:0xf0ce9c,vest:0x173736,lapel:0x396462},
  {sleeveColor:0xe3c395,handColor:0x593527,cuffColor:0xd9ac72,vest:0x641f24,lapel:0x79262b},
  {sleeveColor:0xd6b48a,handColor:0x974018,cuffColor:0xf1ce9d,vest:0x162e32,lapel:0x29504f}
];
function tailor(c,body,id,clothes){
  const {mass,bead,slab,sweep,stroke,hair,ruff,drape}=c;
  const {sleeveColor,handColor,cuffColor,vest,lapel}=clothes;
  const shoulders=id===2 ? .83 : id===1 ? .67 : .64;
  mass(body,vest,0,.346,-.06,shoulders,.572,.46);
  // A tailored panel runs from a lower pair of corners to an upper pair.
  // Mirror the winding with the fabric so both lapels catch the light.
  function panel(s,color,a,b,d,e,lift=.018,thread=ink){
    function sample(u,v){
      const f=(x,y,k)=>x[k]*(1-u)+y[k]*u;
      const xyz=[0,1,2].map(k=>f(a,b,k)*(1-v)+f(d,e,k)*v);
      const ridge=Math.sin(Math.PI*u);
      xyz[2]+=lift*ridge;
      return [...xyz,color,.74+.33*ridge];
    }
    drape(body,7,4,(u,v)=>{
      const point=sample(s<0?1-u:u,v);
      point[0]*=s;return point;
    });
    for(const edge of [0,1,2,3]){
      const line=[];
      for(let i=0;i<=8;i++){
        const [x,y,z]=edge<2?sample(edge,i/8):sample(i/8,edge-2);
        line.push([x*s,y,z+.008]);
      }
      stroke(body,thread,.006,line);
    }
  }
  if(id===1){
    ruff(body);
    for(const side of [-1,1])for(let i=0;i<8;i++){
      const t=i/7;
      hair(body,i%2?0x183536:0x245153,[[side*(.369-.174*t),.605-.341*t,.329+.083*t,.014],
        [side*(.32-.176*t),.576-.326*t,.397+.034*t,.053,.031],[side*(.294-.172*t),.526-.327*t,.411+.032*t,.006]],
        0x719184,4);
    }
  }else{
    const fox=id===3;
    mass(body,fox?0xd9ab77:0x4a291e,0,.954,.123,.228,.24,.213);
    panel(1,linen,[-.021,.247,.416],[.021,.247,.416],[-.222,.825,.286],[.222,.825,.286]);
    // Cut the standing collar from a single strip behind the pointed flaps.
    if(fox)drape(body,14,4,(u,v)=>{
      const x=2*u-1;
      return [.221*x,.713+.154*v+.081*x*x,.429-.052*v-.073*x*x,ivory,.98-.28*x*x];
    });
    for(let i=0;i<3;i++)bead(body,gilt,0,.526-i*.108,.448,.021,.021,.018);
    for(const s of [-1,1]){
      panel(s,lapel,[.047,.244,.427],[.059,.224,.426],[.29,.853,.308],[.456,.715,.314]);
      stroke(body,fox?0x996838:0x42161c,.009,[[s*.286,.838,.336],[s*.178,.55,.415],[s*.055,.235,.444]]);
      // A stiff, pointed collar and turned seam above the waistcoat.
      panel(s,ivory,[.143,.571,.46],[.153,.564,.46],[.011,.772,.427],[.224,.904,.357],.028,0x472618);
      for(let j=0;j<6;j++){
        const x=s*(.087+.019*j);
        stroke(body,j===5?0x562e20:0x9b7148,.003,
          [[x,.797,.431],[x*.61+.055*s,.751,.457],[s*.147,.602,.466]]);
      }
      if(fox){
        // Cut a notch between the coat collar and the long lapel.
        panel(s,0x1c191d,[.315,.031,.319],[.532,.025,.249],[.245,.883,.199],[.634,.816,.164]);
        sweep(body,0x211d22,[[s*.269,.891,.122,.051],[s*.455,.822,.161,.085,.079],
          [s*.573,.755,.216,.096,.066],[s*.604,.604,.232,.047,.041],[s*.535,.298,.287,.002]],10);
        panel(s,0x30252a,[.342,.56,.388],[.383,.541,.383],[.229,.892,.317],[.512,.731,.33]);
        panel(s,0x393036,[.197,.164,.421],[.216,.177,.423],[.355,.678,.368],[.543,.593,.348]);
        for(let i=0;i<7;i++){
          const a=i/6;
          stroke(body,i%3?ink:0x82594a,.004,[[s*(.386+.126*a),.649-.06*a,.387],
            [s*(.311+.099*a),.478-.048*a,.414],[s*(.279+.041*a),.337,.418]]);
        }
      }else{
        panel(s,0x21191b,[.05,.61,.474],[.214,.558,.47],[.04,.675,.488],[.233,.724,.481],.033);
        for(let k=0;k<5;k++)stroke(body,k%2?0x5c3f32:0x08070a,.007,[[s*.04,.643,.526],
          [s*.121,.611+k*.017,.518],[s*.208,.583+k*.029,.492]]);
      }
    }
    if(fox){
      panel(1,0x621e23,[-.09,.277,.455],[.09,.277,.455],[-.044,.692,.468],[.044,.692,.468]);
      panel(1,0x74251f,[-.045,.651,.491],[.045,.651,.491],[-.084,.743,.44],[.084,.743,.44],.036);
      stroke(body,0xd58b4f,.007,[[.015,.644,.506],[-.029,.541,.485],[.041,.32,.481]]);
    }else bead(body,ebony,0,.65,.487,.065,.06,.047);
    if(!fox)for(let i=0;i<21;i++){
      const t=i/20,x=.36+.235*t,y=.523+.239*t-.173*Math.sin(t*Math.PI),z=.39-.049*t;
      bead(body,i%2?gilt:shine,x,y,z,.013,.022,.014,-.27+.81*Math.cos(t*Math.PI));
      if(i%2===0)bead(body,0xffdd85,x-.004,y+.008,z+.014,.006);
    }
  }
  const arms=[],hands=[];
  for(const s of [-1,1]){
    const arm=hinge(body,s>0?'shooting-arm':'holding-arm',s*.65,.68,.04);
    arms.push(arm);
    // Tailor the two sleeves in the same coordinates. Preserve the shoulder
    // pivot and the centre of the cuff for the handoff to the shooting rig.
    const local=([x,y,z,...rest])=>[s*(x-.65),y-.68,z-.04,...rest];
    const seam=path=>path.map(local);
    function cloth(color,path,n=10,stripes=0){
      const curved=[path[0]];
      for(let i=1;i<path.length-1;i++){
        for(const j of [i-1,i+1])curved.push([0,1,2,3,4].map(k=>
          .73*(path[i][k]??path[i][3])+.27*(path[j][k]??path[j][3])));
      }
      curved.push(path.at(-1));
      sweep(arm,color,seam(curved),n,stripes);
    }
    const pen=(color,w,path)=>stroke(arm,color,w,seam(path));
    const puff=id===1,heavy=id===2;
    if(puff){
      cloth(sleeveColor,[[.574,.849,.014,.071],[.641,.804,.019,.176],[.699,.724,.058,.24],
        [.747,.602,.103,.268],[.764,.508,.137,.241],[.787,.413,.168,.16]],16);
      // Gather satin into raised pleats, each with its own dark return.
      for(let i=-3;i<=3;i++){
        const u=i/3,a=.063*Math.cos(i*1.34),dip=.133*u*u;
        const path=[[.559+.101*u,.841-a*.24,.186-dip,.021],
          [.653+.224*u,.748+a*.48,.273-dip,.074,.061],
          [.729+.256*u,.583+a,.332-dip,.087,.071],
          [.772+.161*u,.466+a*.26,.329-dip*.73,.066,.047],
          [.787+.126*u,.409,.299-dip*.42,.01]];
        cloth(i%2?0x20464b:0x2e595b,path);
        for(let j=-2;j<=2;j++)pen(j===1?0x7c9686:j===-2?ink:0x101c24,j===-2 ? .008 : .003,
          path.map(([x,y,z,r,d=r])=>[x+r*j*.42,y+j*.006,z+d*(1-j*j*.057)+.006]));
      }
      mass(arm,0x142f31,s*.137,-.27,.125,.188,.066,.182,s*.22);
      mass(arm,lapel,s*.147,-.309,.136,.182,.038,.188,s*.22);
    }else{
      // Pinstripes follow the shoulder seam and the cloth bunching above
      // each rolled cuff. The bartender's shirt hangs looser than the fox's.
      const w=heavy ? .045 : 0;
      cloth(sleeveColor,[[.543,.842,.006,.079],[.592,.819,.011,.15+w],
        [.648,.776,.028,.183+w],[.697,.692,.052,.194+w],[.725,.637,.067,.183+w],
        [.766,.586,.088,.203+w],[.778,.532,.112,.181+w],[.802,.476,.137,.209+w],
        [.795,.421,.163,.178+w],[.819,.346,.193,.15+w],[.823,.215,.217,.153]],16,27);
      for(let k=0;k<4;k++){
        const y=.506+k*.014;
        pen(k?0x87512e:0x3c2118,k ? .003 : .007,[[.605,y+.052,.238+w],[.662,y-.01,.296+w],
          [.737,y-.016-k*.007,.333+w],[.854,y-.075,.297+w],[.89,y-.106,.266+w]]);
      }
      // Turn the rolled sleeve up over the elbow. Bias the hem across the
      // arm and gather it into the bend instead of using cylindrical bands.
      function hem(u,v){
        const a=(u-.5)*3.46,x=Math.sin(a),fold=Math.sin(a*11+v*.24);
        const bulge=.027*Math.sin(v*Math.PI)+.004*fold-.018*v*v;
        return [.805+(.186+w+bulge)*x,.279+v*.137-.05*x+.018*Math.cos(3.6*a)+.004*fold,
          .21+(.237+w+bulge)*Math.cos(a),v<.2?cuffColor:ivory,.83+.17*fold];
      }
      drape(arm,46,6,(u,v)=>local(hem(s>0?u:1-u,v)));
      for(const v of [.01,.18,.92]){
        const line=[];
        for(let i=0;i<=32;i++){
          const [x,y,z]=hem(i/32,v);line.push([x,y,z+.008]);
        }
        pen(v===.01?0x3e1e13:0x754a2f,v===.01 ? .009 : .004,line);
      }
    }
    // Wrap the distal sleeve around the wrist socket. Closing the last ring
    // matters when the card hand rolls forward onto the table.
    const lower=heavy?handColor:puff?cuffColor:sleeveColor;
    cloth(lower,[[.826,.387,.181,.146],[.839,.306,.215,.171],[.841,.216,.246,.179],
      [.803,.198,.292,.194],[.747,.206,.354,.168],[.703,.199,.394,.177],
      [.652,.205,.422,.153],[.614,.213,.451,.163],[.533,.211,.498,.135],
      [.486,.21,.52,.119],[.453,.21,.534,.09],[.448,.21,.536,.001]],14,id===3?24:0);
    if(heavy||puff){
      // Short locks on the bartender's bare arm. The owl's down lies in
      // overlapping rows, with pale tips above a shadow at each root.
      for(let i=0;i<10;i++){
        const v=i/9,a=2*v-1,h=.052*a*a,dip=.016*Math.cos(i*3.1);
        const path=[[.841,.329-v*.209,.41-h,.008],
          [.775,.306-v*.21,.503-h,.035,.022],
          [.681,.302-v*.217,.559-h,.04,.019],
          [.59+dip,.316-v*.253,.607-h,.002]];
        cloth(puff?(i%2?0xe2bf90:0xf7d9ab):(i%2?0x553021:0x673a25),path,7);
        pen(puff?0x9e6c4d:0x2d1d17,.003,path.map(([x,y,z])=>[x,y-.011,z+.025]));
      }
    }
    // A single closed, angled cuff with inset piping and a brass stud.
    // Sewing trim into the cross-section avoids overlapping surfaces.
    const cuff=puff?0x20474a:heavy?0x5d3421:cuffColor;
    const lip=puff?0x12292d:heavy?0x2a1917:0x9f6435;
    const braid=puff?0xe6a552:heavy?0x864d2e:0xfce5b8;
    const band=[
      [.149,.116,lip],[.137,.173,lip],[.121,.176,cuff],[.109,.176,braid],
      [.103,.176,braid],[.094,.176,cuff],[.025,.167,cuff],[.016,.168,lip],
      [.011,.17,braid],[.003,.17,braid],[0,.169,lip],[-.015,.168,cuff],
      [-.027,.159,cuff],[-.03,.143,lip],[-.018,.102,lip],[0,.001,lip]
    ];
    drape(arm,26,band.length-1,(u,v)=>{
      const [d,r,color]=band[Math.round(v*(band.length-1))],a=u*s*2*Math.PI;
      const z=r*Math.cos(a);
      return local([.49+.861*d+.508*z,.21+r*Math.sin(a),.517-.508*d+.861*z,color,.92+Math.sin(a)*.135]);
    });
    bead(arm,ink,-s*.026,-.451,.596,.036,.036,.024);
    bead(arm,gilt,-s*.026,-.451,.604,.031,.031,.022);
    bead(arm,shine,-s*.03,-.439,.624,.011);
    hands.push(cardHand(c,arm,s,id,handColor));
  }
  // All the engraving lies inside one card's depth step, so the shuffled
  // order stays legible as the fan opens and closes.
  const fan=hinge(arms[0],'card-fan',.65,id===1 ? -.593 : -.53,.49);
  fan.scale.set(1.036,id===1 ? .845 : 1.024,1);
  const cards=[];
  for(let i=0;i<5;i++){
    const card=hinge(fan,'card-'+i);cards.push(card);
    slab(card,0xffdfa0,0,.212,0,.293,.451,.004);
    slab(card,0x8d2a26,0,.212,.0027,.265,.422,.001);
    const mark=(tone,w,path)=>stroke(card,tone,w,path.map(([x,y])=>[x,.212+y,.004]));
    for(const s of [-1,1]){
      slab(card,0x361319,s*.121,.212,.0037,.007,.396,.0006);
      slab(card,0x361319,0,.212+s*.197,.0037,.248,.007,.0006);
      for(const d of [-1,1]){
        mark(0x41151a,.008,[[.032*s,.173*d],[.092*s,.18*d],[.103*s,.146*d],[.079*s,.126*d],
          [.052*s,.129*d],[.048*s,.156*d],[.069*s,.166*d],[.083*s,.151*d],[.072*s,.143*d]]);
        mark(0xc27a46,.004,[[0,.113*d],[.027*s,.136*d],[.023*s,.163*d],[0,.181*d]]);
      }
      for(let j=-3;j<=3;j++)mark(0x4b1218,.003,[[s*.107,.037*j-.052],[s*.054,.037*j],[0,.037*j+.052]]);
    }
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6;
      mark(0x391318,.005,[[.05,a],[.076,a-.12],[.108,a],[.076,a+.12],[.05,a]]
        .map(([r,t])=>[r*Math.cos(t),r*Math.sin(t)]));
    }
    for(const r of [.042,.055])mark(r<.05?0xd1814a:0x331219,.005,
      Array.from({length:19},(_,j)=>[r*Math.sin(j*Math.PI/9),r*Math.cos(j*Math.PI/9)]));
  }
  return {arms,hands,fan,cards};
}

function owl(c,h,jaw,hat){
  const {mass,bead,ring,sweep,stroke,hair,filament,drape}=c;
  mass(h,0x97522b,0,.055,-.089,.658,.579,.448);
  // The facial disc dips at the crown and comes to a point below the
  // bill. Every painted barb is sampled on that same convex surface.
  function disc(u,v){
    const t=Math.sin((u-.5)*Math.PI),a=Math.abs(t);
    const curve=Math.sqrt(Math.max(.0001,1-a*a));
    const high=.019+curve*(.242+.35*Math.sqrt(a)-.111*a*a);
    const low=.009+curve*(-.535+.296*a);
    const y=low+(high-low)*v;
    const z=.237+(.226+.022*Math.cos(4*a))*curve*Math.sin(Math.PI*v)**.56;
    const x=t*.574;
    const rim=Math.min(v*1.6,1-v,curve*.57);
    return [x,y,z,rim<.048 ? 0x562e20 : rim<.093 ? 0xbe7b40 : 0xffe4b7,
      .82+.16*curve-.057*Math.cos(8*v)-.13*Math.pow(Math.abs(Math.sin(22*t+v*3)),8)*Math.abs(v-.43)];
  }
  drape(h,52,22,disc);
  for(const s of [-1,1]){
    // Short golden covert feathers wrap the outside, with a dark band
    // separating them from the pale, downy face.
    for(let i=0;i<18;i++){
      const a=i*.126+.56,x=Math.sin(a),y=Math.cos(a),k=.019*Math.sin(i*23+s*3);
      hair(h,i%3?0xaa642f:0x824126,[
        [s*.423*x,.466*y+.115,.028,.061],[s*.539*x,.497*y+.043,.104,.091,.134],
        [s*.601*x,.517*y-.032,.121,.061,.112],[s*(.645*x+k),.52*y-.082+k,.118,.002]
      ],0xe4a662,5,0x48271a);
    }
    for(const flip of [0,1]){
      const edge=[];
      for(let i=0;i<=36;i++){
        const [x,y,z]=disc(.5+s*i/74,flip?.074:.944);
        edge.push([x,y,z+.012]);
      }
      stroke(h,0x7a4726,.009,edge);
      for(let j=0;j<86;j++){
        const a=(j+.5)/87,l=.074+.214*Math.abs(Math.sin(9*j+s*3));
        const line=[];
        for(let k=0;k<=5;k++){
          const t=1-k*.2;
          const [x,y,z]=disc(.5+s*a*(.499-.064*t),flip?.056+l*t*.75:.957-l*t*.79);
          line.push([x+.013*s*t*t+.006*Math.sin(j*6.9+k*.69),y+.007*Math.sin(j*9)*(1-t),z+.006]);
        }
        filament(h,j%5?j%3?0xd8a777:0x875233:0xffefc5,.0023+.0014*Math.cos(21*j),line,.135);
      }
    }
    for(let i=0;i<19;i++){
      const u=.5+s*(.022+.024*i),d=Math.sin(i*17.5+s)*.013;
      const [x,y,z]=disc(u,.167);
      const [a,b,q]=disc(u,.058);
      hair(h,i%3?0xfedba8:0xeabd87,[[x,y,z-.023,.022,.019],
        [a-s*.013,b+.053,q+.02,.04,.023],[a,b+.019,q+.012,.021,.015],
        [a+s*(.021+d),b+d-.01,q-.014,.001]],0xffeac0,4,0xb67541);
    }
    // Soft orange plumage over the temple, behind the monocle chain.
    for(let j=0;j<9;j++){
      const u=j/8,v=.28+.54*u,d=Math.sin(s+j*5);
      const [x,y,z]=disc(.5+.424*s,v);
      hair(h,j%2?0x995323:0xc18140,[[x*.98,y,z-.07,.036],
        [x+s*.028,y-.022,z-.008,.044,.026],[x+s*.084,y-.057+.035*d,z-.037,.033,.018],
        [x+s*(.107+.024*d),y-.118,z-.092,.002]],0xffc57b,4,0x714025);
    }
  }
  for(const s of [-1,1])for(let j=0;j<7;j++){
    const v=j/6,x=.46-.26*v*v,y=.059-.317*v;
    c.fringe(h,[0xb77738,0xf5d391,0x784628],[[s*x,y,.3],[s*(x+.051),y-.052,.32],
      [s*(x+.141),y-.147,.25],[s*(x+.239-.114*v),y-.188,.229]],.064,.48);
  }
  // A hooked horn bill above a separately hinged lower mandible.
  sweep(h,0x341e19,[[0,-.026,.451,.019],[0,-.093,.527,.068,.072],[0,-.172,.573,.055,.067],[0,-.306,.607,.002]],12);
  sweep(h,0xc6884a,[[0,-.059,.554,.005],[0,-.103,.604,.049,.028],[0,-.171,.631,.038,.027],[0,-.289,.612,.002]],10);
  stroke(h,ivory,.007,[[.003,-.087,.631],[-.017,-.158,.665],[0,-.268,.636]]);
  for(const s of [-1,1])bead(h,0x482416,s*.029,-.121,.629,.008,.016,.009,-s*.45);
  sweep(jaw,0x472923,[[0,.107,.51,.021],[0,.074,.552,.064,.039],[0,-.027,.576,.022],[0,-.045,.579,.003]],10);
  // A turned rim and tiny interrupted highlights give the eyepiece
  // the appearance of polished brass against linen.
  ring(h,0x412013,.232,.039,.586,.217);
  ring(h,0xb17426,.232,.039,.598,.207);
  ring(h,0xffd573,.232,.039,.606,.197,.197,.142);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    bead(h,i%2?0x9f591d:0xf1af41,.232+.208*Math.cos(a),.039+.208*Math.sin(a),.606,.006,.009,.007,a);
  }
  bead(h,gilt,.435,-.027,.609,.034);
  stroke(h,0xffface,.008,[[.265,.225,.618],[.332,.199,.619],[.403,.116,.617]]);
  stroke(h,ivory,.007,[[.057,-.024,.616],[.097,-.084,.615],[.158,-.117,.614]]);
  for(let i=0;i<18;i++){
    const t=i/17,x=.445+.023*Math.sin(i*.359),y=-.038-i*.043,z=.602-.181*t;
    bead(h,i%2?gilt:shine,x,y,z,i%2 ? .014 : .021,.032,.017);
    if(i%2===0){
      bead(h,0x59351c,x,y,z+.015,.009,.016,.005);
      bead(h,0xffec9e,x-.01,y+.017,z+.014,.008);
    }
  }
  // A low velvet tilt hat with an asymmetric sweep and curled red plume.
  sweep(hat,0x10171b,[[0,-.042,0,.596,.497],[0,.008,0,.733,.579],[0,.055,0,.671,.541],[0,.077,0,.536,.452]],38);
  sweep(hat,0x235558,[[0,.025,0,.705,.564],[0,.133,0,.544,.484],[0,.153,0,.398,.356]],30);
  sweep(hat,0x152525,[[0,.02,0,.472,.404],[0,.16,0,.415,.377],[0,.215,0,.341,.3],[0,.232,0,.004]],28);
  for(const s of [-1,1])for(let j=0;j<3;j++){
    const y=.015*j;
    hair(hat,j%2?0x123139:0x214749,[[s*.017,.049+y,.537,.015],[s*.234,.075+y,.521,.049,.028],
      [s*.507,.095+y,.428,.071,.037],[s*.629,.145+y,.26,.047,.06],[s*.651,.182+y,.096,.008]],0x58817b,9,0x121422);
  }
  bead(hat,gilt,-.124,.11,.486,.076,.074,.047);
  bead(hat,0x16373a,-.119,.109,.532,.052,.056,.029);
  for(let j=0;j<24;j++){
    const t=j/24,x=-.137-.624*t,y=.158+.413*Math.sin(2.5*t),z=.51-.255*t;
    const a=Math.atan2(1.032*Math.cos(t*2.5),-.624),dx=Math.cos(a),dy=Math.sin(a);
    for(const s of [-1,1]){
      const f=.061+.092*Math.sin(Math.PI*t)+.024*Math.sin(j*9),d=s*f;
      const color=s>0?0x611a21:0x913234;
      hair(hat,color,[[x,y,z,.025],[x+dx*.039+dy*d*.54,y+dy*.039-dx*d*.54,z+.011,.04,.018],
        [x+dx*.102+dy*d*.77,y+dy*.102-dx*d*.77-.024,z+.028,.028,.012],
        [x+dx*.157+dy*d*.76,y+dy*.157-dx*d*.76-.084,z+.029,.002]],s>0?0xbe4042:0xd66653,5,0x441a23);
    }
  }
  for(let j=0;j<3;j++){
    const line=[];
    for(let i=0;i<=20;i++){
      const t=i/20;
      line.push([-.137-.624*t,.158+.413*Math.sin(2.5*t)+j*.013,.558-.255*t]);
    }
    stroke(hat,j===1?0xc05946:0x33171c,.008,line);
  }
}

function bison(c,h,jaw){
  const {mass,sweep,stroke,hair}=c;
  const wave=(i,j)=>Math.sin(3.963*i+1.585*j+.96*Math.cos(i*j+3*j));
  let seed=3826;
  const scatter=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const toss=()=>2*scatter()-1;
  const auburn=[0x894c28,0x915531,0x874a27,0x9b5c33,0x794329];
  const chestnut=[0x64341e,0x58301d,0x734024,0x6e3d21,0x58311e];
  const sable=[0x4e291b,0x39201a,0x593221,0x47281d,0x52281b];
  // Lay locks along the flow of the coat. Vary the bend, taper and
  // colour of neighbours without changing their shape between frames.
  function lock(parent,palette,x,y,z,dx,dy,dz,r,bend){
    const k=bend/Math.hypot(dx,dy),ox=-dy*k,oy=dx*k;
    const light=palette===auburn?0xc98650:palette===chestnut?0xa06438:0x875334;
    const shade=palette===auburn?0x4c2716:palette===chestnut?0x331b13:0x251411;
    const hue=palette[Math.floor(scatter()*palette.length)];
    const broad=r>.073,tilt=(broad ? .291 : .472)+.101*toss(),depth=r*(.52+.26*scatter());
    const path=[[x,y,z-depth*.27,.26*r,.24*depth],
      [x+dx*tilt+ox*.8,y+dy*tilt+oy*.8,z+dz*tilt,r,depth]];
    if(broad)path.push([x+dx*.72+ox,y+dy*.72+oy,z+dz*.77,.62*r,depth*.68]);
    path.push([x+dx,y+dy,z+dz,.002]);
    hair(parent,hue,path,light,broad?5:3,shade);
  }
  // The heavy skull, brow, cheekbones and the jaw have separate planes.
  mass(h,0x4d2a20,0,.053,-.07,.692,.648,.518);
  mass(h,0x935331,0,.021,.153,.534,.548,.367);
  mass(h,0x6f3a23,0,.411,.013,.642,.405,.43);
  for(const s of [-1,1]){
    mass(h,0x814929,s*.297,-.126,.242,.246,.299,.189,s*.28);
    mass(h,0x492219,s*.275,.081,.337,.207,.189,.116,s*.38);
    // Sockets of the horns are buried in the mane. The keratin ridges
    // follow each side's curve and get finer towards the worn tips.
    mass(h,0x371e18,s*.567,.301,-.041,.207,.227,.205,-s*.68);
    const lean=s>0 ? .015 : -.015;
    const horn=[
      [.413,.277,.081,.176],[.567,.235,.097,.187],[.705,.226,.116,.17],[.846,.244,.127,.159],
      [.927,.301,.126,.141],[.975,.382,.122,.121],[.979,.482,.126,.099],
      [.938,.592,.142,.073],[.888,.672,.164,.041],[.828,.722,.184,.02],[.763,.773,.207,.002]
    ].map(([x,y,z,r],i)=>[s*(x+lean*Math.sin(i*.46)),y+lean*i*.17,z+lean,r]);
    sweep(h,0xf4d195,horn,18);
    for(let i=0;i<19;i++){
      const f=.89+i*.255+.084*wave(i,s),j=Math.floor(f),u=f-j;
      const a=horn[j],b=horn[j+1];
      const [x,y,z,r]=a.map((v,k)=>v+(b[k]-v)*u);
      const nx=(b[0]-a[0])*s,ny=b[1]-a[1],l=Math.hypot(nx,ny);
      const line=[];
      for(let k=0;k<=6;k++){
        const a=.727+.306*k+.316*wave(i,s),v=Math.cos(a)*r,shift=.005*wave(k,i);
        line.push([x-s*ny/l*v+s*shift,y+nx/l*v,z+Math.sin(a)*r+.007]);
      }
      stroke(h,i%5?0xaa7448:0x633627,.0025+.0021*Math.abs(wave(i,s)),line);
    }
    for(let j=0;j<4;j++){
      const v=j*.023,tip=horn[10],mid=horn[7];
      stroke(h,j===1?0xffebba:0xbc9266,.0027,[[tip[0],tip[1],tip[2]],
        [s*(.855+v*.66),.682+lean,.207+lean],[mid[0]+s*(v-.034),mid[1],mid[2]+.075],
        [s*(.933+v),.446+lean,.22+lean]]);
    }
    // A small polished section catches the lamplight above the rings.
    stroke(h,0xf7cf89,.005,[[s*.523,.298,.252+lean],[s*.611,.292,.271+lean],[s*.708,.276,.281+lean],
      [s*.806,.301,.281+lean],[s*.887,.333,.251+lean]]);
    // A dark mantle breaks into broad locks above each shoulder. Distinct
    // ear folds peek out between the horns and the upper cheek.
    mass(h,0x3d211c,s*.567,-.259,-.158,.296,.544,.284,s*.427);
    mass(h,0x52301e,s*.73,.011,-.025,.186,.079,.095,s*.225);
    mass(h,0x302019,s*.748,.004,.029,.135,.046,.066,s*.231);
    // The mantle hangs over each shoulder. Near the ear, short tufts
    // point outwards. Towards the back their weight pulls them down.
    for(let j=0;j<5;j++){
      const t=j/4,x=.366+t*.297;
      lock(h,sable,s*x,.071-.175*t,-.062,s*(.183+.118*t),-.754-.096*t+.083*toss(),
        .148,.205-.037*scatter(),s*(.05+.063*toss()));
    }
    for(let j=0;j<21;j++){
      const t=(j+scatter())/21,drift=.033*toss();
      const x=.484+.231*t+drift,y=.094-.692*t+.037*toss();
      const dx=.207+.132*scatter(),dy=-.092-.209*scatter();
      lock(h,sable,s*x,y,.084+.046*toss(),s*dx,dy,.088+.056*toss(),
        .054+.055*scatter(),s*(.028+.051*toss()));
    }
    for(let j=0;j<12;j++){
      const t=(j+scatter())/12,x=.438+.179*t+.043*toss(),y=.116-.592*t+.033*toss();
      lock(h,j%3?chestnut:sable,s*x,y,.238+.034*toss(),s*(.126+.161*scatter()),
        -.127-.147*scatter(),.017+.044*toss(),.063+.029*scatter(),s*(.045+.041*toss()));
    }
    // Curl around the sockets, then soften into shorter wisps down the
    // sides of the muzzle. Keep the full jowls behind the jaw hinge.
    mass(h,0x60301f,s*.25,-.366,.356,.123,.208,.114,-s*.19);
    for(let j=0;j<14;j++){
      const u=(j+scatter())/14,x=.237+.33*u+.016*toss();
      const y=-.296+.227*u+.043*toss(),z=.487-.173*u;
      lock(h,j%4?sable:chestnut,s*x,y,z-.057,s*(.033+.09*u+.055*toss()),
        -.259-.11*scatter(),.003+.036*toss(),.067+.024*scatter(),s*.061*toss());
    }
    for(let j=0;j<20;j++){
      const u=(j+scatter())/20,x=.237+.278*u,y=-.217+.278*u+.041*toss();
      const z=.489-.165*u-.035*scatter(),end=.028+.087*u+.057*toss();
      lock(h,chestnut,s*x,y,z,s*end,-.138-.111*scatter(),.038+.031*toss(),
        .038+.029*scatter(),s*.047*toss());
    }
    for(let j=0;j<8;j++){
      const t=(j+scatter())/8;
      lock(h,chestnut,s*(.266+.067*t),-.225-.201*t,.478-.041*t,
        s*(.023+.047*toss()),-.151-.062*scatter(),.025*toss(),.042+.013*scatter(),s*.046*toss());
    }
    for(let i=0;i<3;i++){
      const v=.018*i;
      stroke(h,0x482016,.005,[[s*(.413+v),.022,.425],[s*(.422+v),-.075,.442],
        [s*(.328+v),-.153,.457],[s*(.286+v),-.238,.466]]);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<11;j++){
      const f=j/10,x=.342*f,y=.673-.203*f*f+.029*Math.cos(j*12.82);
      const z=.321+.069*f;
      c.fringe(h,[0x613923,0x96532e,0x9d5934,0x4b2818],[[s*x,y,z-.041],
        [s*(x+.046),y+.296,z+.012],[s*(x+.24),y+.133,z+.068],[s*(x+.309),y+.037-.14*f,z+.028]],.135);
    }
    for(let j=0;j<9;j++){
      const x=.487+.218*j/8,y=.125-.632*j/8,z=.213-.009*j;
      c.fringe(h,[0x311917,0x7a4222,0x5d3521,0xa25f37],[[s*x,y,z],
        [s*(x+.169),y-.134,z+.078],[s*(x+.19),y-.156,z+.096],[s*(x+.35),y-.323,z+.098]],.152,.91);
    }
  }
  // The nape is visible when he slumps. Follow the back of the skull,
  // leaving space for wisps along its upper rim.
  for(let i=-4;i<=4;i++){
    const t=i/4,x=.407*t+.021*toss(),y=.707-.186*t*t+.049*toss();
    hair(h,i%2?0x62341e:0x794528,[[x*.7,y-.079,.21,.065],[x+.047*toss(),y,.016,.151,.142],
      [x+.082*toss(),y-.069,-.195,.148,.169],[x+.054*toss(),y-.293,-.442,.142,.139],
      [x+.055*toss(),y-.615,-.563,.003]],0xa76d40,5,0x382017,true);
  }
  for(let j=0;j<13;j++){
    const t=j/6-1,x=.447*t+.023*toss(),y=.761-.204*t*t+.021*toss();
    hair(h,j%3?0x884827:0x774124,[[x-.066*t,y-.022,.167,.044],[x,y+.059,.061,.076,.063],
      [x+.029*toss(),y-.023,-.146,.054,.052],[x+.057*t,y-.079,-.231,.002]],0xac7048,4,0x421f12,true);
  }
  // A shallow off-centre part. The outer locks spring up and over the
  // horns, the middle ones fall forward and cross above the nose.
  for(let i=0;i<21;i++){
    const t=(i+scatter())/21*2-1,x=.407*t+.019*toss(),y=.795-.159*t*t+.029*toss();
    const side=x<-.036?-1:1;
    lock(h,i%3?chestnut:auburn,x,y-.048,.107+.058*toss(),side*(.109+.112*scatter()),
      .058+.09*toss()-.107*t*t,.059+.083*scatter(),.048+.037*scatter(),.087*side);
  }
  for(const side of [-1,1]){
    for(let j=0;j<13;j++){
      const t=(j+scatter())/13,x=.033+.211*t+.056*toss(),y=.765-.307*t+.052*toss();
      const z=.212+.14*t+.044*toss();
      lock(h,j%4?chestnut:auburn,side*x,y,z,side*(.255+.127*scatter()),
        -.086-.089*t+.079*toss(),.022+.068*toss(),.057+.039*scatter(),side*(.057+.043*toss()));
    }
  }
  // Distribute short locks over the dome rather than in bands. Work
  // from the poll towards the eyebrows so the next row buries its roots.
  for(let j=0;j<61;j++){
    const u=j/60,t=2*((.618034*j+.073*scatter())%1)-1;
    const x=.458*t-.038*(1-u),y=.771-.422*u-.159*t*t*(1-u)+.058*toss();
    const z=.473-.731*x*x-1.54*(y-.359)**2+.03*toss();
    const dx=.189*t*(1.22-u)+.108*toss(),dy=-.184+.067*toss()+.108*t*t;
    lock(h,j%5?auburn:chestnut,x,y,z,dx,dy,.058+.084*(1-u)+.026*toss(),
      .044+.039*scatter(),.043*toss());
  }
  for(let j=0;j<7;j++){
    const x=(j-3)*.044;
    lock(h,auburn,x,.372+.037*toss(),.508-.3*x*x,-.411*x+.04*toss(),
      -.212+.52*Math.abs(x)+.031*toss(),.037+.014*toss(),.043+.021*scatter(),.032*toss());
  }
  // Short locks crossing the part and catching on the roots of the
  // horns. A few turn back over the poll when his head drops.
  for(let j=0;j<10;j++){
    const t=(j+scatter())/10*2-1,x=.119*t-.016,y=.723+.043*toss();
    lock(h,j%4?auburn:chestnut,x,y,.271+.036*toss(),.155*t+.066*toss(),
      -.145+.081*toss(),.147+.063*toss(),.064+.031*scatter(),.045*toss());
  }
  for(let j=0;j<12;j++){
    const t=(j+scatter())/12*2-1,x=t*.287,y=.775-.073*t*t+.052*toss();
    hair(h,j%2?0x854b27:0x75401f,[[x*.64,y-.028,.032,.039],[x+.034*Math.sin(j*9),y+.069,.093,.069,.046],
      [x+.081*t,y+.014,.218,.082,.054],[x+.134*t,y-.084,.318,.003]],0xc98450,4,0x451f0f,true);
  }
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const t=(j+scatter())/9,x=.459+.165*t,y=.197-.273*t,z=.287-.198*t;
    lock(h,j%3?chestnut:sable,side*x,y,z,side*(.068+.102*scatter()),
      -.081-.091*scatter(),.017+.039*toss(),.057+.019*scatter(),side*(.046+.03*toss()));
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const x=.416+.206*scatter(),y=.509-.154*scatter();
      lock(h,sable,side*x,y,-.081+.173*scatter(),side*(.08+.119*scatter()),
        -.091-.178*scatter(),.027+.031*toss(),.062+.038*scatter(),side*(.047+.056*toss()));
    }
    for(let j=0;j<5;j++){
      const t=.2*j,x=.013+.291*t,y=.766-.125*t*t+.029*toss();
      lock(h,chestnut,side*x,y,.109+.024*toss(),side*(.048+.112*scatter()),
        .087+.058*toss(),.058+.039*toss(),.036+.025*scatter(),side*(.074+.031*toss()));
    }
  }
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const t=i/6;
    lock(h,chestnut,side*(.422+.118*t),.646-.249*t,.217+.069*toss(),
      side*(.151+.068*scatter()),-.14+.045*toss(),-.022-.088*scatter(),.07+.042*scatter(),side*(.052+.031*toss()));
  }
  // The coat wraps around the flank behind the ears, where a turn of
  // the head exposes the side of the crown and the back of the mantle.
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const t=(j+scatter())/9,y=.679-.245*t,z=.133-.153*t+.049*toss();
    lock(h,chestnut,side*(.346+.187*t),y,z,side*(.189+.048*toss()),
      -.117-.081*scatter(),-.089+.079*toss(),.073+.027*scatter(),side*.069);
    lock(h,sable,side*(.56+.173*t),.015-.429*t,-.171,side*(.16+.041*toss()),
      -.252-.072*scatter(),-.109+.117*toss(),.096+.032*scatter(),side*(.063+.041*toss()));
  }
  // Broad nose bridge. The sides and forehead carry short fur, while
  // the flattened pad and nostrils are smoother, cooler and darker.
  sweep(h,0xa8653c,[[0,.214,.373,.127,.073],[0,.095,.411,.151,.133],[0,-.022,.463,.152,.119],
    [0,-.137,.474,.215,.132],[0,-.236,.476,.279,.149],[0,-.355,.454,.283,.152],[0,-.489,.414,.21,.099]],18);
  for(const s of [-1,1]){
    for(let j=0;j<8;j++){
      const t=j/7,x=.014+.094*t,y=.09-.077*wave(j,s),z=.575-.035*t;
      stroke(h,j%3?0x61311e:0xd7995a,.0038,[[s*x,y,z-.017],[s*(x+.027),y-.068,z+.017],
        [s*(x+.048),y-.104,z+.042]]);
    }
    stroke(h,0x4e2519,.009,[[s*.106,.059,.527],[s*.134,-.043,.552],
      [s*.194,-.131,.54],[s*.24,-.179,.559],[s*.277,-.289,.522]]);
    stroke(h,0xd48d4d,.008,[[s*.123,-.017,.56],[s*.162,-.083,.553],[s*.203,-.146,.548]]);
  }
  // Recess the teeth behind the lower lip so talking exposes them
  // naturally. The dark mouth backing bridges the whole jaw travel.
  mass(h,0x241210,0,-.473,.487,.254,.118,.126);
  mass(jaw,0x271010,0,-.201,.492,.239,.105,.123);
  mass(jaw,0xa56745,0,-.217,.516,.246,.078,.121);
  mass(jaw,0x783c22,0,-.278,.411,.187,.131,.133);
  const lip=[];
  for(let i=-6;i<=6;i++){
    const t=i/6;
    lip.push([.241*t,-.171-.064*t*t,.624-.089*t*t,.043-.023*t*t,.06-.034*t*t]);
  }
  sweep(jaw,0x98583c,lip,12);
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=.031+i*.059,t=x/.241,y=-.41-.067*t*t,z=.619-.075*t*t;
      const tooth=i===2 ? 0xc99a63 : 0xf3ce90;
      sweep(h,tooth,[[side*x,y+.016,z,.032,.023],[side*x,y-.011,z,.032,.024],
        [side*x,y-.034,z,.027,.021],[side*x,y-.041,z-.003,.017,.015],[side*x,y-.043,z-.008,.002]],9);
    }
  }
  // Two overlapping lengths of beard follow the articulated chin.
  sweep(jaw,0x603527,[[0,-.185,.454,.198,.106],[0,-.279,.469,.181,.092],
    [0,-.349,.478,.127,.074],[0,-.397,.477,.066,.048],[0,-.431,.47,.003,.003]],12);
  for(let j=0;j<17;j++){
    const t=(j+scatter())/17*2-1,x=.18*t;
    lock(jaw,j%4?chestnut:auburn,x,-.217-.022*scatter(),.561-.081*t*t,-.025*t+.046*toss(),
      -.149+.059*t*t+.022*toss(),-.082+.015*toss(),.064+.022*scatter(),.043*toss());
  }
  for(let j=0;j<10;j++){
    const t=(j+scatter())/10*2-1;
    lock(jaw,j%3?auburn:chestnut,.152*t,-.219-.018*scatter(),.579-.048*t*t,.026*t+.024*toss(),
      -.077+.019*toss(),-.058+.007*toss(),.033+.014*scatter(),.024*toss());
  }
  sweep(h,0x9c6e58,[[0,-.219,.522,.226,.077],[0,-.278,.539,.282,.119],[0,-.341,.52,.284,.147],
    [0,-.421,.508,.257,.122],[0,-.47,.473,.223,.079]],18);
  sweep(h,0x89665d,[[0,-.228,.565,.162,.044],[0,-.249,.599,.234,.079],[0,-.277,.613,.264,.092],
    [0,-.323,.607,.248,.112],[0,-.374,.588,.231,.102],[0,-.407,.575,.181,.064]],20);
  for(const s of [-1,1]){
    mass(h,0x411d1c,s*.174,-.304,.671,.084,.049,.038,s*.551);
    mass(h,0x160f11,s*.183,-.31,.697,.073,.035,.024,s*.622);
    stroke(h,0x301914,.008,[[0,-.257,.697],[s*.121,-.234,.68],[s*.193,-.214,.652],[s*.221,-.229,.621]]);
    stroke(h,0xe0b188,.005,[[0,-.264,.705],[s*.107,-.251,.693],[s*.185,-.232,.656]]);
    for(let j=0;j<5;j++){
      const x=.021+.017*j,y=-.29-.022*wave(j,s);
      stroke(h,0x5e3e37,.0028,[[s*x,y,.725],[s*(x-.006),y-.017,.719],[s*x,y-.034,.717]]);
    }
    sweep(h,ebony,[[0,-.391,.695,.013],[s*.112,-.401,.684,.017],[s*.198,-.433,.642,.02],[s*.24,-.482,.577,.004]],8);
    stroke(jaw,0x74371e,.006,[[0,-.184,.688],[s*.099,-.198,.67],[s*.183,-.22,.623],[s*.21,-.259,.582]]);
  }
}

function fox(c,h,jaw,hat){
  const {mass,bead,sweep,stroke,hair,filament,drape}=c;
  mass(h,0xb54c20,0,.129,-.044,.531,.453,.425);
  for(const s of [-1,1]){
    // The ear is a hollow cup. The near edge is rolled over and the
    // shadow under the far edge is painted into the inner fur.
    function ear(u,v){
      const t=(2*u-1)*s,r=(1-v)**.8,bend=Math.sin(Math.PI*v);
      const x=.358+.435*v+r*(.142+.094*bend)*t+.05*bend;
      const y=.14+.795*v-.061*t*r;
      const z=-.128*v+r*(.135*t*t-.086+.042*bend);
      const edge=Math.abs(t);
      const col=edge>.92||v>.885?0x281515:edge>.73?0xa3481b:edge>.6?0x552718:0xefbb81;
      return [s*x,y,z,col,.55+.45*r+.175*t-.073*Math.cos(u*74)];
    }
    drape(h,16,12,ear);
    sweep(h,0x53281c,[[s*.37,.192,-.148,.166,.095],[s*.538,.43,-.163,.158,.066],
      [s*.628,.605,-.142,.096,.054],[s*.8,.938,-.133,.002]],12);
    for(let i=0;i<46;i++){
      const u=(i+.2)/46,v=.21+.204*Math.sin(i*6.73),line=[];
      for(let j=0;j<=6;j++){
        const t=j/6;
        const [x,y,z]=ear(u+.054*Math.sin(i+t*5),.143+.56*t+.64*v);
        line.push([x,y,z+.018*Math.sin(t*2.47)+.007]);
      }
      filament(h,i%3?0x864129:0xf4bf84,.0024+.0013*Math.sin(26*i),line,.16);
    }
    for(let j=0;j<10;j++){
      const t=j/9,x=.384+t*.18,z=.104-.06*t,y=.229-.057*t;
      hair(h,j%2?0xe7b377:0xdd9555,[[s*x,y,z,.046],[s*(x+.024),y+.084,z+.008,.058,.043],
        [s*(x+.046+.043*t),y+.233+.114*Math.sin(j*16),z-.091,.003]],0xffe0a7,4,0x82442b);
    }
    // The farthest point lies just below the eye line. Break up the
    // silhouette with a few guard hairs on the ends of larger locks.
    for(let j=0;j<11;j++){
      const u=j/10,y=.291-.302*u,z=.115+.068*u,d=.045*Math.sin(s*18+j*9);
      hair(h,[0xa84118,0xba4d16,0xc6541f][j%3],[[s*.285,y,.062,.046],[s*.396,y-.055,z,.093,.106],
        [s*.494,y-.066+d,z+.066,.071,.085],[s*(.557+.052*u),y-.04+d,z+.051,.047,.064],
        [s*(.618+.156*u+d),y-.047-.147*u+d,z+.06*d,.002]],0xe78845,6,0x6e2818);
    }
    mass(h,0xde8441,s*.226,-.056,.167,.3,.196,.194,.409*s);
    for(let j=0;j<9;j++){
      const u=j/8,y=-.004-u*.124,d=.034*Math.cos(j*4+s);
      hair(h,j%3?0xffdcaa:0xe8ad71,[
        [s*.073,-.335+.092*u,.377,.043],[s*.243,-.147-.074*u,.331,.103,.077],
        [s*.4,-.034-.092*u,.306,.067,.039],[s*.531,y+d,.264,.039,.029],
        [s*(.706-.137*u+d),y-.089+d,.196,.002]],0xffe6bd,5,0xb06d44);
    }
    for(let j=0;j<4;j++){
      const t=j/3;
      const whisker=[];
      for(let i=0;i<=12;i++){
        const v=i/12;
        whisker.push([s*(.139+(.643-.159*t)*v),-.315+v*(.485-.206*t)-.35*v*v,.57-.273*v]);
      }
      filament(h,0x411e17,.0047,whisker,.97);
    }
    // The coat parts around the bridge of the nose, then flares out
    // over the brow and disappears into the shadow of the bowler.
    for(let j=0;j<16;j++){
      const u=(j+.3)/16,x=.36*u,y=.131+.134*u,z=.408-.136*u*u;
      const d=Math.sin(8*j+s),m=.018*d;
      hair(h,j%2?0xca531f:0xb7471d,[[s*x*.65,y+.139+m,z-.174,.024],
        [s*(x*.91+m),y+.127,z-.045,.071,.052],[s*(x+.037),y+.076,z,.044,.023],
        [s*(x+m),y+.033*d,z+.011,.001]],0xdd7636,5,0x8c331a);
      if(j%2)hair(h,0xaf4217,[[s*x*.51,y+.217,.099,.026],
        [s*x*.72,y+.176,z-.069,.068,.047],[s*x*.86,y+.126,z-.014,.034,.019],
        [s*(x+.02*d),y+.085+m,z+.006,.001]],0xd97533,4,0x702512);
    }
  }
  for(const s of [-1,1])for(let j=0;j<10;j++){
    const t=j/9,x=.296+.052*t,y=.211-.404*t,z=.263+.141*t;
    const hue=t<.74?[0xcc6825,0x863514,0xd5631d,0x632519]:[0xefc288,0xdd9a51,0x994617];
    c.fringe(h,hue,[[s*x,y,z],[s*.579,y-.108+.19*t,z+.031],
      [s*.653,y-.005+.133*t,z-.039],[s*(.778+.076*Math.sin(t*4)),y-.11+.1*t,z-.116]],.113,.91);
  }
  // The chin follows the jaw. Its open wedge of dark lining shows when
  // he talks, and tucks under the ivory cheeks at rest.
  for(const s of [-1,1]){
    sweep(jaw,0x341a17,[[s*.268,.07,.367,.013],[s*.161,-.018,.411,.084,.059],
      [s*.074,-.138,.467,.095,.062],[s*.003,-.22,.486,.082,.076]],12);
    sweep(jaw,0xf4c88e,[[s*.252,.045,.39,.013],[s*.14,-.077,.463,.052,.064],
      [s*.047,-.223,.486,.061,.076],[0,-.273,.477,.019]],10);
  }
  mass(jaw,0x9f3b2b,0,-.197,.547,.066,.034,.018);
  // The cheek planes join at the snout. The inner, darker border forms
  // the upturned smile. Use one surface to avoid seams on the muzzle.
  function muzzle(u,v){
    const t=u*2-1,a=Math.abs(t),b=Math.sin(Math.PI*v);
    const x=t*(.293+.134*v);
    const y=-.455+.258*a+.205*v+.036*Math.sin(a*Math.PI)-.082*v*a;
    const z=.586-.191*a+.057*b-.039*v-.041*a*v;
    return [x,y,z,v<.094?0x351816:v<.22?0xd29863:0xffdca6,.87+.14*b-.19*a];
  }
  drape(h,32,11,muzzle);
  for(const s of [-1,1]){
    const lip=[];
    for(let i=0;i<=15;i++){
      const [x,y,z]=muzzle(.5+s*i/30,.041);
      lip.push([x,y,z+.008]);
    }
    stroke(h,ebony,.01,lip);
    for(let i=0;i<4;i++){
      const [x,y,z]=muzzle(.5+s*(.197+i*.042),.02);
      const l=i===0?.079:.034;
      sweep(h,ivory,[[x,y+.013,z-.009,.021],[x,y-.008,z+.001,.018],[x-s*.012,y-l,z-.014,.001]],7);
    }
    for(let i=0;i<5;i++){
      const [x,y,z]=muzzle(.5+s*(.172+.038*(i%3)+.015*Math.sin(i)),.353+.198*(i%2));
      bead(h,0x874c26,x,y,z+.004,.0067);
    }
  }
  sweep(h,0xcd561f,[[0,.236,.311,.143,.088],[0,.134,.343,.127,.098],[0,.024,.379,.119,.119],[0,-.074,.424,.102,.128],
    [0,-.216,.485,.093,.145],[0,-.311,.557,.077,.107],[0,-.405,.617,.07,.059],[0,-.451,.631,.046,.042]],16);
  for(const s of [-1,1]){
    stroke(h,0x602719,.008,[[s*.015,-.431,.67],[s*.062,-.339,.631],[s*.091,-.245,.581],[s*.127,-.194,.49],[s*.195,-.172,.429]]);
    for(let j=0;j<8;j++){
      const t=j/7;
      stroke(h,j%3?0x9b4125:0xe5944a,.0029,[[s*t*.096,.015-.104*t,.509-t*t*.056],[s*t*.088,-.082-.112*t,.551-t*t*.069],
        [s*t*.078,-.212,.636-t*t*.063],[s*t*.061,-.242-.076*Math.cos(j*12),.659-t*t*.034]]);
    }
  }
  sweep(h,ink,[[0,-.347,.659,.019],[0,-.363,.662,.067,.057],[0,-.395,.681,.079,.06],
    [0,-.441,.681,.064,.051],[0,-.475,.67,.018,.026]],16);
  for(const s of [-1,1]){
    bead(h,0x0e090a,s*.038,-.414,.725,.021,.012,.011,s*.32);
    stroke(h,0xc5a684,.006,[[s*.006,-.377,.735],[s*.037,-.382,.739],[s*.057,-.396,.729]]);
  }
  // Black felt bowler with a rolled rim, band and curved crown stitching.
  sweep(hat,0x161218,[[0,-.026,0,.389,.367],[0,.014,0,.463,.432],[0,.067,0,.461,.436],[0,.085,0,.397,.412]],36);
  sweep(hat,0x1d1c21,[[0,.003,0,.304,.294],[0,.202,0,.327,.311],[0,.302,0,.293,.292],
    [0,.391,0,.25,.256],[0,.465,0,.153,.161],[0,.49,0,.001]],28);
  sweep(hat,0x493531,[[0,.052,0,.319,.319],[0,.126,0,.329,.327]],31);
  for(const s of [-1,1]){
    hair(hat,0x372b2b,[[0,.003,.451,.011],[s*.24,.02,.422,.023],[s*.399,.057,.303,.021],
      [s*.472,.112,.116,.025],[s*.448,.089,-.027,.009]],0x745143,5,0x1b1215);
    for(let j=0;j<14;j++){
      const u=j/13,x=u*.234,z=.317-.124*u*u;
      stroke(hat,j%3?0x0e0b0d:0x493a32,.0028,[[s*x,.142,z],[s*(x+.027),.233,z-.003],
        [s*(x+.048),.321,z-.049],[s*(x+.068),.378,z-.163]]);
    }
  }
}

function expression(c,h,id){
  const {mass,bead,sweep,stroke,hair}=c;
  const eyes=[];
  for(const s of [-1,1]){
    const x=[0,.219,.257,.211][id],y=[0,.055,.082,.062][id],z=[0,.465,.467,.408][id];
    const eye=hinge(h,'eye',s*x,y,z),brow=hinge(h,'brow',s*x,y,z+.106);
    const w=[0,.151,.133,.154][id],d=[0,.166,.149,.13][id];
    c.lid(eye,id===1 ? 0x88512c : 0x50291b,0,-.009,-.035,w+.032,d+.034,.068);
    c.lid(eye,0x27110e,0,-.002,-.006,w+.019,d+.021,.091);
    c.lid(eye,0xc48b45,0,0,.004,w+.007,d+.005,.095);
    c.lid(eye,0xffe9ad,0,.002,.013,w,d,.097);
    const pupil=hinge(eye,'pupil',0,0,.106),size=id===1 ? .023 : .021;
    bead(pupil,0x402215,0,0,0,size*1.12,size*1.37,.012);
    bead(pupil,ebony,0,0,.009,size*.92,size*1.23,.012);
    bead(pupil,0xfff9dd,-.007,.009,.021,.006);
    const weight=id===2 ? .029 : .017;
    brow.scale.x=id===3 ? 1.089 : 1;
    sweep(brow,ebony,[[-s*(w+.017),.013,-.027,.003],[-s*.133,.051,-.001,weight*.7,.018],[-s*.061,.086,0,weight,.024],
      [s*.044,.1,.001,weight+.006,.017],[s*.122,.1,-.012,weight*.69,.016],[s*(w+.06),.08,-.036,.002]]);
    const color=id===3?0x6f331b:0x321718;
    for(let j=0;j<8;j++){
      const u=j/7;
      stroke(brow,id===1?ebony:color,.0048,[[s*(u*.258-.114),.087,.006],[s*(u*.31-.117),.124,.017],[s*(u*.32-.108),.139+.021*Math.cos(j),-.02]]);
    }
    if(id===1){
      for(let j=0;j<8;j++){
        const a=j/7;
        stroke(brow,ebony,.008,[[s*(.035+a*.091),.085,.016],[s*(.067+.111*a),.136-.033*a,.022],
          [s*(.088+a*.137),.192-a*.073,-.002]]);
      }
    }
    if(id===2){
      hair(brow,0x522417,[[-s*.145,.047,-.006,.022],[-s*.102,.091,.004,.062,.038],[s*.066,.134,-.016,.053,.044],
        [s*.143,.127,-.042,.039],[s*.201,.088,-.103,.003]],0xac6846,7);
      for(let j=0;j<6;j++){
        const a=j*.039;
        stroke(brow,j%3?0x71351b:0xc27946,.007,[[-s*(.123-a),.072,.037],[s*(a-.071),.139,.052],[s*(a-.042),.16+.027*Math.cos(j*3),.015]]);
      }
    }
    if(id===3)for(let j=0;j<4;j++){
      const q=.017*j;
      stroke(brow,j===1?0x804425:ink,.009,[[s*.043,.104,.012],[s*.117,.111-q,-.002],[s*.216,.117-q*1.3,-.064],[s*.266,.159-q*1.98,-.111]]);
    }
    for(let i=0;i<3;i++){
      const v=i*.014;
      stroke(eye,i%2?0x4c261c:ink,.0038,[[s*(w+.012+v),.016,.04],[s*(w+.011+v),-.064-v*.47,.055],
        [s*(w*.69+v),-d-.001-v*.69,.061],[s*.044,-d-.029-v,.05],[-s*.084,-d-.016-v*.84,.044]]);
    }
    eyes.push({s,eye,brow,pupil,w});
  }
  return eyes;
}

export function createOutlaw(id){
  const root=new T.Group(),c=carver(),dress=wardrobe[id];
  root.name=['','owl','bison','fox'][id];
  const body=hinge(root,'body'),head=hinge(body,'head',0,1.417,0);
  const jaw=hinge(head,'jaw',0,-.255,0);
  const hat=hinge(head,'hat',id===1 ? -.06 : .055,id===1 ? .484 : .421,.024);
  const {arms,hands,fan,cards}=tailor(c,body,id,dress);
  if(id===1)owl(c,head,jaw,hat);
  else if(id===2)bison(c,head,jaw);
  else fox(c,head,jaw,hat);
  const eyes=expression(c,head,id);
  const motion=new T.Vector4(),material=c.finish(id,motion);
  // Follow the head with a damped spring. Integrate analytically so
  // slow frames and a newly restored match never kick the hair forward.
  let lastTime=-1;
  const lag=new T.Vector2(),speed=new T.Vector2(),previous=new T.Vector2();
  function settle(time,moving,mouth){
    const dt=time-lastTime;
    const x=head.rotation.y*.49-head.rotation.z*.38+body.position.x*.42;
    const y=-head.rotation.x*.49+body.position.y+.022*mouth;
    if(!moving||lastTime<0||dt<=0||dt>.2){
      lag.set(0,0);speed.set(0,0);
    }else{
      lag.x+=previous.x-x;lag.y+=previous.y-y;
      const lambda=11,omega=16,fade=Math.exp(-lambda*dt);
      const a=Math.cos(omega*dt),b=Math.sin(omega*dt)/omega;
      const lx=lag.x,ly=lag.y;
      lag.multiplyScalar(a+lambda*b).addScaledVector(speed,b).multiplyScalar(fade).clampLength(0,.072);
      const k=b*(lambda*lambda+omega*omega);
      speed.set((a-lambda*b)*speed.x-k*lx,(a-lambda*b)*speed.y-k*ly).multiplyScalar(fade);
    }
    previous.set(x,y);lastTime=time;
    motion.set(time+id*2.12,moving,lag.x,lag.y);
  }
  const shootingArm=arms[1],shoulder=vec(.65,.68,.04),wrist=vec(.47,.21,.54),face=vec(0,1.43,.52);
  const rate=[0,1.87,1.61,2.07][id],cant=[0,-.024,0,.047][id];
  const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  const muted=new T.Color(0xbcaeaa);
  // Chin and brim clearance, head orientation in the seat's frame, and
  // sleeve angles are tailored to three different silhouettes.
  const [height,rx,ry,rz,left,right,leftSettle,rightSettle]=[
    null,[.18,.93,.08,-.97,.46,.55,.059,.039],[.11,.99,.33,.3,.60,.51,.027,.052],[.139,.79,.23,.61,.61,.68,.074,.049]
  ][id];
  const resting=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
  const local=new T.Quaternion(),atHand=new T.Matrix4();
  let uncurl=0,lastGripTime=-1;
  // The claw tips brush the tabletop even as the chest moves under
  // the sleeves. Account for the full chain including the folded torso.
  function restHand(arm,{hand,contacts},side,r){
    hand.rotation.set(-1.28*r,side*.74*r,side*.455*r,'YZX');
    if(!r)return;
    arm.updateMatrix();
    for(let n=0;n<3;n++){
      hand.updateMatrix();
      const m=atHand.multiplyMatrices(body.matrix,arm.matrix).multiply(hand.matrix).elements;
      let y=Infinity;
      for(const [x,v,z] of contacts)y=Math.min(y,x*m[1]+v*m[5]+z*m[9]+m[13]);
      hand.rotation.z+=side*r*T.MathUtils.clamp((y-.011)/.34,-.16,.16);
    }
  }
  function update(time,{still=false,active=false,pose=0,champion=false,gone=false,dodge=false,count=3,talk=0,aim=0,fall=0,glance=0,startle=0}={}){
    const t=still?0:time;
    const down=gone||pose===3?1:fall;
    const proud=champion||pose===2;
    const recoil=pose===1?ease(.65,.72,aim)*(1-ease(.72,.95,aim)):0;
    const duck=dodge?ease(.49,.68,aim)*(1-ease(.81,1,aim)):0;
    const brace=pose===1?ease(.19,.54,aim)*(1-ease(.74,.92,aim)):0;
    const breath=Math.sin(rate*t+id*5),moving=still?0:1-down;
    const wiggle=breath*moving,look=Math.sin(t*1.18+id)*moving;
    const speak=talk*moving;
    const flinch=startle*moving,focus=glance*moving;
    // Fold from the waist. The head lags the shoulders, dips onto the
    // forearms, then settles. All transforms depend only on the current
    // pose so a restored game, replay or reduced-motion frame is identical.
    const side=[0,-1,1,-1][id],sink=ease(.06,.87,down);
    const drop=sink*(1-.058*Math.sin(Math.PI*ease(.87,1,down)));
    const nod=ease(.20,.92,down);
    const pitch=[0,1.08,1.015,1.085][id]*drop;
    body.position.set(.19*duck+side*.052*drop,height*drop+.017*wiggle-.08*duck,(active ? .03 : 0)*(1-sink)-.21*drop);
    body.rotation.set(pitch+((active ? .019 : 0)+.009*wiggle-.04*recoil)*(1-sink),0,side*.061*drop);
    head.rotation.set((proud?-.135:.079*brace)+.021*wiggle-.089*recoil-.084*flinch-.026*speak,
      active?0:.034*look+.213*focus,cant+(id===1 ? .061*look : .021*look)+.046*flinch*side);
    if(nod)head.quaternion.slerp(local.copy(body.quaternion).invert().multiply(resting),nod);
    hat.rotation.z=(id===1 ? .31 : -.356)+.023*wiggle+.041*recoil+side*.12*nod;
    hat.position.y=(id===1?.46:.421)+.026*recoil-.052*nod+.063*flinch;
    // A quick chin drop and a small upwards kick of the hat are shared
    // by onlookers. A fallen actor remains at rest throughout later turns.
    const open=Math.max(speak,flinch*.89,proud?.54:0);
    jaw.position.y=-.255-(id===3?.084:.066)*open-.038*recoil-.041*nod;
    jaw.rotation.x=.059*open;
    settle(t,moving,open);
    material.color.setHex(0xffffff).lerp(muted,sink);
    const cycle=(t+id*.815)%(id===3?3.34:4.02);
    const blink=Math.max(brace,ease(.01,.24,down),moving*Math.max(0,1-Math.abs(cycle-.41)/.103));
    for(const {eye,brow,pupil,s,w} of eyes){
      const slant=(proud ? .09 : id===3 ? .503 : id===1 ? .448 : .404)*(1-.81*flinch);
      const lift=s*(.014*look+.019*focus)+(id===3?.023:0)*speak;
      eye.rotation.z=s*slant;
      eye.scale.y=(1-.985*blink)*((proud?.91:1)+.24*flinch+lift*2.2);
      eye.visible=blink<.92;
      pupil.visible=blink<.68;
      // Rotate the intended gaze into each sloping eye's local frame.
      const px=-s*.017+.014*Math.sin(look*4)+.061*focus;
      pupil.position.x=px*Math.cos(slant);
      pupil.position.y=-.012+.01*wiggle-s*px*Math.sin(slant);
      pupil.position.z=.107-.043*(px/w)**2;
      brow.rotation.z=s*(proud ? -.047 : slant);
      brow.position.y=eye.position.y+(proud ? .014 : -.01)+.018*speak+lift+.068*flinch-.074*blink;
    }
    body.updateMatrix();
    const free=!count;
    const dt=time-lastGripTime;
    if(still||lastGripTime<0||dt<0||dt>.26)uncurl=free?1:0;
    else uncurl=T.MathUtils.clamp(uncurl+(free?1:-1)*dt*5,0,1);
    lastGripTime=time;
    const release=Math.max(ease(.28,.91,down),ease(0,1,uncurl));
    for(let j=0;j<2;j++){
      const arm=arms[j],sign=j?1:-1;
      // Let the torso duck between the sleeves without driving the free
      // fingertips or the bottom edge of the cards through the felt.
      const sway=(j?-.016*wiggle-.03*recoil:.029*wiggle)-sign*.129*duck;
      // Counter-rotate the sleeves so the hands rest on top of the felt.
      arm.rotation.set(-pitch-(j?right:left)*drop,sign*.38*drop,sway,'YXZ');
      // The extended fingers settle into the felt after the shoulders.
      arm.position.z=.04+(j?rightSettle:leftSettle)*nod;
      restHand(arm,hands[j],sign,release);
    }
    fan.visible=down<.36;
    fan.rotation.z=-.055+.045*look-.088*brace;
    const n=Math.max(0,Math.min(cards.length,count));
    for(let i=0;i<cards.length;i++){
      const card=cards[i],j=i-(n-1)*.5;
      card.visible=i<n;
      card.position.set(j*.068,0,.007*i);
      card.rotation.z=-j*.271;
    }
    head.updateMatrix();shootingArm.updateMatrix();
    face.set(0,.013,.52).applyMatrix4(head.matrix).applyMatrix4(body.matrix);
    shoulder.copy(shootingArm.position).applyMatrix4(body.matrix);
    wrist.set(-.18,-.47,.5).applyMatrix4(shootingArm.matrix).applyMatrix4(body.matrix);
  }
  update(0,{still:true});
  return {root,update,shootingArm,shoulder,wrist,face,...dress};
}
