import { VStack, HStack, Text, Button, Image, Spacer, Widget, fetch } from 'scripting'
import { ModeIntent } from './app_intents'
async function main(){
  let mode='未知', node='-', ms='-', ip='-', media:any[]=[]
  try{
    const r=await fetch('http://1.1.1.1/loon-panel/data',{allowInsecureRequest:true,timeout:8})
    const d=await r.json()
    mode=['直连','分流','全局'][d.mode]||'未知'
    const g=d.groups?.find((x:any)=>x.name===d.final)||d.groups?.[0]
    node=g?.leaf||g?.now||'-'
    const n=d.nodes?.[node]; ms=n?.ms?`${n.ms} ms`:'-'; ip=n?.ip?`${n.ip} ${n.cc||''}`:'-'
    media=d.media?.[node]?.list||[]
  }catch(e){ node='未连上Loon插件' }
  const unlock=media.length?media.map((m:any)=>`${m.name}${m.status==='yes'?'✓':m.status==='partial'?'◐':'✗'}`).join('  '):'解锁未检测'
  Widget.present(
    <VStack spacing={6} padding={12} frame={{maxWidth:'infinity',maxHeight:'infinity'}} widgetBackground={{light:'#FFFFFF',dark:'#1C1C1E'}}>
      <HStack>
        <Image systemName="balloon.fill" font={16} foregroundStyle="#FF6B6B" />
        <Text font={13}>Loon</Text><Spacer />
        <Text font={12} foregroundStyle="#0A84FF">{mode}</Text>
      </HStack>
      <VStack spacing={4} alignment="leading">
        <Text font={11} foregroundStyle={{light:'#6E6E73',dark:'#98989F'}}>当前节点</Text>
        <Text font={13} lineLimit={1}>{node}</Text>
      </VStack>
      <HStack><Text font={12} foregroundStyle={{light:'#6E6E73',dark:'#98989F'}}>延迟</Text><Spacer /><Text font={14}>{ms}</Text></HStack>
      <HStack><Text font={12} foregroundStyle={{light:'#6E6E73',dark:'#98989F'}}>出口IP</Text><Spacer /><Text font={13} lineLimit={1}>{ip}</Text></HStack>
      <Text font={12} lineLimit={2}>{unlock}</Text>
      <HStack spacing={8}>
        <Button title="分流" intent={ModeIntent({mode:1})} />
        <Button title="直连" intent={ModeIntent({mode:0})} />
        <Button title="全局" intent={ModeIntent({mode:2})} />
      </HStack>
    </VStack>,
    {policy:'after', date:new Date(Date.now()+15*60000)}
  )
}
main()
