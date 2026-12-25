// מצלם את תוכן המסכים לקבצי תמונה. node render/ui/shoot.cjs <תיקיית יעד>
const {chromium}=require('playwright'),out=process.argv[2];(async()=>{const b=await chromium.launch();
for(const [n,m,w,h] of [['max-split','split',1600,600],['max-home','home',1600,600],['one-home','home',1280,720],['one-nav','nav',1280,720],['turn-nav','nav',800,1280],['turn-home','home',800,1280],['moto-nav','nav',1280,750]]){const p=await b.newPage({viewport:{width:w,height:h}});await p.goto('file://'+__dirname+'/ui.html?m='+m);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${out}/${n}.png`});await p.close()}
const p=await b.newPage({viewport:{width:720,height:1500}});await p.goto('file://'+__dirname+'/phone.html');await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:`${out}/phone.png`});
await b.close()})()
