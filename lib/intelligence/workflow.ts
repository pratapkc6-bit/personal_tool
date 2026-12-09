import type { PendingAction } from "./assistant-contract";
type WorkflowStep = Extract<PendingAction, {type:"EXECUTE_WORKFLOW"}>["steps"][number];

export function workflowRequest(message: string) {
  const match = /^(?:please\s+)?(?:hey zoro[,: ]+)?(?:smart execute|run workflow|execute workflow|prepare workflow)\s*:?\s*(.*)$/is.exec(message.trim());
  return match ? match[1].trim() : null;
}

export function splitWorkflow(message: string) {
  return message.split(/;\s*|\r?\n/).map(s => s.trim()).filter(Boolean);
}

export function stepSummary(step: WorkflowStep) {
  if (step.type === "CREATE_TASK") return "Create task: " + step.title + " (" + step.priority + ")" + (step.dueAt ? " · due " + step.dueAt : "") + (step.nextAction ? " · next: " + step.nextAction : "");
  if (step.type === "CREATE_NOTE") return "Save note: " + step.title + "\n" + step.content;
  if (step.type === "CREATE_REMINDER") {
    let when = step.remindAt;
    try { when = new Intl.DateTimeFormat("en-AU",{timeZone:step.timezone,dateStyle:"medium",timeStyle:"short"}).format(new Date(step.remindAt)); } catch { /* display original instant */ }
    return (step.mode === "ALARM" ? "Set alarm: " : "Create reminder: ") + step.title + " · " + when + " (" + step.timezone + ")" + (step.recurrence === "DAILY" ? " · daily at " + step.recurrenceTime : " · once");
  }
  return "Unsupported workflow action";
}

export function workflowIssue(steps: WorkflowStep[], now = new Date(), timezone = "Australia/Darwin") {
  if (!steps.length || steps.length > 6) return "A workflow needs one to six actions.";
  const seen = new Set<string>();
  for (const step of steps) {
    if (step.type !== "CREATE_TASK" && step.type !== "CREATE_NOTE" && step.type !== "CREATE_REMINDER") return "That action is not supported in workflows.";
    if (step.type === "CREATE_REMINDER") {
      if (step.timezone !== timezone) return "The reminder timezone must match your configured Zoro timezone.";
      if (!Number.isFinite(Date.parse(step.remindAt)) || Date.parse(step.remindAt) <= now.getTime()) return "A reminder time is in the past. Specify a future time.";
      if (step.recurrence === "DAILY" && !step.recurrenceTime) return "A daily reminder needs a recurring clock time.";
      if (step.recurrence === "DAILY") {
        const local = new Intl.DateTimeFormat("en-GB",{timeZone:timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date(step.remindAt));
        if (local !== step.recurrenceTime) return "The recurring clock time differs from the first reminder.";
      }
    }
    const key = JSON.stringify([step.type,step.title.trim().toLowerCase(),step.type === "CREATE_REMINDER" ? step.remindAt : step.type === "CREATE_TASK" ? step.dueAt ?? "" : step.content]);
    if (seen.has(key)) return "The workflow includes duplicate actions. Remove the duplicate first.";
    seen.add(key);
  }
  return null;
}

// Stop at the first uncertain result. Never automatically retry a possible write.
export async function runWorkflow(steps: WorkflowStep[], execute: (step: WorkflowStep) => Promise<{message:string}>) {
  const completed: string[] = [];
  for (let i=0;i<steps.length;i++) {
    try {
      const result = await execute(steps[i]);
      completed.push(result.message);
    } catch {
      return {message: "Workflow stopped after " + completed.length + " of " + steps.length + " confirmed results.\n" + completed.map(x=>"• "+x).join("\n") + "\nStep " + (i+1) + " may have partially completed. Check the relevant tool before retrying. " + (steps.length-i-1) + " later step(s) were not attempted."};
    }
  }
  return {message: "Workflow complete: " + completed.length + " of " + steps.length + " actions reported success.\n" + completed.map(x=>"• "+x).join("\n")};
}
