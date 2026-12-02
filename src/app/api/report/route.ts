import { buildReport, ReportError } from "@/lib/report";

export const maxDuration = 60;

export async function GET(request: Request) {
  const address = new URL(request.url).searchParams.get("address")?.trim() ?? "";
  try {
    const report = await buildReport(address);
    return Response.json(report, { headers: { "cache-control": "private, max-age=20" } });
  } catch (e) {
    if (e instanceof ReportError) {
      return Response.json(
        { error: { code: e.code, message: e.message } },
        { status: e.code === "invalid-address" ? 400 : 502 },
      );
    }
    console.error("report failed", e);
    return Response.json({ error: { code: "internal", message: "Something went wrong building this report." } }, { status: 500 });
  }
}
