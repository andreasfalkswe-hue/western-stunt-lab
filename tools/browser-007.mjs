import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
await fs.mkdir('qa-output',{recursive:true});
try {
 for(const [role,id] of [['daniel',0],['veera',1]])for(const [layout,width,height] of [['portrait',390,844],['landscape',844,390]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8000/'+role+'.html');
  assert.ok(await page.locator('#enterGame').isVisible());assert.ok(await page.evaluate(()=>getComputedStyle(document.getElementById('game')).visibility==='hidden'&&document.getElementById('game').inert));
  await page.screenshot({path:'qa-output/'+role+'-'+layout+'-entry.png'});
  await page.locator('#enterGame').tap();
  await page.waitForFunction(()=>window.__western3d?.ready===true||window.__western3dError,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>window.__western3dError||null),null);
  await page.waitForFunction(()=>window.__westernEntry?.entered===true);
  assert.ok(!(await page.locator('#entry').isVisible()));assert.ok(await page.evaluate(()=>getComputedStyle(document.getElementById('stage')).opacity==='0'&&!document.getElementById('game').inert));
  await page.waitForFunction(()=>__westernAudio.state==='running'&&__westernAudio.stats().musicNotes>0);
  const check=await page.evaluate(()=>{let b=document.querySelector('#stageWrap').getBoundingClientRect();return {w:b.width,h:b.height,ww:innerWidth,wh:innerHeight,player:__stunt.player,target:__stunt.target,portrait:document.getElementById('portrait').naturalWidth,render:document.querySelector('#stageWrap').classList.contains('render3d'),slow:getComputedStyle(document.getElementById('slow')).display,retry:document.getElementById('again').hidden,scroll:document.documentElement.scrollHeight,phase:document.body.dataset.phase}});
  console.log(role,layout,check);assert.ok(check.render&&check.portrait>0&&check.w===check.ww&&Math.abs(check.h-check.wh)<=2&&check.scroll<=check.wh+2&&check.slow==='none'&&check.retry&&check.phase==='ready');assert.equal(check.player,id);assert.equal(check.target,1-id);assert.equal(await page.locator('#profileText strong').textContent(),id?'VEERA':'DANIEL');assert.ok(await page.evaluate(()=>parseFloat(getComputedStyle(document.getElementById('result')).fontSize)>=44));
  await page.screenshot({path:'qa-output/'+role+'-'+layout+'-ready.png'});
  const cdp=await page.context().newCDPSession(page);const x=width*.28,y=height*.5;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await page.waitForTimeout(70);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+100,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>__stunt.phase!=='ready');
  await page.waitForFunction(()=>__westernAudio.state==='running'&&__westernAudio.stats().musicNotes>0,{},{timeout:20000});
  await page.waitForFunction(()=>__westernAudio.stats().push===1&&__westernAudio.stats().wood+__westernAudio.stats().ground>0,{},{timeout:30000});
  const audioBefore=await page.evaluate(()=>__westernAudio.stats());console.log(role,layout,'audio',audioBefore);assert.ok(audioBefore.wood>0,'no wood contact sound');
  const result=await page.evaluate(()=>{let a=__stunt;for(let i=0;i<2400&&a.phase!=='done';i++)a.step();return {phase:a.phase,score:a.score,force:a.force,finite:a.actors.every(x=>Object.values(x.points).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)))}});console.log(role,layout,result);assert.equal(result.phase,'done');assert.ok(result.finite&&result.score>=0&&result.score<=100&&result.force>0);
  await page.waitForTimeout(1600);assert.equal(await page.evaluate(()=>window.__western3dError||null),null);assert.ok(await page.locator('#again').isVisible());
  const hug=await page.evaluate(()=>{const a=__stunt.actors;const forward=p=>{const x={x:p.ls.x-p.rs.x,y:p.ls.y-p.rs.y,z:p.ls.z-p.rs.z},y={x:p.chest.x-p.hip.x,y:p.chest.y-p.hip.y,z:p.chest.z-p.hip.z};return {x:x.y*y.z-x.z*y.y,z:x.x*y.y-x.y*y.x}};let p=a[__stunt.player].points,t=a[__stunt.target].points,f=forward(p),g=forward(t);const d=t.hip.x-p.hip.x;return {p:f.x,t:g.x,d,playerHands:[p.lh.x,p.rh.x],targetHands:[t.lh.x,t.rh.x],playerHip:p.hip.x,targetHip:t.hip.x,names:document.getElementById('roles').textContent,score:document.getElementById('result').textContent}});console.log(role,layout,'hug',hug);assert.ok(hug.p>0&&hug.t<0&&hug.d>.25&&hug.d<.4);assert.ok(hug.playerHands.every(x=>x>hug.targetHip)&&hug.targetHands.every(x=>x<hug.playerHip));assert.ok(!/\\bVERA\\b/i.test(hug.names));await page.screenshot({path:'qa-output/'+role+'-'+layout+'-hug.png'});
  await page.locator('#again').tap();assert.equal(await page.evaluate(()=>__stunt.phase),'ready');assert.ok(!(await page.locator('#again').isVisible()));
  const audioAfter=await page.evaluate(()=>__westernAudio.stats());assert.ok(audioAfter.musicNotes>=audioBefore.musicNotes);assert.equal(audioAfter.applause,1);assert.equal(audioAfter.push,1);
  await page.locator('#soundToggle').tap();assert.equal(await page.evaluate(()=>__westernAudio.enabled),false);await page.waitForTimeout(250);assert.ok(await page.evaluate(()=>__westernAudio.masterGain<.01));
  await page.locator('#soundToggle').tap();assert.equal(await page.evaluate(()=>__westernAudio.enabled),true);await page.waitForTimeout(250);assert.ok(await page.evaluate(()=>__westernAudio.masterGain>.5));
  assert.deepEqual(errors,[]);await page.close();
 }
} finally {await browser.close()}
