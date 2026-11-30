const assert=require('node:assert/strict'); const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({headless:true}); const p=await b.newPage({viewport:{width:390,height:844}}); const failures=[]; p.on('pageerror',e=>failures.push([new URL(p.url()).pathname,e.message.split('\n')[0]]));
try{
const base=process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000', nav=()=>p.locator('nav[aria-label="Primary"]:visible');
assert.equal((await p.goto(base+'/home',{timeout:60000})).status(),200);
await p.locator('main a[href^="/products/"]').first().waitFor({timeout:60000});
await p.locator('#consent-dock section[aria-labelledby="consent-prompt-heading"]').waitFor();
assert.equal(await nav().count(),1);
assert.deepEqual(await nav().locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['/home','/shop','/spaces','/wishlist','/bag']);
assert.equal((await nav().boundingBox()).width,390);
assert.ok(await p.locator('main a[href="/showroom"]').count());
if (process.env.ATELIER_MOBILE_SCREENSHOT) await p.screenshot({path:process.env.ATELIER_MOBILE_SCREENSHOT});
for (const [width,expected] of [[839,'tabs'],[840,'rail'],[1440,'rail']]) {
 await p.setViewportSize({width,height:960});
 await p.locator('[data-shell="'+expected+'"]:visible').waitFor({timeout:8000}); assert.equal(await nav().count(),1);
}
let rail=await nav().boundingBox(), foot=await p.locator('[data-shell="rail-menu"]').boundingBox(), primary=await p.locator('[data-shell="rail-primary"]').boundingBox();
const button=nav().getByRole('button',{name:/menu/i}); let menu=await button.boundingBox();
assert.ok(rail.x>1000); assert.equal(Math.round(rail.y+rail.height-menu.y-menu.height),20); assert.equal(Math.round(menu.y-(primary.y+primary.height)),40);
await button.click();
for(const name of ['Account','Inbox']) await p.getByRole('link',{name,exact:true}).filter({visible:true}).first().waitFor();
if (process.env.ATELIER_DESKTOP_SCREENSHOT) await p.screenshot({path:process.env.ATELIER_DESKTOP_SCREENSHOT});
for(const route of ['/shop','/spaces','/wishlist','/bag','/account','/inbox','/showroom']){
 assert.equal((await p.goto(base+route,{timeout:60000})).status(),200,route);
 await p.locator('#consent-dock section[aria-labelledby="consent-prompt-heading"]').waitFor();
}
assert.deepEqual(failures,[]);
console.log('PASS: mobile Home and published product links, five destinations, 839/840 cutoff, measured 20/40px desktop rail, Account and Inbox drawer links, seven direct routes and first-visit consent without hydration errors');
}finally{await b.close()}})().catch(err=>{console.error(err);process.exitCode=1});
