import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, runtimeAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";
const headers = {"Cache-Control":"no-store"};
export async function GET() {
  if (!runtimeAuthConfigured) return NextResponse.json({error:"Authentication is not configured.",code:"AUTH_CONFIGURATION"},{status:503,headers});
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({error:"Sign in again to use Zoro.",code:"AUTH_REQUIRED"},{status:401,headers});
    return NextResponse.json({authenticated:true},{headers});
  } catch {
    return NextResponse.json({error:"Session service unavailable.",code:"AUTH_UNAVAILABLE"},{status:503,headers});
  }
}
