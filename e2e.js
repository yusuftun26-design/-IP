const {chromium}=require('playwright');const {spawn}=require('child_process');const fs=require('fs');
const P='/tmp/sip2-shots/';fs.rmSync(P,{recursive:true,force:true});fs.mkdirSync(P,{recursive:true});
const DIR='/tmp/sip2-e2e';fs.rmSync(DIR,{recursive:true,force:true});
const srv=spawn('node',['server.js'],{cwd:'/tmp/sip2',env:{...process.env,PORT:'3112',DATA_DIR:DIR}});
const U='http://localhost:3112/';const errs=[];
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function mk(b,geo){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,geolocation:geo,permissions:['geolocation'],locale:'tr-TR'});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/tile|ERR_|Failed to load resource/.test(m.text()))errs.push(m.text())});return p}
async function login(p,role,phone,name){await p.goto(role==='admin'?U+'#/yonetim':U);if(role==='admin')await p.reload();await p.waitForSelector('.auth');
 if(role==='driver')await p.click('[data-r=driver]');
 await p.fill('#ph',phone);if(name&&await p.$('#nm'))await p.fill('#nm',name);await p.click('[data-a=auSend]');await p.waitForSelector('#otp');
 const code=await p.evaluate(()=>AU.dev);await p.fill('#otp',code);await p.waitForFunction(()=>ST.token&&ST.me,null,{timeout:8000})}
(async()=>{
 await sleep(1200);const b=await chromium.launch();
 const cu=await mk(b,{latitude:40.9916,longitude:29.0245}),dr=await mk(b,{latitude:41.0,longitude:29.03}),ad=await mk(b,{latitude:41,longitude:29});
 await cu.goto(U);await cu.waitForSelector('.auth');await cu.screenshot({path:P+'01-login.png'});
 await login(cu,'customer','532 111 22 33','Ayşe Yılmaz');await cu.waitForSelector('.sheet');await sleep(600);await cu.screenshot({path:P+'02-cust-home.png'});ok(await cu.$('text=Merhaba, Ayşe'),'müşteri ana sayfa');
 // sürücü başvurusu
 await login(dr,'driver','532 111 22 44','Ali Demir');await dr.waitForSelector('text=Sürücü başvurusu');
 await dr.fill('[data-m=plate]','34 ABC 123');
 for(const k of ['kimlik','ehliyet','ruhsat','selfie','sabika']){await dr.setInputFiles(`[data-k=${k}]`,'/tmp/doc.png');await dr.waitForFunction(k=>ST.me.driver.docs.includes(k),k,{timeout:8000});await sleep(250)}
 await dr.screenshot({path:P+'03-driver-onboard.png',fullPage:false});
 await dr.click('[data-a=submitApp]');await dr.waitForSelector('text=Başvurun inceleniyor');ok(true,'sürücü başvurusu gönderildi');await dr.screenshot({path:P+'04-driver-pending.png'});
 // yönetici onayı
 await login(ad,'admin','555 000 00 00');await ad.setViewportSize({width:1280,height:800});await ad.waitForSelector('.adm');await sleep(500);await ad.screenshot({path:P+'05-admin-dash.png'});
 await ad.click('.side >> text=Sürücüler');await ad.waitForSelector('text=Ali Demir');await ad.click('[data-a=drvOpen]');await ad.waitForSelector('.docs img');await sleep(500);await ad.screenshot({path:P+'06-admin-driver.png'});
 await ad.click('[data-a=drvApprove]');await dr.waitForSelector('text=Sipariş aranıyor',{timeout:10000}).catch(()=>{});await sleep(800);
 await dr.reload();await dr.waitForSelector('.pill-online',{timeout:8000});ok(true,'sürücü onaylandı, ana ekran açıldı');
 await dr.click('[data-a=toggleOnline]');await dr.waitForFunction(()=>ST.me.driver.online,null,{timeout:6000});
 // müşteri sipariş (haritaya dokunarak)
 await cu.click('[data-a=newOrder] >> nth=0');await cu.waitForSelector('#pickIn');await sleep(500);
 await cu.evaluate(async()=>{M.onTap({lat:40.9916,lng:29.0245});await new Promise(r=>setTimeout(r,500));ACT.nwMyLoc&&0;});
 await sleep(900);await cu.evaluate(()=>{NW.active='drop';M.onTap({lat:41.043,lng:29.0075})});await sleep(900);
 await cu.screenshot({path:P+'07-new-step1.png'});
 await cu.click('[data-a=nwNext]');await cu.waitForSelector('text=Araç seç');await sleep(400);
 await cu.fill('#descIn','4 koli ve bir buzdolabı');await cu.click('[data-a=nwAi]');await cu.waitForSelector('text=Panelvan öneriyorum');await cu.screenshot({path:P+'08-new-step2.png'});
 await cu.evaluate(()=>{NW.veh='moto';render(true)});
 await cu.click('[data-a=nwStep3]');await cu.waitForSelector('text=Son adım');await cu.fill('[data-m="nw.note"]','Evrak zarfı, 3. kat');await cu.screenshot({path:P+'09-new-step3.png'});
 await cu.click('[data-a=nwSubmit]');await cu.waitForSelector('text=Sürücü aranıyor',{timeout:8000});ok(true,'sipariş verildi');
 // sürücü görür
 await dr.evaluate(()=>{});await dr.waitForSelector('.oc',{timeout:8000});await sleep(500);await dr.screenshot({path:P+'10-driver-feed.png'});ok(true,'sürücü siparişi canlı gördü');
 await dr.click('.oc');await dr.waitForSelector('[data-a=sendBid]');await sleep(600);await dr.screenshot({path:P+'11-driver-order.png'});
 await dr.click('[data-a=bidAdj][data-d="10"]');await dr.click('[data-a=sendBid]');await sleep(800);
 await cu.waitForSelector('text=Gelen teklifler',{timeout:8000});await sleep(400);await cu.screenshot({path:P+'12-cust-bids.png'});ok(true,'müşteri teklif gördü');
 await cu.click('[data-a=acceptBid]');await cu.waitForSelector('.pin',{timeout:8000});await sleep(700);await cu.screenshot({path:P+'13-cust-tracking.png'});
 const pin=await cu.evaluate(()=>document.querySelector('.pin').textContent.trim());
 await dr.goto(U+'#/d/job');await dr.waitForSelector('[data-a=doPickup]');await sleep(500);await dr.screenshot({path:P+'14-driver-job.png'});
 await dr.click('[data-a=doPickup]');await dr.waitForSelector('#pinIn');await dr.fill('#pinIn',pin);await dr.click('[data-a=doDeliver]');await dr.waitForSelector('text=Teslimat tamamlandı');await dr.screenshot({path:P+'15-driver-done.png'});ok(true,'teslimat tamamlandı');
 await dr.click('#modal [data-a=closeModal].btn');
 await cu.reload();await cu.waitForSelector('text=Sürücüyü puanla',{timeout:8000});await cu.click('[data-a=setStar][data-n="5"]');await cu.click('[data-a=rate]');await cu.waitForSelector('text=Puanın');ok(true,'puanlandı');await cu.screenshot({path:P+'16-cust-delivered.png'});
 for(const [h,n] of [['d/wallet','17-wallet'],['d/pro','18-pro'],['d/heat','19-heat'],['d/bonus','20-bonus'],['d/me','21-driver-me'],['d/help','22-help']]){await dr.goto(U+'#/'+h);await sleep(900);await dr.screenshot({path:P+n+'.png'})}
 await cu.goto(U+'#/c/orders');await sleep(600);await cu.screenshot({path:P+'23-cust-orders.png'});
 await cu.goto(U+'#/c/me');await sleep(400);
 await dr.goto(U+'#/d/feed');await dr.click('[data-a=feedSet]');await sleep(300);
 for(const [h,n] of [['a/orders','24-admin-orders'],['a/money','25-admin-money'],['a/settings','26-admin-settings'],['a/live','27-admin-live']]){await ad.goto(U+'#/'+h);await sleep(900);await ad.screenshot({path:P+n+'.png'})}
 console.log('JS hataları:',JSON.stringify(errs));
 await b.close();srv.kill();
})().catch(async e=>{console.error('HATA',e.message);console.log('JS hataları:',JSON.stringify(errs));srv.kill();process.exit(1)});
