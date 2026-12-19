// Loon小组件 by s77qq
// 数据: http://1.1.1.1/loon-widget/data (?force=1 强制复测)
// 操作: http://1.1.1.1/loon-widget/set?mode=0|1|2  切模式
//       http://1.1.1.1/loon-widget/set?group=组名&node=节点名  切节点
const STORE_KEY = 'loon_widget_v2'
const clean = v => (v === undefined || v === null ? '' : String(v).trim())
const nameOf = x => (typeof x === 'string' ? x : x && typeof x.name === 'string' ? x.name : '')
const isBuiltin = n => /^(DIRECT|REJECT)/i.test(n || '')

function decode(v) {
  if (typeof v !== 'string') return v === undefined || v === null ? '' : v
  const s = v.trim()
  if (!s || s === 'null' || s === 'undefined') return ''
  if (s[0] === '"' || s[0] === '[' || s[0] === '{') {
    try { return decode(JSON.parse(s)) } catch (e) { return s }
  }
  return s
}
function readConfig() {
  try {
    const c = decode($config.getConfig())
    return c && typeof c === 'object' ? c : {}
  } catch (e) { return {} }
}
function callSubs(fn, group) {
  return new Promise(resolve => {
    let done = false
    const finish = v => { if (!done) { done = true; resolve(v) } }
    setTimeout(() => finish([]), 3000)
    try {
      fn.call($config, group, text => {
        const list = decode(text)
        finish((Array.isArray(list) ? list : []).map(nameOf).filter(Boolean))
      })
    } catch (e) { finish([]) }
  })
}
async function subPolicies(group) {
  const list = $config.getSubPolicies ? await callSubs($config.getSubPolicies, group) : []
  return list.length || !$config.getSubPolicys ? list : callSubs($config.getSubPolicys, group)
}
function selectedOf(name, conf, subs) {
  let v = ''
  try { v = nameOf(decode($config.getSelectedPolicy(name))) } catch (e) {}
  if (!v && conf.policy_select) v = nameOf(conf.policy_select[name])
  if (!v && $config.getPolicy) { try { v = nameOf(decode($config.getPolicy(name))) } catch (e) {} }
  return v || subs.find(n => !isBuiltin(n)) || subs[0] || ''
}
async function readState() {
  const conf = readConfig()
  const names = Array.isArray(conf.all_policy_groups)
    ? conf.all_policy_groups.map(nameOf).filter(Boolean)
    : Object.keys(conf.policy_select || {})
  const set = new Set(names)
  const subs = await Promise.all(names.map(subPolicies))
  const now = {}
  names.forEach((n, i) => { now[n] = selectedOf(n, conf, subs[i]) })
  const leafOf = name => {
    let cur = name
    for (let i = 0; i < 8 && set.has(cur) && now[cur]; i++) cur = now[cur]
    return cur
  }
  const groups = names.map((name, i) => ({ name, now: now[name], leaf: leafOf(name), subs: subs[i] }))
  // 选中的还是策略组但不在名单里时, 再往下钻一层找真节点
  for (const g of groups) {
    for (let i = 0; i < 4 && g.leaf && !isBuiltin(g.leaf); i++) {
      const inner = await subPolicies(g.leaf)
      if (!inner.length) break
      const next = selectedOf(g.leaf, conf, inner)
      if (!next || next === g.leaf) break
      g.leaf = next
    }
  }
  const mode = Number(conf.running_model)
  return {
    conf, groups, leafOf,
    mode: mode === 0 || mode === 1 || mode === 2 ? mode : -1,
    final: clean(conf.final),
    global: clean(conf.global_proxy),
  }
}
function activeGroup(state) {
  if (state.mode === 2) return state.groups.find(g => g.name === state.global) || state.groups[0]
  return state.groups.find(g => g.name === state.final) || state.groups[0]
}
function get(url, node, timeout) {
  return new Promise(resolve => {
    const t0 = Date.now()
    try {
      $httpClient.get({ url, node, timeout: timeout || 5000, headers: { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' } },
        (error, response, data) => resolve({ error, response, data, ms: Date.now() - t0 }))
    } catch (e) { resolve({ error: String(e), ms: Date.now() - t0 }) }
  })
}
function pickIP(data) {
  if (typeof data !== 'string') return ''
  let text = data.trim()
  try { const j = JSON.parse(text); if (j && typeof j === 'object') text = String(j.ip || j.query || j.origin || '') } catch (e) {}
  text = text.split(',')[0].trim()
  return text.length <= 45 && /^[0-9a-f:.]+$/i.test(text) && /[.:]/.test(text) ? text : ''
}
async function probe(node) {
  const r = { t: Date.now(), ok: false, ms: 0 }
  if (!node || isBuiltin(node)) { r.ok = true; return r }
  const a = await get('http://www.gstatic.com/generate_204', node)
  if (a.error || !a.response) { r.err = clean(a.error).slice(0, 60) || '超时'; return r }
  r.ok = true
  const b = await get('http://www.gstatic.com/generate_204', node)
  r.ms = !b.error && b.response ? Math.min(a.ms, b.ms) : a.ms
  let ip = pickIP((await get('https://api.ipify.org?format=json', node)).data)
  if (!ip) ip = pickIP((await get('http://ip-api.com/line/?fields=query', node)).data)
  if (ip) {
    r.ip = ip
    try { r.cc = clean($utils.geoip(ip)).toUpperCase() } catch (e) {}
    try { r.org = clean($utils.ipaso(ip)) } catch (e) {}
  }
  return r
}
async function media(node) {
  if (!node || isBuiltin(node)) return []
  const tests = [
    ['Netflix', 'https://www.netflix.com/title/81280792'],
    ['YouTube', 'https://www.youtube.com/premium'],
    ['ChatGPT', 'https://chatgpt.com/cdn-cgi/trace'],
  ]
  return Promise.all(tests.map(async ([name, url]) => {
    const r = await get(url, node, 7000)
    const status = Number(r.response && (r.response.status || r.response.statusCode)) || 0
    let s = 'unknown'
    if (!r.error && status >= 200 && status < 400) s = 'yes'
    else if (status === 403 || status === 451) s = 'no'
    if (name === 'YouTube' && /google\.cn/i.test(String(r.data || ''))) s = 'no'
    if (name === 'Netflix' && /Oh no!|NSEZ-404/i.test(String(r.data || ''))) s = 'partial'
    return { name, status: s }
  }))
}
function readStore() {
  try { return JSON.parse($persistentStore.read(STORE_KEY) || '{}') || {} } catch (e) { return {} }
}
function parseQuery(url) {
  const out = {}
  const i = url.indexOf('?')
  if (i < 0) return out
  const dec = s => { try { return decodeURIComponent(s.replace(/\+/g, ' ')) } catch (e) { return s } }
  for (const part of url.slice(i + 1).split('#')[0].split('&')) {
    if (!part) continue
    const j = part.indexOf('=')
    out[dec(j < 0 ? part : part.slice(0, j))] = dec(j < 0 ? '' : part.slice(j + 1))
  }
  return out
}
async function snapshot(force, result) {
  const state = await readState()
  const g = activeGroup(state)
  const leaf = state.mode === 0 ? 'DIRECT' : (g ? g.leaf : '')
  const store = readStore()
  const cached = store.node === leaf && Date.now() - (store.t || 0) < 5 * 60000
  let info = cached && !force ? store.info : null
  if (!info) {
    info = await probe(leaf)
    const mediaFresh = store.node === leaf && Date.now() - (store.mediaT || 0) < 3600000
    info.media = mediaFresh && !force ? ((store.info && store.info.media) || []) : await media(leaf)
    try {
      $persistentStore.write(JSON.stringify({
        node: leaf, t: Date.now(),
        mediaT: mediaFresh && !force ? store.mediaT : Date.now(), info,
      }), STORE_KEY)
    } catch (e) {}
  }
  const body = {
    v: 2, t: Date.now(), mode: state.mode, final: state.final, global: state.global,
    group: g ? g.name : '', node: leaf, groups: state.groups, info,
  }
  if (result) body.result = result
  return body
}
function respond(obj) {
  $done({ response: { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(obj) } })
}
async function main() {
  const url = ($request && $request.url) || ''
  const q = parseQuery(url)
  if (url.includes('/loon-widget/set')) {
    let result = { ok: true }
    if (q.mode !== undefined && q.mode !== '') {
      if (!$config.setRunningModel(Number(q.mode))) result = { ok: false, error: '模式切换失败' }
    } else if (q.group && q.node) {
      if (!$config.setSelectPolicy(q.group, q.node)) result = { ok: false, error: q.group + ' 切换失败' }
    }
    respond(await snapshot(true, result))
  } else {
    respond(await snapshot(q.force === '1'))
  }
}
main().catch(e => respond({ v: 2, error: String(e && e.message ? e.message : e), groups: [], info: {} }))
