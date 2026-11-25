import * as SecureStore from 'expo-secure-store';
const KEY_URL='forma_mobile_server_v1';
const KEY_TOKEN='forma_mobile_token_v1';
export function normalizeServer(value){
 const raw=(value||'').trim().replace(/\/+$/,'');
 let parsed;
 try{parsed=new URL(raw);}catch{throw new Error('Enter a complete URL, such as https://your-app.onrender.com');}
 const host=parsed.hostname.toLowerCase();
 const local=host==='localhost'||host==='127.0.0.1'||host==='10.0.2.2';
 if(parsed.protocol!=='https:'&&!(local&&parsed.protocol==='http:'))throw new Error('Use an HTTPS Render URL to protect your fitness records.');
 if(parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=='/')throw new Error('Enter only the website origin, without paths or passwords.');
 return parsed.origin;
}
export async function loadCredentials(){const [base,token]=await Promise.all([SecureStore.getItemAsync(KEY_URL),SecureStore.getItemAsync(KEY_TOKEN)]);return {base,token};}
export async function saveCredentials(base,token){await Promise.all([SecureStore.setItemAsync(KEY_URL,base),SecureStore.setItemAsync(KEY_TOKEN,token)]);}
export async function clearCredentials(){await SecureStore.deleteItemAsync(KEY_TOKEN);}
export async function request(base,path,{method='GET',body,token}={}){
 const headers={'X-Forma-Request':'1','Accept':'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(token)headers.Authorization='Bearer '+token;
 let result;
 try{result=await fetch(base+path,{method,headers,body:body!==undefined?JSON.stringify(body):undefined});}
 catch{throw new Error('Cannot reach the server. Check its URL, HTTPS connection and Render status.');}
 let value={};try{value=await result.json();}catch{}
 if(!result.ok){const e=new Error(value.error||`Server error ${result.status}`);e.status=result.status;throw e;}
 return value;
}
