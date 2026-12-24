/**
 * 乐观 EmbyPulse (https://embyyh.dijia.de/) 每日签到脚本 — Loon 专用
 *
 * 支持两种方式（二选一即可，不需要 BoxJs）：
 * 1. 自动抓 Cookie：启用插件后用 Safari 打开一次 https://embyyh.dijia.de/ 并登录，自动抓取 session_id
 * 2. 插件参数填账号密码：在插件参数里填入 username 和 password，Cookie 失效或未抓取时自动登录续期
 *
 * 安全说明：脚本仅在本地 $persistentStore 保存 session_id，日志不打印明文密码或 Cookie。
 */

const SITE = "https://embyyh.dijia.de";
const SESSION_KEY = "leguan_emby_session_id";
const TITLE = "乐观 Emby 签到";
const UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const REFERER = SITE + "/?tab=explore";

function parseJson(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function getHeader(headers, name) {
  if (!headers) return "";
  const target = name.toLowerCase();
  for (const k of Object.keys(headers)) {
    if (k.toLowerCase() === target) {
      const v = headers[k];
      return Array.isArray(v) ? v.join("\n") : String(v || "");
    }
  }
  return "";
}

function extractSessionId(cookieStr) {
  if (!cookieStr) return "";
  const m = String(cookieStr).match(/(?:^|[;,\s])session_id=([^;,\s]+)/);
  return m ? m[1].trim() : "";
}

function readArgs() {
  const out = { username: "", password: "" };
  try {
    if (typeof $argument === "undefined" || !$argument) return out;
    if (typeof $argument === "object") {
      out.username = String($argument.username || "").trim();
      out.password = String($argument.password || "").trim();
      return out;
    }
    const text = String($argument).trim();
    if (!text || text === "[object Object]") return out;
    // 有些运行时会把参数对象序列化成 JSON 字符串传进来
    if (text.charAt(0) === "{") {
      try {
        const obj = JSON.parse(text);
        if (obj && typeof obj === "object") {
          out.username = String(obj.username || "").trim();
          out.password = String(obj.password || "").trim();
          return out;
        }
      } catch (e) {
        // 不是合法 JSON，继续按 key=value 解析
      }
    }
    for (const pair of text.split("&")) {
      const idx = pair.indexOf("=");
      if (idx <= 0) continue;
      let k = "";
      let v = "";
      try {
        k = decodeURIComponent(pair.slice(0, idx).trim());
        v = decodeURIComponent(pair.slice(idx + 1).trim());
      } catch (e2) {
        // 单个字段编码异常时跳过，不影响另一个字段
        continue;
      }
      if (k === "username") out.username = v;
      if (k === "password") out.password = v;
    }
  } catch (e) {
    console.log("[参数解析] 异常: " + e);
  }
  return out;
}

function buildHeaders(sessionId) {
  return {
    Cookie: "session_id=" + sessionId,
    Origin: SITE,
    Referer: REFERER,
    "User-Agent": UA,
  };
}

// ---------- 抓包模式：自动捕获 session_id ----------
function handleCapture() {
  const cookie = getHeader($request.headers, "Cookie");
  const sid = extractSessionId(cookie);
  if (!sid) {
    // 没带 session_id 的普通请求直接放行，绝不覆盖已有凭证
    $done({});
    return;
  }
  const prev = $persistentStore.read(SESSION_KEY) || "";
  if (sid !== prev) {
    const ok = $persistentStore.write(sid, SESSION_KEY);
    console.log("[抓包] 已保存新的 session_id（长度 " + sid.length + "），写入结果: " + ok);
    $notification.post(TITLE, "Cookie 获取成功", "已保存 session_id，每天 09:00 自动签到");
  }
  $done({});
}

// ---------- 签到模式 ----------
function doLogin(username, password, cb) {
  console.log("[登录] 正在使用账号登录...");
  $httpClient.post(
    {
      url: SITE + "/api/requests/auth",
      headers: {
        "Content-Type": "application/json",
        Origin: SITE,
        Referer: REFERER,
        "User-Agent": UA,
      },
      body: JSON.stringify({ username, password }),
    },
    function (err, resp, data) {
      const status = resp && resp.status ? resp.status : "无";
      if (err) {
        console.log("[登录] 网络错误: " + err + " (HTTP " + status + ")");
        cb("", "登录网络错误: " + err);
        return;
      }
      const res = parseJson(data);
      if (!res || res.status !== "success") {
        const msg = (res && (res.message || res.msg)) || "HTTP " + status;
        console.log("[登录] 失败: " + msg);
        cb("", "登录失败: " + msg);
        return;
      }
      const sid = extractSessionId(getHeader(resp && resp.headers, "Set-Cookie"));
      if (!sid) {
        console.log("[登录] 成功但响应未返回 Set-Cookie session_id");
        cb("", "登录成功但未拿到 session_id，请用浏览器打开站点抓一次 Cookie");
        return;
      }
      $persistentStore.write(sid, SESSION_KEY);
      console.log("[登录] 成功并已更新 session_id（长度 " + sid.length + "）");
      cb(sid, "");
    }
  );
}

function doCheckin(sessionId, args, triedLogin) {
  const h = buildHeaders(sessionId);
  console.log("[查询] 正在查询积分与签到状态...");
  $httpClient.get({ url: SITE + "/api/user/points/info", headers: h }, function (e1, r1, d1) {
    const st1 = r1 && r1.status ? r1.status : "无";
    const info = parseJson(d1);
    if (!e1 && info && info.status === "success" && info.data && info.data.has_checked_in) {
      const pts = info.data.points !== undefined ? info.data.points : "";
      const msg = "今日已签到，当前积分 " + pts;
      console.log("[结果] " + msg);
      $notification.post(TITLE, "今日已签到", "当前积分：" + pts);
      $done();
      return;
    }

    console.log("[签到] 查询状态 HTTP " + st1 + "，开始提交签到...");
    $httpClient.post(
      { url: SITE + "/api/user/points/checkin", headers: h, body: "" },
      function (e2, r2, d2) {
        const st2 = r2 && r2.status ? r2.status : "无";
        const res = parseJson(d2);
        if (!e2 && res && res.status === "success" && res.data) {
          const reward = res.data.reward || 0;
          const balance = res.data.balance !== undefined ? res.data.balance : "";
          const msg = "签到成功 +" + reward + " 积分，当前积分 " + balance;
          console.log("[结果] " + msg);
          $notification.post(TITLE, "签到成功 +" + reward, "当前积分：" + balance);
          $done();
          return;
        }
        const errMsg = (res && (res.message || res.msg)) || "";
        if (errMsg && errMsg.indexOf("已经签到") !== -1) {
          console.log("[结果] 今日已签到");
          $notification.post(TITLE, "今日已签到", errMsg);
          $done();
          return;
        }

        // session_id 可能过期，若有账号密码则自动重登一次
        if (!triedLogin && args.username && args.password) {
          console.log("[重试] 签到未成功 (HTTP " + st2 + ")，尝试用账号密码重新登录...");
          doLogin(args.username, args.password, function (newSid, loginErr) {
            if (!newSid) {
              $notification.post(TITLE, "签到失败", loginErr);
              $done();
              return;
            }
            doCheckin(newSid, args, true);
          });
          return;
        }

        const detail = errMsg || (e2 ? String(e2) : "HTTP " + st2);
        console.log("[失败] " + detail);
        $notification.post(TITLE, "签到失败", detail + "（可重新打开站点抓 Cookie 或填账号密码）");
        $done();
      }
    );
  });
}

function handleCron() {
  const args = readArgs();
  const sid = ($persistentStore.read(SESSION_KEY) || "").trim();
  if (sid) {
    console.log("[启动] 使用已保存 session_id（长度 " + sid.length + "）");
    doCheckin(sid, args, false);
    return;
  }
  if (args.username && args.password) {
    console.log("[启动] 本地无 session_id，使用参数账号密码登录");
    doLogin(args.username, args.password, function (newSid, loginErr) {
      if (!newSid) {
        $notification.post(TITLE, "签到失败", loginErr);
        $done();
        return;
      }
      doCheckin(newSid, args, true);
    });
    return;
  }
  console.log("[提示] 未找到 session_id，且未配置账号密码");
  $notification.post(
    TITLE,
    "尚未配置账号",
    "打开 https://embyyh.dijia.de/ 登录抓一次 Cookie，或在插件参数里填入账号密码"
  );
  $done();
}

if (typeof $request !== "undefined" && $request) {
  handleCapture();
} else {
  handleCron();
}
