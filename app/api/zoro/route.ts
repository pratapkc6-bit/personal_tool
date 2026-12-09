import {NextResponse,NextRequest} from "next/server";
import {z} from "zod";
import {identity,liveEnabled} from "@/lib/auth";
import {snapshot,prepare,consume,execute,cancel} from "@/lib/server";
import {planLocal} from "@/lib/planner";
import {modelPlan} from "@/lib/model";
export const dynamic="force-dynamic";
export const maxDuration=60;
const respond=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
const requestSchema=z.discriminatedUnion("op",[z.object({op:z.literal("plan"),message:z.string().trim().min(1).max(3500)}).strict(),z.object({op:z.literal("approve"),token:z.uuid()}).strict(),z.object({op:z.literal("cancel")}).strict()]);
export async function GET(){
 try{const u=await identity();if(!u)return respond({mode:liveEnabled?"signin":"demo"});return respond({mode:"live",name:u.name,snapshot:await snapshot(u.id)});}catch{return respond({error:"Could not verify your session or load data."},503);}
}
export async function POST(req:NextRequest){
 try{
  const u=await identity();if(!u)return respond({error:"Sign in to use live actions."},401);
  const parsed=requestSchema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return respond({error:"Invalid request"},400);
  const b=parsed.data;
  if(b.op==="cancel"){await cancel(u.id);return respond({reply:"Proposal cancelled."});}
  if(b.op==="approve"){const a=await consume(u.id,b.token);if(!a)return respond({error:"Proposal expired or already used."},409);try{return respond({reply:await execute(u.id,a)});}catch{return respond({error:"Execution could not be verified. Check the relevant service before trying again."},502);}}
  await cancel(u.id);
  const s=await snapshot(u.id);
  let plan=planLocal(b.message,s);
  if(!plan){try{plan=await modelPlan(b.message,s);}catch{plan={reply:"Cloud reasoning is unavailable. Try a direct command. No action taken."};}}
  return respond({...plan,...(plan.actions?{token:await prepare(u.id,plan.actions)}:{})});
 }catch{return respond({error:"Zoro could not complete the request. Check your connection."},503);}
}
