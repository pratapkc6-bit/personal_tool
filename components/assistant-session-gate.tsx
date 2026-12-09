"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import pkg from "@/package.json";

export function AssistantSessionGate({reason = "signin"}: {reason?: "signin" | "configuration" | "unavailable"}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function reconnect() {
    setBusy(true);
    setError("");
    try {
      await signIn("google",{callbackUrl:"/assistant"});
    } catch {
      setError("Could not open Google sign-in. Try the Connections page.");
    } finally {setBusy(false);}
  }
  return (
    <div className="zoro-command-page">
      <header className="zoro-command-header">
        <Link href="/" className="zoro-command-home" aria-label="Return home"><ArrowLeft size={19}/><span>Home</span></Link>
        <div className="zoro-command-brand"><div><strong>Zoro</strong><small>{reason === "signin" ? "Sign-in required" : "Unavailable"} · v{pkg.version}</small></div></div>
      </header>
      <section className="zoro-command-welcome" aria-label="Zoro session recovery">
        <ShieldCheck size={40}/>
        <h1>{reason === "signin" ? "Reconnect to Zoro" : reason === "configuration" ? "Zoro sign-in is not configured" : "Session service unavailable"}</h1>
        <p className="zoro-command-intro">{reason === "signin" ? "Your sign-in session is missing or expired. Reconnect your Google account to resume. Your saved tasks and reminders are not deleted." : reason === "configuration" ? "The server is missing required authentication configuration. Open Connections to see which settings need attention." : "Zoro could not verify your session. Reload to try again; no action was executed."}</p>
        {reason === "signin" && <button className="zoro-command-voice-launch" disabled={busy} onClick={() => void reconnect()}>{busy ? "Opening Google…" : "Sign in with Google"}</button>}
        {reason === "unavailable" && <button className="zoro-command-voice-launch" onClick={() => window.location.reload()}>Retry connection</button>}
        <Link href="/connections" className="zoro-command-voice-launch">Open Connections</Link>
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
