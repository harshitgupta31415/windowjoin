import {config} from './config.mjs'
const get=id=>document.getElementById(id)
const inputs=get('inputs'),output=get('output')
let job,deadline,revision=0,links=[]
const element=(name,text)=>{
  const node=document.createElement(name)
  if(text!==undefined)node.textContent=text===null?'—':String(text)
  return node
}
function status(text,error=false){
  get('status').textContent=text
  get('status').dataset.error=String(error)
}
function stop(){
  job?.terminate()
  job=null
  clearTimeout(deadline)
  get('run').disabled=false
  get('stop').hidden=true
}
function clear(){
  revision++
  stop()
  for(const url of links)URL.revokeObjectURL(url)
  links=[]
  for(const id of ['downloads','metrics','table','raw'])get(id).replaceChildren()
  get('visual').hidden=true
  output.hidden=true
  status('Ready for new input.')
}
function draw(picture){
  const canvas=get('visual')
  canvas.hidden=false
  canvas.width=picture.width
  canvas.height=picture.height
  const ctx=canvas.getContext('2d')
  if(picture.rgba){
    ctx.putImageData(new ImageData(picture.rgba,picture.width,picture.height),0,0)
    if(picture.rect?.[2]){
      ctx.strokeStyle='#ff391b'
      ctx.lineWidth=Math.max(1,picture.width/400)
      ctx.strokeRect(...picture.rect)
    }
  }else{
    ctx.fillStyle='#ff694f'
    for(const [x,lo,hi] of picture.bars)ctx.fillRect(x,lo,1,Math.max(1,hi-lo))
  }
}
function download(label,blob,ext){
  const a=element('a',label)
  a.className='download'
  a.href=URL.createObjectURL(blob)
  links.push(a.href)
  a.download=config.slug+'-result.'+ext
  get('downloads').append(a)
}
function show(result){
  const {stats,rows=[],file,picture,report}=result
  output.hidden=false
  for(const [label,value] of Object.entries(stats)){
    const item=element('div',label)
    item.prepend(element('strong',value))
    get('metrics').append(item)
  }
  if(picture)draw(picture)
  if(rows.length){
    const table=element('table'),head=table.createTHead().insertRow(),body=table.createTBody()
    for(const title of Object.keys(rows[0]))head.append(element('th',title))
    for(const record of rows.slice(0,100)){
      const row=body.insertRow()
      for(const v of Object.values(record))row.append(element('td',v))
    }
    get('table').append(table)
  }
  if(file)download('Download '+file.ext.toUpperCase(),new Blob([file.bytes],{type:file.type||'application/octet-stream'}),file.ext)
  if(report!==undefined){
    const json=JSON.stringify(report,null,2)
    if(!rows.length&&!picture)get('raw').textContent=json.slice(0,4000)+(json.length>4000?'…':'')
    download('Download JSON',new Blob([json],{type:'application/json'}),'json')
  }
  if(picture?.rgba){
    const current=revision
    get('visual').toBlob(blob=>{
      if(blob&&revision===current)download('Download PNG',blob,'png')
    })
  }
  status((result.message||'Complete.')+(rows.length>100?' Preview limited to 100 rows.':''))
}
async function image(file){
  const bitmap=await createImageBitmap(file)
  try{
    const {width,height}=bitmap
    if(width*height>4194304)throw Error('Please choose an image under 4,194,304 pixels.')
    const canvas=element('canvas')
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d')
    ctx.drawImage(bitmap,0,0)
    return {width,height,data:ctx.getImageData(0,0,width,height).data}
  }finally{bitmap.close()}
}
async function build(sample=false){
  clear()
  const current=revision
  get('run').disabled=true
  get('stop').hidden=false
  status('Processing…')
  try{
    const data={sample}
    for(const field of config.fields){
      const node=get(field.id)
      if(field.kind==='image'||field.kind==='wav'){
        const file=node.files[0]
        if(file){
          if(file.size>16*1024*1024)throw Error('Binary file limit is 16 MiB.')
          data[field.id]=field.kind==='image'?await image(file):new Uint8Array(await file.arrayBuffer())
        }
      }else if(field.kind==='number'){
        if(!node.value.trim()||!node.checkValidity())throw Error('Check '+field.label.toLowerCase()+'.')
        data[field.id]=Number(node.value)
      }else{
        if(node.value.length>1048576)throw Error('Limit text to 1 MiB per input.')
        data[field.id]=node.value
      }
    }
    if(current!==revision)return
    const worker=job=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      if(current!==revision)return
      stop()
      if(data.error){status(data.error,true);return}
      try{show(data.result)}catch(e){clear();status(e.message,true)}
    }
    worker.onerror=()=>{if(current===revision){stop();status('Worker failed. Reload the page and try again.',true)}}
    deadline=setTimeout(()=>{clear();status('Processing timed out. Try a smaller input.',true)},30000)
    worker.postMessage(data)
  }catch(e){if(current===revision){stop();status(e.message,true)}}
}
for(const field of config.fields){
  const label=element('label',field.label)
  const node=element(field.kind==='text'?'textarea':field.kind==='select'?'select':'input')
  label.htmlFor=node.id=field.id
  if(field.kind==='select'){
    for(const [v,title] of field.options)node.add(new Option(title,v))
  }else if(field.kind==='text'){
    node.rows=field.rows||6
    node.spellcheck=false
    const picker=element('input')
    picker.type='file'
    picker.accept='.txt,.json,.csv,.tsv,.ndjson,.jsonl,.log'
    picker.setAttribute('aria-label','Load file for '+field.label)
    picker.onchange=async()=>{
      const file=picker.files[0]
      if(!file)return
      clear()
      const selected=revision
      try{
        if(file.size>1048576)throw Error('Text file limit is 1 MiB.')
        const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
        if(selected===revision){node.value=text;status('Loaded '+file.name+'. Check the settings and run.')}
      }catch(e){if(selected===revision)status(e.message,true)}
    }
    inputs.append(picker)
  }else if(field.kind==='number'){
    node.type='number'
    node.step=field.step||'1'
    node.min=field.min
    node.max=field.max
  }else if(['image','wav'].includes(field.kind)){
    node.type='file'
    node.accept=field.kind==='image'?'image/png,image/jpeg,image/webp':'.wav'
  }
  inputs.append(label,node)
  node.oninput=clear
}
function reset(){
  for(const file of inputs.querySelectorAll('input[type=file]'))file.value=''
  for(const f of config.fields)if(f.value!==undefined)get(f.id).value=f.value
  build(true)
}
get('run').onclick=()=>build(false)
get('reset').onclick=reset
get('stop').onclick=()=>{clear();status('Cancelled.')}
reset()
