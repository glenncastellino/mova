import {NextResponse} from "next/server";

export function fail(message:string,status=400,details?:Record<string,unknown>){return NextResponse.json({error:message,...details},{status,headers:{"Cache-Control":"no-store"}})}
export function safeNumber(s:string|null,min:number,max:number,otherwise:number):number{
  const n=Number(s);
  return s!=null&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):otherwise;
}
export function isCoordinate(lat:number,lon:number){return Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180}
export async function requestJson(url:string,headers:Record<string,string>={},timeout=11500):Promise<unknown>{
  const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),timeout);
  try {
    const response=await fetch(url,{headers,signal:controller.signal,next:{revalidate:600}});
    if(!response.ok)throw new Error(`Upstream HTTP ${response.status}`);
    return await response.json();
  } finally {clearTimeout(timer)}
}
const requests=new Map<string,{value:unknown;expires:number}>();
export async function cached<T>(key:string,ttlMs:number,get:()=>Promise<T>):Promise<T>{
  const v=requests.get(key); if(v&&v.expires>Date.now())return v.value as T;
  const result=await get(); if(requests.size>400)requests.clear();
  requests.set(key,{value:result,expires:Date.now()+ttlMs});return result;
}
