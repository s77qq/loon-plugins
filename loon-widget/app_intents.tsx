import { AppIntentManager, AppIntentProtocol, Widget, fetch } from 'scripting'
export const ModeIntent = AppIntentManager.register({ name:'ModeIntent', protocol: AppIntentProtocol.AppIntent, perform: async (p:{mode:number}) => { await fetch(`http://1.1.1.1/loon-panel/set?mode=${p.mode}`, {allowInsecureRequest:true, timeout:10}).catch(()=>{}); await Widget.reloadAll() } })
