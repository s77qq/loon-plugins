// Loon小组件共用: 读插件数据 + 设置
import { fetch } from 'scripting'

const AppStorage = ((globalThis as any).Storage ?? {get:()=>null,set:()=>{},remove:()=>{}}) as unknown as {
  get<T = unknown>(key: string): T | null
  set(key: string, value: unknown): void
  remove(key: string): void
}

export type Group = { name: string; now: string; leaf: string; subs: string[] }
export type Media = { name: string; status: string }
export type Info = { ok?: boolean; ms?: number; ip?: string; cc?: string; org?: string; err?: string; media?: Media[] }
export type LoonData = {
  v: number; t: number; mode: number; final: string; global: string
  group: string; node: string; groups: Group[]; info: Info
  result?: { ok: boolean; error?: string }; stale?: boolean; error?: string
}

export const MODES = [
  { id: 1, name: '分流' },
  { id: 0, name: '直连' },
  { id: 2, name: '全局' },
]
export const modeName = (m: number) => (m === 0 ? '直连' : m === 1 ? '分流' : m === 2 ? '全局' : '未知')

const HOSTS = ['1.1.1.1', '8.8.8.8']
const HOST_KEY = 'loonwidget.host'
const CACHE_KEY = 'loonwidget.cache'

async function getAt(host: string, path: string, timeout: number): Promise<LoonData> {
  const res = await fetch(`http://${host}/loon-widget/${path}`, { allowInsecureRequest: true, timeout })
  if (!res.ok) throw new Error(res.status === 404 ? '插件没拦下请求' : `Loon 返回 ${res.status}`)
  const j = (await res.json()) as LoonData
  if (!j || !Array.isArray(j.groups)) throw new Error('返回的不是小组件数据')
  j.info = j.info ?? {}
  return j
}
async function get(path: string, timeout: number): Promise<LoonData> {
  const host = AppStorage.get<string>(HOST_KEY) ?? HOSTS[0]
  try {
    const d = await getAt(host, path, timeout)
    AppStorage.set(CACHE_KEY, JSON.stringify(d))
    return d
  } catch (e) {
    const other = HOSTS.find(h => h !== host)!
    try {
      const d = await getAt(other, path, Math.min(timeout, 8))
      AppStorage.set(HOST_KEY, other)
      AppStorage.set(CACHE_KEY, JSON.stringify(d))
      return d
    } catch (_) { throw e }
  }
}
export async function loadLoon(force = false): Promise<{ data: LoonData | null; error: string }> {
  try {
    return { data: await get(force ? 'data?force=1' : 'data', 25), error: '' }
  } catch (e) {
    const raw = AppStorage.get<string>(CACHE_KEY)
    return {
      data: raw ? { ...(JSON.parse(raw) as LoonData), stale: true } : null,
      error: `读不到 Loon 数据: ${(e as Error).message}`,
    }
  }
}
export async function setLoon(q: { mode?: number; group?: string; node?: string }): Promise<LoonData> {
  const qs = Object.entries(q).filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')
  const d = await get(qs ? `set?${qs}` : 'set', 25)
  if (d.result && !d.result.ok) throw new Error(d.result.error || '操作失败')
  return d
}

// 设置: 刷新间隔(分钟) / 显示 IP / 显示解锁
export type Prefs = { refresh: number; showIP: boolean; showUnlock: boolean }
const PREFS_KEY = 'loonwidget.prefs'
export function getPrefs(): Prefs {
  const raw = AppStorage.get<string>(PREFS_KEY)
  const base: Prefs = { refresh: 15, showIP: true, showUnlock: true }
  return raw ? { ...base, ...JSON.parse(raw) } : base
}
export function setPrefs(p: Prefs) { AppStorage.set(PREFS_KEY, JSON.stringify(p)) }

// 流量: 订阅链接存本地, 读 Subscription-Userinfo, 缓存1小时
export type Traffic={used:number,total:number,expire?:number}
export async function loadTraffic():Promise<Traffic|null>{
  const url=AppStorage.get<string>('loonwidget.sub')||''
  if(!url) return null
  const raw=AppStorage.get<string>('loonwidget.traffic')
  if(raw){const c=JSON.parse(raw);if(Date.now()-c.t<3600000)return c.v}
  try{
    const r=await fetch(url,{timeout:15,headers:{'User-Agent':'Loon/3.2.4'}})
    const h=r.headers?.get?.('subscription-userinfo')||r.headers?.get?.('Subscription-Userinfo')||''
    const m=(k:string)=>Number(h.match(new RegExp(k+'=(\\d+)'))?.[1]||0)
    const v={used:m('upload')+m('download'),total:m('total'),expire:m('expire')}
    if(v.total)AppStorage.set('loonwidget.traffic',JSON.stringify({t:Date.now(),v}))
    return v.total?v:null
  }catch(e){return raw?JSON.parse(raw).v:null}
}
export const fmtGB=(n:number)=>(n/1073741824).toFixed(1)+'GB'
