// Loon小组件 by s77qq
const url=$request?.url||''
function done(o){$done({response:{status:200,headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}})}
const conf=JSON.parse($config.getConfig()||'{}');const sel=conf.policy_select||{};const groups=Object.keys(sel).map(n=>({name:n,now:sel[n],leaf:sel[n]}))
if(url.includes('/set')){const m=url.match(/mode=(\d)/);if(m)$config.setRunningModel(Number(m[1]))}
const t=Date.now()
$httpClient.get({url:'https://api.ipify.org?format=json',timeout:5},(e,r,b)=>{let ip='-';try{ip=JSON.parse(b).ip}catch(_){}const node=groups[0]?.now;done({mode:conf.running_model??1,final:groups[0]?.name,groups,nodes:{[node]:{ms:Date.now()-t,ip}},media:{}})})
