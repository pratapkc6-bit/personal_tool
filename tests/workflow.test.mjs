import test from "node:test";
import assert from "node:assert/strict";
import { workflowRequest,splitWorkflow,workflowIssue,runWorkflow,stepSummary } from "../lib/intelligence/workflow.ts";
import { pendingActionSchema } from "../lib/intelligence/assistant-contract.ts";
const task={type:"CREATE_TASK",title:"Review invoices",priority:"MEDIUM",category:"PERSONAL"};
const note={type:"CREATE_NOTE",title:"Meeting",content:"Bring invoices."};
test("workflow prefix and semicolon splitting",()=>{
  assert.equal(workflowRequest("Smart execute: create task Review invoices; save note: bring receipts"),"create task Review invoices; save note: bring receipts");
  assert.equal(workflowRequest("send email about smart execute"),null);
  assert.deepEqual(splitWorkflow("one; two\nthree"),["one","two","three"]);
});
test("server validates workflow type, size and allowed actions",()=>{
  assert.equal(pendingActionSchema.safeParse({type:"EXECUTE_WORKFLOW",steps:[task,note]}).success,true);
  assert.equal(pendingActionSchema.safeParse({type:"EXECUTE_WORKFLOW",steps:[{type:"SYNC_MYOB_ROSTER"}]}).success,false);
  assert.equal(pendingActionSchema.safeParse({type:"EXECUTE_WORKFLOW",steps:Array(7).fill(task)}).success,false);
  assert.equal(pendingActionSchema.safeParse({type:"EXECUTE_WORKFLOW",steps:[{type:"EXECUTE_WORKFLOW",steps:[task]}]}).success,false);
});
test("detects duplicate or expired actions",()=>{
  assert.match(workflowIssue([task,task]),/duplicate/);
  assert.match(workflowIssue([{type:"CREATE_REMINDER",title:"Call",remindAt:"2020-01-01T00:00:00Z",timezone:"Australia/Darwin",mode:"REMINDER",recurrence:"NONE",ringSeconds:3}]),/past/);
  assert.equal(workflowIssue([task,note]),null);
  assert.match(stepSummary(note),/Bring invoices/);
});
test("workflow stops on uncertainty and reports remaining steps",async()=>{
  let calls=0;
  const result=await runWorkflow([task,note,task],async()=>{calls++;if(calls===2)throw Error("network");return {message:"Created task."};});
  assert.equal(calls,2);
  assert.match(result.message,/1 of 3/);
  assert.match(result.message,/1 later step/);
  assert.match(result.message,/may have partially completed/);
});
test("successful workflow reports tool results",async()=>{
  const result=await runWorkflow([task,note],async step=>({message:step.title+" saved"}));
  assert.match(result.message,/2 of 2/);
  assert.match(result.message,/Meeting saved/);
});
