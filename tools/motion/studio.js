import * as T from './node_modules/three/build/three.module.js';

// Metres. Y is vertical, Z is forward. Segment lengths stay fixed through each rep.
const v = (x,y,z) => new T.Vector3(x,y,z);
const up=v(0,1,0), right=v(1,0,0), forward=v(0,0,1);
const offset=(p,axis,d)=>p.clone().addScaledVector(axis,d);
const mix=(a,b,t)=>a.clone().lerp(b,t);
const {sin,cos}=Math;
const scene=new T.Scene();
const camera=new T.OrthographicCamera(-1.55,1.55,1.035,-1.035,.01,50);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(864,576);
scene.background=new T.Color(0x16202a);
scene.add(new T.HemisphereLight(0xe5f4ff,0x586580,1.6));
for(const [x,y,z,power,color] of [[4,6,3,2.1,0xfff5ea],[-2,3,-4,3.2,0x96dbff],[-4,2,4,.9,0xffffff]]){
  const light=new T.DirectionalLight(color,power);
  light.position.set(x,y,z); scene.add(light);
}
const grid=new T.GridHelper(7,28,0x304050,0x23313f);
scene.add(grid);
const sphere=new T.SphereGeometry(1,32,20);
const cylinder=new T.CylinderGeometry(1,1,1,32);
let rig=[];
const mat=new Map();
const body=new T.Group();scene.add(body);
const ivory=0xb3c0cd, dark=0x273449, joint=0x65758a, hot=0xf44a31, warm=0xf78d42, lime=0xc1f35a;
function part(geo,c,p,x,y,z,axis=up){
  if(!mat.has(c))mat.set(c,new T.MeshStandardMaterial({color:c,roughness:.6,metalness:.12}));
  const m=new T.Mesh(geo,mat.get(c));m.position.copy(p);m.scale.set(x,y,z);
  m.quaternion.setFromUnitVectors(up,axis.clone().normalize());body.add(m);return m;
}
function ball(c,p,x,y=x,z=x,axis=up){return part(sphere,c,p,x,y,z,axis)}
function rod(c,a,b,r){return part(cylinder,c,mix(a,b,.5),r,a.distanceTo(b),r,b.clone().sub(a))}
function muscle(c,a,b,r,depth=r){return ball(c,mix(a,b,.5),r,a.distanceTo(b)*.56,depth,b.clone().sub(a))}
function bone(a,b){rig.push({a:a.toArray(),b:b.toArray(),length:a.distanceTo(b)});}
function jointAt(a,b,l1,l2,bend){
  const delta=b.clone().sub(a), distance=Math.min(l1+l2-.00001,Math.max(.00001,delta.length()));
  const axis=delta.normalize();
  const x=(l1*l1-l2*l2+distance*distance)/(2*distance);
  const normal=bend.clone().addScaledVector(axis,-bend.dot(axis)).normalize();
  return a.clone().addScaledVector(axis,x).addScaledVector(normal,Math.sqrt(Math.max(0,l1*l1-x*x)));
}
function barbell(p){
  rod(joint,offset(p,right,-.92),offset(p,right,.92),.016);
  for(const sign of [-1,1]){
    rod(dark,offset(p,right,sign*.65),offset(p,right,sign*.73),.19);
    rod(lime,offset(p,right,sign*.688),offset(p,right,sign*.698),.192);
    rod(dark,offset(p,right,sign*.76),offset(p,right,sign*.80),.145);
    rod(joint,offset(p,right,sign*.83),offset(p,right,sign*.86),.035);
  }
}
function box(c,p,size){return part(new T.BoxGeometry(1,1,1),c,p,...size);}
function bench(){
  box(dark,v(0,.49,-.2),[.28,.09,1.1]);
  box(joint,v(0,.42,-.2),[.11,.07,.94]);
  for(const z of [-.63,.23]){
    rod(joint,v(0,.43,z),v(0,.04,z),.027);
    rod(dark,v(-.3,.03,z),v(.3,.03,z),.025);
  }
}
function bell(p,axis){
  rod(joint,offset(p,axis,-.16),offset(p,axis,.16),.018);
  for(const s of [-1,1]){
    const at=t=>offset(p,axis,s*t);
    rod(dark,at(.075),at(.155),.088);rod(lime,at(.127),at(.134),.089);
    rod(joint,at(.155),at(.16),.053);rod(dark,at(.16),at(.165),.03);
  }
}
const torso=new T.LatheGeometry([[.122,0],[.143,.08],[.133,.155],[.15,.247],[.192,.36],[.202,.43],[.17,.49],[.072,.54]].map(([x,y])=>new T.Vector2(x,y)),48);
const ring=new T.Mesh(new T.RingGeometry(.71,.717,96),new T.MeshBasicMaterial({color:0x506a78}));
ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
window.moves=['goblet_squat','bodyweight_squat','db_rdl','db_bicep_curl','lateral_raise','db_shoulder_press','db_bench_press','db_bent_over_row','push_up','plank','barbell_squat','barbell_rdl'];
window.pose=(id,t)=>{
  body.clear();rig=[];
  const squat=id.endsWith('squat'), goblet=id==='goblet_squat', hinge=id.endsWith('rdl'), curl=id==='db_bicep_curl', lateral=id==='lateral_raise', press=id==='db_shoulder_press';
  const bbSquat=id==='barbell_squat', bbRdl=id==='barbell_rdl', row=id==='db_bent_over_row', lying=id==='db_bench_press', push=id==='push_up', plank=id==='plank';
  const floor=push||plank;
  const angle=hinge?1.13*t:row?1.04:squat?.46*t:0;
  let spine=v(0,cos(angle),sin(angle)), front=v(0,-sin(angle),cos(angle));
  const shin=squat?.54*t:hinge||row?.08*t:.015;
  const thigh=squat?1.50*t:hinge?.59*t:row?.48:.035;
  const kneeY=.088+.436*cos(shin), kneeZ=.436*sin(shin);
  let hip=v(0,kneeY+.43*cos(thigh),kneeZ-.43*sin(thigh));
  if(lying){hip=v(0,.62,.13);spine=v(0,0,-1);front=v(0,1,0);bench();}
  if(floor){const tilt=plank?.23:.4-.22*t;spine=v(0,sin(tilt),-cos(tilt));front=v(0,-cos(tilt),-sin(tilt));hip=offset(v(0,.10,.85),spine,.866);}
  const at=(x,y,z=0)=>offset(offset(offset(hip,spine,y),front,z),right,x);
  const zoom=press?1.19:1;
  camera.zoom=1/zoom;camera.updateProjectionMatrix();
  camera.position.set(hinge||row?6:squat?4.7:floor||lying?6:2.6,floor||lying?2.7:1.95,hinge||row?2:squat?4:floor||lying?1.8:6);
  camera.lookAt(0,floor?.35:lying?.62:.915*zoom,0);
  ball(dark,hip,.166,.133,.128,spine);
  part(torso,ivory,hip,1,1,.666,spine);
  ball(dark,at(0,.055),.154,.06,.112,spine);
  rod(ivory,at(0,.49),at(0,.63),.064);
  ball(ivory,at(0,.693),.094,.122,.104,spine);
  ball(ivory,at(0,.642,.04),.075,.074,.074,spine);
  ball(joint,at(0,.692,.055),.093,.027,.06,spine);
  for(const s of [-1,1]){
    const ankle=floor?v(s*.15,.10,.85):lying?v(s*.19,.088,.60):v(s*(squat?.21:.15),.088,0);
    const socket=at(.093*s,0);
    const knee=jointAt(socket,ankle,.45,.436,floor?v(0,-.1,1):v(s*.07,0,1));
    bone(socket,knee);bone(knee,ankle);
    const shoe=offset(ankle,v(s*.22,0,1),.05);shoe.y=floor?.09:.053;
    const boot=ball(dark,shoe,.061,.058,.137);boot.rotation.y=s*.22;boot.rotation.x=floor?.5:0;
    const sole=ball(joint,v(shoe.x,floor?.06:.018,shoe.z),.063,.018,.143);sole.rotation.y=s*.22;sole.rotation.x=floor?.5:0;
    rod(ivory,ankle,knee,.043);
    muscle(ivory,mix(ankle,knee,.23),knee,.065,.073);
    ball(joint,knee,.064);
    rod(ivory,socket,knee,.071);
    muscle(squat?hot:ivory,offset(socket,front,.023),offset(knee,forward,.023),.092,.09);
    muscle(hinge?hot:ivory,offset(socket,front,-.045),offset(mix(socket,knee,.92),forward,-.03),.082,.073);
    ball(hinge?warm:dark,at(s*.08,0,-.071),.099,.109,.093,spine);
    rod(dark,socket,mix(socket,knee,.25),.107);
    ball(lying||push?hot:ivory,at(.094*s,.409,.091),.098,.072,.045,spine);
    muscle(row?hot:ivory,at(.11*s,.20,-.065),at(.15*s,.40,-.066),.052,.03);
    const shoulder=at(.205*s,.441);
    ball(lateral||press?hot:ivory,shoulder,.083,.094,.085,spine);
    let elbow,hand;
    if(lying){
      const a=1.70-1.54*t;
      elbow=offset(shoulder,v(s*sin(a),cos(a),.20).normalize(),.304);
      hand=offset(elbow,v(-s*.12,1,0).normalize(),.292);
    }else if(push){
      hand=v(s*.34,.065,-.35);
      elbow=jointAt(shoulder,hand,.304,.292,v(s,0,.35));
    }else if(plank){
      elbow=offset(shoulder,v(0,-1,0),.304);
      hand=offset(elbow,v(0,0,-1),.292);
    }else if(row){
      const a=t*1.45;
      elbow=offset(shoulder,v(s*.08,-cos(a),-sin(a)).normalize(),.304);
      hand=offset(elbow,v(0,-1,0),.292);
    }else if(bbSquat){
      hand=at(s*.43,.465,-.11);
      elbow=jointAt(shoulder,hand,.304,.292,v(s,-1,-1));
    }else if(squat){
      elbow=at(s*.181,.18,.147); hand=at(s*.069,.423,.227);
    }else if(press){
      const a=1.04+t*1.90;
      elbow=offset(shoulder,v(s*sin(a),-cos(a),.13).normalize(),.304);
      hand=offset(elbow,v(-s*.11,1,0).normalize(),.292);
    }else if(lateral){
      const a=.17+t*1.37;
      elbow=offset(shoulder,v(s*sin(a),-cos(a),.19).normalize(),.304);
      hand=offset(elbow,v(s*sin(a-.09),-cos(a-.09),.38).normalize(),.292);
    }else{
      const a=hinge?.33*(1-t)-.082*t:0;
      const b=curl?.22+2.12*t:a;
      elbow=offset(shoulder,v(.15*s,-cos(a),sin(a)).normalize(),.304);
      hand=offset(elbow,v(.08*s,-cos(b),sin(b)).normalize(),.292);
    }
    bone(shoulder,elbow);bone(elbow,hand);
    rod(ivory,shoulder,elbow,.048);
    muscle(ivory,shoulder,elbow,.062);
    muscle(curl?hot:ivory,offset(mix(shoulder,elbow,.17),front,.037),offset(mix(shoulder,elbow,.93),front,.027),.044);
    ball(joint,elbow,.046);rod(ivory,elbow,hand,.033);
    muscle(ivory,elbow,mix(elbow,hand,.83),.05);
    ball(ivory,hand,.047,.055,.048);
    const finger=hand.clone().sub(elbow).normalize();
    for(let i=0;i<4;i++){
      const start=offset(hand,right,(i-1.5)*.014);
      rod(ivory,start,offset(start,finger,.048-Math.abs(i-1.5)*.006),.007);
    }
    if(!squat&&!bbRdl&&!floor)bell(hand,lateral?forward:right);
    if(bbRdl&&s===1)barbell(v(0,hand.y,hand.z));
    ball(0x0a1018,v(ankle.x,.003,.04),.112,.003,.178);
  }
  if(bbSquat)barbell(at(0,.465,-.11));
  window.rig=rig;
  if(goblet)bell(at(0,.345,.235),spine);
  renderer.render(scene,camera);
  return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1];
};
