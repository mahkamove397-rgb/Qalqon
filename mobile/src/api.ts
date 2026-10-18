import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
export const API=(process.env.EXPO_PUBLIC_API_URL||'').replace(/\/$/,'');
let token:string|null=null;
let expired:()=>void=()=>{};
export function configureSession(value:string|null,onExpired?:()=>void){token=value;if(onExpired)expired=onExpired;}
export function imageSource(path:string){return {uri:API+path,headers:{Authorization:`Bearer ${token}`},cache:'reload' as const};}
export async function api<T=any>(path:string,options:RequestInit={}):Promise<T>{
 if(!API)throw new Error('Server manzili sozlanmagan. EXPO_PUBLIC_API_URL ni kiriting.');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
 try{
 const response=await fetch(API+path,{...options,signal:controller.signal,headers:{...(token?{Authorization:`Bearer ${token}`} :{}),...(options.body && !(options.body instanceof FormData)?{'Content-Type':'application/json'}:{}),...options.headers}});
 if(!response.ok){if(response.status===401&&token)expired();const body=await response.json().catch(()=>({}));throw new Error(body.message||'So‘rov bajarilmadi');}
 return response.status===204?undefined as T:await response.json();
 }catch(e:any){if(e.name==='AbortError')throw new Error('Server javob bermadi. Internetni tekshiring.');if(e instanceof TypeError)throw new Error('Serverga ulanib bo‘lmadi. Internet va server manzilini tekshiring.');throw e;}finally{clearTimeout(timer);}
}
export const post=(path:string,body:any)=>api(path,{method:'POST',body:JSON.stringify(body)});
export const patch=(path:string,body:any)=>api(path,{method:'PATCH',body:JSON.stringify(body)});
export async function upload(path:string,uri:string){const form=new FormData();form.append('file',{uri,name:'rasm.jpg',type:'image/jpeg'} as any);return api(path,{method:'POST',body:form});}
export async function exportReport(format:'csv'|'pdf'){
 const target=FileSystem.cacheDirectory+`qalqon-hisobot-${Date.now()}.${format}`;
 try{const result=await FileSystem.downloadAsync(`${API}/reports/export?format=${format}`,target,{headers:{Authorization:`Bearer ${token}`}});if(result.status!==200)throw new Error('Hisobotni yuklab bo‘lmadi');if(!await Sharing.isAvailableAsync())throw new Error('Ulashish bu qurilmada mavjud emas');await Sharing.shareAsync(target,{mimeType:format==='pdf'?'application/pdf':'text/csv',dialogTitle:'Hisobotni saqlash'});}finally{await FileSystem.deleteAsync(target,{idempotent:true});}
}
