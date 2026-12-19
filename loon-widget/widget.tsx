// Loon小组件: 小号 / 中号 / 大号, 白色跟系统深浅色, 左对齐紧凑排版
import { VStack, HStack, Text, Button, Image, Spacer, RoundedRectangle, Widget } from 'scripting'
import { ModeIntent, SyncIntent } from './app_intents'
import { loadLoon, loadTraffic, fmtGB, getPrefs, MODES, modeName, type LoonData, type Traffic } from './data'

const T1 = { light: '#1C1C1E', dark: '#FFFFFF' }
const T2 = { light: '#6E6E73', dark: '#98989F' }
const CARD = { light: '#F2F2F7', dark: '#2C2C2E' }
const BLUE = '#0A84FF'
const RED = '#FF453A'
const GREEN = '#30D158'
const ORANGE = '#FF9F0A'

function msColor(ms?: number, ok?: boolean) {
  if (!ok || !ms) return T2
  return ms < 150 ? GREEN : ms < 300 ? ORANGE : RED
}
function ModeBar(props: { mode: number }) {
  return (
    <HStack spacing={6} frame={{ maxWidth: 'infinity' }}>
      {MODES.map(m => {
        const on = props.mode === m.id
        return (
          <Button key={m.id} intent={ModeIntent({ mode: m.id })} buttonStyle="plain" frame={{ maxWidth: 'infinity' }}>
            <Text
              font={13} fontWeight="semibold" lineLimit={1}
              foregroundStyle={on ? '#FFFFFF' : T1}
              padding={{ vertical: 7 }}
              frame={{ maxWidth: 'infinity', alignment: 'center' }}
              background={<RoundedRectangle cornerRadius={10} style="continuous" fill={on ? BLUE : CARD} />}
            >{m.name}</Text>
          </Button>
        )
      })}
    </HStack>
  )
}
function UnlockRow(props: { data: LoonData }) {
  const list = props.data.info.media ?? []
  if (!list.length) return <Text font={11} foregroundStyle={T2} lineLimit={1}>解锁未检测, 点右上同步</Text>
  return (
    <HStack spacing={6} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      {list.map(m => (
        <Text
          key={m.name} font={11} fontWeight="medium" lineLimit={1}
          foregroundStyle={m.status === 'yes' ? GREEN : m.status === 'partial' ? ORANGE : T2}
          padding={{ horizontal: 7, vertical: 3 }}
          background={<RoundedRectangle cornerRadius={7} style="continuous" fill={CARD} />}
        >{`${m.name==='Netflix'?'🎬':m.name==='YouTube'?'▶️':'🤖'} ${m.name} ${m.status === 'yes' ? '✓' : m.status === 'partial' ? '◐' : '✗'}`}</Text>
      ))}
      <Spacer />
    </HStack>
  )
}
function View(props: { data: LoonData | null; error: string; traffic?: Traffic | null }) {
  const family = Widget.family
  const small = family === 'systemSmall'
  const large = family === 'systemLarge'
  const prefs = getPrefs()
  const d = props.data
  const node = d ? (d.node === 'DIRECT' ? '直连' : d.node || '未知节点') : '未连上插件'
  const ms = d?.info.ms
  const ip = d?.info.ip ? `${d.info.ip}${d.info.cc ? ' · ' + d.info.cc : ''}` : '-'
  return (
    <VStack
      alignment="leading" spacing={small ? 6 : 8}
      padding={{ horizontal: 14, vertical: 12 }}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      widgetBackground={{ light: '#FFFFFF', dark: '#1C1C1E' }}
    >
      <HStack spacing={5} frame={{ maxWidth: 'infinity' }}>
        <Image systemName="gauge.with.dots.needle.67percent" font={15} fontWeight="semibold" foregroundStyle={RED} />
        <Text font={15} fontWeight="semibold" foregroundStyle={T1}>Loon</Text>
        <Spacer />
        <Text font={11} fontWeight="semibold" foregroundStyle={BLUE}>{d ? modeName(d.mode) : '未知'}</Text>
        <Button intent={SyncIntent(undefined)} buttonStyle="plain">
          <Image systemName="arrow.clockwise" font={12} fontWeight="semibold" foregroundStyle={BLUE} padding={{ leading: 4 }} />
        </Button>
      </HStack>

      <VStack alignment="leading" spacing={2} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={11} foregroundStyle={T2} lineLimit={1}>{d?.group || '当前节点'}{d?.stale ? ' · 上次数据' : ''}</Text>
        <Text font={small ? 14 : 15} fontWeight="semibold" foregroundStyle={T1} lineLimit={small ? 2 : 1} minScaleFactor={0.75}>{node}</Text>
      </VStack>

      <HStack spacing={6} alignment="lastTextBaseline" frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Text font={small ? 24 : 26} fontWeight="semibold" fontDesign="rounded" monospacedDigit foregroundStyle={msColor(ms, d?.info.ok)} lineLimit={1}>
          {d?.info.ok && ms ? String(ms) : '-'}
        </Text>
        <Text font={11} foregroundStyle={T2}>ms</Text>
        <Spacer />
        {!small && prefs.showIP
          ? <Text font={11} monospacedDigit foregroundStyle={T2} lineLimit={1} minScaleFactor={0.7}>{ip}</Text>
          : null}
      </HStack>

      {!small && prefs.showUnlock && d ? <UnlockRow data={d} /> : null}
      {small && prefs.showIP && d?.info.ip
        ? <Text font={10} monospacedDigit foregroundStyle={T2} lineLimit={1} minScaleFactor={0.7}>{ip}</Text>
        : null}

      {large && d ? (
        <VStack alignment="leading" spacing={5} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          {d.groups.slice(0, 5).map(g => (
            <HStack key={g.name} spacing={8} frame={{ maxWidth: 'infinity' }}>
              <Text font={11} foregroundStyle={T2} lineLimit={1} frame={{ width: 72, alignment: 'leading' }}>{g.name}</Text>
              <Text font={11} foregroundStyle={T1} lineLimit={1} minScaleFactor={0.7}>{g.leaf}</Text>
              <Spacer />
            </HStack>
          ))}
        </VStack>
      ) : null}

      {props.traffic && !small ? <Text font={11} foregroundStyle={T2} lineLimit={1}>{`流量 ${fmtGB(props.traffic.used)} / ${fmtGB(props.traffic.total)} · 剩 ${fmtGB(props.traffic.total-props.traffic.used)}`}</Text> : null}
      {!d ? <Text font={11} foregroundStyle={T2} lineLimit={2}>在 Loon 里装上「Loon小组件」插件并打开, 再点同步</Text> : null}

      <Spacer />
      <ModeBar mode={d?.mode ?? -1} />
    </VStack>
  )
}

async function main() {
  const prefs = getPrefs()
  const param = Number(Widget.parameter)
  const refresh = param > 0 ? param : prefs.refresh
  const { data, error } = await loadLoon().catch(e => ({ data: null, error: String(e) }))
  const traffic = await loadTraffic().catch(() => null)
  Widget.present(<View data={data} error={error} traffic={traffic} />, {
    policy: 'after',
    date: new Date(Date.now() + refresh * 60000),
  })
}
main()
