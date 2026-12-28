import {processData} from './bridge.mjs'
async function load(url){
  const response=await fetch(url)
  if(!response.ok)throw Error('Cannot load the library')
  return response.arrayBuffer()
}

export async function execute(input,read=load){
  const kernel=await WebAssembly.compile(await read(new URL('../windowjoin.wasm',import.meta.url)))
  const {history,events}=JSON.parse(input.doc)
  const options={history,events,direction:input.direction,tolerance:input.tolerance,exact:input.exact==='allow'}
  const hits=processData(kernel,options)
  const groups=new Set(history.map(x=>x.group))
  const misses=hits.filter(x=>x.index===-1)
  const fallback=misses.length?processData(kernel,{...options,events:misses.map(x=>x.event),tolerance:Number.MAX_SAFE_INTEGER}):[]
  let i=0
  const rows=hits.map(({event,index,reading})=>{
    const alt=index<0?fallback[i++]:null
    const reason=index>=0?'matched':!groups.has(event.group)?'unknown group':alt.index<0?'no eligible time':'outside tolerance'
    return {group:event.group,event:event.time,index,age:reading?event.time-reading.time:null,result:reason}
  })
  return {stats:{Events:rows.length,Matched:rows.length-misses.length,Missed:misses.length},rows,
    report:{matches:rows,history,events},message:'Index refers to the original history. A negative age indicates a future reading.'}
}
