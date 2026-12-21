// All distances are in world units. Rendering has its own random stream so that
// particle counts, window size and refresh rate never change the course.
class SkyScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', {alpha:false});
    let seed = 379;
    this.random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
    this.sky = this.paintSky();
    this.dust = Array.from({length:140}, () => ({
      x:this.random(), y:this.random(), size:this.random() * 1.7 + .35
    }));
  }

  resize(width, scale) {
    this.width = width;
    this.height = Math.max(540, width * this.canvas.clientHeight / this.canvas.clientWidth);
    this.top = (this.height - 540) * .6;
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(this.height * scale);
    this.c.setTransform(this.canvas.width / width, 0, 0, this.canvas.height / this.height, 0, 0);
  }

  reset() {
    this.hit = null;
    this.fragments = [];
    this.pickups = [];
    this.ribbon = [];
  }

  glow(c, x, y, radius, color) {
    const g = c.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle = g;
    c.fillRect(x-radius,y-radius,2*radius,2*radius);
  }

  shape(c, fill, ...points) {
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2; i<points.length; i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }

  disc(c, x, y, radius, color, ry = radius) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x,y,radius,ry,0,0,Math.PI*2);
    c.fill();
  }

  box(c,x,y,w,h,r,color) {
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fillStyle = color;
    c.fill();
  }

  paintSky() {
    // Cache the high-detail atmospheric layers once. The camera only pans the texture.
    const sky = document.createElement('canvas');
    sky.width = 2304; sky.height = 2400;
    const c = sky.getContext('2d');
    c.scale(2,2);
    c.translate(0,600);
    const rand = this.random;
    const bg = c.createLinearGradient(0,-200,0,585);
    for (const [t,col] of [[0,'#030616'],[.29,'#060c28'],[.54,'#151d4d'],[.73,'#323479'],[.91,'#9265a4'],[1,'#ffab96']]) bg.addColorStop(t,col);
    c.fillStyle = bg;
    c.fillRect(0,-600,1152,1200);
    this.glow(c, 810,170,425,'#0767a989');
    this.glow(c, 170,315,360,'#553ba6a0');
    // Diffuse diagonal band of starlight.
    for (let i=0;i<420;i++) {
      const x = rand()*1152, y = 465 - x*.42 + (rand()+rand()-1)*176;
      this.glow(c,x,y,rand()*92+20,i%2 ? '#6c7eff0d' : '#35e0ff08');
    }
    for (let i=0;i<2800;i++) {
      const x=rand()*1152, y=rand()*1050-600, size=rand()**5*1.25+.13;
      c.globalAlpha = .15+rand()*.77;
      this.disc(c,x,y,size,'#c2eaff');
      if (size>1.25) {
        this.glow(c,x,y,9,'#6bbfff98');
        c.fillStyle='#c8e4ff';
        c.fillRect(x-.36,y-3.6,.72,7.2);
        c.fillRect(x-3.3,y-.32,6.6,.64);
      }
    }
    c.globalAlpha=1;

    // A backlit planet and a fine belt of debris, split at the limb.
    c.save();
    c.translate(829,152);
    c.rotate(-.32);
    this.glow(c,0,0,203,'#5dcfffad');
    this.glow(c,-52,-44,110,'#55ebff88');
    const belt = [];
    for (let i=0;i<146;i++) belt.push({r:128+rand()*86, a:rand()*.56});
    const rings = front => {
      for (const {r,a} of belt) {
        c.globalAlpha=a * (r<140 || r>180 ? .3 : .78);
        c.strokeStyle = r<155 ? '#96f8ff' : '#bfc6fa';
        c.lineWidth=r>167 && r<171 ? 2 : .6;
        c.beginPath();
        c.ellipse(0,0,r,r*.123,0,front?0:Math.PI,front?Math.PI:2*Math.PI);
        c.stroke();
      }
      c.globalAlpha=1;
    };
    rings(false);
    const planet = c.createRadialGradient(33,42,28,28,38,153);
    planet.addColorStop(0,'#111a41');
    planet.addColorStop(.66,'#254780');
    planet.addColorStop(.86,'#2f86bc');
    planet.addColorStop(.95,'#54c5df');
    planet.addColorStop(1,'#ddffff');
    this.disc(c,0,0,101,planet);
    c.save();
    c.clip();
    for (let i=0;i<90;i++) {
      c.strokeStyle=i%2?'#ffffff09':'#080e240b';
      c.lineWidth=.5+rand()*4;
      const y=rand()*202-101;
      c.beginPath(); c.moveTo(-110,y); c.quadraticCurveTo(-5,y+15,110,y); c.stroke();
    }
    c.restore();
    c.beginPath(); c.arc(0,0,101,0,2*Math.PI);
    c.strokeStyle='#9ceaff7a'; c.lineWidth=1.3; c.stroke();
    rings(true);
    c.restore();
    this.disc(c, 648,104,10,'#233566');
    this.disc(c, 650,105,9,'#121d45');

    // Receding angular ridgelines, broken by small beacon towers.
    for (let layer=0; layer<4; layer++) {
      const fill=['#393a797d','#24285ac9','#111935','#070e23'][layer];
      const facet=['#a482c047','#5261a144','#26375988','#162345'][layer];
      for (let x=-100;x<1230;) {
        const w=rand()*132+96;
        const edge=Math.abs(x-510)/560;
        const y=456+layer*46-edge*138-rand()*95;
        this.shape(c,fill,x-55,600,x+w*.22,y+35,x+w*.44,y,x+w*.6,y+32,x+w*1.38,600);
        this.shape(c,facet,x+w*.44,y,x+w*.22,y+35,x-30,600,x+w*.36,y+64);
        if (rand()<.6) {
          const px=x+w*.44, h=rand()*69+16;
          c.fillStyle=fill; c.fillRect(px-1,y-h,2,h+12);
          c.fillRect(px-4,y-h*.56,8,h*.56+12);
          this.disc(c,px,y-h,1.3,'#ffaaa9');
          this.glow(c,px,y-h,8,'#ff5461bb');
        }
        x+=w*.71;
      }
    }
    return sky;
  }

  impact(x, p, chain, perfect, hot, label, points) {
    const color = hot || p.boost ? '#ffca53' : perfect ? '#65ffe2' : '#92d8ff';
    this.hit = {x, y:p.y, chain, perfect, hot, label, points, color, age:0};
    this.ribbon.length = 0;
    const count = (perfect ? 24 : 13) + Math.min(16,chain*2);
    for (let i=0;i<count;i++) {
      const a = this.random()*Math.PI;
      const v = (3+this.random()*7) * (hot ? 1.3 : 1);
      this.fragments.push({ x,y:p.y, vx:v*Math.cos(a),vy:-v*Math.sin(a)*.7,
        life:12+this.random()*17, color:i%3===0?'#f9ffff':color });
    }
    if (p.fragile) {
      for (let i=0;i<11;i++) {
        this.fragments.push({x:p.x+p.w*i/11,y:p.y,vx:(i-5)*.98,vy:this.random()*4,
          life:24, color:'#ff90cc', shard:true});
      }
    }
  }

  pickup(x,y,bonus) {
    this.pickups.push({x,y,bonus,age:0});
  }

  advance(player) {
    if (this.hit) this.hit.age++;
    this.ribbon.unshift({x:player.x+player.w/2,y:player.y+player.h-5});
    this.ribbon.length = Math.min(this.ribbon.length,16);
    for (const f of this.fragments) {
      f.x+=f.vx; f.y+=f.vy; f.vy+=.32; f.vx*=.94; f.life--;
    }
    this.fragments=this.fragments.filter(f=>f.life>0);
    this.pickups=this.pickups.filter(f=>++f.age<28);
  }

  star(x,y,r) {
    const c=this.c;
    this.glow(c,x,y,r*2,'#ffc44766');
    c.beginPath();
    for (let j=0;j<10;j++) {
      const angle=j*Math.PI/5-Math.PI/2, length=j%2 ? r*.54 : r;
      c.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);
    }
    c.closePath();
    c.fillStyle='#ffc245'; c.fill();
    c.strokeStyle='#ffefaf'; c.lineWidth=1.7; c.lineJoin='round'; c.stroke();
    this.disc(c,x-2,y-2,r*.18,'#fffaca');
  }

  rail(p, active, perfectWidth, tick) {
    const c=this.c, w=p.w/2;
    const color = p.boost ? '#ffbd43' : p.fragile ? '#ff8dc4' : p.amplitude ? '#adabff' : '#4ce5ee';
    const age=!this.reduced && this.hit?.y===p.y ? this.hit.age : 30;
    c.save();
    c.translate(p.x+w,p.y);
    if (p.star) this.star(0,-36+Math.sin(.06*tick)*3,12);
    if (age<10) c.translate(0,Math.sin(Math.PI*age/10)*5);
    c.globalAlpha=active?1:.61;
    c.shadowColor=color; c.shadowBlur=active?13:5;
    this.shape(c,color,-w,0,w,0,w-3,6,w-14,14,-w+14,14,-w+3,6);
    c.shadowBlur=0;
    this.shape(c,'#0d1738',-w+2,3,w-2,3,w-15,13,-w+15,13);
    this.shape(c,'#33456a',-w+8,5,w-8,5,w-16,9,-w+16,9);
    this.box(c,-w,-1,2*w,3,1,'#dfffff');
    if (active) {
      const half=w*perfectWidth;
      c.shadowColor='#64ffdf'; c.shadowBlur=10;
      this.box(c,-half,-4,half*2,7,3,'#56ffdf');
      this.box(c,-half+2,-4,half*2-4,3,1,'white');
      c.shadowBlur=0;
    }
    for (const side of [-1,1]) {
      c.save(); c.scale(side,1);
      if (p.boost) {
        this.shape(c,color,w-23,-4,w-17,-11,w-11,-4,w-11,0,w-17,-6,w-23,0);
      } else if (p.fragile) {
        this.shape(c,'#10132d',w-14,-2,w-9,-2,w-17,6,w-13,7,w-22,15,w-18,8,w-22,7);
      } else if (p.amplitude) {
        this.shape(c,color,w+6,-4,w+13,2,w+6,8);
      }
      c.restore();
    }
    c.restore();
  }

  // A tiny ceramic flight suit. The scarf, feet and ears move with the jump.
  pilot(x,y,vx,vy,t,scale,face) {
    const c=this.c;
    c.save();
    c.translate(x,y);
    c.scale(scale*face,scale);
    const age = this.hit?.age ?? 30;
    if (age<7 && !this.reduced) c.scale(1+.17*(1-age/7),.71+.29*age/7);
    c.rotate(vx*face*.024);
    const lean=Math.sin(t*.23)*3 + vy*.64;
    this.shape(c,'#e74c34',-5,-19,-27,-22+lean*.6,-43,-17+lean,-34,-25+lean,-37,-29+lean,-22,-27+lean*.55,-6,-24);
    this.shape(c,'#ffac4d',-5,-24,-23,-27+lean*.55,-37,-29+lean,-23,-30+lean*.55,-5,-26);
    this.box(c,-16,-22,9,16,4,'#344779');
    this.box(c,-15,-20,5,11,2,'#9ecfe9');
    const step=Math.min(4,Math.abs(vy)*.37);
    for (const side of [-1,1]) {
      const foot=side*6;
      const lift=side===1 ? step : 0;
      this.box(c,foot-4,-11-lift,8,10,3,'#233658');
      this.box(c,foot-4,-6-lift,10,6,2,'#d3f5ff');
      this.box(c,foot-3,-2-lift,9,2,1,'#4afffc');
    }
    this.box(c,-11,-24,22,17,7,'#6993c4');
    this.box(c,-8,-24,19,15,6,'#edfaff');
    this.box(c,0,-19,7,6,1,'#233450');
    this.box(c,1,-18,5,2,1,'#68fff6');
    this.box(c,-13,-26,26,5,2,'#ff7433');
    this.box(c,-16,-20+step,8,10,4,'#c4e7ff');
    this.box(c,10,-21-step,7,10,3,'#deffff');
    for (const side of [-1,1]) {
      this.shape(c,'#d5f3ff',side*15,-36,side*15,-52+step*.44,side*3,-42);
      this.shape(c,'#fa7451',side*13,-40,side*13,-48+step*.44,side*8,-42);
    }
    this.box(c,-18,-45,36,21,10,'#91bdde');
    this.box(c,-16,-46,34,20,10,'#f3feff');
    this.box(c,-11,-42,30,15,7,'#070f27');
    this.box(c,-9,-41,23,3,2,'#294467');
    c.shadowBlur=6; c.shadowColor='#00ffff';
    for (const offset of [-2,10]) this.box(c,offset,-38,3.6,7,2,'#74fffb');
    c.shadowBlur=0;
    this.disc(c,-15,-34,5,'#425684');
    this.disc(c,-15,-34,3,'#76fffb');
    c.restore();
  }

  drawImpact(left, width, reduced) {
    const h=this.hit, c=this.c;
    if (!h || h.age>=32) return;
    c.save();
    const t=h.age/20;
    if (t<1) {
      c.globalAlpha=1-t;
      this.glow(c,h.x,h.y,75+Math.min(15,h.chain)*2,h.color+'99');
      c.strokeStyle=h.color;
      c.lineWidth=5*(1-t);
      c.beginPath(); c.ellipse(h.x,h.y,24+109*t,5+22*t,0,0,2*Math.PI); c.stroke();
      if (!reduced) {
        c.globalAlpha=(1-t)**3;
        this.shape(c,'#ffffff',h.x-142,h.y,h.x-6,h.y-6,h.x,h.y-51,h.x+6,h.y-6,h.x+142,h.y,h.x+4,h.y+6,h.x,h.y+25,h.x-4,h.y+6);
      }
    }
    if (!reduced) for (const f of this.fragments) {
      c.globalAlpha=Math.min(1,f.life/9);
      if (f.shard) {
        this.shape(c,f.color,f.x,f.y,f.x+8,f.y+4,f.x+6,f.y+12);
      } else {
        c.strokeStyle=f.color; c.lineWidth=2;
        c.beginPath(); c.moveTo(f.x,f.y); c.lineTo(f.x-f.vx*1.9,f.y-f.vy*1.9); c.stroke();
      }
    }
    if (h.label) {
      const side = h.x-left < width/2 ? 1 : -1;
      const offset = Math.min(155,width*.29);
      c.translate(h.x+side*offset, h.y-20-Math.min(13,h.age));
      const pop = reduced?1:1+.22*Math.sin(Math.min(1,(h.age+1)/10)*Math.PI);
      c.scale(pop,pop);
      c.globalAlpha=Math.min(1,(32-h.age)/10);
      c.textAlign='center'; c.lineJoin='round'; c.lineWidth=6; c.strokeStyle='#080f2c';
      const text = (label, size, y, color) => {
        c.font='italic 950 '+size+'px system-ui';
        c.strokeText(label,0,y);
        c.fillStyle=color; c.fillText(label,0,y);
      };
      if (h.chain>1) text(h.chain+' COMBO', width<600?26:32,0,'#ffffff');
      text(h.label + (h.points?'  +'+h.points:''),h.chain>1?17:21,22,h.color);
    }
    c.restore();
  }

  drawSurge(y, t, danger) {
    const c=this.c, w=this.width;
    const g=c.createLinearGradient(0,y-55-danger*60,0,y+80);
    g.addColorStop(0,'#ff205500'); g.addColorStop(.6,'#ff22553f'); g.addColorStop(1,'#4b092a');
    c.fillStyle=g; c.fillRect(0,y-55-danger*60,w,this.height-y+120);
    const core=c.createLinearGradient(0,y,0,y+120);
    core.addColorStop(0,'#ff4268'); core.addColorStop(.17,'#a11145'); core.addColorStop(1,'#1d0621');
    c.fillStyle=core;
    c.beginPath(); c.moveTo(-12,this.height+10);
    for(let x=-12;x<=w+12;x+=6) c.lineTo(x,y+3*Math.sin(x*.049+t*.12)+2*Math.sin(x*.17-t*.26));
    c.lineTo(w+12,this.height+10); c.fill();
    c.strokeStyle='#ffb5a5'; c.lineWidth=2.5;
    c.shadowColor='#ff0033'; c.shadowBlur=14; c.stroke();
    c.shadowBlur=0;
    for(let i=0;i<56;i++) {
      const phase=(i*91+t*1.4)%62;
      c.globalAlpha=1-phase/62;
      c.fillStyle='#ff8974';
      c.fillRect((i*179+Math.sin(t*.07+i)*7)%w,y-phase,2,5);
    }
    c.globalAlpha=1;
  }

  draw({state,player,platforms,cameraX,cameraY,surge,run,tick,now,hard,perfectWidth,reduced}) {
    const c=this.c, w=this.width, h=this.height;
    this.reduced = reduced;
    const menu=state==='ready', t=reduced?0:menu ? now*.06 : tick;
    c.fillStyle='#04081a'; c.fillRect(0,0,w,h);
    const bgX=menu ? w*.74-829 : w*.72-829-cameraX*.14;
    const dx=Math.min(0,Math.max(w-1152,bgX));
    const dy=this.top + Math.min(110,-cameraY*.028);
    c.drawImage(this.sky,dx,dy-600,Math.max(1152,w),1200);
    if (!menu) {
      c.fillStyle='#050b2559';
      c.fillRect(0,0,w,h);
    }
    for (const s of this.dust) {
      const y=(s.y*h-cameraY*s.size*.22+t*.055*s.size)%h;
      c.globalAlpha=.4+.23*Math.sin(s.x*100+t*.05);
      c.fillStyle='#ceefff'; c.fillRect(s.x*w,y,s.size,run.fever?s.size*7:s.size);
    }
    c.globalAlpha=1;
    if (menu) {
      if (this.canvas.clientWidth <= 500) return;
      const x=w*.74,y=this.top+396;
      this.glow(c,x,y,138,hard?'#ff3a7244':'#55eedd4a');
      this.rail({x:x-82,w:164,y,boost:hard},true,perfectWidth,t);
      this.pilot(x,y-13-Math.sin(t*.05)*7,0,-4,t,1.85,1);
      return;
    }
    const age=this.hit?.age??100;
    const shake=reduced ? 0 : Math.max(0,1-age/8) * (this.hit?.perfect?5:2.5);
    c.save();
    c.translate(-cameraX+Math.sin(age*3.5)*shake, this.top-cameraY+Math.cos(age*2.7)*shake);
    for (const p of platforms) {
      if (!p.broken && p.y<surge && p.y>cameraY-this.top-30 && p.y<cameraY+590)
        this.rail(p,p.level>run.highest,perfectWidth,t);
    }
    const x=player.x+player.w/2, y=player.y+player.h;
    if (!reduced) {
      for (let i=this.ribbon.length-1;i>0;i--) {
        const r=this.ribbon[i], next=this.ribbon[i-1];
        c.globalAlpha=(1-i/16)*.68;
        c.strokeStyle=run.fever?'#ffc238':'#40deff';
        c.lineWidth=(1-i/16)*(run.fever?15:8);
        c.beginPath(); c.moveTo(r.x,r.y); c.lineTo(next.x,next.y); c.stroke();
      }
      c.globalAlpha=1;
    }
    if (run.fever) this.glow(c,x,y-22,88,'#ff973bb0');
    this.drawImpact(cameraX,w,reduced);
    this.pilot(x,y,player.vx,player.vy,t,1,player.face<0?-1:1);
    for (const f of this.pickups) {
      const v=f.age/28;
      if (v<.4 && !reduced) this.star(f.x+(x-f.x)*v*2.5,f.y+(y-20-f.y)*v*2.5,10-v*21);
      c.globalAlpha=Math.min(1,(1-v)*3);
      c.font='bold 17px system-ui'; c.fillStyle='#ffdf72';
      c.fillText('+'+f.bonus,f.x+22,f.y-14-v*25);
    }
    c.restore();
    const danger=Math.max(0,1-(surge-y)/155);
    this.drawSurge(this.top+surge-cameraY,t,danger);
  }
}
