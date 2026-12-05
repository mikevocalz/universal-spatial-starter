// Server-render the actual Journal views behind synthetic index/article/author
// HTTP routes. A browser exercises the links without JS; no CMS writes.
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const Module = require('node:module');
const { build } = require('esbuild');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const fixture = `
import {renderToStaticMarkup} from 'react-dom/server';
import {JournalIndex,JournalArticle,JournalAuthor} from './apps/web/components/journal/JournalRead';
import {projectJournalArticle} from './packages/payload/src/blog/public-projection';
const author={slug:'atelier',_status:'published',displayName:'Atelier editorial',kind:'organization',email:'private-not-for-web@example.invalid'};
const draft={_status:'draft',slug:'unreleased',title:'Unreleased copy',language:'en',authors:[author],publishedAt:'2026-11-11T00:00:00Z',sections:[{paragraph:'Not public'}]};
const story={...draft,_status:'published',slug:'daylight',language:'es',title:'A room in daylight',excerpt:'Fixture reading page',sections:[{heading:'In the morning',paragraph:'<script>alert(1)</script> is plain fixture text.'}]};
const articles=[story,draft].map(entry=>projectJournalArticle(entry,new Date('2026-12-04T00:00:00Z'))).filter(Boolean);
export function render(url) {
 if(url==='/blog') return renderToStaticMarkup(<JournalIndex stories={articles}/>);
 const article = articles.find(item=>url==='/blog/'+item.slug);
 const thread={locked:false,comments:[
  {id:'1',parentId:null,depth:0,body:'Lovely oak.',createdAt:'2026-12-01T00:00:00Z',author:{name:'Ana',initials:'A'}},
  {id:'2',parentId:'1',depth:1,body:'<b>Agreed</b>',createdAt:'2026-12-02T00:00:00Z',author:{name:'Ben',initials:'B'}}]};
 if(article) return renderToStaticMarkup(<JournalArticle story={article} thread={thread}/>);
 const profile = articles.flatMap(item=>item.authors).find(item=>url==='/blog/author/'+item.slug);
 if(profile) return renderToStaticMarkup(<JournalAuthor author={profile} stories={articles}/>);
 return null;
}
`;
async function run() {
  const aliases = { '@acme/ui/html': path.join(root, 'packages/ui/html/index.tsx'), 'react-native': 'react-native-web' };
  const { outputFiles } = await build({
    stdin:{ contents:fixture, resolveDir:root, loader:'tsx' },
    alias: aliases, resolveExtensions: ['.web.tsx','.web.ts','.tsx','.ts','.web.js','.js','.json'],
    platform:'node', format:'cjs', bundle:true, write:false, jsx:'automatic',
    loader:{'.css':'empty'}, nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean),
  });
  const module = new Module(path.join(root,'_journal-test.cjs'));
  module._compile(outputFiles[0].text,module.id);
  const server = http.createServer((req,res)=>{
    const html=module.exports.render(req.url);
    res.writeHead(html ? 200 : 404, {'Content-Type':'text/html'});
    res.end(html ? '<!doctype html><html lang="en"><body>'+html+'</body></html>' : 'Not found');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({ executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    const page=await browser.newPage({javaScriptEnabled:false, viewport:{width:390,height:844}});
    const base='http://127.0.0.1:'+server.address().port;
    await page.goto(base+'/blog');
    await page.getByRole('heading',{name:'Atelier Journal',exact:true}).waitFor();
    assert.equal(await page.getByText('Unreleased copy').count(),0);
    await page.getByRole('link',{name:'A room in daylight',exact:true}).click();
    await page.getByRole('heading',{name:'In the morning',exact:true}).waitFor();
    assert.equal(await page.locator('article').getAttribute('lang'), 'es');
    assert.match(await page.content(), /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(await page.content(), /private-not-for-web/);
    await page.getByRole('heading',{name:'2 comments',exact:true}).waitFor();
    assert.equal(await page.locator('li li').count(), 1);
    assert.match(await page.content(), /&lt;b&gt;Agreed&lt;\/b&gt;/);
    await page.getByRole('link',{name:'Atelier editorial',exact:true}).click();
    await page.getByRole('heading',{name:'Atelier editorial',exact:true}).waitFor();
    assert.equal(await page.getByRole('link',{name:'A room in daylight',exact:true}).count(),1);
    assert.equal((await page.goto(base+'/blog/unreleased')).status(),404);
    process.stdout.write('Journal index → article (with discussion) → author works with JavaScript off; private profile data and unpublished article not rendered.\n');
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(error=>{ console.error(error);process.exitCode=1; });
