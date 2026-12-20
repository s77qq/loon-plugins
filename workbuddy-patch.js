// WorkBuddy AI (international) Loon http-request patch for Minis / OpenAI clients
// Adds the mandatory X-Conversation-* triad (required since 2026-10-15 to pass 11128),
// official client headers, stream=true, developer->system, and system-first normalization.
//
// Set your own X-User-Id through the plugin argument, e.g.:
//   uid = input,"",tag=WorkBuddy User ID,desc=可选；填入自己的 X-User-Id
// If uid is empty or missing, X-User-Id is not set.

const DOMAIN = "www.workbuddy.ai";
const UA = "WorkBuddy/5.5.2 WorkBuddy AI/5.5.2 CLI/5.5.2";

function uuidv4() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function cleanUid(value) {
  if (typeof value !== "string") return "";
  const val = value.trim();
  // Defensively reject stringified objects and placeholder values
  if (!val || val === "[object Object]" || val === "undefined" || val === "null") {
    return "";
  }
  return val;
}

function readUid() {
  let arg;
  try {
    arg = $argument;
  } catch (e) {
    return "";
  }

  if (typeof arg === "undefined" || arg === null) return "";

  // Loon may pass [Argument] values as a JS object, e.g. { uid: "..." }
  if (typeof arg === "object") {
    return typeof arg.uid === "string" ? cleanUid(arg.uid) : "";
  }

  let raw = "";
  try {
    raw = String(arg).trim();
  } catch (e) {
    return "";
  }
  if (!raw) return "";
  // Defensively reject a stringified object
  if (raw === "[object Object]") return "";

  // JSON form: {"uid":"..."}
  if (raw.charAt(0) === "{") {
    try {
      const obj = JSON.parse(raw);
      if (obj && typeof obj.uid === "string") return cleanUid(obj.uid);
    } catch (e) {
      // Fall through to key=value parsing
    }
  }

  // key=value form: "uid=..." (optionally among other comma/&-separated pairs)
  const m = raw.match(/(?:^|[&;,\s])uid\s*=\s*([^&;,\s]+)/i);
  if (m) {
    let val = m[1].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1).trim();
    }
    try {
      return cleanUid(decodeURIComponent(val));
    } catch (e) {
      return cleanUid(val);
    }
  }

  // Other key=value pairs without uid
  if (/^(?:[a-z0-9_-]+)=/i.test(raw)) return "";

  // Plain string form
  return cleanUid(raw);
}

const uid = readUid();

const dropKeys = new Set([
  "user-agent",
  "x-user-id",
  "x-domain",
  "accept",
  "x-product",
  "x-product-code",
  "x-agent-purpose",
  "x-ide-name",
  "x-ide-type",
  "x-ide-version",
  "x-conversation-id",
  "x-conversation-message-id",
  "x-conversation-request-id",
  "x-request-id",
]);

const headers = Object.assign({}, $request.headers);
for (const k of Object.keys(headers)) {
  if (dropKeys.has(k.toLowerCase())) {
    delete headers[k];
  }
}

headers["User-Agent"] = UA;
if (uid) {
  headers["X-User-Id"] = uid;
}
headers["X-Domain"] = DOMAIN;
headers["Accept"] = "text/event-stream";
headers["X-Product"] = "WorkBuddy";
headers["X-Product-Code"] = "workbuddy";
headers["X-Agent-Purpose"] = "conversation";
headers["X-IDE-Name"] = "WorkBuddy";
headers["X-IDE-Type"] = "WorkBuddy";
headers["X-IDE-Version"] = "5.5.2";
headers["X-Conversation-ID"] = uuidv4();
headers["X-Conversation-Message-ID"] = uuidv4();
headers["X-Conversation-Request-ID"] = uuidv4();
headers["X-Request-ID"] = uuidv4();

let body = $request.body;
if (body) {
  try {
    const obj = JSON.parse(body);
    obj.stream = true;
    if (Array.isArray(obj.messages)) {
      obj.messages = obj.messages.map((m) =>
        m && m.role === "developer" ? Object.assign({}, m, { role: "system" }) : m
      );
      if (obj.messages.length === 0 || obj.messages[0].role !== "system") {
        obj.messages.unshift({ role: "system", content: "You are a helpful assistant." });
      }
    }
    body = JSON.stringify(obj);
  } catch (e) {
    // Keep original body if not JSON
  }
}

$done({ headers, body });
