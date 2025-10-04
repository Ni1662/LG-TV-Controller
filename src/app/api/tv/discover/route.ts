// src/app/api/tv/discover/route.ts
import { NextResponse } from "next/server";
import SSDP from "node-ssdp";

export async function GET() {
  const client = new SSDP.Client({ explicitSocketBind: true });
  const found: { name: string; address: string; headers?: any }[] = [];

  client.on("response", (headers: any, statusCode: any, rinfo: any) => {
    // webOS TVs typically expose urn:lge-com:service:webos-second-screen
    // but we accept any LG/webOS-ish server header
    const st = headers.ST || headers.NT || "";
    const server = headers.SERVER || "";
    const friendly = headers["X-Powered-By"] || server || "LG webOS TV";

    if (
      String(st).includes("lge") ||
      String(server).toLowerCase().includes("webos") ||
      String(server).toLowerCase().includes("lge")
    ) {
      found.push({
        name: friendly,
        address: rinfo.address,
        headers,
      });
    }
  });

  // search for a common LG webos service URN and also a generic probe
  client.search("urn:lge-com:service:webos-second-screen:1");
  client.search("ssdp:all");

  // wait a short time then return results
  return new Promise<NextResponse>((resolve) => {
    setTimeout(() => {
      client.stop();
      // dedupe by address
      const unique = Array.from(
        new Map(found.map((f) => [f.address, f])).values()
      );
      resolve(NextResponse.json(unique));
    }, 2500);
  });
}
