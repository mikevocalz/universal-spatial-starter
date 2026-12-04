import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const today=new Date().toISOString();
// Loopback-only local Next production builds, with all identity and commerce traffic intercepted.
const origins=process.argv.slice(2);
assert.ok(origins.length===1||origins.length===2,'Supply one or two loopback build origins.');
for(const origin of origins) {
  const url=new URL(origin);
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&url.protocol==='http:'&&url.origin===origin);
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true});
try {
for(const width of [390,1440]) {
 const outcomes=[];
 for(const origin of origins) {
  const stages=[];
  for(const signedIn of [false,true]) {
   const context=await browser.newContext({viewport:{width,height:850},reducedMotion:'reduce'});
   const requests=[];
   let ids=['prod_fixture','prod_removed'];
   let reads=0;
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   await context.route('**/payload-api/**',async route=>{
     const p=new URL(route.request().url()).pathname;
     if(p.endsWith('/get-session')) {
       await new Promise(r=>setTimeout(r,500));
       return route.fulfill({status:200,json:signedIn?{user:{id:'42',email:'wishlist@example.test',name:'Fixture',emailVerified:true},session:{id:'fixture',token:'fixture',userId:'42',expiresAt:new Date(Date.now()+2e6).toISOString()}}:null});
     }
     if(p.endsWith('/wishlists/mine')) {
       requests.push('mine');
       if(++reads===1) return route.fulfill({status:503,json:{}});
       return route.fulfill({status:200,json:{wishlist:{productIds:ids}}});
     }
     if(p.endsWith('/wishlists/toggle')) {
       const {productId,saved}=route.request().postDataJSON();
       assert.equal(saved,false);assert.ok(ids.includes(productId));
       requests.push(productId);ids=ids.filter(x=>x!==productId);
       return route.fulfill({status:200,json:{wishlist:{productIds:ids}}});
     }
     if(p.endsWith('/auth/token')) return route.fulfill({status:200,json:{token:'fixture-auth'}});
     return route.fulfill({status:200,json:{}});
   });
   await context.route('http://localhost:9000/**',route=>{
     const {pathname}=new URL(route.request().url());
     const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
     if(route.request().method()==='OPTIONS') return route.fulfill({status:204,headers});
     requests.push(pathname);
     let json={};
     if(pathname==='/store/regions')json={regions:[{id:'reg_us',name:'United States',currency_code:'usd',countries:[{iso_2:'us'}]}]};
     if(pathname==='/store/products')json={products:ids.includes('prod_fixture')?[{id:'prod_fixture',title:'Fixture Chair',handle:'fixture-chair',description:'A test chair',thumbnail:'/brand/plainsawn-mark.svg',images:[],options:[],variants:[{id:'variant_fixture',title:'Default',options:[],manage_inventory:false,calculated_price:{calculated_amount:230,currency_code:'usd'}}],created_at:today}]:[]};
     return route.fulfill({status:200,headers,json});
   });
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const result=await page.goto(origin+'/wishlist',{waitUntil:'domcontentloaded'});
   assert.equal(result.status(),200);
   assert.match(await result.text(),/Loading your wishlist/);
   const h1=page.getByRole('heading',{name:'Saved',exact:true});
   await h1.waitFor();
   const rect=await h1.boundingBox();
   if(!signedIn){
      await page.getByRole('heading',{name:'Sign in to save pieces'}).waitFor();
      const href=await page.getByRole('link',{name:'Sign in',exact:true}).last().getAttribute('href');
      assert.match(href,/sign-in/);assert.deepEqual(requests,[]);
      stages.push({rect,href,signedIn,errors});
   } else {
      await page.getByRole('heading',{name:'Your wishlist did not load'}).waitFor();
      const retry=page.getByRole('button',{name:'Try again'});
      await retry.focus();await page.keyboard.press('Enter');
      const product=page.getByRole('link',{name:/Fixture Chair/});
      await product.waitFor();
      const href=await product.getAttribute('href');
      assert.equal(href,'/products/fixture-chair');
      await page.getByRole('listitem').filter({hasText:'No longer sold'}).waitFor();
      const rows=await page.getByRole('listitem').filter({has:page.getByRole('button',{name:/from your wishlist/})}).allTextContents();
      assert.equal(rows.length,2);
      assert.match(rows.join(' '),/\$230/);
      for(const name of ['No longer sold','Fixture Chair']){
       const button=page.getByRole('button',{name:'Remove '+name+' from your wishlist'});
       await button.focus();await page.keyboard.press('Enter');await button.waitFor({state:'detached'});
      }
      await page.getByRole('heading',{name:'Nothing saved yet'}).waitFor();
      assert.equal(await page.getByRole('link',{name:'Browse the shop'}).getAttribute('href'),'/shop');
      assert.deepEqual(requests.filter(x=>x==='mine'||x.startsWith('prod_')),['mine','mine','prod_removed','prod_fixture']);
      stages.push({rect,href,rows,signedIn,errors});
   }
   assert.deepEqual(errors,[]);
   await context.close();
  }
  outcomes.push(stages);
 }
 if(outcomes.length===2)assert.deepEqual(outcomes[0],outcomes[1]);
 console.log(width,JSON.stringify(outcomes));
}
} finally {
  await browser.close();
}
