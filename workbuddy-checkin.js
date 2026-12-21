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
if (typeof $request !== "undefined") {
  const h = $request.headers || {};
  const auth = h.Authorization || h.authorization || "";
  const cookie = h.Cookie || h.cookie || "";
  if (auth || cookie) {
    const val = JSON.stringify({auth, cookie, ua: h["User-Agent"] || ""});
    const first = !$persistentStore.read(KEY);
      $persistentStore.write(val, KEY);
      if (first) $notification.post("WorkBuddy签到", "凭证已抓取", "每天自动签到");
  }
  $done({});
} else {
  const raw = $persistentStore.read(KEY);
  if (!raw) { $notification.post("WorkBuddy签到", "还没抓到凭证", "打开 workbuddy.cn 登录后刷新"); $done(); }
  else {
    const c = JSON.parse(raw);
    const headers = {"Content-Type": "application/json", "User-Agent": c.ua || "Mozilla/5.0"};
    if (c.auth) headers.Authorization = c.auth;
    if (c.cookie) headers.Cookie = c.cookie;
    const post = (url, cb) => $httpClient.post({url, headers, body: "{}"}, (err, resp, data) => {
      let j = null;
      try { j = JSON.parse(data); } catch (e) {}
      cb(err, j);
    });
    post("https://copilot.tencent.com/v2/billing/meter/daily-checkin", (err, j) => {
      let msg = err ? "网络错误" : "签到失败";
      if (j && j.code === 0) msg = "签到成功";
      else if (j && j.msg) msg = j.msg;
      const parts = [msg];
      if (j && msg === "签到成功") {
        const today = findVal(j, ["today_credit", "daily_credit", "credit", "score", "points"]);
        if (today != null) parts.push("今日+" + today);
      }
      post("https://copilot.tencent.com/v2/billing/meter/checkin-activity-status", (e2, j2) => {
        if (j2) {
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
        const tryBalance = (i) => {
          if (i >= balanceUrls.length) {
            $notification.post("WorkBuddy签到", "", parts.join("，"));
            $done();
            return;
          }
          post(balanceUrls[i], (e3, j3) => {
            const bal = j3 ? findVal(j3, ["TotalCredits", "totalCredits", "availableCredits", "available_credits", "remainingCredits", "remainCredits", "balanceCredits", "creditsBalance", "balance"]) : null;
            if (bal != null) {
              parts.push("余额" + bal);
              $notification.post("WorkBuddy签到", "", parts.join("，"));
              $done();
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
