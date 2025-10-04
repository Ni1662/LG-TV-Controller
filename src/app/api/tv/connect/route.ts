// src/app/api/tv/connect/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient, getClient, hasClient } from "@/lib/lgtvClients";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const ip: string = body?.ip;

  if (!ip) return NextResponse.json({ error: "Missing ip" }, { status: 400 });

  try {
    // if client already exists and paired, return success
    const existing = getClient(ip);
    if (existing) {
      return NextResponse.json({ ok: true, paired: true, message: "Already connected" });
    }

    // create client (this triggers TV pairing prompt if necessary)
    const client = createClient(ip);

    // Wait briefly for connect event (paired)
    return new Promise((resolve) => {
      let settled = false;

      const onConnect = () => {
        if (settled) return;
        settled = true;
        // small delay to ensure ready
        setTimeout(() => resolve(NextResponse.json({ ok: true, paired: true })), 200);
      };

      const onError = (err: any) => {
        if (settled) return;
        settled = true;
        console.error("[tv/connect] error", err);
        resolve(NextResponse.json({ ok: false, error: "Failed to connect or pairing required" }, { status: 500 }));
      };

      client.once("connect", onConnect);
      client.once("error", onError);

      // also timeout after 4 seconds -> likely pairing prompt or fail (TV will show PIN)
      setTimeout(() => {
        if (settled) return;
        settled = true;
        // leave client open so the user can accept pairing on TV
        resolve(NextResponse.json({ ok: false, pairingRequired: true, message: "Pairing may be required — accept on TV and retry connect" }));
      }, 4000);
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err.message || "unknown" }, { status: 500 });
  }
}
