// npm run dev in another terminal, then node tests/r2-browser.mjs.
// Provider/account APIs are fixtures; movies use real TMDB data/artwork.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL || 'http://127.0.0.1:5173';
const shots=process.env.SHOTS_DIR || 'verification/screenshots-r2';
await mkdir(shots,{recursive:true});
const results=[];
const answer='Here is **a formatted answer** for you.\n\nThe same Sugar wallpaper and frosted glass stay in place. This deliberately long response tests instant skipping without losing **bold text**, `code`, or [a useful link](https://example.com).\n\n- First idea\n- Second idea\n\nYou can keep asking questions.';
async function fixtures(ctx,mode='full'){
 await ctx.addInitScript(mode=>{
  localStorage.setItem('sugar:tour','1');
  if(!sessionStorage.getItem('sugar:r2-fixture-mode')){
   localStorage.setItem('sugar:effects-mode:v1',mode);
   sessionStorage.setItem('sugar:r2-fixture-mode','1');
  }
  localStorage.setItem('sugar:ses',JSON.stringify({uid:'fixture-user',at:'fixture-access',rt:'fixture-refresh',exp:Math.floor(Date.now()/1000)+3600}));
  localStorage.setItem('sugar:acct',JSON.stringify({id:'fixture-user',user:'fixture',name:'Fixture',status:'on',color:'#6aa8ff',role:'member'}));
 },mode);
 await ctx.route('**/functions/v1/**',async route=>{
  await new Promise(resolve=>setTimeout(resolve,600));
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:answer}}],usage:{total_tokens:80}})});
 });
 await ctx.route('**/rest/v1/**',async route=>{
  const url=new URL(route.request().url());const table=url.pathname.split('/').at(-1);let body=[];
  if(table==='profiles')body=[{id:'fixture-user',username:'fixture',display:'Fixture',role:'member',color:'#6aa8ff',status:'on'}];
  if(table==='channels')body=[{id:1,name:'general',topic:'Sugar community',position:1},{id:2,name:'movies',topic:'',position:2}];
  if(table==='messages'&&!url.searchParams.get('channel_id')&&!url.searchParams.get('id'))body=[{id:100,user_id:'fixture-other',channel_id:2,content:'Baseline',created_at:new Date().toISOString()}];
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
}
async function test(name,run){
 if(process.env.TEST_FILTER&&!name.includes(process.env.TEST_FILTER))return;
 try{const detail=await run();results.push({name,status:'PASS',...detail});console.log('PASS',name)}
 catch(e){results.push({name,status:'FAIL',error:e.message.replace(/[A-Za-z0-9_-]{45,}/g,'[redacted]')});console.log('FAIL',name,e.message)}
}
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const [name,width,height] of [['desktop',1440,1000],['chromebook',1366,768]]){
 const ctx=await browser.newContext({viewport:{width,height},permissions:['notifications']});await fixtures(ctx);
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const go=async route=>{await p.goto(base+'/#'+route);await p.waitForSelector('html[data-sugar-ready=true]');await p.waitForTimeout(700)};
 await test(`${name}: bright unclipped title at rest/hover/proximity`,async()=>{
  await go('home');await p.waitForFunction(()=>document.documentElement.dataset.effects==='full');
  for(const hover of [false,true]){
   if(hover)await p.locator('.sugar-title-container').hover();else await p.mouse.move(10,height-10);
   await p.waitForTimeout(650);
   const metrics=await p.evaluate(()=>{
    const shiny=document.querySelector('.brand .shiny-text');const cs=getComputedStyle(shiny);
    const rect=shiny.getBoundingClientRect();
    const g=document.querySelector('.variable-proximity [data-word]')?.children[2]?.getBoundingClientRect();
    return {line:parseFloat(cs.lineHeight),font:parseFloat(cs.fontSize),gradient:shiny.style.backgroundImage,gBottom:g?.bottom,bottom:rect.bottom};
   });
   assert.ok(metrics.line>metrics.font*1.15);
   assert.ok(metrics.gBottom<=metrics.bottom,'g must fit inside the paint box');
   assert.ok(metrics.gradient.includes('212, 239, 255')||hover);
  }
 });
 await test(`${name}: AI fresh/working/conversation layout and formatted instant Skip`,async()=>{
  await go('ai');
  const history=await p.locator('#ai-hist').boundingBox();const panel=await p.locator('.sugar-ai-panel').boundingBox();
  const header=await p.locator('.ai-h').boundingBox();const composer=await p.locator('.ai-comp').boundingBox();
  assert.ok(history.x+history.width+8<=panel.x,'History must be beside the chat panel');
  assert.ok(header.x>=panel.x&&header.x+header.width<=panel.x+panel.width+1);
  assert.ok(composer.y+composer.height<=panel.y+panel.height);
  assert.equal(await p.locator('.sugar-quota summary').evaluate(node=>getComputedStyle(node).listStyleType),'none');
  await p.locator('#ai-in').fill('Explain the new glass layout.');await p.locator('#ai-in').press('Enter');
  await p.waitForSelector('.fold-send[aria-busy=true]');
  await p.waitForSelector('.thought-line[data-working]');
  await p.waitForSelector('.ai-m.a .sugar-skip');
  await p.waitForSelector('.ai-m.a .text-type__char');
  const bubble=p.locator('.ai-m.a .ai-b').last();
  await bubble.getByRole('button',{name:'Skip typing'}).click();
  assert.equal(await bubble.locator('.text-type').count(),0);
  assert.ok((await bubble.innerText()).includes('You can keep asking questions.'));
  assert.equal(await bubble.locator('b').first().innerText(),'a formatted answer');
  assert.equal(await bubble.locator('code').first().innerText(),'code');
  assert.equal(await bubble.locator('a').getAttribute('href'),'https://example.com');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 });
 await test(`${name}: meowity Skip preserves full Markdown`,async()=>{
  await go('home');await p.locator('#pet-fab').click();
  await p.locator('.pet-f input').fill('Explain with formatting.');await p.locator('.pet-f input').press('Enter');
  const reply=p.locator('.pet-m.a').last();await reply.locator('.sugar-skip').waitFor();
  await reply.getByRole('button',{name:'Skip typing'}).click();
  assert.equal(await reply.locator('.text-type').count(),0);
  assert.ok((await reply.innerText()).includes('You can keep asking questions.'));
  assert.equal(await reply.locator('b').first().innerText(),'a formatted answer');
  await p.screenshot({path:`${shots}/after-${name}-meowity-skipped.png`});
  await p.locator('.pet-h button').last().click();
 });
 await test(`${name}: server notification glass and real saved toggle`,async()=>{
  await go('chat');const bell=p.locator('.bell-toggle__button');await bell.waitFor();await bell.click();
  assert.equal(await bell.getAttribute('aria-pressed'),'true');
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('sugar:server-notifications:v1')).prefs['sugar-hq']),true);
  assert.ok((await bell.evaluate(node=>getComputedStyle(node).backdropFilter)).includes('blur'));
  assert.ok((await bell.innerText()).includes('Notifications on'));
  await bell.click();assert.equal(await bell.getAttribute('aria-pressed'),'false');
 });
 await test(`${name}: real liquid backdrop fills hero; orbit/arrows/drag/keys/loop and mode selection sync`,async()=>{
  await go('movies');await p.waitForSelector('.mvh .liquid-drag__canvas');
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('.mvh .liquid-drag__canvas')).visibility==='visible');
  const hero=await p.locator('.mvh').boundingBox(),surface=await p.locator('.mvh .liquid-drag').boundingBox();
  assert.ok(Math.abs(hero.width-surface.width)<2&&Math.abs(hero.height-surface.height)<2,'LiquidDrag must fill the hero, not be a small panel');
  assert.equal(await p.locator('.sugar-movie-liquid').count(),0);
  const id=()=>p.locator('[data-selected-movie]').getAttribute('data-selected-movie');
  const first=await id();
  await p.locator('[data-orbit-item="1"]').focus();await p.locator('[data-orbit-item="1"]').press('Enter');
  await p.waitForTimeout(1000);assert.notEqual(await id(),first);
  assert.equal(await p.locator('[data-orbit-item="1"]').getAttribute('aria-pressed'),'true');
  await p.locator('.mvh [aria-label="Next slide"]').click();await p.waitForTimeout(1000);
  const beforeDrag=await id();
  await p.mouse.move(surface.x+surface.width*.82,surface.y+surface.height*.65);await p.mouse.down();
  await p.mouse.move(surface.x+surface.width*.25,surface.y+surface.height*.65,{steps:18});
  await p.screenshot({path:`${shots}/after-${name}-hero-liquid-distortion.png`});
  await p.mouse.up();await p.waitForTimeout(1100);assert.notEqual(await id(),beforeDrag);
  await p.locator('[data-orbit-item="0"]').focus();await p.locator('[data-orbit-item="0"]').press('Enter');await p.waitForTimeout(1000);
  await p.locator('.mvh .liquid-drag').focus();await p.locator('.mvh .liquid-drag').press('ArrowLeft');await p.waitForTimeout(1000);
  assert.equal(await p.locator('[data-orbit-item]').last().getAttribute('aria-pressed'),'true','Left from first must loop to last');
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('sugar:effects-mode-set',{detail:{mode:'light'}})));
  await p.waitForSelector('.mvh-light');
  await p.locator('.mvh [aria-label="Next slide"]').click();
  const lightId=await id();
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('sugar:effects-mode-set',{detail:{mode:'full'}})));
  await p.waitForSelector('.mvh .liquid-drag__canvas');
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('.mvh .liquid-drag__canvas')).visibility==='visible');
  assert.equal(await id(),lightId);
  assert.ok((await p.locator('.mvh .liquid-drag__status').innerText()).startsWith('1 of'),'Mode switch must preserve selected slide, not just its title');
  await p.getByRole('button',{name:'Movie details',exact:true}).click();
  await p.waitForFunction(()=>!document.getElementById('mv-detail').hidden);
  assert.equal(await p.locator('.mvh').count(),0,'Original movie details must remain accessible');
  await p.screenshot({path:`${shots}/after-${name}-movie-details.png`});
 });
 await test(`${name}: saved manual light/full and automatic Settings switches`,async()=>{
  await go('settings');await p.locator('#sugar-effect-settings').scrollIntoViewIfNeeded();
  await p.getByRole('switch',{name:'Light effects',exact:true}).click();
  await p.waitForFunction(()=>document.documentElement.dataset.effects==='light');
  assert.equal(await p.evaluate(()=>localStorage.getItem('sugar:effects-mode:v1')),'light');
  await p.reload();await p.waitForSelector('html[data-sugar-ready=true]');
  await p.waitForFunction(()=>document.documentElement.dataset.effects==='light');
  assert.equal(await p.getByRole('switch',{name:'Light effects',exact:true}).getAttribute('aria-checked'),'true');
  await p.locator('#sugar-effect-settings').scrollIntoViewIfNeeded();
  await p.getByRole('switch',{name:'Light effects',exact:true}).click();
  await p.waitForFunction(()=>document.documentElement.dataset.effects==='full');
  assert.equal(await p.evaluate(()=>localStorage.getItem('sugar:effects-mode:v1')),'full');
  await p.getByRole('switch',{name:'Automatic light effects',exact:true}).click();
  assert.equal(await p.evaluate(()=>localStorage.getItem('sugar:effects-mode:v1')),'auto');
 });
 await test(`${name}: no uncaught page errors`,async()=>{assert.deepEqual(errors,[])});
 await ctx.close();
}
await browser.close();
// Graphics-disabled is a separate browser process, not an emulated screenshot.
const safe=await chromium.launch({headless:true,args:['--no-sandbox','--disable-gpu','--disable-webgl','--disable-webgl2']});
for(const [name,width,height] of [['desktop',1440,1000],['chromebook',1366,768]]){
 const ctx=await safe.newContext({viewport:{width,height}});await fixtures(ctx,'full');
 const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:6});
 await test(`${name}: WebGL disabled + 6x CPU throttle keeps visible animated AI/snow/404`,async()=>{
  await p.goto(base+'/#ai');await p.waitForSelector('html[data-sugar-ready=true]');
  await p.waitForFunction(()=>document.documentElement.dataset.effects==='light');
  assert.equal(await p.locator('#sugar-header-orb canvas').count(),0);
  const frames=await p.evaluate(()=>document.getAnimations().filter(a=>a.effect?.target?.closest('#sugar-snow,#sugar-header-orb')).map(a=>({name:a.animationName,time:a.currentTime})));
  assert.ok(frames.length>0,'Fallback effects must visibly animate, not just show a static image');
  await p.waitForTimeout(800);
  const later=await p.evaluate(()=>document.getAnimations().filter(a=>a.effect?.target?.closest('#sugar-snow,#sugar-header-orb')).map(a=>a.currentTime));
  assert.ok(later.some((time,i)=>time>frames[i]?.time));
  await p.screenshot({path:`${shots}/after-${name}-no-webgl-ai-cpu6.png`});
  await p.goto(base+'/#movies');await p.waitForSelector('.mvh-light');
  await p.waitForFunction(()=>document.querySelector('.mvh-light__layer.is-current img')?.naturalWidth>0);
  assert.equal(await p.locator('.mvh canvas').count(),0);
  assert.equal(await p.locator('.mvh').evaluate(node=>getComputedStyle(node).animationName),'none','Light mode must not retain the software-compositor scaled entrance clip');
  const before=await p.locator('[data-selected-movie]').getAttribute('data-selected-movie');
  await p.locator('.mvh [aria-label="Next slide"]').click();
  assert.notEqual(await p.locator('[data-selected-movie]').getAttribute('data-selected-movie'),before);
  await p.waitForTimeout(800);
  await p.locator('.mvh-light').focus();await p.locator('.mvh-light').press('ArrowLeft');
  assert.equal(await p.locator('[data-selected-movie]').getAttribute('data-selected-movie'),before);
  const lightBox=await p.locator('.mvh-light').boundingBox();
  await p.mouse.move(lightBox.x+lightBox.width*.8,lightBox.y+lightBox.height*.65);await p.mouse.down();
  await p.mouse.move(lightBox.x+lightBox.width*.3,lightBox.y+lightBox.height*.65,{steps:12});await p.mouse.up();
  assert.notEqual(await p.locator('[data-selected-movie]').getAttribute('data-selected-movie'),before);
  await p.waitForFunction(()=>document.querySelector('.mvh-light__layer.is-current img')?.naturalWidth>0);
  // Selection changes immediately; the artwork deliberately crossfades.
  // Capture the settled slide, not a title/new-artwork transition frame.
  await p.waitForTimeout(1600);
  assert.equal(await p.locator('.mvh-light__layer.is-current').evaluate(node=>Number(getComputedStyle(node).opacity)),1);
  await p.screenshot({path:`${shots}/after-${name}-no-webgl-movie-cpu6.png`});
  await p.goto(base+'/#not-a-real-route');await p.waitForSelector('.sugar-404-content');
  assert.equal(await p.locator('.sugar-404-number canvas').count(),0);
  assert.ok((await p.locator('.sugar-404-number').innerText()).includes('404'));
  await p.screenshot({path:`${shots}/after-${name}-no-webgl-404-cpu6.png`});
  await p.getByRole('button',{name:'Back to home'}).click();
  assert.equal(await p.evaluate(()=>document.body.dataset.page),'home');
  return {cpuThrottlingRate:6,webglDisabled:true,animatedFallbacks:frames.map(f=>f.name)};
 });
 await ctx.close();
}
await safe.close();
const adaptive=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await test('Automatic mode: real context loss safely replaces the heavy effects',async()=>{
 const ctx=await adaptive.newContext({viewport:{width:1366,height:768}});await fixtures(ctx,'full');const p=await ctx.newPage();
 await p.goto(base+'/#ai');await p.waitForSelector('#sugar-snow canvas');
 const supported=await p.evaluate(()=>{
  const canvas=document.querySelector('#sugar-snow canvas');const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
  const ext=gl?.getExtension('WEBGL_lose_context');ext?.loseContext();return !!ext;
 });
 assert.equal(supported,true);
 await p.waitForFunction(()=>document.documentElement.dataset.effects==='light');
 assert.equal(await p.locator('#sugar-header-orb canvas').count(),0);
 await p.screenshot({path:`${shots}/after-chromebook-context-loss.png`});await ctx.close();
});
await test('Automatic mode: sustained low frame cadence under CPU throttling activates light effects',async()=>{
 const ctx=await adaptive.newContext({viewport:{width:1366,height:768}});await fixtures(ctx,'auto');
 await ctx.addInitScript(()=>{
  Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>8});
  Object.defineProperty(navigator,'deviceMemory',{get:()=>8});
  // Controlled slow cadence tests the live sampler, separate from CPU throttle.
  const frame=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>frame(()=>setTimeout(()=>callback(performance.now()),80));
 });
 const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:6});
 await p.goto(base+'/#ai');await p.waitForSelector('html[data-sugar-ready=true]');
 await p.waitForFunction(()=>document.documentElement.dataset.effects==='light',null,{timeout:22000});
 await p.goto(base+'/#settings');await p.locator('#sugar-effect-settings').scrollIntoViewIfNeeded();
 assert.ok((await p.locator('#sugar-effect-settings').innerText()).includes('low-fps'));
 await p.screenshot({path:`${shots}/after-chromebook-cpu6-low-fps-auto.png`});await ctx.close();
 return {cpuThrottlingRate:6,controlledRafDelayMs:80};
});
await test('Automatic mode: reduced-motion preference uses gentle animated fallback',async()=>{
 const ctx=await adaptive.newContext({viewport:{width:1366,height:768},reducedMotion:'reduce'});await fixtures(ctx,'auto');
 const p=await ctx.newPage();await p.goto(base+'/#ai');await p.waitForSelector('html[data-sugar-ready=true]');
 await p.waitForFunction(()=>document.documentElement.dataset.effects==='light');
 assert.ok(await p.evaluate(()=>document.getAnimations().some(a=>a.playState==='running'&&a.effect?.target?.closest('#sugar-header-orb'))));
 await p.screenshot({path:`${shots}/after-chromebook-reduced-motion.png`});await ctx.close();
});
for(const mode of ['full','light']){
 await test(`Mobile: ${mode} hero touch swipe and arrows clear floating corner buttons`,async()=>{
  const ctx=await adaptive.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});await fixtures(ctx,mode);
  const p=await ctx.newPage();await p.goto(base+'/#movies');await p.waitForSelector('.mvh');
  if(mode==='full')await p.waitForFunction(()=>getComputedStyle(document.querySelector('.mvh .liquid-drag__canvas')).visibility==='visible');
  const arrow=await p.locator('.mvh [aria-label="Next slide"]').boundingBox();
  const gallery=await p.locator('#toggle').boundingBox();
  assert.ok(arrow.y+arrow.height<gallery.y||arrow.y>gallery.y+gallery.height,'Arrow must not overlap the fixed gallery button');
  await p.locator('.mvh').scrollIntoViewIfNeeded();
  const visibleArrow=await p.locator('.mvh [aria-label="Next slide"]').boundingBox();
  assert.ok(visibleArrow.y+visibleArrow.height<gallery.y,'Visible arrow must stay above the fixed gallery button');
  const surface=p.locator(mode==='full'?'.mvh .liquid-drag':'.mvh-light');const box=await surface.boundingBox();
  const before=await p.locator('[data-selected-movie]').getAttribute('data-selected-movie');
  // Below the orbit but above the action buttons. Chrome touch targeting
  // deliberately expands buttons' hit areas; do not start a swipe on one.
  const cdp=await ctx.newCDPSession(p);const y=box.y+box.height*.4;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.8,y}]});
  for(let i=1;i<=12;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width*(.8-.05*i),y}]});await p.waitForTimeout(30)}
  await p.screenshot({path:`${shots}/after-mobile-${mode}-hero-touch.png`});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(1000);
  assert.notEqual(await p.locator('[data-selected-movie]').getAttribute('data-selected-movie'),before);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await ctx.close();
 });
}
await adaptive.close();
await writeFile(`${shots}/r2-results.json`,JSON.stringify(results,null,2));
console.log(`${results.filter(r=>r.status==='PASS').length}/${results.length} PASS`);
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
