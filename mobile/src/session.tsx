import React,{createContext,useContext,useEffect,useState} from 'react';
import * as SecureStore from 'expo-secure-store';
import {api,post,configureSession} from './api';
export type Employee={id:string;name:string;email:string;username:string;roleId:'SUPER_ADMIN'|'ADMIN'|'OFFICER';facultyId:string|null;universityId:string;canUpload:boolean};
type Session={user:Employee|null;loading:boolean;login:(login:string,password:string)=>Promise<void>;logout:()=>Promise<void>;clear:()=>Promise<void>};
const Context=createContext<Session>(null!);
const key='qalqon.session.v1';
export function SessionProvider({children}:{children:React.ReactNode}){
 const [user,setUser]=useState<Employee|null>(null),[loading,setLoading]=useState(true);
 const clear=async()=>{configureSession(null);setUser(null);await SecureStore.deleteItemAsync(key);};
 useEffect(()=>{(async()=>{try{const saved=await SecureStore.getItemAsync(key);if(saved){const s=JSON.parse(saved);if(new Date(s.expiresAt)>new Date()){configureSession(s.token,()=>{void clear();});setUser(await api('/auth/me'));}else await clear();}}catch{await clear();}finally{setLoading(false);}})();},[]);
 const login=async(login:string,password:string)=>{const data=await post('/auth/login',{login,password});await SecureStore.setItemAsync(key,JSON.stringify({token:data.token,expiresAt:data.expiresAt}),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});configureSession(data.token,()=>{void clear();});setUser(data.user);};
 const logout=async()=>{await post('/auth/logout',{});await clear();};
 return <Context.Provider value={{user,loading,login,logout,clear}}>{children}</Context.Provider>;
}
export const useSession=()=>useContext(Context);
