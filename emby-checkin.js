// EmbyPulse 网页签到：打开一次网页自动抓 Cookie，每天随机时间自动签
const KEY = "emby_checkin_cookie";
const HOST = "https://embyyh.dijia.de";
if (typeof $request !== "undefined") {
  const c = $request.headers["Cookie"] || $request.headers["cookie"];
  if (c) { const old=$persistentStore.read(KEY); $persistentStore.write(c, KEY); if (old!==c) $notification.post("Emby签到","登录状态已抓到","明天9点后随机签"); }
  $done({});
} else {
  const cookie = $persistentStore.read(KEY);
  if (!cookie) { $notification.post("Emby签到", "没抓到登录状态", "先打开一次 embyyh.dijia.de 网页"); $done(); }
  else {
     const now=new Date(); const delay=(now.getHours()===9)?Math.floor(Math.random()*3600):0;
    setTimeout(() => {
      $httpClient.post({ url: HOST + "/api/user/points/checkin", headers: { Cookie: cookie } }, (err, resp, data) => {
        if (err) { $notification.post("Emby签到", "请求失败", String(err)); }
        else {
          try {
            const j = JSON.parse(data);
            if (j.status === "success") $notification.post("Emby签到成功", "奖励 " + (j.reward||0) + " 积分", "余额 " + (j.balance||""));
            else $notification.post("Emby签到", j.message || j.status || "未知", data.slice(0,100));
          } catch(e) { $notification.post("Emby签到", "返回异常", data.slice(0,100)); }
        }
        $done();
      });
    }, delay * 1000);
  }
}
