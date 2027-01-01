import * as T from './three.module.min.js';

let grain;
function engraving(){
  if(grain)return grain;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  let seed=183;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  c.fillStyle='#f8eedd';c.fillRect(0,0,512,512);
  for(let i=0;i<9400;i++){
    c.fillStyle=i%3?'#00000044':'#fffee2e6';c.fillRect(rand()*512,rand()*512,2,2);
  }
  for(let i=0;i<760;i++){
    const x=rand()*512,y=rand()*512,s=i%3?1:-1;
    const l=3+rand()*17;
    c.strokeStyle=i%4?'#190e126e':'#fff8ec';c.lineWidth=.72+rand()*1.3;
    c.beginPath();
    for(let j=0;j<4;j++){
      c.moveTo(x+j*4,y);c.quadraticCurveTo(x+j*4+l*.38,y+l*s*.54,x+j*4+l,y+l*s);
    }
    c.stroke();
  }
  grain=new T.CanvasTexture(canvas);grain.colorSpace=T.SRGBColorSpace;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  return grain;
}

// The player's seat faces -Z. Once the camera rises, Raven's right cheek
// rests on the cloth, with his hat tipped back and his hands open.
export function createRaven(){
  const root=new T.Group();
  root.name='Raven';
  const V=T.Vector3,pi=Math.PI;
  const ink=0x160f13,black=0x20191c,coat=0x332b2e,feather=0x29242c;
  const rust=0x914132,leather=0x553a33,brass=0xc3854e;
  const pos=[],colors=[],idx=[],uv=[],pigment=new T.Color();
  const position=new V(),rotation=new T.Euler(),unit=new V();
  const ball=new T.SphereGeometry(1,16,10),stud=new T.SphereGeometry(1,8,5);
  const material=new T.MeshPhongMaterial({map:engraving(),vertexColors:true,side:T.DoubleSide,specular:0x261a17,shininess:16});
  let pose,onFelt=true;
  function finish(name){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(idx);geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material);mesh.name='Raven · '+name;
    root.add(mesh);
    pos.length=colors.length=uv.length=idx.length=0;
    pose=null;onFelt=false;
  }
  function vertex(v,c,gain=1){
    if(pose)v.applyMatrix4(pose);
    pos.push(v.x,onFelt?Math.max(.002,v.y):v.y,v.z);
    const contact=onFelt ? .6+.4*T.MathUtils.clamp(v.y/.105,0,1) : .72+.28*T.MathUtils.smoothstep(v.y,-1,.15);
    pigment.setHex(c).multiplyScalar(gain*contact);
    colors.push(pigment.r*1.56,pigment.g*1.56,pigment.b*1.7);
    uv.push(v.x*.67+v.z*.28,v.y*.5-v.z*.61);
  }
  function mass(c,x,y,z,w,h,d,a=0,b=0,t=0){
    const base=pos.length/3;
    const shape=Math.max(w,h,d)<.055?stud:ball,p=shape.attributes.position;
    position.set(x,y,z);rotation.set(t,b,a,'ZYX');
    for(let i=0;i<p.count;i++){
      unit.set(p.getX(i)*w,p.getY(i)*h,p.getZ(i)*d).applyEuler(rotation).add(position);
      vertex(unit,c,1+.052*Math.cos(i*27));
    }
    for(const i of shape.index.array)idx.push(base+i);
  }
  // Join successive sections into a single, tapered surface. Running
  // stitches, coat folds and quills are all carved in the same mesh.
  function strip(c,sections,n,sample){
    const base=pos.length/3;
    for(let i=0;i<sections;i++)for(let j=0;j<n;j++){
      const a=2*pi*j/n;
      sample(i,Math.cos(a),Math.sin(a),j);
      vertex(unit,c,.95+.07*Math.sin(j*9+i));
      if(i){
        const k=base+(i-1)*n,l=k+j,r=k+(j+1)%n;
        idx.push(l,r,l+n,r,r+n,l+n);
      }
    }
  }
  function cord(c,path,n=8){
    const curve=path.map(p=>new V(...p));
    const dx=new V(),dy=new V(0,0,1),axis=new V();
    strip(c,path.length,n,(i,a,b,j)=>{
      if(!j){
        axis.subVectors(curve[Math.min(i+1,path.length-1)],curve[Math.max(0,i-1)]).normalize();
        if(Math.abs(axis.dot(dy))>.96)dy.set(0,1,0);
        dx.crossVectors(dy,axis).normalize();dy.crossVectors(axis,dx).normalize();
      }
      const [, , ,w,d=w]=path[i];
      unit.copy(curve[i]).addScaledVector(dx,w*a).addScaledVector(dy,d*b);
    });
    const last=pos.length/3-n;
    for(let j=1;j<n-1;j++)idx.push(last,last+j,last+j+1);
  }
  function hat(c,rows){
    strip(c,rows.length,36,(i,a,b)=>{
      const [x,y,z,w,d,k]=rows[i];
      const crease=(.15*a-.042*b+.058*Math.sin(6*b+2*a))*k;
      unit.set(x+w*a,y+crease,z-d*b);
    });
  }
  mass(coat,0,.121,.56,.636,.214,.315);
  for(const s of [-1,1]){
    const x=s*.986,off=s<0?-.142:-.085;
    mass(coat,s*.554,.202,.602,.463,.233,.327,0,s*.12);
    cord(coat,[[s*.51,.242,.652,.256],[s*.758,.218,.611,.271],[s*.883,.208,.561,.256],
      [s*.976,.185,.456,.241],[x,.17,.322,.22],[x,.155,.255,.21],[x,.121,.164+off,.151],[x,.103,.025+off,.127]],18);
    // The sleeve bunches where the elbow meets the desk, then pulls
    // into a narrow leather cuff. Give each fold a shaded underside.
    for(let i=0;i<4;i++){
      const z=.52-.093*i,y=.461-.036*i;
      const pleat=[[x-s*.149,y-.038,z+.069,.006],[x-s*.066,y-.004,z+.042,.021],
        [x+s*.009,y+.004,z,.027],[x+s*.108,y-.039,z-.016,.017],
        [x+s*.166,y-.105,z+.023,.004]];
      cord(0x473a38,pleat,8);
      cord(0x21191e,pleat.map(([x,y,z,r])=>[x,y-.007,z-.021,r*.48]),6);
    }
    const shoulder=[[s*.686,.422,.639,.004],[s*.765,.42,.713,.016],[s*.832,.382,.771,.018],
      [s*.922,.32,.783,.021],[x+.094*s,.27,.684,.013],[x+s*.198,.208,.528,.003]];
    cord(black,shoulder);
    cord(0x685044,shoulder.map(([x,y,z,r])=>[x+s*.013,y+.006,z+.014,r*.41]),6);
    cord(leather,[[x,.119,.139+off,.142],[x,.115,.018+off,.136]],14);
    for(const z of [.129,.045])cord(0x95664a,[[x,.122,z+off+.008,.145],[x,.117,z+off-.008,.144]],14);
    mass(brass,x,.254,.092+off,.038,.019,.034);
    mass(0x604034,x,.076,-.061+off,.126,.087,.162,0,s*.21);
    for(let i=0;i<4;i++){
      const p=x+s*(i-1.45)*.057,q=p+s*(i-1)*.038;
      const z=-.421+off+.029*Math.abs(i-1)+.013*i;
      cord(0x715044,[[p,.072,-.118+off,.044],[p,.089,-.191+off,.036],[q,.064,z+.083,.033],[q+s*.018,.035,z+.031,.027],[q+s*.024,.02,z,.005]]);
      cord(0xb18565,[[x+(p-x)*.61,.154,-.024+off,.003],[p,.157,-.095+off,.006],[p,.125,-.17+off,.004],[q,.094,z+.096,.002]],5);
      cord(ink,[[p-.02,.124,-.178+off,.003],[p,.126,-.177+off,.007],[p+.023,.116,-.172+off,.002]],5);
    }
    cord(leather,[[x,.082,0,.059],[x-s*.121,.075,-.047+off,.052],[x-s*.17,.057,-.132+off,.042],[x-s*.178,.031,-.171+off,.016]]);
    cord(0x584639,[[s*.12,.288,.72,.004],[s*.39,.324,.45,.095],[s*.63,.328,.272,.026],[s*.64,.21,.572,.002]]);
    cord(brass,[[s*.18,.304,.722,.007],[s*.43,.371,.506,.008],[s*.625,.342,.276,.004]]);
  }
  // A crumpled neckerchief and its loose ends.
  mass(0x6b1b12,-.124,.239,.328,.421,.173,.241);
  for(let j=0;j<3;j++)cord(j===1?0x701410:0xb32a1e,[
    [.294,.187+j*.048,.214,.058],[.153,.166+j*.056,.435,.071],[-.089,.252+j*.062,.546,.063],
    [-.383,.267+j*.059,.432,.074],[-.457,.321,.34,.026]
  ],12);
  mass(0xbc3020,-.429,.379,.427,.139,.117,.128,.3);
  for(const s of [-1,1]){
    cord(s>0?0x962214:0xbb321b,[[-.443,.442,.462,.071],[-.627,.491,.432+s*.069,.102,.058],[-.78,.377,.291+s*.107,.062,.037],[-.82,.249,.157+s*.102,.004]]);
  }
  mass(feather,.036,.348,.015,.366,.356,.345);
  for(let j=0;j<12;j++){
    const t=j/11,x=-.206+t*.533,y=.502-.057*Math.sin(t*pi);
    const z=.219+.128*Math.sin(t*pi);
    const end=x-.253-.041*Math.cos(j*15);
    cord(j%2?0x373039:0x201c26,[[x,y,z,.059],[x-.07,y-.067,z+.035,.052],[x-.165,y-.116,z-.019,.029],[end,y-.167,z-.028,.002]]);
    cord(j%3?0x63505a:ink,[[x,y,z+.05,.002],[x-.068,y-.057,z+.087,.008],[x-.16,y-.109,z+.011,.006],[end,y-.17,z-.028,.001]],5);
  }
  for(let i=0;i<7;i++){
    const d=i*.026;
    cord(i%2?0x211d22:0x483940,[[.167,.556-d*.21,.232+d*.29,.026],[-.015,.567-d*.55,.291+d*.8,.033],
      [-.164,.55-d*.58,.311+d*.65,.023],[-.37,.522-d,.26+d*.48,.002]],7);
  }
  // Ivory hook, jaw seam and nostril.
  cord(0x955f38,[[.245,.282,.056,.146,.137],[.41,.247,.019,.097,.107],[.543,.166,.017,.051,.081],[.642,.047,.027,.008]],14);
  cord(ink,[[.251,.321,.06,.148,.14],[.43,.273,.043,.112,.12],[.572,.181,.033,.06,.083],[.669,.024,.024,.006]],14);
  cord(0xe9bc7c,[[.214,.353,.05,.144,.142],[.341,.36,.043,.144,.138],[.475,.31,.041,.113,.112],[.592,.204,.033,.066,.076],[.666,.09,.026,.034],[.679,.01,.023,.003]],16);
  cord(0xffe0a6,[[.313,.475,.079,.01],[.466,.414,.06,.016],[.593,.265,.057,.007],[.666,.114,.044,.002]]);
  cord(ink,[[.324,.287,.19,.011],[.458,.24,.146,.017],[.567,.166,.11,.011],[.668,.062,.05,.003]]);
  cord(0xffda91,[[.326,.279,.192,.007],[.451,.226,.143,.007],[.57,.15,.105,.003]]);
  cord(0x9c692d,[[.381,.449,.103,.003],[.49,.343,.151,.006],[.583,.213,.113,.004],[.652,.117,.068,.002]]);
  mass(ink,.411,.401,.146,.054,.015,.017,-.67);
  // Closed lid tucked under the brow.
  pose=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.88,.34,-.24,'YXZ')).setPosition(.216,.537,.191);
  mass(ink,0,0,0,.16,.115,.086);
  mass(0xb48c64,0,.004,.011,.14,.095,.087);
  cord(ink,[[-.15,.041,.048,.003],[-.105,-.007,.078,.014],[-.03,-.035,.105,.019],[.042,-.036,.098,.018],[.116,-.009,.073,.015],[.164,.034,.05,.002]]);
  cord(0x24191b,[[-.185,.063,.024,.004],[-.091,.09,.056,.037],[.03,.084,.056,.039],[.159,.036,.036,.004]]);
  cord(0x543f36,[[-.179,.113,.021,.002],[-.082,.099,.088,.008],[.114,.076,.064,.002]]);
  // The brim curls up on one side, then caves toward the felt.
  pose=new T.Matrix4().makeScale(.918,.978,.813).setPosition(-.058,.031,-.102);
  hat(ink,[[-.169,.535,-.141,.027,.02,0],[-.173,.527,-.18,.443,.295,.55],[-.203,.53,-.195,.685,.443,1.14]]);
  hat(0x382c29,[[-.203,.53,-.195,.685,.443,1.14],[-.203,.55,-.195,.684,.443,1.14],[-.173,.563,-.18,.443,.295,.55],[-.169,.574,-.141,.025,.015,0]]);
  hat(0x916243,[[-.203,.534,-.195,.689,.446,1.14],[-.203,.544,-.195,.689,.446,1.14]]);
  for(let i=18;i<36;i++){
    const path=[];
    for(const k of [0,.41,.78]){
      const angle=(i+k)*pi/18,a=Math.cos(angle),b=Math.sin(angle);
      path.push([-.203+.669*a,.56+(.15*a-.042*b+.058*Math.sin(6*b+2*a))*1.1,-.195-.438*b,k===.41?.006:.004]);
    }
    cord(i%3?0xa5784c:0x5c412f,path,5);
  }
  hat(0x2d2425,[[-.176,.483,-.147,.329,.242,.48],[-.214,.663,-.193,.272,.213,.58],[-.266,.842,-.24,.235,.179,.432],[-.304,.936,-.282,.191,.126,.364],[-.457,.901,-.32,.144,.103,.28],[-.574,.798,-.353,.085,.071,.18],[-.675,.771,-.385,.001,.001,.04]]);
  for(let i=0;i<6;i++){
    const j=.018*i;
    cord(i%2?0x614434:ink,[[-.372+j,.635,.017,.004],[-.366+j,.78,-.024,.013],[-.401+j,.891,-.132,.011],[-.465+j,.917,-.219,.004]]);
  }
  hat(leather,[[-.177,.566,-.156,.346,.256,.55],[-.207,.671,-.19,.29,.231,.556]]);
  for(const t of [0,1])hat(0x956445,[0,.011].map(d=>[-.177-.03*t,.567+.101*t+d,-.156-.034*t,.351-.055*t,.26-.025*t,.555]));
  mass(brass,-.118,.679,.055,.071,.054,.019,.28);
  mass(ink,-.116,.682,.069,.046,.033,.014,.28);
  mass(0xe0a657,-.117,.682,.085,.016,.025,.009,.34);
  finish('At rest');

  // Sections along the spine, from the shoulder blades over the raised
  // rail to the seat. The local vertical rotates into +Z around the bend.
  function makeCoat(){
    const rows=[
      [.355,.156,.306,.105,0],[.466,.177,.513,.16,0],
      [.588,.19,.712,.179,0],[.716,.211,.807,.202,0],
      [.84,.228,.802,.212,0],[.955,.269,.765,.198,0],
      [1.06,.311,.739,.184,0],[1.16,.323,.716,.181,0],
      [1.26,.339,.682,.192,.025],[1.366,.337,.644,.204,.126],
      [1.469,.319,.616,.22,.317],[1.565,.274,.592,.242,.594],
      [1.648,.187,.573,.255,.917],[1.714,.062,.548,.261,1.18],
      [1.762,-.087,.53,.298,1.352],[1.792,-.206,.536,.344,1.47],
      [1.812,-.305,.561,.371,1.55],[1.838,-.427,.58,.404,1.62],
      [1.862,-.581,.607,.401,1.631],[1.885,-.718,.609,.368,1.65],
      [1.892,-.86,.561,.351,1.66],[1.883,-.932,.443,.258,1.66]
    ];
    function shape(i,x,h,d=0){
      const [z,y,w,r,a]=rows[i],u=Math.sin(i*.35),n=Math.max(0,h);
      const m=.013*Math.sin(12*x+u)+.009*Math.cos(25*x+2*u)+.004*Math.sin(37*x+1.6*i)
        +.014*Math.sin(25*Math.abs(x)+1.53*u+i*.21)*Math.sin(i*.33);
      // Let the inside of the coat crease against the rail while the
      // shoulders and the lining keep the outside of the bend round.
      const swell=.153*T.MathUtils.smoothstep(i,1,7)*(1-T.MathUtils.smoothstep(i,12,17));
      const rise=h*r+n*(m+swell)+d;
      return [x*w+.021*u,y+rise*Math.cos(a),z+rise*Math.sin(a)];
    }
    strip(coat,rows.length,64,(i,x,h)=>unit.set(...shape(i,x,h)));
    const back=(i,x,d)=>shape(i,x,Math.sqrt(1-x*x),d);
    const line=(c,start,end,along,w,d=.002)=>{
      const path=[];
      for(let i=start;i<=end;i++)
        path.push([...back(i,along(i),d),i===start||i===end?w*.27:w]);
      cord(c,path,5);
    };
    line(black,2,20,()=>0,.008);
    line(0x654f42,3,16,()=>.022,.005,.009);
    for(const s of [-1,1]){
      const side=i=>s*(.61+.09*Math.cos(i*.43));
      line(black,5,20,side,.011);
      line(0x695449,5,16,i=>side(i)+.027*s,.004,.006);
      for(let j=0;j<3;j++){
        const fold=i=>s*(.215+.259*j+.096*Math.cos(.42*i+j*.38)+.042*Math.sin(.68*i+j));
        line(0x241e22,5+j%2,10+j%2,fold,.007,.001);
        line(0x463b3b,6,11+j%2,i=>fold(i)+.033*s,.008,.002);
        line(black,13,19,i=>s*(.13+j*.28+.073*Math.cos(i*.85+j)),.012,.003);
      }
      // A scalloped Western yoke follows the curved shoulder blades.
      const yoke=[back(3,.936*s,.003),back(4,.82*s,.009),back(5,.62*s,.012),back(5,.46*s,.008),
        back(4,.29*s,.011),back(5,.123*s,.012),back(6,0,.008)];
      const path=new T.CatmullRomCurve3(yoke.map(p=>new V(...p))).getPoints(24);
      cord(0x37282a,path.map((p,i)=>[...p,i===0?.004:.022]),8);
      cord(0x99734e,path.map(({x,y,z},i)=>[x,y+.018,z+.013,i===0?.003:.006]),6);
      for(let i=0;i<24;i+=2){
        const a=path[i],b=path[i+1];
        cord(0xbe9266,[[a.x,a.y+.026,a.z,.003],[b.x,b.y+.026,b.z,.003]],4);
      }
      const dart=[back(3,.563*s,.015),back(4,.4*s,.013),back(4,.28*s,.019),back(4,.216*s,.013)];
      cord(0x564137,dart.map((p,j)=>[...p,j===1?.019:.002]),6);
      for(let j=0;j<2;j++){
        const from=13+j;
        const knee=[back(from,s*.88,.004),back(from+1,s*.65,.005),
          back(from+1,s*.39,.011),back(from+1,s*.21,.002)];
        cord(0x493b39,knee.map((p,k)=>[...p,k===1?.031:.009,.014]),6);
      }
      const leatherTab=[back(16,s*.93,.004),back(16,s*.78,.021),back(16,s*.554,.024),back(16,s*.32,.019),back(16,s*.19,.021)];
      cord(leather,leatherTab.map((p,j)=>[...p,j===4?.032:.053,.022]),10);
      const [bx,by,bz]=back(16,s*.313,.047);
      mass(0x976235,bx,by,bz,.035,.036,.017);
      mass(brass,bx,by+.008,bz+.012,.021,.022,.009);
      // The long split skirts hang to either side of the chair.
      const hem=[
        [.328,-.387,1.98,.186,.064],[.419,-.528,2.021,.159,.11],
        [.482,-.67,1.978,.126,.203],[.573,-.829,1.907,.127,.279],
        [.651,-.939,1.86,.126,.319],[.74,-1.001,1.883,.084,.313],
        [.814,-1.137,1.911,.061,.278],[.848,-1.336,1.932,.047,.211],
        [.817,-1.474,2.009,.032,.113],[.821,-1.553,2.053,.008,.015]
      ];
      strip(0x2b2329,hem.length,18,(i,x,h)=>{
        const [a,y,z,w,r]=hem[i];
        unit.set(s*(a+.018*Math.sin(9*h+i)),y,z+r*h);unit.x+=x*w;
      });
      for(const j of [-1,1])cord(j===1?0x665043:ink,hem.map(([x,y,z,w,r],i)=>[s*(x+.79*w),y,z+.64*r*j,i===9?.001:.009]),5);
    }
    const [x,y,z]=back(6,0,.021);
    mass(black,x,y,z,.051,.018,.05);
    mass(brass,x,y+.01,z,.036,.019,.036);
    mass(0x6a3b27,x,y+.024,z,.021,.007,.02);
    finish('Frock coat');
  }

  function makeLegs(){
    const wool=0x2b2a33,hide=0x402721;
    for(const s of [-1,1]){
      const knee=s*.421,z=s<0?.755:.803;
      mass(wool,.273*s,-.769,1.728,.334,.241,.431);
      mass(wool,.339*s,-.775,1.374,.263,.239,.447);
      cord(wool,[[knee,-.752,z-.176,.077],[knee,-.751,z-.1,.182],
        [knee,-.748,z+.082,.224],[.37*s,-.747,1.213,.244],
        [.302*s,-.749,1.53,.271,.235],[.258*s,-.749,1.914,.281,.231]],16);
      const ankle=s*(s<0?.49:.435),foot=s<0?1.035:.796;
      cord(wool,[[knee,-.726,z,.174],[knee,-.892,z+.02,.191],
        [ankle,-1.209,foot,.165],[ankle,-1.485,foot,.156]],16);
      for(let i=0;i<4;i++){
        const y=-.732-.126*i;
        const f=z+(foot-z)*i*.276;
        cord(i%2?0x48404a:0x17151c,[[knee-.143,y+.049,f-.098,.002],
          [knee-.061,y,f-.165,.016],[knee+.08,y-.031,f-.14,.009],[knee+.137,y-.082,f-.048,.002]],6);
      }
      cord(0x594947,[[knee+.17*s,-.776,z,.006],[s*.636,-.772,1,.009],[s*.565,-.735,1.509,.008],
        [s*.519,-.777,1.804,.003]],5);
      // Turned boot tops, folded ankles, stacked heels and pointed toes.
      pose=new T.Matrix4().makeRotationY(-s*.23).setPosition(ankle,0,foot);
      const shaft=[[-1.337,.197],[-1.397,.211],[-1.47,.215],[-1.477,.196],[-1.63,.198],
        [-1.83,.186],[-1.976,.147],[-2.036,.165],[-2.103,.137],[-2.19,.158],[-2.288,.134],[-2.451,.158]];
      strip(hide,shaft.length,18,(i,x,h)=>{
        const [y,r]=shaft[i];
        unit.set(x*r,y+(i<4?.057*Math.abs(h):0),h*r*1.055);
      });
      for(const side of [-1,1]){
        cord(0x965738,[[side*.204,-1.346,0,.009],[side*.204,-1.624,0,.013],[side*.173,-1.865,0,.009],
          [side*.145,-2.027,0,.008],[side*.151,-2.204,0,.004]],5);
        mass(0xba834a,side*.166,-2.202,0,.021,.037,.04);
      }
      for(const [y,r] of [[-1.384,.215],[-2.216,.167]]){
        strip(y<-2?black:0x905133,2,20,(i,x,h)=>unit.set(x*r,y+i*.041+(y<-2?0:.057*Math.abs(h)),h*r*1.055));
      }
      mass(hide,0,-2.399,-.108,.177,.171,.309,0,0,-.187);
      mass(0x482a21,0,-2.472,-.361,.184,.091,.257);
      mass(0x603526,0,-2.538,-.202,.192,.042,.431);
      mass(ink,0,-2.565,-.202,.198,.043,.434);
      mass(black,0,-2.606,.069,.154,.05,.154);
      mass(0x24161a,0,-2.599,-.426,.177,.057,.194);
      pose=null;
    }
    finish('Riding boots and trousers');
  }

  function makeChair(){
    const oak=0x60351e,edge=0x995937,dark=0x3a1d15;
    function rung(c,x,z,profile){
      strip(c,profile.length,12,(i,a,h)=>{
        const [y,r,d=0]=profile[i];
        unit.set(x+r*a,y,z-r*h+d);
      });
    }
    const legs=[[-2.657,.049],[-2.607,.067],[-2.538,.071],[-2.52,.052],
      [-2.371,.043],[-2.18,.051],[-2.068,.079],[-2.032,.079],[-2.013,.062],
      [-1.976,.082],[-1.927,.081],[-1.87,.062],[-1.469,.049],[-1.418,.083],
      [-1.341,.085],[-1.304,.066],[-1.114,.089]];
    const post=[[-1.155,.077],[-.814,.076,.02],[-.768,.095,.026],[-.686,.095,.035],
      [-.619,.068,.04],[-.374,.064,.068],[-.228,.087,.081],[-.182,.069,.092],
      [-.071,.087,.095],[.015,.077,.093],[.043,.045,.092],[.052,.001,.092]];
    for(const s of [-1,1]){
      for(const z of [1.325,2.423])rung(oak,.625*s,z,legs);
      rung(oak,.625*s,2.423,post);
      for(const x of [.116,.344])rung(0x7c4225,x*s,2.423,[
        [-1.136,.037],[-.771,.032,.026],[-.738,.05,.03],[-.676,.045,.04],
        [-.644,.036,.044],[-.394,.025,.072],[-.343,.041,.077],[-.237,.035,.087],[-.097,.048,.091]
      ]);
      cord(oak,[[s*.625,-1.961,1.324,.048],[s*.625,-1.96,2.427,.048]],12);
      cord(oak,[[-.625,-1.983,1.878+s*.547,.052],[.625,-1.983,1.878+s*.547,.052]],12);
      mass(brass,s*.625,-.112,2.596,.03,.031,.018);
    }
    // Cushioned seat, exposed welt and a low, bowed crest rail.
    const seat=[[-1.211,0,dark],[-1.211,.899,dark],[-1.184,.983,oak],[-1.161,1,oak],
      [-1.099,1,edge],[-1.062,.98,edge],[-1.043,.951,oak],[-1.03,.01,oak]];
    for(let k=0;k<seat.length-1;k++)strip(seat[k][2],2,32,(i,a,h)=>{
      const [y,r]=seat[i+k],f=t=>Math.sign(t)*Math.abs(t)**.49;
      unit.set(.774*r*f(a),y,1.869-.723*r*f(h));
    });
    mass(0x54241d,0,-1.046,1.819,.767,.144,.754);
    for(let j=0;j<28;j++){
      const a=(j+.5)*pi/14;
      const x=Math.cos(a),z=Math.sin(a);
      mass(j%2?0x9b5b32:0x6e3920,.767*Math.sign(x)*Math.sqrt(Math.abs(x)),-1.124,
        1.869+.716*Math.sign(z)*Math.sqrt(Math.abs(z)),.016,.016,.016);
    }
    const crest=[],inlay=[];
    for(let j=-8;j<=8;j++){
      const u=j/8,x=u*.625,y=-.066-.061*u*u,z=2.56-.045*u*u;
      crest.push([x,y,z,.087,.061]);
      inlay.push([x,y+.033,z+.06,.007]);
    }
    cord(oak,crest,12);cord(edge,inlay,6);
    finish('Saloon chair');
  }
  makeCoat();
  makeLegs();
  makeChair();
  return root;
}
