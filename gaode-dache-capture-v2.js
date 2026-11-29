// 高德打车签到 - 抓凭证（v4：保留完整必要请求头，含 cookie / x-* 等）
(function () {
  var url = ($request && $request.url) || "";
  if (!/sign|check-?in|qiandao/i.test(url)) {
    $done({});
    return;
  }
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
