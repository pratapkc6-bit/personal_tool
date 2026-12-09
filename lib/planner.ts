import * as chrono from "chrono-node";
import {planSchema,validatePlan,type Action,type Snapshot} from "./contract";

export const timezone="Australia/Darwin";
function zoned(date:Date,zone:string){
 const p=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const get=(k:string)=>Number(p.find(x=>x.type===k)?.value);
 return Date.UTC(get("year"),get("month")-1,get("day"),get("hour"),get("minute"),get("second"));
}
export function parseTime(text:string,now=new Date(),zone=timezone){
 const relative=/\bin\s+(\d+)\s*(minutes?|hours?|days?)\b/i.exec(text);
 if(relative)return {at:new Date(now.getTime()+Number(relative[1])*(relative[2].startsWith("minute")?60000:relative[2].startsWith("hour")?3600000:86400000)),matched:relative[0]};
 if(!/\b(?:\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm)|noon|midnight)\b/i.test(text))return null;
 const local=new Date(zoned(now,zone));
 const parsed=chrono.parse(text,{instant:local,timezone:0},{forwardDate:true})[0];
 if(!parsed)return null;
 const s=parsed.start;
 const wall=Date.UTC(s.get("year")!,s.get("month")!-1,s.get("day")!,s.get("hour")??9,s.get("minute")??0);
 let actual=wall;
 for(let i=0;i<4;i++){const delta=wall-zoned(new Date(actual),zone);actual+=delta;if(!delta)break;}
 return {at:new Date(actual),matched:parsed.text};
}
export type PlanResult={reply:string;actions?:Action[]};
export function planLocal(input:string,snapshot:Snapshot,now=new Date(),zone=timezone):PlanResult|null{
 const trimmed=input.trim().replace(/^(?:hey\s+zoro[,: ]+|please\s+)/i,"");
 if(/^(?:hi|hello|hey|how are you)[!?. ]*$/i.test(trimmed))return {reply:"Ready when you are. I can plan your day, manage tasks and reminders, save notes, and help with your calendar or email."};
 if(/^(?:brief me|daily briefing|plan my day|mission report|what should i do(?: now)?)[!?. ]*$/i.test(trimmed)){
  const open=snapshot.tasks.filter(t=>t.status!=="COMPLETED").sort((a,b)=>["URGENT","HIGH","MEDIUM","LOW"].indexOf(a.priority)-["URGENT","HIGH","MEDIUM","LOW"].indexOf(b.priority));
  return {reply:["Mission briefing",open.length+" open tasks. "+(open[0]?"Start with "+open[0].title+".":"No open tasks in this snapshot."),snapshot.calendarAvailable?snapshot.events.length+" upcoming calendar events.":"Calendar unavailable; free time is unknown.",snapshot.reminders.length+" active reminders.",snapshot.mailAvailable?snapshot.mail.filter(m=>m.unread).length+" unread messages in the fetched inbox sample.":"Inbox unavailable."].join("\n")};
 }
 if(/^(?:show|list|check)(?: my)? (?:tasks|reminders|notes|calendar|schedule|inbox|emails)[!?. ]*$/i.test(trimmed)){
  const kind=trimmed.toLowerCase().match(/(tasks|reminders|notes|calendar|schedule|inbox|emails)/)?.[0];
  const items=kind==="tasks"?snapshot.tasks:kind==="reminders"?snapshot.reminders:kind==="notes"?snapshot.notes:kind==="calendar"||kind==="schedule"?snapshot.events:snapshot.mail;
  if((kind==="calendar"||kind==="schedule")&&!snapshot.calendarAvailable)return {reply:"Calendar not connected or unavailable."};
  if((kind==="inbox"||kind==="emails")&&!snapshot.mailAvailable)return {reply:"Inbox not connected or unavailable."};
  return {reply:items.length?items.map(x=>"• "+x.title).join("\n"):"No items in this snapshot."};
 }
 const parts=trimmed.split(/;\s*|\n/).map(x=>x.trim()).filter(Boolean);
 if(parts.length>6)return {reply:"Use up to six actions at a time."};
 const actions:Action[]=[];
 for(const part of parts){
  let m=/^(?:create|add|make)\s+(?:a\s+)?task\s*:?\s*(.+)$/i.exec(part);
  if(m){actions.push({kind:"task",title:m[1].trim(),priority:/\burgent\b/i.test(m[1])?"URGENT":/\bhigh priority\b/i.test(m[1])?"HIGH":"MEDIUM"});continue;}
  m=/^(?:complete|finish)\s+(?:the\s+)?task\s*:?\s*(.+)$/i.exec(part);
  if(m){const matches=snapshot.tasks.filter(t=>t.status!=="COMPLETED"&&t.title.toLowerCase()===m![1].trim().toLowerCase());if(matches.length!==1)return {reply:"Use the exact title of one open task."};actions.push({kind:"complete",id:matches[0].id,title:matches[0].title});continue;}
  m=/^(?:save|create|write|take)\s+(?:a\s+)?note\s*:?\s*(.+)$/i.exec(part);
  if(m){actions.push({kind:"note",title:m[1].slice(0,70),content:m[1]});continue;}
  m=/^(?:remind me(?: to)?|set (?:a |an )?(?:reminder|alarm)(?: for)?|wake me(?: up)?)\s*(.*)$/i.exec(part);
  if(m){if(/\b(?:weekly|monthly|every (?!day\b)\w+)\b/i.test(part))return {reply:"Only one-time and daily reminders are supported in this build."};const t=parseTime(m[1],now,zone);if(!t)return {reply:"What time should the reminder be? Repeat the command with a time such as tomorrow at 9 am."};const title=m[1].replace(t.matched,"").replace(/\b(every day|daily)\b/gi,"").trim().replace(/\b(?:at|for)\s*$/i,"").trim()||"Reminder";actions.push({kind:"reminder",title,at:t.at.toISOString(),daily:/\b(daily|every day)\b/i.test(part)});continue;}
  m=/^(?:schedule|create event|add event)\s+(.+)$/i.exec(part);
  if(m){const t=parseTime(m[1],now,zone);if(!t)return {reply:"Repeat the event command with an exact start time."};const title=m[1].replace(t.matched,"").replace(/\bfor \d+ minutes?\b/i,"").trim()||"Event";const duration=Number(/\bfor (\d+) minutes?\b/i.exec(part)?.[1]||60);actions.push({kind:"event",title,at:t.at.toISOString(),end:new Date(t.at.getTime()+duration*60000).toISOString()});continue;}
  m=/^(draft|send)\s+(?:an? )?email\s+to\s+(\S+)\s+subject:\s*(.+?)\s+message:\s*(.+)$/i.exec(part);
  if(m){actions.push({kind:"email",draft:m[1].toLowerCase()==="draft",to:m[2],subject:m[3],content:m[4]});continue;}
  return null;
 }
 const valid=planSchema.safeParse(actions);
 if(!valid.success)return {reply:"I could not validate this request. No action was taken."};
 const error=validatePlan(valid.data,now);
 return error?{reply:error}:{reply:"Review "+actions.length+" proposed action(s). Nothing has been executed.",actions:valid.data};
}
