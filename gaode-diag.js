try{
 const b=$response.body||'';
 const ids=[...new Set([...b.matchAll(/(?:actID|playID|activityId|playId)["']?\s*[:=]\s*["']([A-Za-z0-9_-]{6,})["']/g)].map(m=>m[0]))];
 $notification.post('高德诊断', ids.length?ids.slice(0,6).join(' | '):'没找到ID', '长度'+b.length);
}catch(e){$notification.post('高德诊断','出错',String(e))}
$done({});
