import {showFailure} from './main.js'

const viewer = document.querySelector('#poster')
const paper = viewer.querySelector('.paper')
const [minus,plus,fit,close] = viewer.querySelectorAll('button')
const image = new Image()
image.draggable = false
paper.append(image)
let origin, position, scale = 1
function resize(value) {
  if (!image.naturalWidth) return
  scale = Math.max(1, Math.min(8,value))
  const width = Math.min(paper.clientWidth,paper.clientHeight * image.naturalWidth/image.naturalHeight)
  image.style.width = width * scale + 'px'
  minus.disabled = scale === 1
  plus.disabled = scale === 8
  if (scale === 1) paper.scrollTo(0,0)
}
function open(button) {
  origin = button
  position = [scrollX,scrollY]
  const original = button.closest('figure').querySelector('img,object')
  const label = original.alt || original.title
  viewer.querySelector('strong').textContent = label
  image.alt = label
  image.onload = () => resize(1)
  image.onerror = () => {
    viewer.close()
    failed(button.closest('figure'),button)
  }
  image.src = original.src || original.data
  viewer.showModal()
  document.documentElement.classList.add('locked')
  resize(1)
}
function failed(figure,button) {
  button.disabled = true
  let status = figure.querySelector('.failure')
  if (!status) {
    status = document.createElement('div')
    status.className = 'failure'
    status.role = 'alert'
    figure.append(status)
  }
  showFailure(status,'자료를 불러오지 못했습니다. 아래 설명을 확인해 주세요.',()=>{
    const source = figure.querySelector('img,object')
    source.hidden = false
    if (source.src) source.src = source.src
    else source.dispatchEvent(new Event('retry'))
  })
}
document.addEventListener('click', e=>{
  const button = e.target.closest('[data-zoom],#enlarge')
  if (button) open(button)
})
function watch(event) {
  const source = event.target
  if (!source.matches?.('figure img,figure object')) return
  const figure = source.closest('figure')
  const button = figure.querySelector('[data-zoom],#enlarge')
  if (!button) return
  if (event.type === 'error') {
    source.hidden = true
    failed(figure,button)
  } else {
    button.disabled = false
    figure.querySelector('.failure')?.remove()
  }
}
for (const type of ['load','error']) document.addEventListener(type,watch,true)
for (const img of document.querySelectorAll('figure img')) {
  if (img.complete && !img.naturalWidth) watch({target:img,type:'error'})
}
minus.onclick = () => resize(scale / 1.5)
plus.onclick = () => resize(scale * 1.5)
fit.onclick = () => resize(1)
close.onclick = () => viewer.close()
viewer.onclose = () => {
  document.documentElement.classList.remove('locked')
  const target = origin?.isConnected && !origin.disabled ? origin : document.querySelector('h1')
  target.focus({preventScroll:true})
  if (position) window.scrollTo(...position)
}
viewer.onclick = e => {
  if (e.target !== viewer) return
  const r = viewer.getBoundingClientRect()
  if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) viewer.close()
}
viewer.onkeydown = e => {
  const delta = {ArrowUp:[0,-50],ArrowDown:[0,50],ArrowLeft:[-50,0],ArrowRight:[50,0]}[e.key]
  if (delta) {e.preventDefault(); paper.scrollBy(...delta)}
  if (e.key==='+' || e.key==='=') plus.click()
  if (e.key==='-') minus.click()
  if (e.key==='Tab') {
    const first = minus.disabled ? plus : minus
    if (e.shiftKey && document.activeElement===first) {e.preventDefault(); paper.focus()}
    else if (!e.shiftKey && document.activeElement===paper) {e.preventDefault(); first.focus()}
  }
}
window.addEventListener('resize',()=>{if(viewer.open) resize(scale)})
window.addEventListener('pagehide',()=>{if(viewer.open) viewer.close()})
const points = new Map()
function distance() {
  const [a,b] = points.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
}
paper.onpointerdown = e => {
  paper.setPointerCapture(e.pointerId)
  points.set(e.pointerId,e)
}
paper.onpointermove = e => {
  const last = points.get(e.pointerId)
  if (!last) return
  const span = points.size===2 && distance()
  points.set(e.pointerId,e)
  if (span) resize(scale * distance()/span)
  else paper.scrollBy(last.x-e.x,last.y-e.y)
}
paper.onlostpointercapture = e => points.delete(e.pointerId)
export function clearViewer() {
  if (viewer.open) viewer.close()
  origin = position = image.onload = image.onerror = null
  image.removeAttribute('src')
  image.alt = ''
  viewer.querySelector('strong').textContent = '자료 확대'
  points.clear()
  document.documentElement.classList.remove('locked')
}
