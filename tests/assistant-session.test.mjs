import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read = path => readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("assistant page never mounts chat without a verified user",()=>{
  const page=read("app/assistant/page.tsx");
  assert.match(page,/if \(!session\?\.user\?\.id\) return <AssistantSessionGate/);
  assert.match(page,/accountId=\{session\.user\.id\}/);
});
test("API rejects unauthenticated requests before execution",()=>{
  const route=read("app/api/assistant/route.ts");
  assert.match(route,/code: "AUTH_REQUIRED"/);
  assert.match(route,/status: 401/);
  assert.ok(route.indexOf('code: "AUTH_REQUIRED"',route.indexOf("export async function POST")) < route.indexOf("requestSchema.safeParse",route.indexOf("export async function POST")));
});
test("chat and voice handle expired sessions",()=>{
  const chat=read("components/assistant-chat.tsx");
  const orb=read("components/zoro-voice-orb.tsx");
  assert.match(chat,/res.status === 401/);
  assert.match(chat,/if \(sessionBlocked\) return <AssistantSessionGate/);
  assert.match(chat,/CHAT_STORAGE \+ ":" \+ accountId/);
  assert.match(orb,/response.status === 401/);
  assert.match(orb,/blockForLogin/);
  assert.match(read("components/assistant-session-gate.tsx"),/signIn\("google",\{callbackUrl:"\/assistant"\}\)/);
});
