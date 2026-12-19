// Loon小组件 by s77qq
const url=($request&&$request.url)||''
function done(o){$done({response:{status:200,headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}})}
function parse(u){const o={};const q=u.split('?')[1]||'';q.split('&').forEach(p=>{const i=p.indexOf('=');if(i>0)o[decodeURIComponent(p.slice(0,i))]=decodeURIComponent(p.slice(i+1))});return o}
const q=parse(url)
let conf={};try{conf=JSON.parse($config.getConfig()||'{}')}catch(e){}
if(url.includes('/set')){
 if(q.mode!==undefined)$config.setRunningModel(Number(q.mode))
 else if(q.group&&q.node)$config.setSelectPolicy(q.group,q.node)
}
const sel=conf.policy_select||{}
const groups=Object.keys(sel).map(n=>({name:n,now:String(sel[n]),leaf:String(sel[n]),subs:[]}))
const final=conf.final||'';const g=groups.find(x=>x.name===final)||groups[0]||{name:'',leaf:''}
const node=Number(conf.running_model)===0?'DIRECT':g.leaf
const t0=Date.now()
$httpClient.get({url:'https://api.ipify.org?format=json',node:node==='DIRECT'?undefined:node,timeout:5000},(err,res,data)=>{
 let ip='';try{ip=JSON.parse(data||'{}').ip||''}catch(e){}
 done({v:2,t:Date.now(),mode:Number(conf.running_model),final,global:conf.global_proxy||'',group:g.name,node,groups,info:{ok:!err,ms:Date.now()-t0,ip,media:[]},result:{ok:true}})
})
