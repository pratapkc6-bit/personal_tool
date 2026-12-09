import {db} from "@/lib/db";
import {googleAccess,googleRequest} from "@/lib/google";
import {emptySnapshot,planSchema,validatePlan,type Snapshot,type Action,type Note} from "@/lib/contract";
import {randomUUID} from "node:crypto";
import {Prisma} from "@prisma/client";
const key="zoro_rebuild_pending_v1";
const notesKey="assistant_notes_v1";
function notesFrom(value:unknown):Note[]{
 if(!Array.isArray(value))return [];
 return value.filter((x):x is Note=>x&&typeof x.id==="string"&&typeof x.title==="string"&&typeof x.content==="string");
}
export async function snapshot(userId:string):Promise<Snapshot>{
 const [tasks,reminders,notes,activity]=await Promise.all([
 db.task.findMany({where:{userId,status:{in:["OPEN","WAITING","COMPLETED"]}},take:50,orderBy:{updatedAt:"desc"}}),
 db.reminder.findMany({where:{userId,status:{in:["OPEN","FIRED"]}},orderBy:{remindAt:"asc"},take:50}),
 db.setting.findUnique({where:{userId_key:{userId,key:notesKey}}}),
 db.assistantActivity.findMany({where:{userId},orderBy:{createdAt:"desc"},take:10})
 ]);
 const base:Snapshot={...emptySnapshot,tasks:tasks.map(x=>({id:x.id,title:x.title,priority:x.priority,status:x.status})),reminders:reminders.map(x=>({id:x.id,title:x.title,at:(x.snoozedUntil||x.remindAt).toISOString(),daily:x.recurrence==="DAILY"})),notes:notesFrom(notes?.value),activity:activity.map(x=>x.summary)};
 try{
 const token=await googleAccess(userId);
 const [events,inbox]=await Promise.allSettled([
 googleRequest<{items?:{id:string;summary?:string;start?:{dateTime?:string;date?:string};end?:{dateTime?:string;date?:string}}[]}>(token,"calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=20&timeMin="+encodeURIComponent(new Date().toISOString())),
 googleRequest<{messages?:{id:string}[]}>(token,"gmail/v1/users/me/messages?labelIds=INBOX&maxResults=8")
 ]);
 if(events.status==="fulfilled"){base.calendarAvailable=true;base.events=(events.value.items||[]).map(e=>({id:e.id,title:e.summary||"Untitled event",at:e.start?.dateTime||e.start?.date||"",end:e.end?.dateTime||e.end?.date||""}));}
 if(inbox.status==="fulfilled"){
 const result=await Promise.allSettled((inbox.value.messages||[]).map(m=>googleRequest<{id:string;labelIds?:string[];payload?:{headers?:{name:string;value:string}[]}}>(token,"gmail/v1/users/me/messages/"+encodeURIComponent(m.id)+"?format=metadata&metadataHeaders=Subject&metadataHeaders=From")));
 base.mailAvailable=result.every(x=>x.status==="fulfilled");
 base.mail=result.flatMap(r=>r.status==="fulfilled"?[{id:r.value.id,title:r.value.payload?.headers?.find(h=>h.name.toLowerCase()==="subject")?.value||"(no subject)",sender:r.value.payload?.headers?.find(h=>h.name.toLowerCase()==="from")?.value||"Unknown sender",unread:Boolean(r.value.labelIds?.includes("UNREAD"))}]:[]);
 }
 }catch{/* sources explicitly unavailable */}
 return base;
}
export async function prepare(userId:string,actions:Action[]){
 const token=randomUUID(),value={token,expires:Date.now()+600000,actions};
 const json=JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
 await db.setting.upsert({where:{userId_key:{userId,key}},create:{userId,key,value:json},update:{value:json}});
 return token;
}
export async function consume(userId:string,token:string){
 const row=await db.setting.findUnique({where:{userId_key:{userId,key}}});
 const value=row?.value;
 if(!row||!value||typeof value!=="object"||Array.isArray(value)||value.token!==token||typeof value.expires!=="number"||value.expires<Date.now())return null;
 const plan=planSchema.safeParse(value.actions);
 if(!plan.success)return null;
 const result=await db.setting.deleteMany({where:{userId,key,value:{equals:value}}});
 return result.count===1?plan.data:null;
}
export async function cancel(userId:string){await db.setting.deleteMany({where:{userId,key}});}
export async function execute(userId:string,actions:Action[]){
 const issue=validatePlan(actions);if(issue)throw Error(issue);
 const a=actions[0];
 if(a.kind==="event"||a.kind==="email"){
 const token=await googleAccess(userId);
 if(a.kind==="event"){
  const result=await googleRequest<{id:string}>(token,"calendar/v3/calendars/primary/events",{summary:a.title,start:{dateTime:a.at},end:{dateTime:a.end}});
  return "Google Calendar created event "+a.title+" ("+result.id+").";
 }
 const raw=Buffer.from(["To: "+a.to,"Subject: =?UTF-8?B?"+Buffer.from(a.subject).toString("base64")+"?=","MIME-Version: 1.0","Content-Type: text/plain; charset=utf-8","",a.content].join("\r\n")).toString("base64url");
 const result=await googleRequest<{id:string}>(token,a.draft?"gmail/v1/users/me/drafts":"gmail/v1/users/me/messages/send",a.draft?{message:{raw}}:{raw});
 return (a.draft?"Gmail draft created":"Gmail reported email sent")+" ("+result.id+").";
 }
 return db.$transaction(async tx=>{
  const results:string[]=[];
  for(const action of actions){
   switch(action.kind){
    case "task":await tx.task.create({data:{userId,title:action.title,priority:action.priority,category:"PERSONAL",source:"Zoro Rebuild"}});results.push("Created task "+action.title);break;
    case "complete":{const r=await tx.task.updateMany({where:{userId,id:action.id,title:action.title,status:{in:["OPEN","WAITING"]}},data:{status:"COMPLETED"}});if(r.count!==1)throw Error("Task changed or not found");results.push("Completed "+action.title);break;}
    case "reminder":{const recurrenceTime=action.daily?new Intl.DateTimeFormat("en-GB",{timeZone:"Australia/Darwin",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(action.at)):null;await tx.reminder.create({data:{userId,title:action.title,remindAt:new Date(action.at),source:"Zoro Rebuild",recurrence:action.daily?"DAILY":"NONE",recurrenceTime,timezone:"Australia/Darwin"}});results.push("Saved reminder "+action.title);break;}
    case "note":{const current=await tx.setting.findUnique({where:{userId_key:{userId,key:notesKey}}});const now=new Date().toISOString();const notes=[{id:randomUUID(),title:action.title,content:action.content,createdAt:now,updatedAt:now},...(Array.isArray(current?.value)?current.value:[])];const value=JSON.parse(JSON.stringify(notes)) as Prisma.InputJsonValue;await tx.setting.upsert({where:{userId_key:{userId,key:notesKey}},create:{userId,key:notesKey,value},update:{value}});results.push("Saved note "+action.title);break;}
    default:throw Error("Unsupported combined action");
   }
  }
  await tx.assistantActivity.create({data:{userId,type:"ASSISTANT",summary:results.join("; ")}});
  return results.join("\n");
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
