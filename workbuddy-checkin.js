// WorkBuddy 国内版每日签到
const KEY = "workbuddy_auth";
if (typeof $request !== "undefined") {
  const h = $request.headers || {};
  const auth = h.Authorization || h.authorization;
  if (auth) {
    const saved = JSON.stringify({auth, ua: h["User-Agent"] || h["user-agent"] || ""});
    if ($persistentStore.write(saved, KEY)) $notification.post("WorkBuddy签到", "凭证已抓取", "每天自动签到");
  }
  $done({});
} else {
  const raw = $persistentStore.read(KEY);
  if (!raw) { $notification.post("WorkBuddy签到", "还没抓到凭证", "打开 WorkBuddy 网页版签到一次"); $done(); }
  else {
    const {auth, ua} = JSON.parse(raw);
    const headers = {"Authorization": auth, "Content-Type": "application/json", "User-Agent": ua || "Mozilla/5.0"};
    $httpClient.post({url: "https://copilot.tencent.com/v2/billing/meter/daily-checkin", headers, body: "{}"}, (err, resp, data) => {
      let msg = err ? "网络错误" : (data || "").slice(0, 120);
      try { const j = JSON.parse(data); msg = j.message || j.msg || (j.code === 0 || j.success ? "签到成功" : JSON.stringify(j).slice(0,120)); } catch(e) {}
      $notification.post("WorkBuddy签到", "", msg);
      $done();
    });
  }
}
