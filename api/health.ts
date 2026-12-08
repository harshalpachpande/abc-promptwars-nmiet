import {
  ApiRequest,
  ApiResponse,
  applyApiSecurityHeaders,
} from "./_lib/gemini";

export default function handler(req: ApiRequest, res: ApiResponse) {
  applyApiSecurityHeaders(res);

  if (req.method && req.method !== "GET") {
    res.status(405).json({ error: "Method not allowed", code: "METHOD_NOT_ALLOWED" });
    return;
  }

  const configured =
    Boolean(process.env.GEMINI_API_KEY) &&
    process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY";

  res.status(200).json({
    ok: true,
    aiConfigured: configured,
    timestamp: new Date().toISOString(),
  });
}
