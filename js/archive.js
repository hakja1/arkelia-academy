import {clearViewer} from './dialog.js'
import {showFailure} from './main.js'

const get = s => document.querySelector(s)
const gate = get('#notice'), room = get('#room'), status = get('#status')
const enter = get('#enter'), back = get('#back')
const wide = matchMedia('(min-width:1024px)')
const keys = ['overview','erosion','observation','records']
const originalTitle = document.title
let request, data, current

function previousPublic() {
  const ref = document.referrer && new URL(document.referrer)
  const base = new URL('.', location.href)
  if (!ref || new URL('.',ref).href !== base.href ||
      !/^(index|about|staff|students|education|world|technology|erosion|campus|safety|admission|aptitude|sitemap)?$/.test(ref.pathname.slice(base.pathname.length).replace(/\.html$/,''))) return
  const api = window.navigation
  const prev = api?.entries()[api.currentEntry.index-1]
  if (prev?.url && prev.url.split('#')[0] === ref.href) return prev
  if (!api && history.length > 1 && !window.opener && !location.pathname.endsWith('/archive.html')) return ref
}
back.onclick = e => {
  if (previousPublic()) {
    e.preventDefault()
    history.back()
  }
}
function node(tag,text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}
function figure(src,alt,label) {
  const fig = node('figure','')
  const image = new Image()
  image.alt = alt
  image.src = src
  const button = node('button',label)
  button.dataset.zoom = ''
  button.disabled = true
  button.setAttribute('aria-label',alt+' 확대')
  fig.append(image,button)
  return fig
}
function display(first = false) {
  if (!data) return
  let key = location.pathname.endsWith('/restricted-gate.html') && location.hash === '#notice' ? 'overview' : location.hash.slice(1)
  const invalid = key && !keys.includes(key)
  if (!key || invalid) key = keys[0]
  const url = 'archive.html#'+key
  if (first || invalid || !location.hash) history.replaceState(null,'',url)
  status.classList.toggle("warning",Boolean(invalid))
  if (invalid) status.textContent = '요청하신 항목을 찾을 수 없습니다.'
  if (key === current) {
    if (!invalid) status.textContent = data[key].title
    return
  }
  current = key
  const doc = data[key]
  room.innerHTML = `<div class="path">내부 기록 열람 / 기밀 기록실</div>
    <div class="sheet"><details><summary>기록 목록</summary><nav aria-label="기록 목록"></nav></details>
    <article><div class="heading"><div><h1 tabindex="-1">기밀 기록실</h1>
    <p>기밀 · 제한 열람　기록 기준일 2032.03.02</p></div><img alt="기밀" width="200"></div>
    <h2 tabindex="-1"></h2></article></div><a href="index.html">공개 홈페이지로 복귀</a>`
  get('.heading img').src = data.overview.stamp
  get('details').open = wide.matches
  for (const id of keys) {
    const link = node('a',data[id].title)
    link.href = '#'+id
    if (id === key) link.setAttribute('aria-current','page')
    get('#room nav').append(link)
  }
  const article = get('article')
  get('article h2').textContent = doc.title
  for (const text of doc.paragraphs) article.append(node('p',text))
  if (doc.image) {
    const list = node('dl','')
    for (const [item,state] of doc.rows) {
      const value = node('dd',state)
      value.className = state === '미확인' ? 'unknown' : 'known'
      list.append(node('dt',item),value)
    }
    article.lastChild.before(list)
    article.append(figure(doc.image,doc.title,'관측자료 확대'))
  }
  if (key === 'records') {
    for (const [name,major,id,date,note,file] of doc.rows) {
      const group = node('section','')
      const fields = node('dl','')
      for (const [term,value] of [['발급 당시 학과',major],['학번',id],['발급일',date],['확인 기록',note]]) {
        fields.append(node('dt',term),node('dd',value))
      }
      group.append(node('h3',name),fields,figure(file,name+' 과거 학생증','과거 학생증 확대'))
      article.append(group)
    }
  }
  document.title = '기밀 기록실 | 아르켈리아 학원'
  gate.hidden = true
  room.hidden = false
  document.body.classList.add('inside')
  if (!invalid) status.textContent = doc.title
  scrollTo(0,0)
  get(first ? 'article h1' : 'article h2').focus({preventScroll:true})
}
room.onclick = e => {
  const link = e.target.closest('nav a')
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  if (location.hash !== link.hash) history.pushState(null,'',link.hash)
  display()
}
wide.onchange = () => {if (data) get('details').open = wide.matches}
for (const event of ['hashchange','popstate']) addEventListener(event,()=>display())
async function read() {
  if (request || data) return
  const controller = request = new AbortController()
  enter.disabled = true
  status.replaceChildren()
  status.setAttribute('aria-busy','true')
  try {
    const response = await fetch('data/archive.json',{signal:controller.signal,cache:'no-store'})
    if (!response.ok) throw Error()
    const result = await response.json()
    if (controller !== request) return
    if (!keys.every(k=>result[k]?.title && result[k].paragraphs?.length) ||
        result.records.rows.length !== 3 || result.observation.rows.length !== 9) throw Error()
    data = result
    display(true)
  } catch {
    if (controller !== request) return
    reset()
    showFailure(status,'기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',read)
    get('#status button').focus()
  } finally {
    if (controller === request) {
      status.removeAttribute('aria-busy')
      request = null
    }
  }
}
function reset() {
  request?.abort()
  request = data = current = null
  clearViewer()
  room.hidden = true
  room.replaceChildren()
  status.removeAttribute('aria-busy')
  status.replaceChildren()
  document.body.classList.remove('inside')
  document.title = originalTitle
  gate.hidden = false
  enter.disabled = false
}
addEventListener('pagehide',reset)
addEventListener('pageshow',e=>{
  if (e.persisted) {
    reset()
    get('#notice h1').focus()
    scrollTo(0,0)
  }
})
get('#up').onclick = () => {
  get(data ? 'article h1' : '#notice h1').focus()
  scrollTo(0,0)
}
enter.onclick = read
enter.disabled = false
