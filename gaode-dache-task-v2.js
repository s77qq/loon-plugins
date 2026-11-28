// 高德打车签到 - 定时任务（v3）
// v3：按高德返回的 code 认结果，不再只认中文词。
// code 10000，或 message 含 success / 签到成功 / 领取成功 = 真签上了；
// code 102002，或 message 含 已经签 / 已签到 = 已经签过了；
// 其他 200 一律老实报“没签上”并贴出返回原话，方便再改词表。
// （do_sign 的返回里没有“签到成功”这类中文词，v2 的词表会把真签上误报成没签上。）
(function () {
  var KEY = "gaode_dache_checkin";
  function notify(title, sub) {
    $notification.post("高德打车签到", title, sub || "");
  }
  function finish() {
    $done({});
  }
  var raw = $persistentStore.read(KEY);
  if (!raw) {
    notify("还没抓到凭证", "打开高德点一次打车签到，抓到后明天 08:00 自动签");
    finish();
    return;
  }
  var cred = null;
  try {
    cred = JSON.parse(raw);
  } catch (e) {
    notify("凭证坏了", "打开高德点一次打车签到重新抓");
    finish();
    return;
  }
  var headers = cred.headers || {};
  var opts = {
    url: cred.url,
    method: cred.method || "POST",
    headers: headers,
    body: cred.body || ""
  };
  $httpClient.post(opts, function (error, response, data) {
    if (error) {
      notify("没签上", "网络问题：" + error);
      finish();
      return;
    }
    var status = (response && (response.status || response.statusCode)) || 0;
    var text = data || "";
    var code = "";
    var msg = "";
    try {
      var j = JSON.parse(text);
      code = String(j.code || j.status || "");
      msg = String(j.message || j.msg || j.desc || "");
    } catch (e) {
      msg = text.slice(0, 80);
    }
    if (status === 401 || status === 403 || /登录|过期|login|expired/i.test(msg)) {
      notify("凭证过期了", "打开高德点一次打车签到重新抓");
      finish();
      return;
    }
    if (code === "102002" || /已经签|已签到/.test(msg) || /已经签|已签到/.test(text)) {
      notify("已经签过了", "");
      finish();
      return;
    }
    if (
      code === "10000" ||
      /success/i.test(msg) ||
      /签到成功|领取成功|连续签到|获得.*(券|里程|积分|红包)/.test(msg) ||
      /签到成功|领取成功/.test(text)
    ) {
      notify("签到成功", msg || "");
      finish();
      return;
    }
    if (status === 200) {
      notify("没签上", (msg || text.slice(0, 80)) + "｜打开高德点一次打车签到重新抓");
      finish();
      return;
    }
    notify("没签上", "状态码 " + status + "｜打开高德点一次打车签到重新抓");
    finish();
  });
})();
