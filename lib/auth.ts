import type {NextAuthOptions} from "next-auth";
import {getServerSession} from "next-auth";
import Google from "next-auth/providers/google";
import {PrismaAdapter} from "@next-auth/prisma-adapter";
import {db} from "@/lib/db";

export const liveEnabled=process.env.ZORO_LIVE_ENABLED==="true" && Boolean(process.env.DATABASE_URL&&process.env.NEXTAUTH_SECRET&&process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET&&process.env.NEXTAUTH_URL);
const base=PrismaAdapter(db);
export const options:NextAuthOptions={
  secret:process.env.NEXTAUTH_SECRET||"disabled-preview-only",
  providers:liveEnabled?[Google({clientId:process.env.GOOGLE_CLIENT_ID!,clientSecret:process.env.GOOGLE_CLIENT_SECRET!,authorization:{params:{scope:"openid email profile https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose https://www.googleapis.com/auth/calendar.events",access_type:"offline",prompt:"consent"}}})]:[],
  ...(liveEnabled?{adapter:{...base,async linkAccount(account: Parameters<NonNullable<typeof base.linkAccount>>[0]){const {userId,type,provider,providerAccountId,refresh_token,access_token,expires_at,token_type,scope,id_token,session_state}=account;return base.linkAccount!({userId,type,provider,providerAccountId,refresh_token,access_token,expires_at,token_type,scope,id_token,session_state});}},session:{strategy:"database" as const}}:{session:{strategy:"jwt" as const}}),
  callbacks:{
    async session({session,user}){if(session.user&&user?.id)Object.assign(session.user,{id:user.id});return session;},
    async signIn({user,account}){if(liveEnabled&&account?.provider==="google"&&user.id){await db.account.updateMany({where:{userId:user.id,provider:"google",providerAccountId:account.providerAccountId},data:{access_token:account.access_token,refresh_token:account.refresh_token||undefined,expires_at:account.expires_at,scope:account.scope}});}return liveEnabled;}
  }
};
export async function identity(){if(!liveEnabled)return null;const s=await getServerSession(options);const u=s?.user as ({id?:string;name?:string|null;email?:string|null}|undefined);return u?.id?{id:u.id,name:u.name||"Operator"}:null;}
