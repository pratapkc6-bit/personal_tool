import {db} from "@/lib/db";
export async function googleAccess(userId:string){
 const account=await db.account.findFirst({where:{userId,provider:"google"}});
 if(!account)throw Error("Google not linked");
 if(account.access_token&&account.expires_at&&account.expires_at*1000>Date.now()+60000)return account.access_token;
 if(!account.refresh_token)throw Error("Google must be reconnected");
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!,refresh_token:account.refresh_token,grant_type:"refresh_token"}),signal:AbortSignal.timeout(12000),cache:"no-store"});
 if(!r.ok)throw Error("Google authorization expired");
 const data=await r.json() as {access_token?:string;expires_in?:number};
 if(!data.access_token)throw Error("Google token unavailable");
 await db.account.update({where:{id:account.id},data:{access_token:data.access_token,expires_at:Math.floor(Date.now()/1000)+(data.expires_in||3600)}});
 return data.access_token;
}
export async function googleRequest<T>(token:string,path:string,body?:unknown):Promise<T>{
 const r=await fetch("https://www.googleapis.com/"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000),cache:"no-store"});
 if(!r.ok)throw Error("Google request failed ("+r.status+")");
 return r.json();
}
