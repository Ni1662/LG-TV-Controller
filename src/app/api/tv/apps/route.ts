// src/app/api/tv/apps/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createClient, getClient } from "@/lib/lgtvClients";

export async function POST(req: NextRequest) {
  const { ip } = await req.json();
  if (!ip) return NextResponse.json({ error: "Missing ip" }, { status: 400 });

  let client = getClient(ip);
  if (!client) client = createClient(ip);

  return new Promise<NextResponse>((resolve) => {
    try {
      // many TVs implement com.webos.applicationManager/listApps
      client.request("ssap://com.webos.applicationManager/listApps", (err: any, res: any) => {
        if (err) {
          console.log("[tv/apps] err", err);
          // fallback: try older service name
          client.request("ssap://com.webos.service.applicationmanager/listApps", (err2: any, res2: any) => {
            if (err2) {
              console.log("[tv/apps] fallback err", err2);
              resolve(NextResponse.json({ error: "failed to fetch apps" }, { status: 500 }));
            } else {
              const apps = res2?.apps || res2?.applications || [];
              resolve(NextResponse.json({ apps }));
            }
          });
        } else {
          const apps = res?.apps || res?.applications || [];
          resolve(NextResponse.json({ apps }));
        }
      });
    } catch (e) {
      console.error(e);
      resolve(NextResponse.json({ error: "exception fetching apps" }, { status: 500 }));
    }
  });
}
