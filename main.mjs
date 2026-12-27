import { snapshot, shuffledSnapshot } from "./kernel.mjs"
const $ = id => document.getElementById(id)
const times = [70, 9, 43, 30, 84, 9, 61, 43, 50, 80, 24, 91]
const groups = [1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1]

async function playground(){
  const bytes = await (await fetch("windowjoin.wasm")).arrayBuffer()
  const {instance} = await WebAssembly.instantiate(bytes)
  const small = {
    stations: [0,1].map(g=>times.flatMap((t,i)=>groups[i]===g?[{i,t}]:[])),
    find: snapshot(instance.exports, groups, times)
  }
  let sample=small, large, stream
  $("small").onclick=()=>{ sample=small; render() }
  $("rounds").onclick=()=>loadHistory(false)
  $("stream").onclick=()=>loadHistory(true)
  function loadHistory(replacement){
    try {
      if (replacement) {
        stream ??= shuffledSnapshot(instance.exports,true)
        sample=stream
      } else {
        large ??= shuffledSnapshot(instance.exports)
        sample=large
      }
      render()
    } catch {
      $("dataset").textContent="Could not load the large example. The 12-event example is still available."
    }
  }
  function render(focusTick){
    const g = +$("group").value, q = +$("time").value, d = +$("direction").value
    const events=sample.stations[g]
    const row = sample.find(g,q,d,$("exact").checked,+$("tol").value)
    const hit=events.find(event=>event.i===row)
    $("small").setAttribute("aria-pressed",String(sample===small))
    $("rounds").setAttribute("aria-pressed",String(sample===large))
    $("stream").setAttribute("aria-pressed",String(sample===stream))
    $("dataset").textContent=sample===small ? "12 events · 2 stations · original row IDs" :
      (sample===stream ? "Stream · "+events.length+" visits" : "8 rounds")+" · station ID "+sample.labels[g].toString()
    $("tick").value = q
    $("answer").textContent = row < 0 ? "No match" : "Row "+row+" · t = "+hit.t
    $("track").replaceChildren()
    const seen = new Set()
    events.forEach(({t})=>{
      if (seen.has(t)) return
      seen.add(t)
      const point = document.createElement("button")
      const ids = events.filter(event=>event.t===t).map(event=>event.i)
      point.textContent = t + (ids.length>1 ? "×"+ids.length : "")
      point.title = "Set probe to "+t+" · rows "+ids.join(", ")
      point.style.left = t+"%"
      if (ids.includes(row)) point.className = "hit"
      point.dataset.tick = t
      point.onclick = ()=>{$("time").value = t;render(t)}
      $("track").append(point)
    })
    if (focusTick !== undefined) {
      const chosen=[...$("track").children].find(point=>point.dataset.tick===String(focusTick))
      chosen?.focus({preventScroll:true})
    }
    $("track").style.setProperty("--tick",q+"%")
    $("explain").textContent = (row<0 ? "No eligible event in this window." : "Distance of "+Math.abs(hit.t-q)+" "+(Math.abs(hit.t-q)===1?"tick.":"ticks.")) +
      (sample===large && hit ? " The original row belongs to round "+(Math.floor(row/65536)+1)+" of 8." : d===2 ? " Equal distances favor the earlier event." : d===0 ? " Backward picks the last duplicate." : " Forward picks the first duplicate.")
  }
  for(const id of ["group","time","direction","exact","tol"]) $(id).oninput=()=>render()
  render()
}
playground().catch(()=>{$("answer").textContent="Unable to load WebAssembly"})

async function costs(){
  const all=await (await fetch("results.json")).json()
  function update(e){
    if (e?.target===$("rows") && $("rows").value==="10000000") $("width").value="1024"
    const dense=$("width").value==="1000000"
    if(dense) $("rows").value="1000000"
    const codes=$("codes").value, batches=$("batches")
    const firstOnly=codes==="iid"
    $("shape").disabled=codes==="many" || codes==="shuffled" || codes==="random" || firstOnly
    if($("shape").disabled) $("shape").value="uniform"
    if(firstOnly || (dense && +batches.value>0)) batches.value="fresh"
    batches.disabled=firstOnly
    for(const opt of batches.options) opt.disabled=dense && +opt.value>0
    const fresh=batches.value==="fresh", k=fresh?0:+batches.value
    const key=[$("rows").value,$("shape").value,$("width").value,codes].join("-")
    const data=all[key+(fresh?"-fresh":"")]
    const layout={
      schedule:"Verified schedule · Each group repeats in the same position every round.",
      rounds:"Shuffled rounds · One verified visit per station in each complete round.",
      stream:"Stream · Checkpoints link earlier visits, including across gaps. Up to four tasks build the index.",
      extended:"Eight-row pages · Some groups repeat while others are absent.",
      pages:"Group pages · The hot group appears nine times in every ten rows.",
      columns:"Columns · The general index sorts the original positions."
    }[data[0].strategy]
    const scope={
      compact:"1,024 compact codes.",
      wide:"1,024 signed codes spaced 104,729 apart.",
      irregular:"1,024 irregular int64 labels, including both signed endpoints.",
      many:"65,536 signed IDs, equally spaced.",
      shuffled:"65,536 irregular int64 labels with the visit order shuffled independently each round.",
      random:"All groups appear once before independent draws begin.",
      iid:"Independent draws from row zero. First-call trials only."
    }[codes]
    $("layout").textContent=layout+" "+scope
    const compact = codes === "compact"
    $("useCompact").hidden = compact
    $("scopeNote").textContent = compact
      ? "Compact keys · Windowjoin, pandas, Polars, DuckDB and Iceblood were timed together."
      : "This run covers pandas and Polars. DuckDB and Iceblood were measured only with 1,024 compact codes. Switch key sets to see all four."
    const current=data[0].ms[k], previous=data.at(-1).ms[k]
    $("total").textContent=current.toFixed(2)+" ms"
    $("change").textContent=previous>current ? (previous/current).toFixed(2)+"× faster"
      : previous===current ? "Equal" : (current/previous).toFixed(2)+"× slower"
    $("memory").textContent=(data[0].retained/1048576).toFixed(2)+" MiB"
    const best=data.reduce((a,b)=>a.ms[k]<b.ms[k]?a:b)
    const max=Math.max(...data.map(x=>x.ms[k]))
    $("chart").replaceChildren()
    for (const item of data) {
      const line=document.createElement("div")
      const bar=document.createElement("i")
      bar.style.setProperty("--width",100*item.ms[k]/max+"%")
      line.append(item.name,bar,item.ms[k].toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2})+" ms")
      if(item===best) line.className="fastest"
      $("chart").append(line)
    }
    const ratios = data.slice(1,-1).map(x=>x.name+" "+(x.ms[k]/current).toFixed(2)+"×")
    const scopeLine = "Total time ÷ Windowjoin time · "+ratios.join(" · ")+". "
    const winner=scopeLine+best.name+" took the least total time in this run. "
    $("finding").textContent=winner+(fresh
      ? "Bars show median totals for five fresh snapshots. Windowjoin 0.6.0 took "+data[0].build.toFixed(3)+
        " ms to build and "+data[0].query.toFixed(3)+" ms for its first query, measured as separate medians. "+
        "The last bar shows the previous release."
      : "Windowjoin’s "+(dense?"single warm query took ":"median warm query over 100 batches took ")+
        data[0].warm.toFixed(3)+" ms. Each total includes setup once.")
  }
  $("useCompact").onclick = () => {
    $("codes").value = "compact"
    update()
    $("codes").focus()
  }
  for(const id of ["rows","shape","width","codes","batches"]) $(id).onchange=update
  update()
}
costs().catch(()=>{$("chart").textContent="See raw measurements below."})

function command(){
  const file="windowjoin-0.6.0-py3-none-"+$("platform").value+".whl"
  $("command").textContent="python -m pip install https://github.com/Bloodstride-Labs/windowjoin/releases/download/v0.6.0/"+file
}
$("platform").onchange=command
$("clipboard").onclick=async()=>{
  try {await navigator.clipboard.writeText($("command").textContent);$("clipboard").textContent="Copied"}
  catch {const r=document.createRange();r.selectNodeContents($("command"));getSelection().removeAllRanges();getSelection().addRange(r);$("clipboard").textContent="Select & copy"}
  setTimeout(()=>$("clipboard").textContent="Copy command",1800)
}
command()
