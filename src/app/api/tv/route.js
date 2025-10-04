import { NextResponse } from "next/server";
import SSDP from "node-ssdp";
import { networkInterfaces } from "os";

export async function GET() {
  const client = new SSDP.Client();
  const devices = [];

  return new Promise((resolve) => {
    client.on("response", (headers, statusCode, rinfo) => {
      if (headers.ST?.includes("urn:lge-com:service:webos-second-screen")) {
        devices.push({
          name: headers.SERVER || "LG webOS TV",
          address: rinfo.address,
        });
      }
    });

    client.search("urn:lge-com:service:webos-second-screen:1");

    // stop after 3 seconds
    setTimeout(() => {
      client.stop();
      resolve(NextResponse.json(devices));
    }, 3000);
  });
}
