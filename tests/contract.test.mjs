import test from "node:test";
import assert from "node:assert/strict";
import {planSchema,validatePlan} from "../lib/contract.ts";
const a={kind:"task",title:"Review",priority:"HIGH"};
test("only allowlisted actions and six-step plans",()=>{assert.equal(planSchema.safeParse([a]).success,true);assert.equal(planSchema.safeParse([{kind:"delete",id:"x"}]).success,false);assert.equal(planSchema.safeParse(Array(7).fill(a)).success,false);});
test("duplicate writes rejected",()=>assert.match(validatePlan([a,a]),/duplicate/));
test("expired reminders rejected",()=>assert.match(validatePlan([{kind:"reminder",title:"Call",at:"2020-01-01T00:00:00Z",daily:false}]),/future/));
test("external operations require separate approvals",()=>assert.match(validatePlan([a,{kind:"email",to:"a@example.com",subject:"Hi",content:"Hello",draft:false}]),/separate/));
