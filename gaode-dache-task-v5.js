// 高德打车签到 - 定时任务（v5 重写：每次运行刷新 ts / timestamp，打完整返回日志，校验外层 code 与内层 data）
(function () {
  var KEY = "gaode_dache_checkin";
  function notify(title, sub) {
    $notification.post("高德打车签到", title, sub || "");
  }
  var raw = $persistentStore.read(KEY);
  if (!raw) {
    notify("还没抓到凭证", "打开高德点一次打车签到，抓到后明天 08:00 自动签");
    $done({});
    return;
  }
  var cred = null;
  try {
    cred = JSON.parse(raw);
  } catch (e) {
    notify("凭证坏了", "打开高德点一次打车签到重新抓");
    $done({});
    return;
  }
  var method = (cred.method || "POST").toUpperCase();
  // 高德校验时间：抓下来的请求里 ts 过期会报 Params error.(ts error)，
  // 每次运行把 URL、请求体、请求头里的 ts / timestamp 刷新成当前时间（10 位按秒，13 位按毫秒）。
  var nowSec = String(Math.floor(Date.now() / 1000));
  var nowMs = String(Date.now());
  function refreshTs(str) {
    if (!str || typeof str !== "string") return str;
    return str
      .replace(/([?&](?:ts|timestamp)=)(\d{10,13})/gi, function (_, p, v) {
        return p + (v.length >= 13 ? nowMs : nowSec);
      })
      .replace(/("(?:ts|timestamp)"\s*:\s*"?(\d{10,13})("?)/gi, function (_, p, v, s) {
        return p + (v.length >= 13 ? nowMs : nowSec) + s;
      });
  }
  var reqUrl = refreshTs(cred.url);
  var reqBody = method === "GET" ? undefined : refreshTs(cred.body || "");
  var reqHeaders = {};
  var rawHeaders = cred.headers || {};
  for (var hk in rawHeaders) {
    if (!Object.prototype.hasOwnProperty.call(rawHeaders, hk)) continue;
    var hv = rawHeaders[hk];
    if (/^(ts|timestamp|x-ts)$/i.test(hk) && /^\d{10,13}$/.test(String(hv))) {
      hv = String(hv).length >= 13 ? nowMs : nowSec;
    }
    reqHeaders[hk] = hv;
  }
  var opts = {
    url: reqUrl,
    method: method,
    headers: reqHeaders,
    body: reqBody
  };
  var fn = method === "GET" ? $httpClient.get : $httpClient.post;
  fn.call($httpClient, opts, function (error, response, data) {
    if (error) {
      console.log("[高德签到] 请求报错: " + error);
      notify("没签上", "网络问题：" + error);
      $done({});
      return;
    }
    var status = (response && (response.status || response.statusCode)) || 0;
    var text = data || "";
    console.log("[高德签到] HTTP " + status + " 返回: " + text);

    var j = null;
    try { j = JSON.parse(text); } catch (e) {}

    if (status === 401 || status === 403) {
      notify("凭证过期了", "打开高德点一次打车签到重新抓");
      $done({});
      return;
    }

    // 展开内层 data（高德网关外层经常恒为 code=10000, message=Successful）
    var inner = (j && j.data) ? j.data : {};
    var innerStr = typeof inner === "string" ? inner : JSON.stringify(inner);
    var innerCode = inner && (inner.code !== undefined ? String(inner.code) : (inner.result !== undefined ? String(inner.result) : ""));
    var innerMsg = (inner && (inner.message || inner.msg || inner.errMsg || inner.tips)) || "";

    if (/登录|过期|未登录|login|expired/i.test(text)) {
      notify("凭证过期了", "打开高德点一次打车签到重新抓");
      $done({});
      return;
    }
    if (/已经签|已签到|重复签到/.test(text) || innerCode === "102002") {
      notify("已经签过了", innerMsg || "");
      $done({});
      return;
    }
    if (inner && (inner.success === false || inner.isSuccess === false)) {
      notify("没签上", innerMsg || innerStr.slice(0, 80));
      $done({});
      return;
    }
    if (
      (inner && (inner.success === true || inner.isSuccess === true)) ||
      /签到成功|领取成功|连续签到|获得.*(券|里程|积分|红包)/.test(text)
    ) {
      notify("签到成功", innerMsg || "已到账");
      $done({});
      return;
    }
    notify("结果待确认（看日志）", (innerMsg || text).slice(0, 80));
    $done({});
  });
})();
