// Foot pivots in the original sheets. Take a real drawing at each key pose.
const sources = [
  [[0,330,653,1024], [[0,384,768,1152],[0,378,730,1167],[0,379,755,1146]], [311,631,1001]],
  [[0,321,633,1024], [[0,368,745,1160],[0,380,749,1170],[0,400,713,1155]], [282,605,969]],
  [[0,315,645,1024], [[0,380,733,1160],[0,370,745,1175],[0,380,724,1156]], [292,611,980]],
  [[0,325,617,1024], [[0,397,749,1176],[0,396,765,1181],[0,395,733,1165]], [297,594,993]]
];
const footX = [
  [204,588,972,1356,210,579,914,1346,193,571,941,1340],
  [170,550,930,1353,188,580,967,1360,190,562,948,1354],
  [194,591,991,1352,186,558,962,1356,204,576,979,1356],
  [197,580,965,1354,199,584,964,1353,191,579,966,1355]
];

const pi = Math.PI;
const clamp = n => Math.max(0,Math.min(1,n));
const ease = t => 1 - (1-clamp(t))**3;
const palette = ['#ff9940','#52eaff','#ff549e','#40daff','#69eaff','#50ffa4','#ff8e28','#d58fff','#ff6592','#8de4ff','#ffc93c','#6affa4'];

export function arena(canvas, url) {
  const ctx=canvas.getContext('2d');
  const images = new Map();
  function get(name) {
    if (!images.has(name)) {
      const img = new Image();
      img.src = url(name);
      images.set(name,img);
    }
    return images.get(name);
  }
  const hero = get('sheet-0');
  let bg, enemy, id, zone, w=0, h=0, scale=1, fx=null, turnStart=0, lastDraw=-100;
  let heroX, enemyX, floor, unit, shield=0, lite=false, dead=false, fallen=false;
  const motes = Array.from({length:42}, (_,i)=>({
    x:(i*.618)%1, offset:(i*.347)%1, rate: .000045+(i%7)*.000017, size:1+i%3
  }));
  const sparks = [];
  function resize() {
    const box=canvas.getBoundingClientRect();
    w=box.width;h=box.height;
    scale=Math.min(devicePixelRatio,2);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    unit=Math.min(w*.415,h*.535);
    floor=h*.766;
    heroX=w*.5-Math.min(w*.228,h*.62);
    enemyX=w-heroX;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function sprite(sheet,row,col,x,y,size,alpha=1) {
    const image=sheet?enemy:hero;
    if(!image.naturalWidth) return;
    const [rows,cols,feet]=sources[sheet];
    const sx=cols[row][col],sy=rows[row],sw=(cols[row][col+1]??1536)-sx,sh=rows[row+1]-sy;
    const s=size/308;
    ctx.save();
    ctx.globalAlpha*=alpha;
    ctx.drawImage(image,sx,sy,sw,sh,x+(sx-footX[sheet][row*4+col])*s,y+(sy-feet[row])*s,sw*s,sh*s);
    ctx.restore();
  }
  function glow(x,y,r,color,intensity=1) {
    if(r<=0) return;
    ctx.save();
    ctx.globalAlpha*=clamp(intensity);
    ctx.globalCompositeOperation='lighter';
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function ring(x,y,r,color,line=2,ratio=1){
    ctx.strokeStyle=color;ctx.lineWidth=line;ctx.beginPath();
    ctx.ellipse(x,y,r*ratio,r,0,0,pi*2);ctx.stroke();
  }
  function burst(x,y,color,count,now) {
    for(let i=0;i<count;i++){
      const a=pi*2*Math.random(),v=(.35+Math.random()*1.65)*unit;
      sparks.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a)-unit*.42,color:i%3?color:'#fffee6',start:now,life:210+Math.random()*330});
    }
  }
  function particles(now) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let i=sparks.length-1;i>=0;i--) {
      const p=sparks[i],age=(now-p.start)/1000;
      if(age*1000>p.life){sparks.splice(i,1);continue}
      ctx.globalAlpha=clamp(1-age*1000/p.life);
      const x=p.x+age*p.vx,y=p.y+age*p.vy+unit*age*age*1.7;
      ctx.strokeStyle=p.color;ctx.lineWidth=2.5;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.vx*.032,y-(p.vy+unit*age*3.4)*.032);ctx.stroke();
    }
    ctx.restore();
  }
  function shadow(x,y,sz) {
    ctx.save();ctx.translate(x,y);ctx.scale(1,.14);
    const g=ctx.createRadialGradient(0,0,0,0,0,sz*.55);
    g.addColorStop(0,'#03031aee');g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(-sz,-sz,2*sz,2*sz);ctx.restore();
  }
  function backdrop(now) {
    if(bg?.naturalWidth) {
      const bw=Math.max(w,h*2),bh=bw/2;
      ctx.drawImage(bg,(w-bw)/2,(h-bh)*.756,bw,bh);
    }
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#060b27a8');grad.addColorStop(.25,'#15205a05');
    grad.addColorStop(.77,'#00102104');grad.addColorStop(1,'#080c21');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    if(lite) return;
    ctx.save();
    for(const m of motes){
      const p=(now*m.rate+m.offset)%1;
      const x=w*m.x+Math.sin(p*8+m.offset*3)*23, y=h*(.81-p*.8);
      ctx.globalAlpha=Math.sin(p*pi)*.9;
      ctx.fillStyle=zone===1?'#fff891':zone===2?'#ffb6fe':'#acffff';
      ctx.beginPath();ctx.ellipse(x,y,m.size*.55,m.size,Math.sin(now/890+m.x*10),0,pi*2);ctx.fill();
    }
    ctx.restore();
    glow(w*.5,floor*.94,unit*.62,zone===1?'#ff691c':'#79cdff',.14+.07*Math.sin(now/460));
  }
  function sword(x,y,progress,color,reverse,rise=false) {
    if(progress<=0 || progress>=1)return;
    ctx.save();
    ctx.translate(x,y);ctx.scale(reverse?-1:1,rise?-1:1);ctx.rotate(.73);
    ctx.globalAlpha=.88*Math.sin(pi*progress);
    ctx.shadowColor=color;ctx.shadowBlur=9;
    for(const thickness of [1,.32]) {
      const reach=unit*(.5+progress*.38);
      ctx.fillStyle=thickness===1?color:'#fffadd';
      ctx.beginPath();ctx.moveTo(-reach*.94,unit*.2);
      ctx.quadraticCurveTo(-unit*.15,-unit*(.06+.11*thickness),reach*.82,-unit*.15);
      ctx.quadraticCurveTo(-unit*.15,unit*(.11*thickness-.06),-reach*.94,unit*.2);
      ctx.fill();
    }
    ctx.restore();
  }
  function barrier(x,y,progress) {
    ctx.save();
    ctx.globalAlpha=progress;ctx.shadowColor='#19dafa';ctx.shadowBlur=12;
    const r=unit*.53;
    ctx.beginPath();ctx.ellipse(x,y,r*.78,r,0,0,pi*2);
    ctx.fillStyle='#57dfff25';ctx.fill();
    ctx.strokeStyle='#83faff';ctx.lineWidth=2;ctx.stroke();
    ctx.lineWidth=4;ctx.strokeStyle='#e9ffff';ctx.beginPath();ctx.ellipse(x,y,r*.78,r,0,-.95,.95);ctx.stroke();
    ctx.restore();
  }
  function drain(from,to,y,t,color) {
    if(t<0||t>1)return;
    for(let i=0;i<10;i++){
      const u=clamp(t*1.25-i*.028);
      const x=from+(to-from)*u;
      const cy=y-Math.sin(pi*u)*unit*.52;
      glow(x,cy,unit*(.14-i*.009),color);
    }
  }
  function draw(now) {
    const a=fx;
    if(!id || !w || !h)return;
    const t=a?clamp((now-a.start)/a.duration):0;
    const elapsed=lite?0:now-turnStart;
    const intro=lite?1:ease(elapsed/460);
    const enemySize=unit*[1,.85,.92,.98,.91,.94,1,1,1.02,1.03][id];
    const air=[3,5,9].includes(id);
    const idle=lite?0:Math.sin(elapsed/265);
    let heroFrame=[0,1,2,1,0,1,2,1,0,1,2,3,0,1,2,1][Math.floor(elapsed/145)%16]??0;
    if(fallen)heroFrame=11;
    let foeFrame=!lite && (air ? idle>.18 : elapsed%2520>2160) ? 1 : 0;
    let hx=heroX-(1-intro)*w*.4, ex=enemyX+(1-intro)*w*.4;
    let hy=floor, ey=floor-(air?unit*(.1+.042*idle):0);
    let alpha=dead?0:1, shake=0;
    const heroTurn=a?.kind==='card',counter=a?.kind==='counter',kill=a?.kind==='kill';
    const ranged=heroTurn && [2,5,7,8,11].includes(a.card);
    const color=heroTurn?palette[a.card]:counter?'#ff4939':'#ffc260';
    const impact=heroTurn?.49:.52;
    const power=a?.lit?1.38:1;
    const centerY=floor-unit*.4;
    const leap=lite?0:ease((t-.19)/.3)*(1-ease((t-.65)/.35));
    const dist=Math.max(0,enemyX-heroX-unit*.57);
    if(heroTurn) {
      if (ranged) heroFrame=t<.86?10:0;
      else if(a.hit) {
        heroFrame=t<.16?4:t<.37?5:t<.62?6:t<.81?7:0;
        hx+=dist*leap;
        hy-=unit*.105*Math.sin(pi*leap);
      } else heroFrame=8;
      if(a.hit && t>=impact && t<.94) {
        foeFrame=3;
        if(!lite) ex+=unit*.105*Math.sin(pi*(t-impact)/.45);
      }
    } else if(counter) {
      if(a.incoming) {
        foeFrame=t<.32?1:t<.78?2:0;
        if(id!==9) ex-=dist*leap;
        if(!lite) ey-=unit*.14*Math.sin(pi*leap);
        if(a.block)heroFrame=8;
        if(a.loss && t>=impact && t<.94){
          heroFrame=9;
          if(!lite) hx-=unit*.09*Math.sin((t-impact)*pi/.42);
        }
        if(a.reflect && t>.7)foeFrame=3;
      } else foeFrame=1;
    } else if(kill) {
      if (a.defeat) heroFrame=11;
      else {foeFrame=3;alpha=1-ease(t);heroFrame=10;}
    }
    if(a && t>=impact && !a.struck) {
      a.struck=true;
      a.impact?.();
      if(!lite) burst(kill&&!a.defeat||heroTurn&&a.hit?enemyX:heroX,centerY,a.block&&counter?'#6be7ff':color,kill?54:Math.round(23*power),now);
    }
    if(!lite && (a?.hit||a?.incoming) && t>=impact && t<.73) shake=Math.sin(t*83)*4*power*(.73-t)/.24;
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.translate(shake,shake*.45);
    backdrop(now);
    shadow(hx,floor,unit);
    if(alpha>.1) shadow(ex,floor,enemySize);
    const knight=()=>sprite(0,heroFrame>>2,heroFrame%4,hx,hy,unit);
    const monster=()=>sprite(Math.ceil(id/3),(id-1)%3,foeFrame,ex,ey,enemySize,alpha);
    if(counter){knight();monster()}else{monster();knight()}
    if(shield && !kill) barrier(hx+unit*.055,centerY, .7);
    if(a && !lite) {
      if(heroTurn && a.hit) {
        if(ranged) {
          drain(heroX,enemyX,centerY,(t-.08)*2.4,color);
          drain(enemyX,heroX,centerY,(t-.47)*2.05,'#4dfca5');
        } else {
          sword(enemyX-unit*.07,centerY,(t-.34)*2.8,color,false);
          if(a.card===4 || a.lit) sword(enemyX,centerY,(t-.49)*3.2,'#fff191',false,true);
        }
      }
      if(counter && a.incoming) {
        if(id===9)drain(enemyX,heroX,centerY,(t-.12)*2.55,'#c036ff');
        if(id===6 || a.block) {
          const wave=clamp((t-impact)*3);
          ctx.globalAlpha=1-wave;
          ring(heroX+unit*.26,centerY,unit*.42*wave,a.block?'#a5f7ff':'#ff955a',3);
          ctx.globalAlpha=1;
        }
        else if(id!==9) sword(heroX+unit*.12,centerY,(t-.38)*2.6,color,true);
      }
      if(counter && !a.incoming)glow(ex,centerY,unit*.65,'#e74aff',Math.sin(pi*t));
      if(a.heal && t>.42) {
        glow(heroX,centerY,unit*.6,'#42ff90',.5*Math.sin((t-.42)*5.4));
        ring(heroX,floor-unit*(t-.42),unit*.45,'#8cffe4',2,1.25);
      }
      const pulse=clamp((t-impact)*3.8);
      if(pulse>0 && pulse<1) {
        const target=heroTurn&&a.hit||kill&&!a.defeat?enemyX:heroX;
        glow(target,centerY,unit*.75*power,color,1-pulse);
        ctx.globalAlpha=1-pulse;
        ring(target,centerY,unit*.59*pulse,'#fffda6',3);
        ctx.globalAlpha=1;
      }
    }
    particles(now);
    ctx.restore();
  }

  function loop(now) {
    if(fx || now-lastDraw>(lite?240:32)){
      draw(now);lastDraw=now;
      if(fx && now>=fx.start+fx.duration) {
        const a=fx;
        fx=null;
        if(a.kind==='kill') dead=!a.defeat;
        a.done();
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return {
    scene(next,room,reduced,cleared=false,defeat=false) {
      lite=reduced;
      if(id!==next || (dead && !cleared) || (fallen && !defeat)) turnStart=performance.now();
      id=next;
      zone=Math.floor((room-1)/3);
      bg=get('hall-'+zone);
      enemy=get('sheet-'+Math.ceil(id/3));
      dead=cleared;fallen=defeat;shield=0;
      const current=next;
      canvas.dataset.ready='false';
      return Promise.allSettled([hero,bg,enemy].map(img=>img.decode())).then(()=>{
        if(id!==current) return;
        draw(performance.now());
        canvas.dataset.ready='true';
      });
    },
    guard(amount){shield=amount},
    move(action) {
      return new Promise(done=>{fx={...action,done,start:performance.now()};});
    }
  };
}
