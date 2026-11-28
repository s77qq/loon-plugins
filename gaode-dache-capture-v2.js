// 高德打车签到 - 抓取候选请求（v2）
// 改动：不再直接存为签到凭证、也不再每次弹窗。只把最近一条匹配请求存为候选，
// 由 gaode-dache-response.js 看返回确认是真正的签到请求后，才扶正为凭证。
// 这样打开高德时触发的那条查询请求就不会再把真正的签到请求盖掉。
(function () {
  var url = ($request && $request.url) || "";
  if (!/sign|check-?in|qiandao/i.test(url)) {
    $done({});
    return;
  }
  var data = {};
  data.url = url;
  data.method = ($request.method || "POST").toUpperCase();
  data.body = $request.body || "";
  var headers = {};
  var src = $request.headers || {};
  var keys = ["sessionid", "Sessionid", "sessionId", "user-agent", "User-Agent", "content-type", "Content-Type", "accept", "Accept", "accept-language", "Accept-Language"];
  for (var i = 0; i < keys.length; i++) {
    if (src[keys[i]]) headers[keys[i].toLowerCase()] = src[keys[i]];
  }
  data.headers = headers;
  $persistentStore.write(JSON.stringify(data), "gaode_dache_candidate");
  $done({});
})();
