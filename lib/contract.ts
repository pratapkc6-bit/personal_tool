import {z} from "zod";
const title=z.string().trim().min(1).max(180);
const instant=z.iso.datetime({offset:true});
export const actionSchema=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("task"),title,priority:z.enum(["LOW","MEDIUM","HIGH","URGENT"])}).strict(),
 z.object({kind:z.literal("reminder"),title,at:instant,daily:z.boolean()}).strict(),
 z.object({kind:z.literal("note"),title,content:z.string().min(1).max(5000)}).strict(),
 z.object({kind:z.literal("event"),title,at:instant,end:instant}).strict(),
 z.object({kind:z.literal("email"),to:z.string().email().max(320),subject:title,content:z.string().min(1).max(10000),draft:z.boolean()}).strict(),
 z.object({kind:z.literal("complete"),id:z.string().min(1).max(191),title}).strict()
]);
export const planSchema=z.array(actionSchema).min(1).max(6);
export type Action=z.infer<typeof actionSchema>;
export type Task={id:string;title:string;priority:string;status:string};
export type Reminder={id:string;title:string;at:string;daily:boolean};
export type Note={id:string;title:string;content:string};
export type Event={id:string;title:string;at:string;end:string};
export type Mail={id:string;title:string;sender:string;unread:boolean};
export type Snapshot={tasks:Task[];reminders:Reminder[];notes:Note[];events:Event[];mail:Mail[];activity:string[];calendarAvailable:boolean;mailAvailable:boolean};
export const emptySnapshot:Snapshot={tasks:[],reminders:[],notes:[],events:[],mail:[],activity:[],calendarAvailable:false,mailAvailable:false};
export function validatePlan(actions:Action[],now=new Date()){
 const seen=new Set<string>();
 for(const a of actions){
  const signature=JSON.stringify(a);
  if(seen.has(signature))return "Remove duplicate actions.";
  seen.add(signature);
  if(a.kind==="reminder"&&Date.parse(a.at)<=now.getTime())return "Reminder time must be in the future.";
  if(a.kind==="event"&&(Date.parse(a.at)<=now.getTime()||Date.parse(a.end)<=Date.parse(a.at)||Date.parse(a.end)-Date.parse(a.at)>86400000))return "Use a future event lasting at most 24 hours.";
 }
 const external=actions.filter(a=>a.kind==="event"||a.kind==="email");
 if(external.length&&actions.length>1)return "External email and calendar actions require separate approval.";
 return null;
}
export function describe(a:Action,timezone="Australia/Darwin"){
 const when=(s:string)=>new Intl.DateTimeFormat("en-AU",{timeZone:timezone,dateStyle:"medium",timeStyle:"short"}).format(new Date(s));
 switch(a.kind){
  case "task":return "Create "+a.priority.toLowerCase()+" priority task: "+a.title;
  case "reminder":return "Remind: "+a.title+" · "+when(a.at)+(a.daily?" · daily":"");
  case "note":return "Save note: "+a.title+" — "+a.content;
  case "event":return "Create calendar event: "+a.title+" · "+when(a.at)+" to "+when(a.end);
  case "email":return (a.draft?"Draft":"Send")+" email to "+a.to+" · "+a.subject+"\n"+a.content;
  case "complete":return "Complete task: "+a.title;
 }
}
