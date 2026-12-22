const KEY = "workbuddy_auth";

function findVal(obj, keys) {
  const queue = [obj];
  while (queue.length) {
    const cur = queue.shift();
    if (!cur || typeof cur !== "object") continue;
    for (const k of keys) {
      if (cur[k] != null && typeof cur[k] !== "object") return cur[k];
    }
    for (const k in cur) {
      if (cur[k] && typeof cur[k] === "object") queue.push(cur[k]);
    }
  }
  return null;
}

function parseJson(s) {
  try { return JSON.parse(s); } catch (e) { return null; }
}

function briefBody(data) {
  if (data == null) return "";
  let s;
  if (typeof data === "string") s = data;
  else {
    try { s = JSON.stringify(data); } catch (e) { s = String(data); }
  }
  s = s.replace(/\s+/g, " ").trim();
  return s.length > 300 ? s.slice(0, 300) : s;
}

function urlPath(url) {
  return String(url || "").replace(/^https?:\/\/[^/]+/i, "").split("?")[0] || "/";
}

if (typeof $request !== "undefined") {
  const h = $request.headers || {};
  const auth = h.Authorization || h.authorization || "";
  const cookie = h.Cookie || h.cookie || "";
  const ua = h["User-Agent"] || h["user-agent"] || "";
  const url = String($request.url || "").split("?")[0];

  let old = {};
  const rawOld = $persistentStore.read(KEY);
  if (rawOld) {
    const p = parseJson(rawOld);
    if (p && typeof p === "object") old = p;
    else console.log("WorkBuddy抓凭证 旧凭证解析失败，按空处理");
  }
  console.log("WorkBuddy抓凭证 url=" + url + " hasAuth=" + !!auth + " authLen=" + auth.length + " hasCookie=" + !!cookie + " cookieLen=" + cookie.length);

  if (auth || cookie) {
    const oldAuth = old.auth || "";
    const oldCookie = old.cookie || "";
    const oldUa = old.ua || "";
    const nextAuth = auth || oldAuth;
    const nextCookie = cookie || oldCookie;
    const nextUa = (auth || cookie) && ua ? ua : oldUa;
    const changed = nextAuth !== oldAuth || nextCookie !== oldCookie || nextUa !== oldUa;
    if (changed) {
      $persistentStore.write(JSON.stringify({auth: nextAuth, cookie: nextCookie, ua: nextUa}), KEY);
    }
    console.log("WorkBuddy抓凭证 saved=" + changed + " hasAuth=" + !!nextAuth + " authLen=" + nextAuth.length + " hasCookie=" + !!nextCookie + " cookieLen=" + nextCookie.length + " uaLen=" + nextUa.length);
    if (!oldAuth && !oldCookie) {
      $notification.post("WorkBuddy签到", "凭证已抓取", "每天自动签到");
    }
    if (!oldAuth && nextAuth) {
      $notification.post("WorkBuddy签到", "Authorization已更新", "每天自动签到");
    }
  }
  $done({});
} else {
  const raw = $persistentStore.read(KEY);
  if (!raw) {
    console.log("WorkBuddy签到 凭证 hasAuth=false authLen=0 hasCookie=false cookieLen=0 uaLen=0");
    $notification.post("WorkBuddy签到", "还没抓到凭证", "打开 workbuddy.cn 登录后刷新");
    $done();
  } else {
    let c = {};
    const parsed = parseJson(raw);
    if (parsed && typeof parsed === "object") c = parsed;
    else console.log("WorkBuddy签到 凭证解析失败，按空凭证继续");
    const auth = c.auth || "";
    const cookie = c.cookie || "";
    const ua = c.ua || "";
    console.log("WorkBuddy签到 凭证 hasAuth=" + !!auth + " authLen=" + auth.length + " hasCookie=" + !!cookie + " cookieLen=" + cookie.length + " uaLen=" + ua.length);

    const headers = {"Content-Type": "application/json", "User-Agent": ua || "Mozilla/5.0"};
    if (auth) headers.Authorization = auth;
    if (cookie) headers.Cookie = cookie;

    const post = (url, cb) => {
      $httpClient.post({url, headers, body: "{}"}, (err, resp, data) => {
        const j = parseJson(data);
        cb(err, resp, data, j);
      });
    };
    const logResp = (url, err, resp, data) => {
      const status = resp ? resp.status : "N/A";
      console.log("WorkBuddy签到 " + urlPath(url) + " status=" + status + " err=" + (err ? String(err) : "") + " body=" + briefBody(data));
      return status;
    };

    const dailyUrl = "https://copilot.tencent.com/v2/billing/meter/daily-checkin";
    post(dailyUrl, (err, resp, data, j) => {
      const status = logResp(dailyUrl, err, resp, data);
      let msg;
      if (err) msg = "网络错误: " + err;
      else if (j && j.code === 0) msg = "签到成功";
      else {
        const m = j && typeof j === "object" ? (j.msg || j.message || j.error_msg || j.error) : null;
        if (m != null && String(m) !== "") msg = String(m);
        else if (j && typeof j === "object" && j.code !== undefined && j.code !== null) msg = "签到失败(HTTP " + status + ", code=" + j.code + ")";
        else msg = "签到失败(HTTP " + status + ", 非JSON响应)";
      }
      const parts = [msg];
      if (j && msg === "签到成功") {
        const today = findVal(j, ["today_credit", "daily_credit", "credit", "score", "points"]);
        if (today != null) parts.push("今日+" + today);
      }

      const activityUrl = "https://copilot.tencent.com/v2/billing/meter/checkin-activity-status";
      post(activityUrl, (e2, r2, d2, j2) => {
        logResp(activityUrl, e2, r2, d2);
        if (j2 && typeof j2 === "object") {
          if (!parts.some(p => p.indexOf("今日+") === 0)) {
            const today = findVal(j2, ["today_credit", "daily_credit"]);
            if (today != null) parts.push("今日+" + today);
          }
          const streak = findVal(j2, ["streak_days", "continuedays", "continue_days", "streak"]);
          if (streak != null) parts.push("连签" + streak + "天");
        }
        const balanceUrls = [
          "https://www.codebuddy.cn/v2/billing/meter/get-user-resource",
          "https://copilot.tencent.com/v2/billing/meter/get-user-resource",
          "https://www.codebuddy.cn/billing/meter/get-user-resource-summary"
        ];
        const finish = () => {
          const text = parts.join("，");
          console.log("WorkBuddy签到 通知: " + text);
          $notification.post("WorkBuddy签到", "", text);
          $done();
        };
        const tryBalance = (i) => {
          if (i >= balanceUrls.length) {
            finish();
            return;
          }
          const bu = balanceUrls[i];
          post(bu, (e3, r3, d3, j3) => {
            logResp(bu, e3, r3, d3);
            const bal = j3 ? findVal(j3, ["TotalCredits", "totalCredits", "availableCredits", "available_credits", "remainingCredits", "remainCredits", "balanceCredits", "creditsBalance", "balance"]) : null;
            if (bal != null) {
              parts.push("余额" + bal);
              finish();
            } else {
              tryBalance(i + 1);
            }
          });
        };
        tryBalance(0);
      });
    });
  }
}
