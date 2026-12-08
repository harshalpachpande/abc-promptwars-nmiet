import {
  ApiRequest,
  ApiResponse,
  BriefingRequestInput,
  applyApiSecurityHeaders,
  clampNumber,
  extractErrorResponse,
  parseJsonBody,
  runOperationsBriefing,
  sanitizeInputText,
} from "./_lib/gemini";
import {
  checkDistributedRateLimit,
  getClientIp,
  verifySameOrigin,
} from "./_lib/rateLimit";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  applyApiSecurityHeaders(res);

  if (req.method !== "POST") {
    res.status(405).json({
      error: "Method not allowed. Use POST.",
      code: "METHOD_NOT_ALLOWED",
    });
    return;
  }

  if (!verifySameOrigin(req.headers)) {
    res.status(403).json({
      error: "Cross-origin requests are not permitted.",
      code: "FORBIDDEN_ORIGIN",
    });
    return;
  }

  const contentTypeHeader = req.headers?.["content-type"];
  const contentType = Array.isArray(contentTypeHeader)
    ? contentTypeHeader[0]
    : contentTypeHeader;
  if (contentType && !contentType.toLowerCase().includes("application/json")) {
    res.status(415).json({
      error: "Unsupported media type. Expected application/json.",
      code: "UNSUPPORTED_MEDIA_TYPE",
    });
    return;
  }

  const clientIp = getClientIp(req.headers, req.socket?.remoteAddress);
  const rate = await checkDistributedRateLimit(`briefing:${clientIp}`, 12, 60_000);
  res.setHeader?.("X-RateLimit-Limit", String(rate.limit));
  res.setHeader?.("X-RateLimit-Remaining", String(rate.remaining));
  if (!rate.allowed) {
    res.setHeader?.("Retry-After", String(rate.retryAfterSeconds));
    res.status(429).json({
      error: "Too many briefing requests. Please wait a minute before refreshing.",
      code: "RATE_LIMIT",
    });
    return;
  }

  const body = parseJsonBody<BriefingRequestInput>(req.body);
  if (
    !body ||
    typeof body.utilizationPct !== "number" ||
    !Number.isFinite(body.utilizationPct)
  ) {
    res.status(400).json({
      error: "Valid campus utilization telemetry payload is required.",
      code: "INVALID_INPUT",
    });
    return;
  }

  try {
    const briefing = await runOperationsBriefing({
      scenarioLabel: sanitizeInputText(body.scenarioLabel, 80) || "Normal Academic Day",
      utilizationPct: clampNumber(body.utilizationPct, 0, 100, 0),
      seatWastePct: clampNumber(body.seatWastePct, 0, 100, 0),
      estimatedDailyWasteKwh: clampNumber(body.estimatedDailyWasteKwh, 0, 100_000, 0),
      potentialConsolidationSavingsKwh: clampNumber(
        body.potentialConsolidationSavingsKwh,
        0,
        100_000,
        0
      ),
      openTicketsCount: clampNumber(body.openTicketsCount, 0, 1000, 0),
      criticalTicketsCount: clampNumber(body.criticalTicketsCount, 0, 1000, 0),
      fragmentedBookingsSummary: Array.isArray(body.fragmentedBookingsSummary)
        ? body.fragmentedBookingsSummary
            .slice(0, 6)
            .map((item) => sanitizeInputText(item, 220))
            .filter(Boolean)
        : [],
      openTicketsSummary: Array.isArray(body.openTicketsSummary)
        ? body.openTicketsSummary
            .slice(0, 6)
            .map((item) => sanitizeInputText(item, 220))
            .filter(Boolean)
        : [],
    });

    res.status(200).json({ briefing });
  } catch (err) {
    const { statusCode, message, code } = extractErrorResponse(err);
    res.status(statusCode).json({ error: message, code });
  }
}
