import React from 'react';
import {Tabs} from 'expo-router';
import {Ionicons} from '@expo/vector-icons';
import {C} from '../../src/ui';
export default function Layout(){return <Tabs screenOptions={{headerStyle:{backgroundColor:C.navy},headerTintColor:'white',tabBarActiveTintColor:C.blue,tabBarInactiveTintColor:C.muted,tabBarStyle:{backgroundColor:'white',borderTopColor:'#E5EAF2'},tabBarLabelStyle:{fontSize:11,fontWeight:'600'}}}>{([{name:'index',title:'Bosh sahifa',icon:'grid-outline'},{name:'students',title:'Talabalar',icon:'people-outline'},{name:'history',title:'Yozuvlar',icon:'shield-checkmark-outline'},{name:'profile',title:'Hisobim',icon:'person-circle-outline'}] as const).map(x=><Tabs.Screen key={x.name} name={x.name} options={{title:x.title,tabBarIcon:({color,size})=><Ionicons name={x.icon} color={color} size={size}/>}}/>)}</Tabs>;}
