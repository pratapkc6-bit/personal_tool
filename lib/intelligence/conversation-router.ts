// Pure conversation and task routing, shared by voice and text.
type Turn = { role: "user" | "assistant"; text: string };

const clarification = /(?:what (?:time|should (?:i|the email)|email address)|who should i email|which (?:reminder|note|email address|one)|how should i apply|i need the new time)/i;
const newCommand = /^(?:please\s+)?(?:hey zoro[ ,]+)?(?:send|draft|write|prepare|remind|remember|set|wake|alarm|create|add|make|take|save|note|delete|remove|cancel|change|update|move|reschedule|edit|modify|check|scan|refresh|show|list|find|search|plan|sync|book|schedule|block|complete|finish|reopen|mark|tell me|what|which|how|why|can you|could you|hello|hi|hey|thanks|thank you)\b/i;

export function scopedRequest(message: string, history: Turn[], anchor: RegExp) {
  if (anchor.test(message) || newCommand.test(message.trim())) return message;
  // Only an outstanding clarification can extend a previous command.
  // Never search across completed answers or unrelated conversations.
  const turns = history.slice(-8);
  let tail = turns.length - 1;
  const parts = [message];
  while (tail >= 1) {
    const assistant = turns[tail--];
    const user = turns[tail--];
    if (assistant.role !== "assistant" || user.role !== "user" || !clarification.test(assistant.text)) break;
    parts.unshift(user.text);
    if (anchor.test(user.text)) return parts.join(" ");
    if (newCommand.test(user.text.trim())) break;
  }
  return message;
}

export function parseTaskTransition(message: string) {
  const match = /^(?:please\s+)?(?:hey zoro[ ,]+)?(?:(complete|finish|reopen)\s+(?:the\s+|my\s+)?task(?:\s+(.+))?|mark\s+(?:the\s+|my\s+)?task\s+(.+?)\s+(?:as\s+)?(done|complete|completed|open))\s*[.!]?$/i.exec(message.trim());
  if (!match) return null;
  const status = /^(reopen|open)$/i.test(match[1] || match[4]) ? "OPEN" as const : "COMPLETED" as const;
  const query = (match[2] || match[3] || "").trim().replace(/[.!]+$/, "").replace(/^["“]|["”]$/g, "").trim();
  return { status, query };
}

export function matchingTasks<T extends { title: string }>(tasks: T[], query: string): T[] {
  const normalize = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
  const needle = normalize(query);
  if (!needle) return tasks;
  const exact = tasks.filter(task => normalize(task.title) === needle);
  return exact.length ? exact : tasks.filter(task => normalize(task.title).includes(needle));
}

export function isCommandBriefing(message: string) {
  return /^(?:please\s+)?(?:hey zoro[ ,]+)?(?:give me (?:my |a |the )?)?(?:daily command briefing|command briefing|mission report|daily overview|morning briefing|brief me on my day)[.!?]*$/i.test(message.trim());
}
