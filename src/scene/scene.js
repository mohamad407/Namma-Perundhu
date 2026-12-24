import * as THREE from 'three';

export function startScene(canvas3d) {
const lite=matchMedia('(max-width: 800px), (pointer: coarse)').matches;
const ac=new AbortController();let frame=0;
const R=new THREE.WebGLRenderer({canvas:canvas3d,antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,lite?1:1.5));
R.shadowMap.enabled=!lite;R.shadowMap.type=THREE.PCFSoftShadowMap;R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(38,1,.1,200);
const canvas=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));return new THREE.CanvasTexture(c)};
const sky=canvas(512,256,g=>{const q=g.createLinearGradient(0,0,0,256);q.addColorStop(0,'#5d93c4');q.addColorStop(.5,'#f3dcb8');q.addColorStop(.52,'#56665a');q.addColorStop(1,'#1c2a22');g.fillStyle=q;g.fillRect(0,0,512,256)});
sky.mapping=THREE.EquirectangularReflectionMapping;sky.encoding=THREE.sRGBEncoding;
S.environment=new THREE.PMREMGenerator(R).fromEquirectangular(sky).texture;S.background=sky;S.fog=new THREE.Fog(0xcdbd9e,35,90);
S.add(new THREE.HemisphereLight(0xdcefff,0x39432f,.45));
const L=new THREE.DirectionalLight(0xffe2b0,1.6);L.position.set(8,12,-7);L.castShadow=true;L.shadow.mapSize.set(1024,1024);L.shadow.bias=-.0005;
Object.assign(L.shadow.camera,{left:-12,right:12,top:12,bottom:-12});S.add(L);
const mat=(color,roughness=.6,metalness=0,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:new THREE.Color(color).convertSRGBToLinear(),roughness,metalness},o));
const paint=c=>new THREE.MeshPhysicalMaterial({color:new THREE.Color(c).convertSRGBToLinear(),roughness:.35,metalness:.15,clearcoat:1,clearcoatRoughness:.1});
const green=paint(0x0d7042),white=paint(0xeef1ea),black=mat(0x14181a,.8),rubber=mat(0x101112,.95),chrome=mat(0xd5dadd,.18,1),seat=mat(0x24508c,.8),skin=mat(0x9a6548,.8),
glass=mat(0x8fb4c2,.04,.6,{transparent:true,opacity:.32,depthWrite:false});
const add=(g,m,x,y,z,p)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=m!==glass;o.receiveShadow=true;(p||S).add(o);return o};
const box=(w,h,d,m,x,y,z,p)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,p);
const bus=new THREE.Group();S.add(bus);const B=(...a)=>box(...a,bus);
B(7.9,.14,2.4,black,0,.86,0);
/* body sides, windows, rails */
for(const z of[-1.24,1.24]){B(7.9,.85,.06,green,0,1.32,z);B(7.9,.12,.07,white,0,1.8,z);B(7.9,.35,.07,white,0,3.12,z);
B(7.8,1.12,.02,glass,0,2.4,z);for(let x=-3.95;x<=4;x+=.9875)B(.09,1.2,.08,white,x,2.4,z);
for(const y of[2.02,2.22])B(7.9,.035,.03,chrome,0,y,z*1.035);
for(const x of[-2.7,2.55]){add(new THREE.CircleGeometry(.72,32,0,Math.PI),black,x,.72,z*1.028,bus).rotation.y=z<0?Math.PI:0}}
/* two open passenger doors on the left */
for(const x of[-.55,3.25]){B(.85,2.15,.04,black,x,1.95,-1.29);for(const dx of[-.42,.42])B(.05,2.15,.06,chrome,x+dx,1.95,-1.33);B(.03,1.6,.03,chrome,x,1.95,-1.34);B(.8,.08,.3,chrome,x,.68,-1.32)}
/* rounded roof */
const r=new THREE.Shape();r.moveTo(-1.27,0);r.lineTo(1.27,0);r.quadraticCurveTo(1.27,.38,.85,.42);r.lineTo(-.85,.42);r.quadraticCurveTo(-1.27,.38,-1.27,0);
add(new THREE.ExtrudeGeometry(r,{depth:7.9,bevelSize:.04,bevelThickness:.08,bevelSegments:4}),white,-3.95,3.27,0,bus).rotation.y=Math.PI/2;
for(const z of[-.8,.8]){B(5,.05,.05,chrome,-.6,3.85,z);for(let x=-3;x<2;x+=1.2)B(.05,.16,.05,chrome,x,3.76,z)}
/* front and back */
for(const x of[-3.98,3.98]){B(.08,1,2.5,green,x,1.35,0);B(.07,.16,2.5,white,x,1.92,0);B(.03,1.15,2.3,glass,x,2.55,0);B(.09,.2,2.5,white,x,3.2,0);
for(const z of[-1.2,0,1.2])B(.1,1.2,.08,white,x,2.55,z);B(.2,.24,2.6,black,x*1.01,.82,0);
for(const z of[-.9,.9]){add(new THREE.SphereGeometry(.15,20,12),mat(x>0?0xfff6d0:0xd0261e,.1,.3,{emissive:x>0?0x554a20:0x400000}),x*1.008,1.3,z,bus).scale.x=.45;B(.06,.12,.26,mat(0xff9a1f,.3),x*1.012,1.05,z)}}
for(let y=1.08;y<1.7;y+=.12)B(.05,.045,1,chrome,4.04,y,0);
for(const z of[-.45,.35]){B(.03,.03,.6,black,4.04,2.1,z).rotation.x=.25}
for(const z of[-1.52,1.52]){B(.08,.05,.4,black,3.9,2.85,z*.9);B(.1,.55,.24,black,4.05,2.6,z);B(.02,.45,.19,chrome,3.99,2.6,z)}
const label=(t,w,h,bg,fg,x,y,z,ry)=>{const m=new THREE.MeshBasicMaterial({map:canvas(w*256,h*256,g=>{g.fillStyle=bg;g.fillRect(0,0,w*256,h*256);g.fillStyle=fg;g.font=`bold ${h*170}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(t,w*128,h*135,w*240)})});add(new THREE.PlaneGeometry(w,h),m,x,y,z,bus).rotation.y=ry};
label('1A  காட்பாடி – பாகாயம்',2,.34,'#111','#ffc533',4.07,3.37,0,Math.PI/2);
label('TN 23 N 0000',.8,.2,'#fff','#111',4.13,.82,0,Math.PI/2);
label('நம்ம பேருந்து',2.6,.4,'#0d7042','#fff',1.1,1.35,-1.28,Math.PI);
/* seats, riders, driver */
const person=(x,z,c)=>{add(new THREE.CylinderGeometry(.16,.2,.6,12),mat(c,.9),x,2.02,z,bus);add(new THREE.SphereGeometry(.16,16,12),skin,x,2.48,z,bus);add(new THREE.SphereGeometry(.17,16,8,0,6.3,0,1.5),black,x,2.5,z,bus)};
for(let i=0;i<6;i++)for(const z of[-.75,.75]){const x=-3.4+i*1.05;B(.14,.85,.75,seat,x,1.75,z);B(.5,.12,.75,seat,x+.25,1.4,z);if((i*3+(z>0))%4<2)person(x+.25,z,[0xb83b4a,0xd9a32b,0x3d6fb0,0xe8e4da][i%4])}
person(3.2,.7,0xb7a372);add(new THREE.TorusGeometry(.27,.03,8,32),black,3.55,2.05,.7,bus).rotation.set(0,Math.PI/2,0);
/* wheels */
const wheels=[];for(const x of[-2.7,2.55])for(const z of[-1.17,1.17]){const w=new THREE.Group();w.position.set(x,.64,z);bus.add(w);
add(new THREE.TorusGeometry(.43,.2,20,40),rubber,0,0,0,w).scale.z=1.1;
const d=(rad,len,m)=>add(new THREE.CylinderGeometry(rad,rad,len,32),m,0,0,0,w).rotation.x=Math.PI/2;
d(.34,.3,chrome);d(.24,.34,black);d(.12,.46,chrome);for(let a=0;a<8;a++)add(new THREE.SphereGeometry(.035,8,8),chrome,Math.cos(a*.785)*.18,Math.sin(a*.785)*.18,Math.sign(z)*.18,w);wheels.push(w)}
/* street */
box(240,.2,200,mat(0x6f7a4a,1),0,-.25,0);box(160,.1,8,mat(0x2e3134,.9),0,-.05,0);
for(const z of[-4.4,4.4])box(160,.2,.8,mat(0x9a958a,1),0,.02,z);
const moving=[],line=mat(0xe8e4d0,.8);
for(let i=0;i<22;i++)moving.push(box(1.8,.02,.12,line,i*4-44,.02,2.4));
const leaf=[mat(0x2f6b34,1),mat(0x477f37,1)],wall=[0xd8b48a,0xc9d3cf,0xd99a7e,0xe6dcc3].map(c=>mat(c,.9));
for(let i=0;i<16;i++){const g=new THREE.Group();g.position.x=i*5.5-44;S.add(g);moving.push(g);
box(.3,2,.3,mat(0x5b4030,1),0,1,6,g);for(const[a,b,c,s]of[[0,2.7,6,1.1],[.6,2.3,6.3,.7],[-.6,2.4,5.8,.8]])add(new THREE.IcosahedronGeometry(s,1),leaf[i%2],a,b,c,g);
const h=2.5+i*7%4;box(4.6,h,3,wall[i%4],1,h/2,10.5,g);for(let y=1;y<h-.4;y+=1.3)for(const x of[-.3,1,2.3])box(.6,.7,.05,black,x,y,8.98,g);
if(i%3===0){box(.1,4.2,.1,chrome,2.8,2.1,4.6,g);box(.1,.1,1,chrome,2.8,4.2,4.1,g);box(.35,.12,.3,white,2.8,4.15,3.6,g)}}
const lamp=(c,x,y,z)=>{const l=new THREE.PointLight(c,0,9,2);l.position.set(x,y,z);bus.add(l);return l};
const lamps=[lamp(0xffd99a,-2,2.9,0),lamp(0xffd99a,1.8,2.9,0),lamp(0xfff2c4,4.8,1.3,-.9),lamp(0xfff2c4,4.8,1.3,.9)];
const setNight=n=>{S.background=n?new THREE.Color(0x07111f):sky;S.fog.color.set(n?0x07111f:0xcdbd9e);L.intensity=n?.2:1.6;lamps.forEach(l=>l.intensity=n?1.8:0);
S.traverse(o=>{if(o.isLight&&o.isHemisphereLight)o.intensity=n?.15:.45;if(o.material&&'envMapIntensity'in o.material)o.material.envMapIntensity=n?.2:1})};
let mx=0;addEventListener('pointermove',e=>mx=e.clientX/innerWidth-.5,{signal:ac.signal});
function size(){R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()}addEventListener('resize',size,{signal:ac.signal});size();
const still=lite||matchMedia('(prefers-reduced-motion:reduce)').matches;let last=0;
(function loop(t=0){if(!lite){frame=requestAnimationFrame(loop);if(t&&t-last<32)return}const k=Math.min((t-last)/16,3);last=t;const wide=innerWidth>800;
if(!still){bus.position.y=Math.sin(t/130)*.012;moving.forEach(m=>{m.position.x-=.09*k;if(m.position.x<-44)m.position.x+=88});wheels.forEach(w=>w.rotation.z-=.14*k)}
C.position.set(11-mx*5,3.8,wide?-13:-27);C.lookAt(wide?3:0,wide?2.1:.5,0);R.render(S,C)})();
if(lite)addEventListener('resize',()=>{const wide=innerWidth>800;C.position.set(11,3.8,wide?-13:-27);C.lookAt(wide?3:0,wide?2.1:.5,0);R.render(S,C)},{signal:ac.signal});

return { setNight(n){setNight(n);if(lite)R.render(S,C)}, stop(){cancelAnimationFrame(frame);ac.abort();R.dispose()} };
}
