import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
await fs.mkdir('qa-output',{recursive:true});
try {
 for(const [role,id] of [['daniel',0],['vera',1]])for(const [layout,width,height] of [['portrait',390,844],['landscape',844,390]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:8000/western-stunt-lab-004-'+role+'.html');
  await page.waitForFunction(()=>window.__western3d?.ready===true||window.__western3dError,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>window.__western3dError||null),null);
  const check=await page.evaluate(()=>{let b=document.querySelector('#stageWrap').getBoundingClientRect();return {w:b.width,h:b.height,ww:innerWidth,wh:innerHeight,player:__stunt.player,target:__stunt.target,portrait:document.getElementById('portrait').naturalWidth,render:document.querySelector('#stageWrap').classList.contains('render3d'),slow:getComputedStyle(document.getElementById('slow')).display,retry:document.getElementById('again').hidden,scroll:document.documentElement.scrollHeight,phase:document.body.dataset.phase}});
  console.log(role,layout,check);assert.ok(check.render&&check.portrait>0&&check.w===check.ww&&Math.abs(check.h-check.wh)<=2&&check.scroll<=check.wh+2&&check.slow==='none'&&check.retry&&check.phase==='ready');assert.equal(check.player,id);assert.equal(check.target,1-id);
  await page.screenshot({path:'qa-output/'+role+'-'+layout+'-ready.png'});
  const cdp=await page.context().newCDPSession(page);const x=width*.28,y=height*.5;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await page.waitForTimeout(70);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+100,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>__stunt.phase!=='ready');
  const result=await page.evaluate(()=>{let a=__stunt;for(let i=0;i<2400&&a.phase!=='done';i++)a.step();return {phase:a.phase,score:a.score,force:a.force,finite:a.actors.every(x=>Object.values(x.points).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)))}});console.log(role,layout,result);assert.equal(result.phase,'done');assert.ok(result.finite&&result.score>=0&&result.score<=100&&result.force>0);
  await page.waitForTimeout(1600);assert.equal(await page.evaluate(()=>window.__western3dError||null),null);assert.ok(await page.locator('#again').isVisible());
  await page.screenshot({path:'qa-output/'+role+'-'+layout+'-hug.png'});
  await page.locator('#again').tap();assert.equal(await page.evaluate(()=>__stunt.phase),'ready');assert.ok(!(await page.locator('#again').isVisible()));
  assert.deepEqual(errors,[]);await page.close();
 }
} finally {await browser.close()}
