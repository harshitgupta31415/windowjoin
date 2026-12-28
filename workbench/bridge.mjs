import {snapshot} from '../kernel.mjs'
export function processData(kernel,{history,events,direction='backward',exact=true,tolerance=Number.MAX_SAFE_INTEGER}){
  const mode=['backward','forward','nearest'].indexOf(direction)
  const row=v=>v&&typeof v.group==='string'&&Number.isSafeInteger(v.time)
  if(![history,events].every(a=>Array.isArray(a)&&a.length<=100000&&a.every(row))||
    mode<0||typeof exact!=='boolean'||!Number.isSafeInteger(tolerance)||tolerance<0)
    throw TypeError('Check history, events, direction, exact and tolerance')
  const groups=new Map()
  for(const item of history)if(!groups.has(item.group))groups.set(item.group,groups.size)
  // The snapshot holds one arena. A fresh instance scopes it to this batch.
  const find=history.length?snapshot(new WebAssembly.Instance(kernel).exports,
    history.map(v=>groups.get(v.group)),history.map(v=>v.time)):null
  return events.map(event=>{
    const id=groups.get(event.group)
    const index=id===undefined?-1:find(id,event.time,mode,exact,tolerance)
    return {event,index,reading:index<0?null:history[index]}
  })
}
