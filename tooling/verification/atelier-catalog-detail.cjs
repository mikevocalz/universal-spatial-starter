// Run with the seeded Atelier storefront and Medusa already serving.
const assert=require('node:assert/strict'), {chromium}=require('playwright');
const base=process.env.ATELIER_TEST_ORIGIN ?? 'http://127.0.0.1:3000';
(async()=>{const b=await chromium.launch();try{
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const errors=[]; const failedImages=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.url().includes('/_next/image')&&r.status()>=400)failedImages.push(r.url());});
  await p.goto(base+'/shop'); await p.getByRole('button',{name:"Don't share"}).click({timeout:4500}).catch(()=>{});
  const main=p.locator('#main');
  const cards = main.getByRole('list', {name:'Furniture'}).getByRole('listitem');
  await p.waitForFunction(() => document.querySelectorAll('#main [role="listitem"]').length >= 12);
  await main.getByRole('button', {name:'Show more furniture'}).click();
  await p.waitForFunction(() => document.querySelectorAll('#main [role="listitem"]').length >= 24);
  for (const card of (await cards.all()).slice(0,24)) {
    const link = card.locator('a[href^="/products/"]');
    const handle = (await link.getAttribute('href')).split('/').at(-1);
    const photo = link.locator('img');
    if (handle === 'material-samples') {
      assert.equal(await photo.count(),0,'do not use another product’s image for the material samples');
      await link.getByText('No photo available').waitFor();
      continue;
    }
    assert.equal(await photo.count(),1,handle + ': expected exactly one catalog photograph');
    await photo.scrollIntoViewIfNeeded();
    const element = await photo.elementHandle();
    await p.waitForFunction((img) => img.complete && img.naturalWidth > 0, element);
    await element.dispose();
  }
  await main.getByRole('link',{name:/Basalt Fire Table/}).first().click();
  await p.waitForURL('**/products/basalt-fire-table',{waitUntil:'domcontentloaded'});
  await main.getByRole('heading',{name:'Basalt Fire Table',level:1}).waitFor();
  await p.waitForFunction(()=>[...document.querySelectorAll('#main img[alt*="Basalt"]')].some(i=>i.naturalWidth>0));
  await p.goto(base+'/products/arc-sofa');
  await main.getByRole('heading',{name:'Arc Modular Sofa',level:1}).waitFor();
  const chooser=main.getByRole('combobox',{name:/^Material,/}); await chooser.waitFor();
  assert.ok(await chooser.evaluate(el=>parseFloat(getComputedStyle(el).paddingRight)>=16),'chevron is inset');
  await chooser.press('Enter');
  const list=main.getByRole('listbox',{name:'Material'}); await list.waitFor();
  assert.equal(await list.getByRole('option').count(),5);
  assert.equal(await list.locator('img').count(),5);
  await p.waitForFunction(()=>[...document.querySelectorAll('[role="listbox"] img')].every(img=>img.naturalWidth>0));
  await p.keyboard.press('Escape'); await list.waitFor({state:'hidden'});
  assert.ok(await chooser.evaluate(el=>el===document.activeElement));
  await chooser.click();
  const titleY=await main.getByRole('heading',{name:'Arc Modular Sofa',level:1}).evaluate(el=>el.getBoundingClientRect().top);
  const gallery=main.getByRole('region',{name:'Product photography'});
  const galleryY=await gallery.evaluate(el=>el.getBoundingClientRect().top);
  assert.ok(titleY<galleryY);
  await list.getByRole('option',{name:'Terracotta velvet',exact:true}).click({trial:true});
  await list.getByRole('option',{name:'Sage wool',exact:true}).click();
  await gallery.getByText(/^Sage wool sample\./).waitFor();
  assert.match(await chooser.getAttribute('aria-label'),/Sage wool/);
  await gallery.getByRole('button',{name:'Show product photo 2'}).click();
  await gallery.getByRole('img',{name:/Arc Modular Sofa in a room/i}).waitFor();
  await p.setViewportSize({width:1440,height:960});
  await p.evaluate(()=>scrollTo(0,0));
  assert.deepEqual(errors,[]); assert.deepEqual(failedImages,[]);
  console.log('PASS: every actual photo in the first two Shop pages decodes, clicked Basalt has real detail photography, Arc starts with a readable mobile title, shared select changes the active finish, and photo 2 opens the real room view.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
