// Loon小组件 App 页: 同步 / 切模式 / 选节点 / 更多设置 / 预览
import {
  VStack, HStack, Text, Button, Image, Spacer, ScrollView, Picker, Toggle,
  Navigation, Script, Widget, RoundedRectangle, TextField, useState, useEffect,
} from 'scripting'
import { loadLoon, setLoon, getPrefs, setPrefs, MODES, modeName, type LoonData, type Prefs } from './data'

declare const Safari: { openURL(url: string): Promise<boolean> }
const PLUGIN_URL = 'https://raw.githubusercontent.com/s77qq/loon-plugins/main/loon-widget/loon-widget.plugin'

function Card(props: { children?: any }) {
  return (
    <VStack
      alignment="leading" spacing={10} padding={14}
      frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={16} style="continuous" fill="secondarySystemGroupedBackground" />}
    >{props.children}</VStack>
  )
}

function App() {
  const [data, setData] = useState<LoonData | null>(null)
  const [msg, setMsg] = useState('正在同步…')
  const [busy, setBusy] = useState(false)
  const [prefs, setPrefsState] = useState<Prefs>(getPrefs())
  const [openGroup, setOpenGroup] = useState('')
  const [sub, setSub] = useState<string>((globalThis as any).Storage?.get?.('loonwidget.sub') || '')

  const apply = (d: LoonData) => {
    setData(d)
    setMsg(`已同步 · ${modeName(d.mode)} · ${d.node}${d.info.ms ? ` · ${d.info.ms}ms` : ''}`)
  }
  const sync = async (force = true) => {
    setBusy(true)
    const { data: d, error } = await loadLoon(force)
    if (d && !d.stale) apply(d)
    else if (d) { setData(d); setMsg('没连上插件, 显示上次数据') }
    else setMsg(error || '同步失败, 先在 Loon 装插件')
    Widget.reloadAll()
    setBusy(false)
  }
  useEffect(() => { sync(false) }, [])

  const act = async (q: { mode?: number; group?: string; node?: string }) => {
    setBusy(true)
    try { apply(await setLoon(q)) } catch (e) { setMsg((e as Error).message) }
    Widget.reloadAll()
    setBusy(false)
  }
  const savePrefs = (p: Prefs) => { setPrefsState(p); setPrefs(p); Widget.reloadAll() }

  return (
    <ScrollView
      navigationTitle="Loon小组件"
      background={<RoundedRectangle cornerRadius={0} fill="systemGroupedBackground" ignoresSafeArea />}
    >
      <VStack alignment="leading" spacing={14} padding={16} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Card>
          <HStack spacing={6} frame={{ maxWidth: 'infinity' }}>
            <Image systemName="gauge.with.dots.needle.67percent" font={18} fontWeight="semibold" foregroundStyle="#FF453A" />
            <Text font={17} fontWeight="semibold">{data ? data.node : 'Loon'}</Text>
            <Spacer />
            <Text font={13} fontWeight="semibold" foregroundStyle="#0A84FF">{data ? modeName(data.mode) : ''}</Text>
          </HStack>
          <Text font={13} foregroundStyle="secondaryLabel">
            {data ? `延迟 ${data.info.ms ?? '-'}ms · IP ${data.info.ip ?? '-'}${data.info.cc ? ' · ' + data.info.cc : ''}` : msg}
          </Text>
          {data?.info.media?.length
            ? <Text font={13} foregroundStyle="secondaryLabel">
                {data.info.media.map(m => `${m.name} ${m.status === 'yes' ? '✓' : m.status === 'partial' ? '◐' : '✗'}`).join('   ')}
              </Text>
            : null}
          <Text font={12} foregroundStyle="secondaryLabel">{msg}</Text>
          <HStack spacing={10} frame={{ maxWidth: 'infinity' }}>
            <Button title={busy ? '同步中…' : '同步 Loon'} action={() => sync(true)} disabled={busy} frame={{ maxWidth: 'infinity' }} />
            <Button title="预览小组件" action={async () => { try { await Widget.preview({}) } catch (e) {} }} frame={{ maxWidth: 'infinity' }} />
          </HStack>
        </Card>

        <Card>
          <Text font={15} fontWeight="semibold">模式</Text>
          <Picker
            title="模式" value={data?.mode ?? 1} pickerStyle="segmented"
            onChanged={(v: any) => { if (Number(v) !== data?.mode) act({ mode: Number(v) }) }}
          >
            {MODES.map(m => <Text key={m.id} tag={m.id}>{m.name}</Text>)}
          </Picker>
        </Card>

        <Card>
          <Text font={15} fontWeight="semibold">选节点</Text>
          {!data ? <Text font={13} foregroundStyle="secondaryLabel">同步成功后这里能选节点</Text> : null}
          {(data?.groups ?? []).map(g => (
            <VStack key={g.name} alignment="leading" spacing={6} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
              <Button
                title={`${g.name} · ${g.now} ${openGroup === g.name ? '▾' : '▸'}`}
                action={() => setOpenGroup(openGroup === g.name ? '' : g.name)}
              />
              {openGroup === g.name
                ? g.subs.map(n => (
                    <Button
                      key={n}
                      title={`${n === g.now ? '✓ ' : ''}${n}`}
                      action={() => act({ group: g.name, node: n })}
                      disabled={busy}
                    />
                  ))
                : null}
            </VStack>
          ))}
        </Card>

        <Card>
          <Text font={15} fontWeight="semibold">更多设置</Text>
          <Picker
            title="刷新间隔" value={prefs.refresh}
            onChanged={(v: any) => savePrefs({ ...prefs, refresh: Number(v) })}
          >
            <Text tag={5}>5 分钟</Text>
            <Text tag={15}>15 分钟</Text>
            <Text tag={30}>30 分钟</Text>
            <Text tag={60}>60 分钟</Text>
          </Picker>
          <Toggle title="显示 IP" value={prefs.showIP} onChanged={(v: boolean) => savePrefs({ ...prefs, showIP: v })} />
          <Toggle title="显示解锁" value={prefs.showUnlock} onChanged={(v: boolean) => savePrefs({ ...prefs, showUnlock: v })} />
          <Text font={12} foregroundStyle="secondaryLabel">桌面小组件长按编辑, 参数填分钟数也能改刷新间隔。白色跟系统深浅色走。</Text>
          <TextField title="订阅链接(看流量)" value={sub} onChanged={(v:string)=>{setSub(v);(globalThis as any).Storage?.set?.('loonwidget.sub',v);(globalThis as any).Storage?.remove?.('loonwidget.traffic')}} />
          <Button title="在 Loon 里导入插件" action={() => { Safari.openURL(`loon://import?plugin=${encodeURIComponent(PLUGIN_URL)}`) }} />
        </Card>
      </VStack>
    </ScrollView>
  )
}

async function main() {
  await Navigation.present({ element: <App />, modalPresentationStyle: 'fullScreen' })
  Script.exit()
}
main()
