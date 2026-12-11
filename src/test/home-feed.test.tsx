import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from 'react-query';
import { useHomeFeed } from '../hooks/useHomeFeed';

afterEach(() => vi.unstubAllGlobals());
function setup() {
  const requests: string[] = [];
  const orders = { franco: Array.from({length:24},(_,i)=>24-i), ar: [101,102] };
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    requests.push(input);
    const url = new URL(input,'https://qamous.org');
    if (url.pathname.endsWith('/definitions/feed')) {
      return new Response(JSON.stringify({definitionIds: orders[url.searchParams.get('script') as keyof typeof orders]}));
    }
    const ids = url.searchParams.get('ids')!.split(',').map(Number);
    expect(['ar','franco']).toContain(url.searchParams.get('script'));
    // One entire page was removed after creating the order; pagination continues.
    return new Response(JSON.stringify({ results: ids[0] === 14 ? [] : ids.map(definitionId=>({definitionId})) }));
  }));
  const client = new QueryClient({defaultOptions:{queries:{retry:false,cacheTime:Infinity}}});
  const wrapper = ({children}: {children: React.ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return {requests,client,wrapper};
}

it('retains an ordered visit through scrolling, empty pages, vote invalidation and remounts', async () => {
  const {requests,client,wrapper} = setup();
  const hook=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(hook.result.current.data?.pages[0]).toHaveLength(10));
  const first=hook.result.current.data!.pages[0].map(row=>row.definitionId);
  expect(first).toEqual([24,23,22,21,20,19,18,17,16,15]);
  await act(async()=>{await hook.result.current.fetchNextPage();});
  expect(hook.result.current.data!.pages[1]).toEqual([]);
  expect(hook.result.current.hasNextPage).toBe(true);
  await act(async()=>{await hook.result.current.fetchNextPage();});
  expect(hook.result.current.data!.pages[2].map(row=>row.definitionId)).toEqual([4,3,2,1]);
  expect(hook.result.current.hasNextPage).toBe(false);
  await act(async()=>{await client.invalidateQueries('homeContent',{refetchActive:false});});
  hook.unmount();
  const restored=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(restored.result.current.data?.pages[0].map(row=>row.definitionId)).toEqual(first));
  expect(requests.filter(url=>url.includes('/definitions/feed'))).toHaveLength(1);
  restored.unmount();client.clear();
});

it('fetches separate snapshots for language changes and a fresh one after reload', async () => {
  const {requests,client,wrapper}=setup();
  const hook=renderHook(({language})=>useHomeFeed<{definitionId:number}>(language),{wrapper,initialProps:{language:'en'}});
  await waitFor(()=>expect(hook.result.current.data?.pages[0]).toHaveLength(10));
  hook.rerender({language:'ar'});
  await waitFor(()=>expect(hook.result.current.data?.pages[0].map(row=>row.definitionId)).toEqual([101,102]));
  expect(hook.result.current.hasNextPage).toBe(false);
  hook.rerender({language:'en'});
  await waitFor(()=>expect(hook.result.current.data?.pages[0]).toHaveLength(10));
  expect(requests.filter(url=>url.includes('/definitions/feed?script=franco'))).toHaveLength(1);
  hook.unmount();client.clear();
  const fresh=renderHook(()=>useHomeFeed('en'),{wrapper});
  await waitFor(()=>expect(fresh.result.current.data?.pages[0]).toHaveLength(10));
  expect(requests.filter(url=>url.includes('/definitions/feed?script=franco'))).toHaveLength(2);
  fresh.unmount();client.clear();
});

it('surfaces order failures instead of remaining stuck in loading', async () => {
  const {client,wrapper}=setup();
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('{}',{status:503})));
  const hook=renderHook(()=>useHomeFeed('en'),{wrapper});
  await waitFor(()=>expect(hook.result.current.isError).toBe(true));
  expect(hook.result.current.isLoading).toBe(false);
  hook.unmount();client.clear();
});

it('shows available public cards when random hydration is closed and stops unavailable random pagination',async()=>{
  const {client,wrapper}=setup();
  vi.stubGlobal('fetch',vi.fn(async(input:string,init:RequestInit)=>{
    expect(init.credentials).toBe('include');
    if(input.includes('/definitions/feed'))return Response.json({definitionIds:[900,901,902,903,904,905,906,907,908,909,910]});
    if(input.includes('&ids='))return Response.json({code:'D1_READ_BUDGET'},{status:503});
    expect(input).toContain('scope=all&sort=popular&page=1&limit=12');
    return Response.json({results:[{definitionId:2,isArabic:0,isLiked:true}]});
  }));
  const hook=renderHook(()=>useHomeFeed<{definitionId:number;isLiked:boolean}>('en'),{wrapper});
  await waitFor(()=>expect(hook.result.current.data?.pages[0]).toEqual([{definitionId:2,isArabic:0,isLiked:true}]));
  await waitFor(()=>expect(hook.result.current.hasNextPage).toBe(false));expect(hook.result.current.isError).toBe(false);
  hook.unmount();client.clear();
});

it('retains fallback pagination state when cached home content remounts without refetching',async()=>{
  const {client,wrapper}=setup();client.setDefaultOptions({queries:{retry:false,cacheTime:Infinity,staleTime:Infinity}});
  const fetcher=vi.fn(async(input:string)=>{
    if(input.includes('/definitions/feed'))return Response.json({definitionIds:Array.from({length:24},(_,id)=>id+900)});
    if(input.includes('&ids='))return Response.json({code:'D1_READ_BUDGET'},{status:503});
    return Response.json({results:[{definitionId:2,isArabic:0}]});
  });vi.stubGlobal('fetch',fetcher);
  const first=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(first.result.current.data?.pages[0]).toEqual([{definitionId:2,isArabic:0}]));
  expect(first.result.current.hasNextPage).toBe(false);first.unmount();const calls=fetcher.mock.calls.length;
  const restored=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(restored.result.current.data?.pages[0]).toEqual([{definitionId:2,isArabic:0}]));
  expect(restored.result.current.hasNextPage).toBe(false);expect(fetcher).toHaveBeenCalledTimes(calls);
  restored.unmount();client.clear();
});

it('hydrates a bounded visit without I/O, extends once, and preserves the prefix across votes and navigation',async()=>{
  const {client,wrapper}=setup();
  client.setDefaultOptions({queries:{retry:false,cacheTime:Infinity,staleTime:Infinity}});
  const key=['homeFeedOrder','franco','definition-language-v2'];
  const time=Date.now(),prefix=Array.from({length:10},(_,index)=>50-index);
  client.setQueryData(key,{definitionIds:prefix,hasMore:true},{updatedAt:time});
  client.setQueryData(['homeContent','franco','definition-language-v2',time],
    {pages:[prefix.map(definitionId=>({definitionId}))],pageParams:[null]},{updatedAt:time});
  const rest=Array.from({length:15},(_,index)=>101+index),requests:string[]=[];
  vi.stubGlobal('fetch',vi.fn(async(input:string)=>{
    const url=new URL(input,'https://qamous.org');requests.push(url.pathname+url.search);
    if(url.pathname.endsWith('/definitions/feed')){
      expect(url.searchParams.has('limit')).toBe(false);
      return Response.json({definitionIds:[...rest.slice(0,4),...prefix.slice(2),...rest.slice(4),...prefix.slice(0,2)]});
    }
    const ids=url.searchParams.get('ids')!.split(',').map(Number);
    return Response.json({results:ids.map(definitionId=>({definitionId}))});
  }));
  const first=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(first.result.current.hasNextPage).toBe(true));expect(requests).toEqual([]);
  await act(async()=>{await first.result.current.fetchNextPage();});
  expect(first.result.current.data!.pages[1].map(row=>row.definitionId)).toEqual(rest.slice(0,10));
  expect(client.getQueryData(key)).toEqual([...prefix,...rest]);expect(client.getQueryState(key)?.dataUpdatedAt).toBe(time);
  await act(async()=>{await client.invalidateQueries('homeContent',{refetchActive:false});});first.unmount();
  const back=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(back.result.current.isFetching).toBe(false));
  await act(async()=>{await back.result.current.fetchNextPage();});
  expect(back.result.current.data!.pages.flat().map(row=>row.definitionId)).toEqual([...prefix,...rest]);
  expect(back.result.current.hasNextPage).toBe(false);expect(requests.filter(path=>path.includes('/definitions/feed'))).toHaveLength(1);
  back.unmount();client.clear();
});

it('loads a bounded first page in the browser and keeps it visible when the continuation fails',async()=>{
  const {client,wrapper}=setup(),prefix=Array.from({length:10},(_,i)=>1+i);
  let fullCalls=0;
  vi.stubGlobal('fetch',vi.fn(async(input:string)=>{
    const url=new URL(input,'https://qamous.org');
    if(url.pathname.endsWith('/definitions/feed')) {
      if(url.searchParams.get('limit')==='10')return Response.json({definitionIds:prefix,hasMore:true});
      if(++fullCalls===1)return Response.json({code:'D1_READ_BUDGET'},{status:503});
      return Response.json({definitionIds:[...prefix,99]});
    }
    return Response.json({results:url.searchParams.get('ids')!.split(',').map(id=>({definitionId:Number(id)}))});
  }));
  const hook=renderHook(()=>useHomeFeed<{definitionId:number}>('en'),{wrapper});
  await waitFor(()=>expect(hook.result.current.data?.pages[0]).toHaveLength(10));expect(fullCalls).toBe(0);
  await act(async()=>{await hook.result.current.fetchNextPage();});
  await waitFor(()=>expect(hook.result.current.pageError).toBe(true));expect(hook.result.current.isError).toBe(false);
  expect(hook.result.current.data!.pages[0].map(row=>row.definitionId)).toEqual(prefix);
  await act(async()=>{await hook.result.current.fetchNextPage();});
  expect(hook.result.current.data!.pages[1]).toEqual([{definitionId:99}]);expect(hook.result.current.hasNextPage).toBe(false);
  hook.unmount();client.clear();
});
