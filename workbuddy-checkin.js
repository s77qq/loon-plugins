const KEY = "workbuddy_auth";
if (typeof $request !== "undefined") {
  const h = $request.headers || {};
  const auth = h.Authorization || h.authorization || "";
  const cookie = h.Cookie || h.cookie || "";
  if (auth || cookie) {
    const val = JSON.stringify({auth, cookie, ua: h["User-Agent"] || ""});
    if ($persistentStore.read(KEY) !== val) {
      $persistentStore.write(val, KEY);
      $notification.post("WorkBuddy签到", "凭证已抓取", "每天自动签到");
    }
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
    $httpClient.post({url: "https://copilot.tencent.com/v2/billing/meter/daily-checkin", headers, body: "{}"}, (err, resp, data) => {
      let msg = err ? "网络错误" : "签到失败";
      try { const j = JSON.parse(data); if (j.code === 0) msg = "签到成功"; else msg = j.msg || msg; } catch(e) {}
      $httpClient.post({url: "https://copilot.tencent.com/v2/billing/meter/checkin-activity-status", headers, body: "{}"}, (e2, r2, d2) => {
        try {
          const j = JSON.parse(d2); const d = (j.data && j.data.data) || j.data || {};
          const parts = [msg];
          if (d.today_credit != null) parts.push("今日+" + d.today_credit);
          if (d.streak_days != null) parts.push("连签" + d.streak_days + "天");
          if (d.total_credits != null) parts.push("累计" + d.total_credits);
          msg = parts.join("，");
        } catch(e) {}
        $notification.post("WorkBuddy签到", "", msg);
        $done();
      });
    });
  }
}
