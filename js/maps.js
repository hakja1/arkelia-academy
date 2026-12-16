import {navigation} from './main.js'

const tabs = [...document.querySelectorAll('[role=tab]')]
const panels = [...document.querySelectorAll('.atlas')]
const observations = document.querySelector('#observations')
const memory = new Map()
const current = new Map()
const controls = new Map()
const nav = await navigation

function connect(panel) {
  const source = panel.querySelector('object')
  const choices = [...panel.querySelectorAll('[data-key]')]
  const byId = new Map(choices.map(b=>[b.dataset.key,b]))
  const choose = id => nav.select(id)
  for (const button of choices) button.onclick = () => choose(button.dataset.key)
  let controller
  function mount() {
    controller?.abort()
    const doc = source.contentDocument
    if (!doc || !choices.every(b=>doc.getElementById(b.dataset.key))) return
    const root = doc.documentElement
    controller = new AbortController()
    const options = {signal:controller.signal}
    root.setAttribute('role','listbox')
    root.setAttribute('aria-label',source.title)
    for (const [id,button] of byId) {
      const group = doc.getElementById(id)
      group.setAttribute('role','option')
      group.setAttribute('tabindex','0')
      group.setAttribute('aria-label',button.textContent)
      group.style.cursor = 'pointer'
    }
    const target = e => e.target.closest('g[role=option]')
    doc.addEventListener('click',e=>{
      const item = target(e)
      if (item) choose(item.id)
    },options)
    doc.addEventListener('keydown',e=>{
      const item = target(e)
      if (item && ['Enter',' '].includes(e.key)) {
        e.preventDefault()
        if (!e.repeat) choose(item.id)
      }
    },options)
    let hover
    function paint() {
      for (const id of byId.keys()) {
        const node = doc.getElementById(id)
        const selected = current.get(panel)===id
        const focus = doc.activeElement===node
        node.classList.toggle('is-selected',selected)
        node.setAttribute('aria-selected',String(selected))
        node.style.outline = focus ? '6px dashed #081e42' :
          selected ? '7px solid #0966c8' : hover===node ? '5px solid #1767a7' : 'none'
        node.style.outlineOffset = '-3px'
      }
    }
    for (const event of ['focusin','focusout']) doc.addEventListener(event,paint,options)
    doc.addEventListener('pointerover',e=>{hover=target(e);paint()},options)
    root.addEventListener('pointerleave',()=>{hover=null;paint()},options)
    controls.set(panel,paint)
    paint()
  }
  source.addEventListener('load',mount)
  source.addEventListener('error',()=>{
    controller?.abort()
    controls.delete(panel)
    const message = panel.querySelector('.failure')
    if (message) message.firstChild.textContent='안내도를 표시할 수 없습니다. 목록에서 항목을 선택해 주세요.'
  })
  if (source.contentDocument?.documentElement) mount()
  source.addEventListener('retry',()=>{
    const fresh = source.cloneNode(false)
    fresh.removeAttribute('data')
    source.replaceWith(fresh)
    connect(panel)
    fresh.data = fresh.dataset.src
  },{once:true})
}
function render() {
  const key = nav.key
  const active = observations ? panels[0] : panels[Number(key==='facilities'||key.startsWith('campus-'))]
  const id = key==='regions' ? 'nova-mountains' :
    active.querySelector('[data-key="'+key+'"]') ? key : active.dataset.default
  for (const tab of tabs) {
    const selected = tab.getAttribute('aria-controls')===active.id
    tab.setAttribute('aria-selected',String(selected))
    tab.tabIndex = selected ? 0 : -1
  }
  for (const panel of panels) panel.hidden = panel!==active
  const object = active.querySelector('object')
  if (!object.hasAttribute('data')) object.data = object.dataset.src
  current.set(active,id)
  memory.set(active.id,id)
  for (const b of active.querySelectorAll('[data-key]')) b.setAttribute('aria-pressed',String(b.dataset.key===id))
  for (const box of active.querySelectorAll('[data-summary]')) box.hidden = box.dataset.summary!==id
  if (observations) {
    observations.hidden = id==='academy-city'
    for (const section of observations.querySelectorAll('[data-observation]')) section.hidden = section.dataset.observation!==id
  }
  controls.get(active)?.()
  const name = active.querySelector('[data-summary="'+id+'"] h3').textContent
  nav.describe(name)
  document.querySelector('.announce').textContent = name+' 선택됨'
}
if (nav) {
  panels.forEach(connect)
  tabs.forEach((tab,i)=>{
    tab.onclick = () => {
      const id = tab.getAttribute('aria-controls')
      nav.select(memory.get(id)||id)
    }
    tab.onkeydown = e=>{
      const index = {ArrowLeft:1-i,ArrowRight:1-i,Home:0,End:1}[e.key]
      if (index===undefined) return
      e.preventDefault()
      tabs.forEach((t,n)=>t.tabIndex = n===index?0:-1)
      tabs[index].focus()
    }
  })
  window.addEventListener('selection',render)
  render()
}
