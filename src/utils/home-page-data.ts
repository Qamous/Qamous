export type HomeRead=<T=unknown>(path:string)=>Promise<T>;
export const HOME_PAGE_SIZE=10;
export interface FeedOrder {definitionIds:number[];hasMore?:boolean}
// Existing releases dehydrated a plain array containing the whole visit.
// Keep that shape for complete orders and distinguish newly bounded prefixes.
export type SavedHomeOrder=number[]|{definitionIds:number[];hasMore:true};
export const savedHomeOrder=(order:FeedOrder):SavedHomeOrder=>order.hasMore?{definitionIds:order.definitionIds,hasMore:true}:order.definitionIds;
export const feedPath=(script:string,bounded=true)=>'/definitions/feed?script='+script+(bounded?'&limit='+HOME_PAGE_SIZE:'');
export async function readFeedOrder(read:HomeRead,script:string,bounded=true):Promise<FeedOrder> {
  const order=await read<FeedOrder>(feedPath(script,bounded));
  if(!Array.isArray(order?.definitionIds)||order.definitionIds.some(id=>!Number.isSafeInteger(id)||id<1)
    ||(order.hasMore!==undefined&&typeof order.hasMore!=='boolean')
    ||(order.hasMore&&(!bounded||order.definitionIds.length!==HOME_PAGE_SIZE||new Set(order.definitionIds).size!==HOME_PAGE_SIZE))) {
    throw Object.assign(new Error('Invalid dictionary feed order'),{status:503});
  }
  return order;
}
export function extendHomeOrder(prefix:number[],full:number[]) {
  return [...new Set([...prefix,...full])];
}
export const popularHomePath=(script:string)=>`/word/explore?script=${script}&scope=all&sort=popular&page=1&limit=12`;
export function homeAvailabilityError(error:unknown):boolean {
  const failure=error as {status?:number;code?:string}|null;
  const status=failure?.status;
  return failure?.code==='UPSTREAM_BODY_TOO_LARGE'||status===429||typeof status==='number'&&status>=500&&status<=599;
}
export async function popularHome<T>(read:HomeRead,script:string):Promise<{definitionIds:number[];results:T[]}> {
  const page=await read<{results:T[]}>(popularHomePath(script));
  if(!Array.isArray(page?.results))throw new Error('Invalid public home fallback');
  const seen=new Set<number>();
  const results=page.results.filter(value=>{
    if(!value||typeof value!=='object')return false;
    const row=value as Record<string,unknown>,id=Number(row.definitionId??row.id);
    if(!Number.isSafeInteger(id)||id<1||seen.has(id)||![0,1,false,true].includes(row.isArabic as number|boolean)||Boolean(row.isArabic)!==(script==='ar'))return false;
    seen.add(id);return true;
  }).slice(0,10);
  if(!results.length)throw new Error('Public home fallback is unavailable');
  return {definitionIds:results.map(value=>Number((value as Record<string,unknown>).definitionId??(value as Record<string,unknown>).id)),results};
}
export async function initialHome<T>(read:HomeRead,script:string) {
  try {
    const order=await readFeedOrder(read,script);
    const ids=order.definitionIds.slice(0,HOME_PAGE_SIZE);
    const page=ids.length?await read<{results:T[]}>(`/word/explore?script=${script}&ids=${ids.join(',')}`):{results:[]};
    if(!Array.isArray(page?.results)||(ids.length&&!page.results.length))throw Object.assign(new Error('First dictionary cards unavailable'),{status:503});
    return {...order,results:page.results};
  } catch(error) {
    if(!homeAvailabilityError(error))throw error;
    return popularHome<T>(read,script);
  }
}
