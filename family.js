document.querySelector('.family select').addEventListener('change', event => {
  const url = new URL(event.target.value)
  if (url.protocol === 'https:' && url.hostname.endsWith('.vercel.app')) location.assign(url)
})
