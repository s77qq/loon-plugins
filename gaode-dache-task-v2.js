// 高德打车签到 - 定时任务（v4：打完整返回日志，同时校验外层 code 与内层 data）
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
  var opts = {
    url: cred.url,
    method: method,
    headers: cred.headers || {},
    body: method === "GET" ? undefined : (cred.body || "")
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
