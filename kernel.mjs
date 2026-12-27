// The demo keeps one fixed arena and the same index for every interaction.
export function snapshot(e, groups, times) {
  const n = groups.length
  const base = e.blood_alloc(8 * (5 * n + 3), 8)
  const ptr = offset => base + 8 * offset
  const g = ptr(0), t = ptr(n), keys = ptr(2 * n), ticks = ptr(3 * n), ids = ptr(4 * n)
  const qg = ptr(5 * n), qt = qg + 8, out = qt + 8
  const view = (pos, count = 1) => new BigInt64Array(e.memory.buffer, pos, count)
  view(g, n).set(groups.map(BigInt))
  view(t, n).set(times.map(BigInt))
  const length = e.wj_order(g, n, t, n, 0, 0, 0, keys, n, ids, n)
  if (length !== BigInt(n + 1) || e.wj_gather(g, n, t, n, ids, n, keys, n, ticks, n) !== 1)
    throw Error("Cannot prepare the demo index")
  return (group, time, direction, exact, tolerance) => {
    view(qg)[0] = BigInt(group)
    view(qt)[0] = BigInt(time)
    const status = e.wj_query(keys, n, ticks, n, ids, n, qg, 1, qt, 1,
                              0, 0, direction, Number(exact), 0, BigInt(tolerance), out, 1)
    if (status !== 1) throw Error("Lookup failed")
    return Number(view(out)[0])
  }
}

// Build once, lazily. This generator supplies synthetic browser data only.
// Every group lookup and every result position comes from the Blood ABI.
export function shuffledSnapshot(e, replacement=false) {
  const width = 65536, rounds = 8, n = width * rounds
  const words = Number(replacement ? e.wj_extended_size(BigInt(n)) : e.wj_packed_size(BigInt(n)))
  const data = e.blood_alloc(8 * (words + 2*n + 3), 8)
  const g = data + 8*words, t = g + 8*n, qg = t + 8*n, qt = qg + 8, out = qt + 8
  const view = (pos, count=1) => new BigInt64Array(e.memory.buffer, pos, count)
  const groups = view(g,n), times = view(t,n)
  let seed = 97247
  const random = () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return seed >>> 0
  }
  const labels = new BigInt64Array(width)
  const order = new Uint32Array(width)
  for (let i=0; i<width; i++) {
    labels[i] = (BigInt(random()) << 32n) | (BigInt(random() >>> 16) << 16n) | BigInt(i)
    order[i] = i
  }
  const stations = [[],[]]
  for (let b=0; b<rounds; b++) {
    for (let j=width-1; j>0; j--) {
      const k = Math.floor(random() / 4294967296 * (j+1))
      const tmp = order[k]
      order[k] = order[j]
      order[j] = tmp
    }
    for (let j=0; j<width; j++) {
      const i = b*width+j
      // The first sweep establishes the station population. Later random
      // sweeps draw with replacement. A common tick makes duplicate visits visible.
      const code = replacement && b>0 ? random() & 65535 : order[j]
      const tick = replacement ? b*12 + 6 : b*12 + 4 + Math.floor(j*5/width)
      times[i] = BigInt(tick)
      groups[i] = labels[code]
      if (code < 2) stations[code].push({i,t:tick})
    }
  }
  if (e.wj_pack(g,n,t,n,data,words)!==2 || e.wj_strategy(data,words)!==(replacement ? 5 : 4))
    throw Error("The large history failed verification")
  return {stations, labels, find(group,time,direction,exact,tolerance) {
    view(qg)[0] = labels[group]
    view(qt)[0] = BigInt(time)
    const status = e.wj_probe(data,words,qg,1,qt,1,0,0,direction,Number(exact),0,BigInt(tolerance),out,1)
    if (status!==1) throw Error("Shuffled lookup failed")
    return Number(view(out)[0])
  }}
}
