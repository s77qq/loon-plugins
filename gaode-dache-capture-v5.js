// 高德打车签到 - 抓凭证（v5 重写）
// 只存候选，不弹窗；等返回确认是真正的签到请求再扶正。
// 只认 do_sign / checkin / qiandao，带 design 的皮肤请求直接跳过。
(function () {
  try {
    var url = ($request && $request.url) || "";
    if (/design/i.test(url)) { $done({}); return; }
    if (!/(do_sign|checkin|qiandao)/i.test(url)) { $done({}); return; }
    var headers = {};
    var raw = ($request && $request.headers) || {};
    for (var k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      var lk = k.toLowerCase();
      if (lk === "host" || lk === "content-length" || lk === "connection" || lk === "accept-encoding") continue;
      headers[k] = raw[k];
    }
    var cred = {
      url: url,
      method: ($request && $request.method) || "POST",
      headers: headers,
      body: ($request && $request.body) || ""
    };
    $persistentStore.write(JSON.stringify(cred), "gaode_dache_candidate");
    console.log("[高德抓包] 命中签到请求: " + url);
  } catch (e) {}
  $done({});
})();
