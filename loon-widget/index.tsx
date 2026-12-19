import { VStack, Text, Button, TextField, Navigation, Script, Widget, useState, useEffect } from 'scripting'
import { loadLoon, setLoon, modeName } from './data'
function App(){
 const [msg,setMsg]=useState('点同步')
 const [sub,setSub]=useState('')
 const sync=async()=>{setMsg('同步中…');const {data,error}=await loadLoon(true);setMsg(data?`已同步 ${modeName(data.mode)} ${data.node} ${data.info.ms??'-'}ms IP ${data.info.ip??'-'}`:(error||'同步失败'));Widget.reloadAll()}
 useEffect(()=>{sync()},[])
 return <VStack spacing={14} padding={20}>
  <Text font={20} fontWeight="semibold">Loon小组件</Text>
  <Text font={14}>{msg}</Text>
  <Button title="同步 Loon" action={sync} />
  <Button title="分流" action={async()=>{await setLoon({mode:1}).catch(()=>{});sync()}} />
  <Button title="直连" action={async()=>{await setLoon({mode:0}).catch(()=>{});sync()}} />
  <Button title="全局" action={async()=>{await setLoon({mode:2}).catch(()=>{});sync()}} />
  <TextField title="订阅链接" value={sub} onChanged={(v:string)=>{setSub(v);(globalThis as any).Storage?.set?.('loonwidget.sub',v)}} />
  <Text font={12}>填订阅链接看流量。刷新间隔：桌面长按小组件编辑，参数填分钟数。</Text>
  <Button title="预览小组件" action={async()=>{try{await Widget.preview({})}catch(e){}}} />
 </VStack>
}
async function main(){await Navigation.present({element:<App/>,modalPresentationStyle:'fullScreen'});Script.exit()}
main()
