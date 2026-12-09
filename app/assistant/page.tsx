import { getServerSession } from "next-auth";
import { AssistantChat } from "@/components/assistant-chat";
import { AssistantSessionGate } from "@/components/assistant-session-gate";
import { authOptions, runtimeAuthConfigured } from "@/lib/auth";
import { DEFAULT_ASSISTANT_SETTINGS, loadAssistantSettings } from "@/lib/assistant-settings";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  if (!runtimeAuthConfigured) return <AssistantSessionGate reason="configuration" />;
  let session;
  try {
    session = await getServerSession(authOptions);
  } catch {
    return <AssistantSessionGate reason="unavailable" />;
  }
  if (!session?.user?.id) return <AssistantSessionGate reason="signin" />;
  const settings = await loadAssistantSettings(session.user.id).catch(() => DEFAULT_ASSISTANT_SETTINGS);
  return (
    <div className="zoro-command-page">
      <AssistantChat key={session.user.id} accountId={session.user.id} settings={settings} />
    </div>
  );
}
