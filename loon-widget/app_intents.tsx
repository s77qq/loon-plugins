// 小组件按钮动作: 切模式 / 同步复测
import { AppIntentManager, AppIntentProtocol, Widget } from 'scripting'
import { setLoon } from './data'

export const ModeIntent = AppIntentManager.register({
  name: 'LoonWidgetModeIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ mode }: { mode: number }) => {
    await setLoon({ mode }).catch(() => {})
    Widget.reloadAll()
  },
})

export const SyncIntent = AppIntentManager.register({
  name: 'LoonWidgetSyncIntent',
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_: undefined) => {
    await setLoon({}).catch(() => {})
    Widget.reloadAll()
  },
})
