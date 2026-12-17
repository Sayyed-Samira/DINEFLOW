import { createContext,useContext,useEffect,useState } from 'react';
import api from '../services/api';
const AuthContext=createContext(null);
export function AuthProvider({children}){const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('dineflow_user'));}catch{return null;}});const [loading,setLoading]=useState(true);
 useEffect(()=>{const token=localStorage.getItem('dineflow_token');if(!token){setLoading(false);return;}api.get('/auth/me').then(r=>{setUser(r.data.user);localStorage.setItem('dineflow_user',JSON.stringify(r.data.user));}).catch(()=>{localStorage.removeItem('dineflow_user');setUser(null);}).finally(()=>setLoading(false));},[]);
 const login=async(credentials)=>{const {data}=await api.post('/auth/login',credentials);localStorage.setItem('dineflow_token',data.token);localStorage.setItem('dineflow_user',JSON.stringify(data.user));setUser(data.user);return data.user;};
 const logout=()=>{localStorage.removeItem('dineflow_token');localStorage.removeItem('dineflow_user');setUser(null);};
 return <AuthContext.Provider value={{user,loading,login,logout}}>{children}</AuthContext.Provider>;}
export const useAuth=()=>useContext(AuthContext);
