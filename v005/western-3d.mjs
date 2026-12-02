import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const $=id=>document.getElementById(id);
const smooth=u=>{u=T.MathUtils.clamp(u,0,1);return u*u*(3-2*u)};
function installOutfit(source,profile){
 if(!source.isSkinnedMesh)return;
 const original=source.geometry,p=original.attributes.position,n=original.attributes.normal,si=original.attributes.skinIndex,sw=original.attributes.skinWeight,idx=original.index;
 if(!p||!n||!si||!sw||!idx)return;
 original.computeBoundingBox();const b=original.boundingBox,H=b.max.y-b.min.y,Y=b.min.y,X=(b.max.x+b.min.x)/2;
 const female=profile.sex==='female',skin=new T.Color(profile.skin),shoe=new T.Color(0x15191f),shirt=new T.Color(female?0xa64e65:0x294965),jeans=new T.Color(female?0x304966:0x42617d);
 const C=(v)=>({x:(v.p.x-X)/H,y:(v.p.y-Y)/H,z:v.p.z/H});
 const waist=.578,pantsTop=.600,ankle=.081,cuff=.242;
 const shirtField=v=>{const {x,y}=C(v),ax=Math.abs(x),neck=.840+.024*smooth((ax-.035)/.075);return Math.min(y-waist,cuff-ax,neck-y);};
 const pantsField=v=>{const {y}=C(v);return Math.min(pantsTop-y,y-ankle);};
 const verts=Array.from({length:p.count},(_,i)=>({p:new T.Vector3().fromBufferAttribute(p,i),n:new T.Vector3().fromBufferAttribute(n,i).normalize(),w:Array.from({length:4},(_,k)=>[si.getComponent(i,k),sw.getComponent(i,k)])}));
 function mix(a,b,t){const w=new Map();for(const [id,v] of a.w)w.set(id,(w.get(id)||0)+v*(1-t));for(const [id,v] of b.w)w.set(id,(w.get(id)||0)+v*t);const q=[...w].sort((a,b)=>b[1]-a[1]).slice(0,4);while(q.length<4)q.push([0,0]);const sum=q.reduce((n,a)=>n+a[1],0)||1;return {p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),w:q.map(([i,w])=>[i,w/sum])};}
 // A field is linearly interpolated along each triangle edge. Both sides use exactly the same intersections.
 function split(poly,field){const yes=[],no=[],boundary=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=field(a),fb=field(b);(fa>=0?yes:no).push(a);if((fa>=0)!==(fb>=0)){const v=mix(a,b,fa/(fa-fb));yes.push(v);no.push(v);boundary.push(v);}}return {yes,no,boundary};}
 const groups={shirt:{p:[],n:[],c:[],j:[],w:[],faces:0,hems:0},jeans:{p:[],n:[],c:[],j:[],w:[],faces:0,hems:0},skin:{p:[],n:[],c:[],j:[],w:[],faces:0,hems:0}};
 // A modest tailored hem: use the actual lower-torso cross-section, but bridge
 // the anatomical grooves instead of tracing each muscle and the seat.
 const band=verts.map(C).filter(q=>Math.abs(q.y-waist)<.022&&Math.abs(q.x)<.22);
 const rx=Math.max(.085,...band.map(q=>Math.abs(q.x))),back=band.length?Math.min(...band.map(q=>q.z)):-.065,front=band.length?Math.max(...band.map(q=>q.z)):.065,zc=(front+back)/2,rz=Math.max(.04,(front-back)/2);
 function shirtDrape(P,q,depth){
   const f=smooth((.695-q.y)/(.695-waist)),near=1-smooth(Math.abs(q.y-waist)/.032);
   if(f<=0||Math.abs(q.x)>.19)return;
   const dx=q.x,dz=q.z-zc,ang=Math.atan2(dz/(rz||1),dx/(rx||1)),tx=(rx+.009)*Math.cos(ang),tz=zc+(rz+.009)*Math.sin(ang);
   const shiftX=tx-q.x,shiftZ=tz-q.z;
   const outward=shiftX*dx+shiftZ*dz;
   if(outward>0){const limit=female?.034:.024,w=(.62*f+.38*near)*depth;P.x+=T.MathUtils.clamp(shiftX*H,-limit,limit)*w;P.z+=T.MathUtils.clamp(shiftZ*H,-limit,limit)*w;}
 }
 function offset(v,k){if(k==='skin')return 0;const {x,y,z}=C(v);const field=k==='shirt'?shirtField(v):pantsField(v),edge=1-smooth(Math.abs(field)/.008);
 const base=k==='shirt'?.010:.006,fold=k==='shirt'?.0018*Math.sin(y*58+x*30):.0014*Math.sin(y*102+z*28);
 return base+fold+(k==='shirt'?.004:.0025)*edge;
 }
 function put(v,k,depth=1,normal=null,edge=false){const g=groups[k],q=C(v),d=offset(v,k)*depth,P=v.p.clone().addScaledVector(v.n,d);if(k==='shirt')shirtDrape(P,q,depth);g.p.push(P.x,P.y,P.z);const nn=normal||v.n;g.n.push(nn.x,nn.y,nn.z);
 let col;if(k==='skin')col=(q.y<ankle?shoe:skin).clone();else{const base=k==='shirt'?shirt:jeans;const weave=.96+.025*Math.sin(q.x*460+q.y*490)+.018*Math.sin(q.z*530-q.y*385);const seam=k==='jeans'?.12*Math.exp(-Math.pow((Math.abs(q.x)-.105)/.006,2)):0;const hemBand=k==='shirt'? .10*(1-smooth(Math.abs(q.y-waist-.004)/.007)):0;const sideStitch=k==='shirt'?.045*Math.exp(-Math.pow((Math.abs(q.x)-.12)/.007,2)):0;col=base.clone().multiplyScalar(weave+seam+sideStitch-hemBand-(edge?.19:0));}
 g.c.push(col.r,col.g,col.b);for(const [j,w] of v.w){g.j.push(j);g.w.push(w);}
 }
 function fan(poly,k){if(poly.length<3)return;for(let i=1;i<poly.length-1;i++){put(poly[0],k);put(poly[i],k);put(poly[i+1],k);groups[k].faces++;}}
 function hem(pair,k){if(pair.length!==2)return;const [a,b]=pair,edge=b.p.clone().sub(a.p),nn=edge.cross(a.n.clone().add(b.n).normalize()).normalize();for(const [v,d] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]])put(v,k,d,nn,true);groups[k].hems+=2;}
 for(let i=0;i<idx.count;i+=3){const tri=[verts[idx.getX(i)],verts[idx.getX(i+1)],verts[idx.getX(i+2)]],shirtCut=split(tri,shirtField);
 fan(shirtCut.yes,'shirt');hem(shirtCut.boundary,'shirt');const pantCut=split(tri,pantsField);fan(pantCut.yes,'jeans');hem(pantCut.boundary,'jeans');const exposed=split(shirtCut.no,pantsField);fan(exposed.no,'skin');}
 function make(k,name){const a=groups[k];if(!a.faces)return null;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(a.j,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(a.w,4));g.computeBoundingSphere();
 const o=new T.SkinnedMesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:k==='skin'?.83:.96,side:k==='skin'?T.FrontSide:T.DoubleSide}));o.name=name;o.userData.garment=k!=='skin';o.userData.visibleSkin=k==='skin';o.userData.outfitStats={faces:a.faces,hems:a.hems,vertices:a.p.length/3};o.position.copy(source.position);o.quaternion.copy(source.quaternion);o.scale.copy(source.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;source.parent.add(o);return o;}
 const top=make('shirt','TEETER_Tshirt'),bottom=make('jeans','TEETER_Jeans'),exposed=make('skin','TEETER_visibleSkin');
 if(top&&bottom&&exposed){source.material.visible=false;source.castShadow=false;source.userData.collisionReference=true;}
}

const api=window.__stunt,canvas=$('stage'),wrap=$('stageWrap'),status=$('graphicsState');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q=()=>new T.Quaternion(),pt=p=>V(p.x,p.y,p.z);
const scene=new T.Scene();scene.background=new T.Color(0xe6b98b);scene.fog=new T.Fog(0xe6b98b,19,48);
const stage=new T.Group();scene.add(stage);const renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.outputColorSpace=T.SRGBColorSpace;renderer.setPixelRatio(Math.min(1.5,devicePixelRatio||1));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
renderer.domElement.id='stage3d';renderer.domElement.setAttribute('aria-hidden','true');wrap.append(renderer.domElement);
scene.add(new T.HemisphereLight(0xffedce,0x76513b,2.15));const sun=new T.DirectionalLight(0xffd0a0,3.2);sun.position.set(-5,10,7);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.5,far:28});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.target.position.set(2,0,0);scene.add(sun,sun.target);
const mat=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness});const wood=[0xa77546,0x95623c,0xbd8b52,0x875332].map(c=>mat(c)),dark=mat(0x543725),trim=mat(0xd0a36d),sand=mat(0xb98d5d),iron=mat(0x48433b),glass=mat(0x52636b,.45);
function mesh(geo,m,x,y,z,parent=stage){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function box(x,y,z,w,h,d,m,parent=stage){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent)}
function cyl(x,y,z,r1,r2,h,m,parent=stage){return mesh(new T.CylinderGeometry(r1,r2,h,12),m,x,y,z,parent)}
const N=12,step=.56,rise=.29,top=N*rise,depth=2.7;
box(2,-.12,0,45,.24,42,sand);
box(-1.6,(top-.052)/2,0,3.2,top-.052,depth-.014,wood[1]);
for(let i=0;i<8;i++)box(-3+i*.4,top-.025,0,.393,.050,depth,wood[i%4]);
for(let i=0;i<N;i++){const y=top-(i+1)*rise,x=i*step+step/2;const tread=y>0?y:.014;if(y>.052)box(x,(y-.052)/2,0,step-.012,y-.052,depth-.014,wood[1]);for(let k=0;k<6;k++)box(x,tread-.025,-depth/2+(k+.5)*depth/6,step-.008,.05,depth/6-.009,wood[(i+k)%4]);box(x+step/2-.006,tread-.041,0,.028,.06,depth+.025,trim);}
for(let i=0;i<5;i++)box(-3.13+i*.74,top+.39,-1.28,.1,.78,.1,dark);
for(const y of [.34,.75])box(-1.6,top+y,-1.28,3.15,.095,.105,wood[2]);
function sign(label,x,y,z,w){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#56351e';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#d7ad72';ctx.lineWidth=7;ctx.strokeRect(12,12,488,104);ctx.fillStyle='#f6d69d';ctx.font='bold 54px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,256,64,465);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.MeshStandardMaterial({map:t,roughness:1});box(x,y,z,w,w/4,.10,m);}
function building(x,z,w,h,label,shade){const d=3.0;box(x,h/2,z,w,h,d,mat(shade));for(let j=0;j<w/.24;j++)box(x-w/2+.12+j*.24,h/2,z+d/2+.014,.013,h,.025,dark);box(x,h+.15,z,w+.25,.32,d+.3,dark);box(x,h+.49,z+d/2,w+.12,.45,.20,wood[2]);sign(label,x,h-.47,z+d/2+.12,w*.86);box(x,.92,z+d/2+.04,.7,1.84,.12,dark);for(const side of [-1,1]){box(x+side*w*.31,1.3,z+d/2+.06,.57,.74,.1,trim);box(x+side*w*.31,1.3,z+d/2+.13,.45,.61,.07,glass);}box(x,.10,z+d/2+.55,w+.36,.2,1.15,wood[0]);for(const side of [-1,1])box(x+side*(w/2-.12),1.1,z+d/2+.84,.13,2.2,.13,dark);box(x,2.25,z+d/2+.5,w+.44,.15,1.45,wood[2]);}
building(-4.3,-5.7,3.6,3.7,'SALOON',0x9d6943);building(-.2,-6.4,3.6,3.25,'SHERIFF',0x917455);building(4,-6.0,3.8,3.6,'GENERAL',0xc09966);building(8.3,-6.3,3.7,4.0,'HOTEL',0xab754c);
for(let i=0;i<9;i++)box(-2+i*1.35,.54,-3.3,.12,1.08,.12,dark);for(const y of [.37,.83])box(3.4,y,-3.3,11,.10,.10,wood[2]);
for(let i=0;i<4;i++){let x=-4+i*.52;cyl(x,.4,1.9,.26,.23,.8,wood[i]);for(let y of [.2,.58])cyl(x,y,1.9,.268,.268,.05,iron);}
for(let i=0;i<8;i++){const x=3.0+i*.76,z=-2.7-(i%2)*.34;const m=mat([0x72594b,0x58717a,0x89564e,0x777351][i%4]);cyl(x,.48,z,.12,.15,.86,m);mesh(new T.SphereGeometry(.14,12,8),mat([0xb98062,0xc79578,0x9a694d][i%3]),x,1.03,z);cyl(x,1.14,z,.20,.20,.045,dark);cyl(x,1.21,z,.10,.13,.13,wood[1]);}
for(let i=0;i<11;i++){let x=-19+i*4.2;let m=mat(i%2?0xa57458:0xb2856a);let o=mesh(new T.ConeGeometry(3.1+(i%3),2.5+(i%4)*1.1,5),m,x,1.3+(i%4)*.5,-17-(i%2)*2);o.rotation.y=i*.72;}
for(let i=0;i<3;i++){let x=-5+i*7.5,z=-9-i*.7,m=mat(0x707b45);cyl(x,.8,z,.12,.14,1.6,m);cyl(x+.24,.77,z,.08,.08,.66,m);box(x+.13,.5,z,.24,.14,.15,m);}
sign('STUNT SHOW',-1.6,top+1.25,-1.47,2.6);
const camera=new T.PerspectiveCamera(42,1.55,.5,60);const focus=V(2.2,2.0,-.4),camPos=V(8.0,6.1,15.4);let cameraPhase='',cameraTime=0;
function gameCamera(snap=false){const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-cameraTime)/1000));cameraTime=now;const aspect=camera.aspect,phase=api.phase,portrait=aspect<.9;const hip=api.actors[api.target].points.hip,other=api.actors[api.player].points.hip;
let target,offset;
if(portrait){const meeting=phase==='hug'||phase==='done';const x=phase==='ready'||phase==='push'?(hip.x+other.x)/2:meeting?(hip.x+other.x)/2:hip.x+.20;const y=phase==='ready'||phase==='push'?top+.80:meeting?1.0:Math.max(.85,hip.y+.16);target=V(x,y,0);offset=V(2.0,2.05,8.0);camera.fov=49;}
else{target=V(2.2,2.25,-.25);offset=V(3.1,3.8,Math.max(11.9,17.4/aspect));camera.fov=43;}
camera.updateProjectionMatrix();const desired=target.clone().add(offset);const w=snap||phase==='ready'&&cameraPhase!=='ready'?1:1-Math.exp(-dt*7);focus.lerp(target,w);camPos.lerp(desired,w);camera.position.copy(camPos);camera.lookAt(focus);cameraPhase=phase;}

const profiles=[{sex:'male',height:1.79,skin:0xb98062,hair:0x36251b},{sex:'female',height:1.70,skin:0xc79578,hair:0x543324}];
function basis(x,y){x=x.clone().normalize();y=y.clone().addScaledVector(x,-y.dot(x)).normalize();if(x.lengthSq()<.5||y.lengthSq()<.5)return null;return q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y).normalize()))}
const world=b=>b.getWorldPosition(V());
function aim(b,child,desired){if(desired.lengthSq()<1e-8)return;b.updateWorldMatrix(true,true);const d=world(child).sub(world(b)).normalize();if(d.lengthSq()<.5)return;const delta=q().setFromUnitVectors(d,desired.normalize()),par=b.parent.getWorldQuaternion(q());b.quaternion.premultiply(par.clone().invert().multiply(delta).multiply(par));b.updateWorldMatrix(true,true);}
function makeRig(model,id){const profile=profiles[id];model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(V()),center=bounds.getCenter(V());if(!Number.isFinite(size.y)||size.y<.001)throw Error('model bounds');
const scale=profile.height/size.y;model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
const outfits=[];model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(/superhero/i.test(o.name))outfits.push(o)}});if(!outfits.length)throw Error('outfit source missing');for(const o of outfits){installOutfit(o,profile);if(o.material.visible!==false)throw Error('outfit build failed');}
const root=new T.Group();root.add(model);scene.add(root);root.updateMatrixWorld(true);const bones={};model.traverse(o=>{if(o.isBone)bones[o.name.toLowerCase()]=o});const get=n=>{if(!bones[n])throw Error('missing bone '+n);return bones[n]};const hip=get('pelvis'),head=get('head'),neck=get('neck_01'),spine=get('spine_03'),limbs=['l','r'].map(k=>({arm:get('upperarm_'+k),fore:get('lowerarm_'+k),hand:get('hand_'+k),thigh:get('thigh_'+k),shin:get('calf_'+k),foot:get('foot_'+k)}));const rest=Object.values(bones).map(b=>[b,b.quaternion.clone()]);
const restBasis=basis(world(limbs[0].arm).sub(world(limbs[1].arm)),world(spine).sub(world(hip)));if(!restBasis)throw Error('rest basis invalid');
const hair=new T.Mesh(new T.SphereGeometry(1,24,16,0,Math.PI*2,0,Math.PI*.62),mat(profile.hair));hair.scale.set(.103,id?.137:.124,.112);hair.position.copy(world(head)).add(V(0,id?.115:.105,-.025));scene.add(hair);head.attach(hair);
if(id){const tail=mesh(new T.CapsuleGeometry(.037,.22,6,12),mat(profile.hair),0,0,0,scene);tail.position.copy(world(head)).add(V(0,-.015,-.135));tail.rotation.x=-.22;head.attach(tail);}
const brim=cyl(0,0,0,.19,.19,.025,mat(id?0x9a5139:0x6a4830),scene);brim.position.copy(world(head)).add(V(0,.176,0));head.attach(brim);const crown=cyl(0,0,0,.102,.12,.10,mat(id?0xb66e46:0x88613b),scene);crown.position.copy(world(head)).add(V(0,.227,0));head.attach(crown);
return {root,model,hip,head,neck,spine,limbs,rest,restBasis};}
function sync(r,a){const p=a.points;r.root.position.set(0,0,0);r.root.quaternion.identity();for(const [b,z] of r.rest)b.quaternion.copy(z);r.root.updateMatrixWorld(true);const target=basis(pt(p.ls).sub(pt(p.rs)),pt(p.chest).sub(pt(p.hip)));if(!target)return;r.root.quaternion.copy(target.multiply(r.restBasis.clone().invert()));r.root.updateMatrixWorld(true);r.root.position.copy(pt(p.hip).sub(world(r.hip)));r.root.updateMatrixWorld(true);for(let i=0;i<2;i++){const k=i?'r':'l',l=r.limbs[i];aim(l.thigh,l.shin,pt(p[k+'k']).sub(pt(p[k+'p'])));aim(l.shin,l.foot,pt(p[k+'f']).sub(pt(p[k+'k'])));aim(l.arm,l.fore,pt(p[k+'e']).sub(pt(p[k+'s'])));aim(l.fore,l.hand,pt(p[k+'h']).sub(pt(p[k+'e'])));}aim(r.neck,r.head,pt(p.head).sub(pt(p.chest)));r.root.updateMatrixWorld(true);}
let rigs=[];function portrait(id){const r=rigs[id];const head=world(r.head),cam=new T.PerspectiveCamera(33,1,.05,10);cam.position.copy(head).add(V(.83,.13,.18));cam.lookAt(head.clone().add(V(0,.06,0)));const bg=scene.background;scene.background=new T.Color(0x38251b);stage.visible=false;rigs[1-id].root.visible=false;renderer.setSize(160,160,false);renderer.render(scene,cam);$('portrait').src=renderer.domElement.toDataURL('image/png');stage.visible=true;rigs[1-id].root.visible=true;scene.background=bg;}
function resize(){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
async function boot(){const loader=new GLTFLoader();const models=await Promise.all(profiles.map(p=>loader.loadAsync('./v003/characters/'+p.sex+'-base.gltf')));rigs=models.map((m,i)=>makeRig(m.scene,i));rigs.forEach((r,i)=>sync(r,api.actors[i]));portrait(api.player);resize();gameCamera(true);renderer.render(scene,camera);wrap.classList.add('render3d');status.textContent='3D · ORIGINALRIGGAR';status.classList.add('ready3d');window.__western3d={rigs,renderer,scene,camera,get ready(){return true}};let w=canvas.clientWidth,h=canvas.clientHeight;function frame(){try{if(w!==canvas.clientWidth||h!==canvas.clientHeight){w=canvas.clientWidth;h=canvas.clientHeight;resize()}rigs.forEach((r,i)=>sync(r,api.actors[i]));gameCamera();renderer.render(scene,camera);requestAnimationFrame(frame)}catch(e){fallback(e)}}requestAnimationFrame(frame)}
function fallback(e){console.error('Western 3D:',e);wrap.classList.remove('render3d');status.classList.remove('ready3d');status.textContent='2D RESERV · 3D kunde inte starta';window.__western3dError=String(e);renderer.domElement.remove();renderer.dispose();}
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback(Error('WebGL context lost'))},{once:true});boot().catch(fallback);
