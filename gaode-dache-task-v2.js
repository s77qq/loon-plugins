// 高德打车签到 - 每天定时重放签到请求（v2）
// 改动：不再把任何 200 返回都当成签到成功。只有返回里有真正签到的字样才报成功，
// 否则老实报“没签上”并贴出返回的那句话，不再出现“签到成功 / Successful”的假成功。
// 凭证来源：gaode-dache-response.js 确认过的那条签到请求，存在 $persistentStore 的 gaode_dache_checkin
(function () {
  var saved = $persistentStore.read("gaode_dache_checkin");
  if (!saved) {
    $notification.post("高德打车签到", "还没抓到凭证", "打开高德 App，点一次打车签到");
    $done();
    return;
  }
  var d;
  try {
    d = JSON.parse(saved);
  } catch (e) {
    $notification.post("高德打车签到", "凭证坏了", "打开高德 App，重新点一次打车签到");
    $done();
    return;
  }
  // 从返回里挑一句人话：优先找 msg / message / desc 这类字段里的文字，
  // 找不到就把 JSON 里最像结果的那句找出来，实在没有才显示原文截断。
  var pickMsg = function (body) {
    if (!body) return "";
    var text = String(body);
    var obj = null;
    try { obj = JSON.parse(text); } catch (e) { return text.slice(0, 120); }
    var keys = ["msg", "message", "desc", "description", "tips", "tip", "result", "info"];
    var found = "";
    var walk = function (o) {
      if (found || o === null || typeof o !== "object") return;
      for (var i = 0; i < keys.length; i++) {
        var v = o[keys[i]];
        if (typeof v === "string" && v) { found = v; return; }
      }
      for (var k in o) walk(o[k]);
    };
    walk(obj);
    if (found) return found;
    // 兜底：返回里有中文就把中文拼出来，别直接甩整段 JSON
    var zh = text.match(/[\u4e00-\u9fa5、，。！：；""''0-9a-zA-Z%+]+/g);
    if (zh) {
      var joined = zh.join("").replace(/[{}"]/g, "");
      if (joined) return joined.slice(0, 120);
    }
    return text.slice(0, 120);
  };
  var opt = {};
  opt.url = d.url;
  opt.headers = d.headers || {};
  if (d.body) opt.body = d.body;
  var method = (d.method || "POST").toUpperCase();
  var finish = function (error, response, data) {
    var status = response && response.status;
    var body = data || (response && response.body) || "";
    if (error) {
      $notification.post("高德打车签到失败", "请求出错", String(error).slice(0, 100));
      $done();
      return;
    }
    var msg = pickMsg(body);
    if (status === 200) {
      if (/登录|过期|失效|未登录/i.test(body)) {
        $notification.post("高德打车签到", "凭证过期了", "打开高德点一次打车签到重新抓");
      } else if (/已经签/.test(body)) {
        $notification.post("高德打车签到", "已经签过了", "今天已经签过了，明天 08:00 自动签");
      } else if (/签到成功|领取成功|获得.*(券|里程|积分|红包)|连续签到/.test(body)) {
        $notification.post("高德打车签到成功", msg || "签到成功", "");
      } else {
        // 返回 200 但里面没有签到成功的信息：老实报没签上，别报假成功
        $notification.post("高德打车签到", "没签上", "返回：" + (msg || "无信息") + "，打开高德点一次打车签到重新抓");
      }
    } else {
      $notification.post("高德打车签到失败", "状态码 " + status, msg);
    }
    $done();
  };
  if (method === "POST") {
    $httpClient.post(opt, finish);
  } else {
    $httpClient.get(opt, finish);
  }
})();
