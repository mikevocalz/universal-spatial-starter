import assert from 'node:assert/strict'
import { chromium } from 'playwright';

// Run against a local production build without Medusa environment overrides.
// All identity and Medusa traffic is intercepted by the browser.
const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) && base.protocol === 'http:');
const origin = base.origin;
const stamp = new Date().toISOString();
const active = { id:'order_PROBE123456789', display_id: 412, total: 90, currency_code:'usd', status:'pending', fulfillment_status:'shipped', created_at:stamp, items:[] };
const delivered = { ...active, id:'order_PROBE456789123', display_id: 413, fulfillment_status:'delivered' };
const wordmark = 'Sign in to see your orders';
for (const signedIn of [false,true]) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE, headless: true });
  try {
    const context=await browser.newContext({ reducedMotion:'reduce' });
    const traffic=[];
    await context.route('**/*', (route) => (
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    ));
    await context.route('**/payload-api/**', (route) => {
      const {pathname}=new URL(route.request().url());
      if (pathname.endsWith('/get-session')) {
        return route.fulfill({status:200,json:signedIn ? {user:{id:'42',email:'synthetic@example.test',name:'Browser Test',emailVerified:true},session:{id:'session_proof',token:'synthetic-session',userId:'42',expiresAt:new Date(Date.now()+1_000_000).toISOString()}} : null});
      }
      if (pathname.endsWith('/auth/token')) return route.fulfill({status:200,json:{token:'synthetic-id-token'}});
      return route.fulfill({status:200,json:{}});
    });
    await context.route('http://localhost:9000/**', (route) => {
      const request=route.request(); const {pathname}=new URL(request.url());
      const headers={'access-control-allow-origin':origin, 'access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'};
      if (request.method()==='OPTIONS') return route.fulfill({status:204,headers});
      traffic.push([request.method(),pathname,request.headers().authorization]);
      let json={};
      if (pathname==='/store/identity/session') json={token:'synthetic-commerce-token',customer_id:'cus_synthetic',expires_at:new Date(Date.now()+1_000_000).toISOString()};
      if (pathname==='/store/identity/digital') json={grants:[]};
      if (pathname==='/store/orders') json={orders:[active,delivered],count:2};
      if (pathname==='/store/orders/'+active.id) json={order:active};
      if (pathname.endsWith('/status')) json={fulfillments:[],returns:[],exchanges:[]};
      if (pathname==='/store/return-reasons') json={return_reasons:[]};
      return route.fulfill({status:200,headers,json});
    });
    const page=await context.newPage();
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error' && /hydrat|server rendered html/i.test(message.text()))errors.push(message.text())});
    const paths=signedIn ? [['/orders','Order 412'],['/orders/'+active.id,'Order 412'],['/track','Order 412'],['/returns','Order 413']] : [
        ['/orders',wordmark], ['/track',wordmark], ['/returns',wordmark],
        ['/bag','Your bag is empty'], ['/checkout','Your bag is empty'],
        ['/checkout/confirm-order','No recent order on this device'],
      ];
    for (const [path,expected] of paths) {
      assert.equal((await page.goto(origin+path, {waitUntil:'domcontentloaded'})).status(), 200);
      await page.getByRole('heading',{name:expected,exact:true}).waitFor({timeout:14_000});
      console.log(path, signedIn?'signed-in fixture':'signed-out fixture',expected);
    }
    assert.deepEqual(errors,[]);
    if (signedIn) {
      const orderReads=traffic.filter(([method,path])=>method==='GET' && path.startsWith('/store/orders'));
      assert.ok(orderReads.length>=4);
      assert.ok(orderReads.every(([, , token])=>token==='Bearer synthetic-commerce-token'));
    } else {
      assert.deepEqual(traffic,[]);
    }
  } finally {
    await browser.close();
  }
}
