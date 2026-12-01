// 高德打车签到 - 验凭证（v5 重写）
// 扶正条件：do_sign 请求 + 返回 200；或 checkin/qiandao 请求 + 返回里有签到成功的字样。
// 打开高德时的查询请求不满足条件，不会被扶正。原样放行，不动返回内容。
(function () {
  try {
    var url = ($request && $request.url) || "";
    var status = ($response && ($response.status || $response.statusCode)) || 0;
    var body = "";
    if ($response && typeof $response.body !== "undefined") body = String($response.body);
    var isDoSign = /do_sign/i.test(url);
    var isCheckin = /(checkin|qiandao)/i.test(url);
    var hasMark = /已经签|已签到|签到成功|领取成功/.test(body);
    if ((isDoSign && status === 200) || (isCheckin && hasMark)) {
      var cand = $persistentStore.read("gaode_dache_candidate");
      if (cand) {
        $persistentStore.write(cand, "gaode_dache_checkin");
        $notification.post("高德打车签到", "已抓到签到凭证", "明天 08:00 自动签");
        console.log("[高德验凭证] 已扶正: " + url);
      }
    }
  } catch (e) {}
  try {
    var out = {};
    if ($response) {
      if ($response.status) out.status = $response.status;
      if ($response.headers) out.headers = $response.headers;
      if (typeof $response.body !== "undefined") out.body = $response.body;
    }
    $done(out);
  } catch (e2) {
    $done({});
  }
})();
