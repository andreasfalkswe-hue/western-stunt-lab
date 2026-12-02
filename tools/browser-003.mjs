import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
await fs.mkdir('qa-output',{recursive:true});
try {
 for(const [role,id] of [['daniel',0],['vera',1]]){
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')console.log(role,m.text())});
  await page.goto('http://127.0.0.1:8000/western-stunt-lab-003-'+role+'.html');
  await page.waitForFunction(()=>window.__western3d?.ready===true||window.__western3dError,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>window.__western3dError||null),null,'3D init error');
  const data=await page.evaluate(()=>({player:__stunt.player,target:__stunt.target,portrait:document.getElementById('portrait').naturalWidth,render:document.querySelector('#stageWrap').classList.contains('render3d'),meshes:__western3d.rigs.map(r=>{let n=0;r.model.traverse(o=>{if(o.isSkinnedMesh&&o.material.visible!==false)n++});return n}),draws:__western3d.renderer.info.render.calls}));
  console.log(role,JSON.stringify(data));assert.equal(data.player,id);assert.equal(data.target,1-id);assert.ok(data.render&&data.portrait>0&&data.draws>0&&data.meshes.every(n=>n>=3));
  await page.screenshot({path:'qa-output/'+role+'-ready.png'});
  const cdp=await page.context().newCDPSession(page);const rect=await page.locator('#swipe').boundingBox();let x=rect.x+20,y=rect.y+rect.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await page.waitForTimeout(70);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+100,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>__stunt.phase!=='ready');
  const result=await page.evaluate(()=>{let a=__stunt;for(let i=0;i<2400&&a.phase!=='done';i++)a.step();return {phase:a.phase,score:a.score,force:a.force,finite:a.actors.every(x=>Object.values(x.points).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)))}});console.log(role,result);assert.equal(result.phase,'done');assert.ok(result.finite&&result.score>=0&&result.score<=100&&result.force>0);
  await page.waitForTimeout(1000);assert.equal(await page.evaluate(()=>window.__western3dError||null),null);
  await page.screenshot({path:'qa-output/'+role+'-hug.png'});
  await page.locator('#again').tap();assert.equal(await page.evaluate(()=>__stunt.phase),'ready');
  assert.deepEqual(errors,[]);await page.close();
 }
} finally {await browser.close()}
