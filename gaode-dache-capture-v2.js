// 高德打车签到 - 抓凭证（v4.1：排除含 design 的皮肤接口，只抓真正的签到请求）
(function () {
  var url = ($request && $request.url) || "";
  if (/design/i.test(url) || !/(do_sign|check-?in|qiandao)/i.test(url)) {
    $done({});
    return;
  }
  console.log("[高德抓包] 命中签到请求: " + url);
  var headers = {};
  var src = $request.headers || {};
  var skip = { "host": 1, "content-length": 1, "connection": 1, "accept-encoding": 1 };
  for (var k in src) {
    if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
    var lk = k.toLowerCase();
    if (skip[lk]) continue;
    headers[lk] = src[k];
  }
  var data = {
    url: url,
    method: ($request.method || "POST").toUpperCase(),
    headers: headers,
    body: $request.body || ""
  };
  $persistentStore.write(JSON.stringify(data), "gaode_dache_candidate");
  $done({});
})();
