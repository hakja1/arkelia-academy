export function svgURL(svg, scale = 1) {
  const copy = svg.cloneNode(true)
  copy.setAttribute('width',1080 * scale)
  copy.setAttribute('height',1440 * scale)
  const source = new XMLSerializer().serializeToString(copy)
  return URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}))
}

export async function download(svg,scale,signal) {
  const source = svgURL(svg,scale)
  const release = () => URL.revokeObjectURL(source)
  signal.addEventListener('abort',release,{once:true})
  try {
    const img = new Image()
    img.src = source
    await img.decode()
    signal.throwIfAborted()
    const canvas = document.createElement('canvas')
    canvas.width = 1080 * scale
    canvas.height = 1440 * scale
    canvas.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,canvas.width,canvas.height)
    const png = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    signal.throwIfAborted()
    if (!png) throw Error()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(png)
    link.download = '학과_적성검사_'+canvas.width+'x'+canvas.height+'.png'
    link.hidden = true
    document.body.append(link)
    try { link.click() }
    finally {
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
    }
  } finally {
    signal.removeEventListener('abort',release)
    release()
  }
}
