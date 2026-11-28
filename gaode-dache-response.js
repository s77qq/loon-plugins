// 高德打车签到 - 验凭证（v2）
// 只看返回：返回里出现真正签到的字样，才把刚才那条请求扶正为签到凭证。
// 打开高德时那条查询请求的返回只有 Successful，没有这些字样，不会被扶正。
// 本脚本只做判断，不改返回内容。
(function () {
  try {
    var body = "";
    if (typeof $response !== "undefined" && $response && typeof $response.body !== "undefined") {
      body = String($response.body);
    }
    if (/已经签|已签到|签到成功|领取成功/.test(body)) {
      var cand = $persistentStore.read("gaode_dache_candidate");
      if (cand) {
        $persistentStore.write(cand, "gaode_dache_checkin");
        $notification.post("高德打车签到", "已抓到签到凭证", "明天 08:00 自动签");
      }
    }
  } catch (e) {}
  // 原样放行，不动返回
  try {
    var out = {};
    if (typeof $response !== "undefined" && $response) {
      if ($response.status) out.status = $response.status;
      if ($response.headers) out.headers = $response.headers;
      if (typeof $response.body !== "undefined") out.body = $response.body;
    }
    $done(out);
  } catch (e2) {
    $done({});
  }
})();
