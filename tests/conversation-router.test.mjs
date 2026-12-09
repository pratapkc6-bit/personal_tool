import test from "node:test";
import assert from "node:assert/strict";
import { scopedRequest, parseTaskTransition, matchingTasks, isCommandBriefing } from "../lib/intelligence/conversation-router.ts";
const u = text => ({role:"user",text});
const a = text => ({role:"assistant",text});
test("completed commands are not resurrected by new turns", () => {
  assert.equal(scopedRequest("hello", [u("send email to Sam"),a("Sent the email.")], /send email/i), "hello");
  assert.equal(scopedRequest("tomorrow", [u("remind me to call Sam"),a("Created reminder.")], /remind me/i), "tomorrow");
});
test("active clarification keeps only relevant conversation", () => {
  assert.equal(scopedRequest("9 pm", [u("send email"),a("Sent it."),u("remind me to study"),a("What time should I set it for?")], /remind me/i), "remind me to study 9 pm");
  assert.equal(scopedRequest("check my emails", [u("remind me"),a("What time should I set it for?")], /remind me/i), "check my emails");
  assert.equal(scopedRequest("Hello Sam", [u("send email"),a("What should the email say?")], /send email/i), "Hello Sam");
});
test("task status parsing and ambiguous titles", () => {
  assert.deepEqual(parseTaskTransition('Complete task "Review invoices"'), {status:"COMPLETED",query:"Review invoices"});
  assert.deepEqual(parseTaskTransition("mark task Interview as done"), {status:"COMPLETED",query:"Interview"});
  assert.deepEqual(parseTaskTransition("reopen task Interview"), {status:"OPEN",query:"Interview"});
  assert.equal(parseTaskTransition("How do I complete task Interview?"), null);
  const tasks=[{title:"Interview"},{title:"Interview prep"}];
  assert.deepEqual(matchingTasks(tasks,"interview"), [tasks[0]]);
  assert.equal(matchingTasks(tasks,"inter").length,2);
  assert.equal(matchingTasks([{title:"A"},{title:"a"}],"A").length,2);
});
test("briefing is a distinct command", () => {
  assert.equal(isCommandBriefing("Daily command briefing"),true);
  assert.equal(isCommandBriefing("Send email about mission report"),false);
});
