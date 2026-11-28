// 高德打车签到 - 验凭证（v3）
// 扶正条件改了：真正的签到请求就是 do_sign 本身。
// 只要这次响应的请求是 do_sign 且 HTTP 200，就扶正，不再只认返回里的几个中文词。
// 实测：do_sign 返回 200，Content-Length 243，但返回里没有“签到成功”这类字样，
// 所以 v2 只靠词表永远对不上，凭证一直抓不到。
// 打开高德时那条查询请求的地址里没有 do_sign，不会被扶正。
// 本脚本只做判断，不改返回内容。
(function () {
  try {
    var candRaw = $persistentStore.read("gaode_dache_candidate");
    var candUrl = "";
    if (candRaw) {
      try { candUrl = JSON.parse(candRaw).url || ""; } catch (e) {}
    }
    var reqUrl = "";
    if (typeof $request !== "undefined" && $request && $request.url) reqUrl = $request.url;
    if (!reqUrl) reqUrl = candUrl;
    var status = 0;
    if (typeof $response !== "undefined" && $response) {
      status = $response.status || $response.statusCode || 0;
    }
    var body = "";
    if (typeof $response !== "undefined" && $response && typeof $response.body !== "undefined") {
      body = String($response.body);
    }
    var isDoSign = /do_sign/.test(reqUrl);
    var bodyHit = /已经签|已签到|签到成功|领取成功/.test(body);
    if (((isDoSign && status == 200) || bodyHit) && candRaw) {
      $persistentStore.write(candRaw, "gaode_dache_checkin");
      $notification.post("高德打车签到", "已抓到签到凭证", "明天 08:00 自动签");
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
