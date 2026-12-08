import {
  ApiRequest,
  ApiResponse,
  TriageRequestInput,
  applyApiSecurityHeaders,
  clampNumber,
  extractErrorResponse,
  parseJsonBody,
  runFacilityTriage,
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
  const rate = await checkDistributedRateLimit(`triage:${clientIp}`, 20, 60_000);
  res.setHeader?.("X-RateLimit-Limit", String(rate.limit));
  res.setHeader?.("X-RateLimit-Remaining", String(rate.remaining));
  if (!rate.allowed) {
    res.setHeader?.("Retry-After", String(rate.retryAfterSeconds));
    res.status(429).json({
      error: "Too many triage requests. Please wait before submitting another incident.",
      code: "RATE_LIMIT",
    });
    return;
  }

  const body = parseJsonBody<TriageRequestInput>(req.body);
  const roomName = sanitizeInputText(body?.roomName, 120);
  const description = sanitizeInputText(body?.description, 1200);

  if (!body || !roomName || description.length < 6) {
    res.status(400).json({
      error:
        "Please provide roomName and an incident description of at least 6 characters.",
      code: "INVALID_INPUT",
    });
    return;
  }

  try {
    const nextSummary = sanitizeInputText(body.nextSessionSummary, 200);
    const result = await runFacilityTriage({
      roomName,
      building: sanitizeInputText(body.building, 120) || "Main Campus",
      roomType: sanitizeInputText(body.roomType, 80) || "Classroom",
      description,
      reporterRole: sanitizeInputText(body.reporterRole, 80) || "Faculty / Staff",
      impactedSessionsCount: clampNumber(body.impactedSessionsCount, 0, 500, 0),
      nextSessionSummary: nextSummary || undefined,
    });

    res.status(200).json({ triage: result });
  } catch (err) {
    const { statusCode, message, code } = extractErrorResponse(err);
    res.status(statusCode).json({ error: message, code });
  }
}
