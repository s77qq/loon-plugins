// Loon小组件数据插件 by s77qq
const url = $request?.url || ''
function done(obj){ $done({response:{status:200,headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)}}) }
try{
  const conf = JSON.parse($config.getConfig()||'{}')
  const sel = conf.policy_select||{}
  const groups = Object.keys(sel).map(name=>({name, now:sel[name], leaf:sel[name]}))
  if(url.includes('/set')){
    const m=url.match(/mode=(\d)/); if(m) $config.setRunningModel(Number(m[1])); const gm=url.match(/group=([^&]+)/), nm=url.match(/node=([^&]+)/); if(gm&&nm) $config.setSelectPolicy(decodeURIComponent(gm[1]),decodeURIComponent(nm[1]))
  }
  done({mode:conf.running_model??1, final:groups[0]?.name, groups, nodes:{}})
}catch(e){ done({mode:1,groups:[],nodes:{},error:String(e)}) }
