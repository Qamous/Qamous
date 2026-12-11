import { useInfiniteQuery, useQuery, useQueryClient } from 'react-query';
import { API_URL, apiJson } from '../api';
import {useRef} from 'react';
import {extendHomeOrder,HOME_PAGE_SIZE,homeAvailabilityError,popularHome,readFeedOrder,savedHomeOrder,type HomeRead,type SavedHomeOrder} from '../utils/home-page-data';

export function useHomeFeed<T>(language: string) {
  const script = language === 'ar' ? 'ar' : 'franco';
  const queryClient=useQueryClient();
  const initialFallback=useRef<{script:string;results:T[]}|null>(null);
  const reader=(signal?:AbortSignal):HomeRead=>async<R>(path:string)=>apiJson<R>(await fetch(API_URL+path,{credentials:'include',signal}));
  const orderKey=['homeFeedOrder',script,'definition-language-v2'];
  const order = useQuery<SavedHomeOrder>(orderKey, async ({ signal }) => {
    try {return savedHomeOrder(await readFeedOrder(reader(signal),script));}
    catch(error) {
      if(!homeAvailabilityError(error))throw error;
      const page=await popularHome<T>(reader(signal),script);initialFallback.current={script,results:page.results};return page.definitionIds;
    }
  }, { staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const fallbackKey=['homeFeedFallback',script,'definition-language-v2',order.dataUpdatedAt];

  const content = useInfiniteQuery<T[]>(['homeContent', script, 'definition-language-v2', order.dataUpdatedAt], async ({ pageParam:cursor, signal }) => {
    // Older server-rendered first pages were serialized with a null cursor.
    const pageParam=cursor??1;
    const current=queryClient.getQueryState<SavedHomeOrder>(orderKey);
    const saved=(current?.dataUpdatedAt===order.dataUpdatedAt?current.data:order.data)!;
    let visit=Array.isArray(saved)?saved:saved.definitionIds;
    if(!Array.isArray(saved)&&pageParam>1) {
      // Several observers and vote refetches share the same continuation. Keep
      // the original timestamp so cached pages stay attached to this visit.
      visit=await queryClient.fetchQuery(['homeFeedContinuation',script,order.dataUpdatedAt],async({signal})=>
        extendHomeOrder(saved.definitionIds,(await readFeedOrder(reader(signal),script,false)).definitionIds),
        {staleTime:Infinity,cacheTime:0});
      if(queryClient.getQueryState(orderKey)?.dataUpdatedAt===order.dataUpdatedAt) {
        queryClient.setQueryData(orderKey,visit,{updatedAt:order.dataUpdatedAt});
      }
    }
    const ids=visit.slice((pageParam-1)*HOME_PAGE_SIZE,pageParam*HOME_PAGE_SIZE);
    if (!ids.length) return [];
    if(pageParam===1&&initialFallback.current?.script===script){const rows=initialFallback.current.results;initialFallback.current=null;return rows;}
    try {
      const page=await reader(signal)<{results:T[]}>(`/word/explore?script=${script}&ids=${ids.join(',')}`);
      if(!Array.isArray(page?.results)||(pageParam===1&&!page.results.length))throw Object.assign(new Error('Dictionary cards unavailable'),{status:503});
      return page.results;
    }
    catch(error) {
      if(pageParam!==1||!homeAvailabilityError(error))throw error;
      const page=await popularHome<T>(reader(signal),script);queryClient.setQueryData(fallbackKey,true);return page.results;
    }
  }, {
    enabled: !!order.data,
    // Missing/deleted cards must not terminate the remaining snapshot.
    getNextPageParam: (_lastPage,pages) => {
      const saved=queryClient.getQueryData<SavedHomeOrder>(orderKey);
      if(!saved||queryClient.getQueryData(fallbackKey)===true)return;
      if(!Array.isArray(saved)||pages.length*HOME_PAGE_SIZE<saved.length)return pages.length+1;
    },
    refetchOnWindowFocus: false,
  });

  return { ...content, isLoading: order.isLoading || (order.isSuccess && content.isLoading),
    isError:order.isError||(content.isError&&!content.data),pageError:content.isError&&!!content.data};
}
