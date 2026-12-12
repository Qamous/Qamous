import {describe,it,expect,vi,beforeEach} from 'vitest';
import worker,{requiresAnalyticsConsent,personalized,publicCacheKey} from './worker.ts';
import {renderApplication} from 'qamous:ssr';
vi.mock('qamous:ssr',()=>({clientEntry:'js/index.test.js',renderApplication:vi.fn(async(request,fetchData,seed={})=>{
  if(seed.word&&seed.personalized) await fetchData('/definitions/word/2');
  return {html:'<div class="app">Shared React page</div>',head:'<title data-rh="true">Shared page</title>',robots:'index, follow',assets:'<link rel="stylesheet" href="/assets/page.css">',state:'{"language":"en"}',language:'en',theme:'--primary-color:#fff',grain:false};
})}));
const rewrites=[];
class TestRewriter {
  handlers=[];
  on(selector,handler){this.handlers.push([selector,handler]);return this;}
  transform(response){
    for(const [selector,handler] of this.handlers) handler.element({
      setAttribute:(name,value)=>rewrites.push([selector,name,value]),
      setInnerContent:value=>rewrites.push([selector,value]),
      append:value=>rewrites.push([selector,value]),remove:()=>rewrites.push([selector,'removed']),
    });
    return response;
  }
}
const row={isArabic:0,canonicalWordId:2,arabicWord:'معلش',francoArabicWord:'ma3lish',definition:'Never mind',countryCode:'EG'};
function bindings(payload={rows:[row],related:{words:[]}},status=200){
  const api=vi.fn(async request=>new Response(JSON.stringify(new URL(request.url).pathname==='/seo/index'?{buckets:[0],countries:[{countryCode:'EG',countryName:'Egypt'}]}:payload),{status}));
  const assets=vi.fn(async request=>new URL(request.url).pathname!=='/'?new Response('Missing',{status:404}):new Response('<html><head><title>Qamous</title></head><body><div id="root"></div></body></html>',{headers:{'Content-Type':'text/html','Content-Security-Policy':"script-src 'self'"}}));
  return {env:{API:{fetch:api},ASSETS:{fetch:assets}},api,assets};
}
beforeEach(()=>{rewrites.length=0;vi.clearAllMocks();vi.unstubAllGlobals();vi.stubGlobal('HTMLRewriter',TestRewriter);});
function edgeCache() {
  const entries=new Map(),pending=[];
  const cache={match:vi.fn(async key=>{const entry=entries.get(key.url);return entry?new Response(entry.body.slice(0),entry.init):undefined;}),put:vi.fn(async(key,response)=>{entries.set(key.url,{body:await response.arrayBuffer(),init:{status:response.status,headers:response.headers}});})};
  vi.stubGlobal('caches',{default:cache});
  return {cache,ctx:{waitUntil:promise=>pending.push(promise)},flush:()=>Promise.all(pending)};
}
describe('regional analytics policy',()=>{
  it('uses trusted country metadata and never caches consent',async()=>{
    for(const country of ['FR','DE','GB','CH',undefined,'','XX']) expect(requiresAnalyticsConsent(country)).toBe(true);
    for(const country of ['US','EG','CA']) expect(requiresAnalyticsConsent(country)).toBe(false);
    const {env,api}=bindings();const request=new Request('https://qamous.org/api/privacy-region',{headers:{'CF-IPCountry':'US'}});
    expect(await(await worker.fetch(request,env)).json()).toEqual({requiresConsent:true});
    Object.defineProperty(request,'cf',{value:{country:'US'}});const response=await worker.fetch(request,env);
    expect(await response.json()).toEqual({requiresConsent:false});expect(response.headers.get('Cache-Control')).toContain('no-store');expect(api).not.toHaveBeenCalled();
  });
});
describe('shared rendering and public discovery routing',()=>{
  it('returns 404 for withdrawn immutable JSON assets without reaching the API',async()=>{
    const {env,api}=bindings();
    const response=await worker.fetch(new Request('https://qamous.org/public-data/retired-snapshot/'+ 'a'.repeat(64)+'.json'),env);
    expect(response.status).toBe(404);expect(api).not.toHaveBeenCalled();
  });
  it('renders the application and bootstrap state with CSP intact',async()=>{
    const {env}=bindings();const response=await worker.fetch(new Request('https://qamous.org/word/2'),env);
    expect(response.status).toBe(200);expect(response.headers.get('X-Qamous-Rendering')).toBe('react-ssr');
    expect(response.headers.get('Content-Security-Policy')).toBe("script-src 'self'");
    expect(rewrites).toContainEqual(['#root','data-ssr','true']);
    expect(rewrites.find(item=>item[0]==='#root'&&item.length===2)[1]).toContain('Shared React page');
    expect(rewrites.find(item=>item[0]==='body'&&item.length===2)[1]).toContain('type="application/json"');
    expect(rewrites.find(item=>item[0]==='head')[1]).toContain('/assets/page.css');
  });
  it('isolates cookies and internal service credentials and bypasses shared caching',async()=>{
    const {env,api}=bindings();env.SEO_INTERNAL_SECRET='s'.repeat(64);
    const response=await worker.fetch(new Request('https://qamous.org/word/2',{headers:{Cookie:'qamous_session=private; _ga=analytics',Authorization:'private-token'}}),env);
    expect(response.headers.get('Cache-Control')).toContain('private, no-store');
    const seo=api.mock.calls[0][0],personal=api.mock.calls[1][0];
    expect(new URL(seo.url).pathname).toBe('/seo/word/2');
    expect(seo.headers.get('Cookie')).toBeNull();expect(seo.headers.get('Authorization')).toBeNull();expect(seo.headers.get('X-Qamous-Seo-Internal')).toBe(env.SEO_INTERNAL_SECRET);
    expect(personal.headers.get('Cookie')).toBe('qamous_session=private');expect(personal.headers.get('Authorization')).toBeNull();expect(personal.headers.get('X-Qamous-Seo-Internal')).toBeNull();
  });
  it.each(['/','/about','/blog','/advanced-search','/login','/signup','/profile','/add-definition','/forgot-password','/reset-password/token','/search/hello','/chatbot','/feeling-lucky','/advertise','/opportunities','/contributors/test'])('uses the shared renderer for %s',async path=>{
    const {env}=bindings();const response=await worker.fetch(new Request('https://qamous.org'+path),env);
    expect(response.status).toBe(200);expect(renderApplication).toHaveBeenCalled();
    if(/^\/(login|signup|profile|search|reset-password|chatbot)/.test(path)) expect(response.headers.get('Cache-Control')).toContain('no-store');
  });
  it('keeps aliases, genuine 404s and temporary outages distinct',async()=>{
    const {env}=bindings();expect((await worker.fetch(new Request('https://qamous.org/word/2/en?keep=1'),env)).headers.get('Location')).toBe('https://qamous.org/word/2?keep=1');
    expect((await worker.fetch(new Request('https://qamous.org/word/2'),bindings({rows:[{...row,canonicalWordId:1}]}).env)).headers.get('Location')).toBe('https://qamous.org/word/1');
    for(const path of ['/word/not-an-id','/word/999999','/advanced-search/%ZZ','/missing','/sources','/sources?definition=1']){
      const response=await worker.fetch(new Request('https://qamous.org'+path),bindings({},404).env);
      expect(response.status).toBe(404);expect(response.headers.get('X-Robots-Tag')).toContain('noindex');
      expect(renderApplication.mock.calls.at(-1)[2].notFound).toBe(true);
    }
    const outage=await worker.fetch(new Request('https://qamous.org/word/2'),bindings({},503).env);
    expect(outage.status).toBe(503);expect(outage.headers.get('Retry-After')).toBe('60');expect(outage.headers.has('X-Robots-Tag')).toBe(false);
    expect((await worker.fetch(new Request('https://qamous.org/word/2'),bindings({rows:[{...row,definition:'x'.repeat(270000)}]}).env)).status).toBe(503);
  });
  it('keeps missing-language pages noindex with their shared word data',async()=>{
    const response=await worker.fetch(new Request('https://qamous.org/word/2/ar'),bindings().env);
    expect(response.status).toBe(200);expect(response.headers.get('X-Robots-Tag')).toBe('noindex, follow');
    expect(renderApplication.mock.calls[0][2].word).toBe(true);
  });
  it('keeps bounded XML sitemaps and hydrates browse pages',async()=>{
    const index=await worker.fetch(new Request('https://qamous.org/sitemap.xml'),bindings().env);
    expect(index.headers.get('Content-Type')).toContain('application/xml');expect(await index.text()).toContain('/sitemap-words-0.xml');
    const shard=await worker.fetch(new Request('https://qamous.org/sitemap-words-250.xml'),bindings([{id:250001,en:1,ar:1}]).env);
    expect(await shard.text()).toContain('/word/250001/ar');
    const data={language:'en',words:[{canonicalId:2,wordId:2,canonicalArabic:'معلش',francoArabicWord:'ma3lish'}],next:2};
    const {env,api}=bindings(data);
    const response=await worker.fetch(new Request('https://qamous.org/browse/en'),env);
    expect(response.status).toBe(200);expect(renderApplication.mock.calls.at(-1)[2].browse).toEqual(data);
    expect(api.mock.calls.map(([request])=>new URL(request.url).pathname)).toEqual(['/seo/browse/en']);
    expect(rewrites.some(item=>item[0]==='script'&&item[1]==='removed')).toBe(false);
  });
  it('normalizes browse query redirects and rejects invalid cursors before reading data',async()=>{
    const {env,api}=bindings();
    expect((await worker.fetch(new Request('https://qamous.org/browse/en?after=2&utm_source=test'),env)).headers.get('Location')).toBe('https://qamous.org/browse/en?after=2');
    expect((await worker.fetch(new Request('https://qamous.org/browse/en?utm_source=test'),env)).headers.get('Location')).toBe('https://qamous.org/browse/en');
    expect((await worker.fetch(new Request('https://qamous.org/browse/en?after=garbage'),env)).status).toBe(404);
    expect(api).not.toHaveBeenCalled();
  });
});
describe('crawler-safe public page caching',()=>{
  it('preserves the upstream retry time and records a sanitized failure for crawlers',async()=>{
    const log=vi.spyOn(console,'error').mockImplementation(()=>undefined);
    try {
      const {env,api}=bindings();api.mockImplementation(async()=>new Response('busy',{status:503,headers:{'Retry-After':'12'}}));
      const response=await worker.fetch(new Request('https://qamous.org/word/1234?private=value'),env);
      expect(response.status).toBe(503);expect(response.headers.get('Retry-After')).toBe('12');
      expect(response.headers.get('Cache-Control')).toBe('no-store');expect(response.headers.has('X-Robots-Tag')).toBe(false);
      expect(api).toHaveBeenCalledTimes(1);
      expect(JSON.parse(log.mock.calls[0][0])).toEqual({event:'public_page_unavailable',route:'/word/:id',upstreamStatus:503,kind:'upstream',retryAfter:12});
      expect(JSON.stringify(log.mock.calls)).not.toContain('private');
    }finally{log.mockRestore();}
  });
  it('keeps each home visit randomized while candidate data is cached by the API',async()=>{
    const {env}=bindings(),{cache,ctx}=edgeCache();
    for(let visit=0;visit<2;visit++) {
      const response=await worker.fetch(new Request('https://qamous.org/',{headers:{Cookie:'_ga=visitor'}}),env,ctx);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    }
    expect(renderApplication).toHaveBeenCalledTimes(2);expect(cache.put).not.toHaveBeenCalled();
  });
  it('renders each cold public word from one SEO payload without Explore or duplicate definitions',async()=>{
    const {env,api}=bindings();
    api.mockImplementation(async request=>{
      const id=Number(new URL(request.url).pathname.split('/').at(-1));
      return Response.json({rows:[{...row,canonicalWordId:id}],related:{country:{countryCode:'EG',countryName:'Egypt'},byLanguage:{en:{results:[]},ar:{results:[]}}}});
    });
    for(let id=1;id<=987;id++) {
      const response=await worker.fetch(new Request('https://qamous.org/word/'+id,{headers:{'CF-Connecting-IP':`198.51.${Math.floor(id/255)}.${id%255}`}}),env);
      expect(response.status).toBe(200);
    }
    expect(api).toHaveBeenCalledTimes(987);
    expect(api.mock.calls.every(([request])=>/^\/seo\/word\/\d+$/.test(new URL(request.url).pathname))).toBe(true);
    expect(renderApplication.mock.calls.every(([, ,seed])=>seed.wordData.rows.length===1&&seed.personalized===false)).toBe(true);
  });
  it('shares anonymous requests, analytics cookies, tracking tags and Google requests',async()=>{
    const {env,api}=bindings(),{cache,ctx,flush}=edgeCache();
    const first=await worker.fetch(new Request('https://qamous.org/word/2?utm_source=first',{headers:{Cookie:'_ga=one; unknown=abc'}}),env,ctx);
    expect(first.headers.get('Cache-Control')).toBe('private, no-cache, must-revalidate');await flush();
    expect(cache.put.mock.calls[0][1].headers.get('Cache-Control')).toContain('s-maxage=60');
    const google=await worker.fetch(new Request('https://qamous.org/word/2?anything=rotating',{headers:{Cookie:'_ga=two','User-Agent':'Googlebot','Accept-Language':'ar'}}),env,ctx);
    expect(google.status).toBe(200);expect(google.headers.get('X-Qamous-Cache')).toBe('hit');
    expect(google.headers.get('Cache-Control')).toBe('private, no-cache, must-revalidate');
    expect(api).toHaveBeenCalledTimes(1);expect(cache.put).toHaveBeenCalledTimes(1);
    expect(api.mock.calls[0][0].headers.has('Cookie')).toBe(false);
    expect(cache.put.mock.calls[0][0].headers.has('Cookie')).toBe(false);
    const head=await worker.fetch(new Request('https://qamous.org/word/2',{method:'HEAD'}),env,ctx);
    expect(head.status).toBe(200);expect(await head.text()).toBe('');expect(head.headers.get('X-Qamous-Cache')).toBe('hit');
    expect(api).toHaveBeenCalledTimes(1);
  });
  it('isolates authenticated visitors and presentation preferences',async()=>{
    const {env,api}=bindings(),{cache,ctx,flush}=edgeCache();
    await worker.fetch(new Request('https://qamous.org/word/2'),env,ctx);await flush();
    const session=await worker.fetch(new Request('https://qamous.org/word/2',{headers:{Cookie:'qamous_session=private'}}),env,ctx);
    expect(session.headers.get('Cache-Control')).toBe('private, no-store');
    expect(cache.put).toHaveBeenCalledTimes(1);expect(api).toHaveBeenCalledTimes(3);
    const key=(url,cookie='',language='en')=>publicCacheKey(new Request('https://qamous.org'+url,{headers:{Cookie:cookie,'Accept-Language':language}})).url;
    const word = new Request('https://qamous.org/word/2');
    expect(publicCacheKey(word,undefined,'js/index.old.js').url).not.toBe(publicCacheKey(word,undefined,'js/index.new.js').url);
    expect(key('/','language=ar')).not.toBe(key('/','language=en'));
    expect(key('/word/2','themeMode=light')).not.toBe(key('/word/2','themeMode=dark'));
    expect(key('/word/2','language=ar')).toBe(key('/word/2','language=en'));
    expect(key('/word/2/ar')).not.toBe(key('/word/2'));
    expect(key('/sources?definition=1')).toBe(key('/sources?definition=2'));
    expect(key('/browse/en?after=1')).not.toBe(key('/browse/en?after=2'));
    expect(personalized(new Request('https://qamous.org/',{headers:{Cookie:'unrelated=qamous_session'}}))).toBe(false);
    expect(personalized(new Request('https://qamous.org/',{headers:{Authorization:'Bearer value'}}))).toBe(true);
  });
  it('serves an existing cached page through an API outage and never caches an error',async()=>{
    const {env,api}=bindings(),{cache,ctx,flush}=edgeCache();
    await worker.fetch(new Request('https://qamous.org/word/2'),env,ctx);await flush();
    api.mockResolvedValue(new Response('read budget exhausted',{status:503}));
    expect((await worker.fetch(new Request('https://qamous.org/word/2'),env,ctx)).status).toBe(200);
    const cold=await worker.fetch(new Request('https://qamous.org/word/3'),env,ctx);
    expect(cold.status).toBe(503);expect(cold.headers.get('Retry-After')).toBe('60');expect(cold.headers.has('X-Robots-Tag')).toBe(false);
    expect(cache.put).toHaveBeenCalledTimes(1);
  });
});
