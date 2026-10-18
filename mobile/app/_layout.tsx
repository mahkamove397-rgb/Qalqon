import React,{useEffect} from 'react';
import {Stack} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {StatusBar} from 'expo-status-bar';
import {SessionProvider,useSession} from '../src/session';
import {C} from '../src/ui';
SplashScreen.preventAutoHideAsync().catch(()=>{});
function Routes(){const {user,loading}=useSession();useEffect(()=>{if(!loading)void SplashScreen.hideAsync();},[loading]);if(loading)return null;return <><StatusBar style="light"/><Stack screenOptions={{headerStyle:{backgroundColor:C.navy},headerTintColor:'white',headerTitleStyle:{fontWeight:'700'},headerBackTitle:'Orqaga',contentStyle:{backgroundColor:C.bg},animation:'slide_from_right'}}><Stack.Protected guard={!user}><Stack.Screen name="login" options={{headerShown:false}}/></Stack.Protected><Stack.Protected guard={!!user}><Stack.Screen name="(tabs)" options={{headerShown:false}}/><Stack.Screen name="student/[id]" options={{title:'Talaba profili'}}/><Stack.Screen name="student-form" options={{title:'Talaba ma’lumotlari'}}/><Stack.Screen name="violation-form" options={{title:'Qoidabuzarlik qayd etish'}}/><Stack.Screen name="violation/[id]" options={{title:'Yozuv tafsilotlari'}}/><Stack.Screen name="notifications" options={{title:'Bildirishnomalar'}}/><Stack.Screen name="reports" options={{title:'Hisobotlar'}}/><Stack.Screen name="settings" options={{title:'Sozlamalar'}}/><Stack.Screen name="admin" options={{title:'Boshqaruv'}}/><Stack.Screen name="employee-form" options={{title:'Xodim ma’lumotlari'}}/><Stack.Screen name="catalog" options={{title:'Ma’lumotnomalar'}}/><Stack.Screen name="audit" options={{title:'Audit jurnali'}}/></Stack.Protected></Stack></>;}
export default function Root(){return <SessionProvider><Routes/></SessionProvider>;}
