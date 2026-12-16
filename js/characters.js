import {navigation,showFailure} from './main.js'

const profiles = document.querySelector('#profiles')
const roster = profiles.querySelector('.roster')
const list = profiles.querySelector('#list')
const detail = profiles.querySelector('#profile')
const state = profiles.querySelector('.load-state')
const staff = roster.classList.contains('staff')
const card = staff ? '직원증' : '학생증'
const group = staff ? 'staff' : 'students'
const position = c => staff ? c.position : c.affiliation
function photo(src,name) {
  return '<img src="'+src+'" alt="'+name+'" width="1216" height="832">'
}
function link(url) {
  const label = document.querySelector('#mega .links a[href="'+url+'"]').textContent
  return '<a href="'+url+'">'+label+'</a>'
}
async function start() {
  const nav = await navigation
  if (!nav) return
  let items
  try {
    const response = await fetch('data/characters.json')
    if (!response.ok) throw Error()
    items = (await response.json()).filter(c=>c.group===group)
    if (items.length !== (staff?3:4)) throw Error()
  } catch {
    profiles.ariaBusy = 'false'
    showFailure(state,'자료를 불러오지 못했습니다.',start)
    return
  }
  state.replaceChildren()
  profiles.ariaBusy = 'false'
  roster.innerHTML = items.map(c=>'<a href="'+c.url+'" data-id="'+c.id+'">'+photo(c.portrait,'')+
    '<strong>'+c.name+'</strong><span>'+position(c)+'</span></a>').join('')
  roster.addEventListener('error',e=>{
    const image = e.target
    if (image.tagName!=='IMG') return
    const message = document.createElement('div')
    roster.after(message)
    const name = image.closest('a').querySelector('strong').textContent
    showFailure(message,name+' · 자료를 불러오지 못했습니다.',()=>{
      message.remove()
      image.src = image.src
    })
  },true)
  roster.addEventListener('click',e=>{
    const entry = e.target.closest('a')
    if (!entry || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    history.replaceState({entry:entry.dataset.id,scroll:scrollY},'')
  })
  function render() {
    const c = items.find(i=>i.id===nav.key)
    list.hidden = !!c
    detail.hidden = !c
    if (!c) {
      detail.replaceChildren()
      const last = history.state?.entry
      for (const entry of roster.children) entry.toggleAttribute('data-last',entry.dataset.id===last)
      const selected = roster.querySelector('[data-last]')
      if (selected) {
        selected.focus({preventScroll:true})
        scrollTo(0,history.state.scroll)
      }
      return
    }
    nav.describe(c.name)
    detail.innerHTML = `
      <div class="profile-grid">
        <figure class="media">${photo(c.portrait,c.name)}<button class="action outline" data-zoom aria-haspopup="dialog">자료 확대</button></figure>
        <div><h2 tabindex="-1">${c.name}</h2><strong>${position(c)}</strong><p>${c.description}</p></div>
      </div>
      <h3>${card}</h3>
      <dl class="facts">
        <div><dt>성명</dt><dd>${c.name}</dd></div>
        <div><dt>${staff?'직위':'학과'}</dt><dd>${position(c)}</dd></div>
        <div><dt>${staff?'사원ID':'학번'}</dt><dd>${c.number}</dd></div>
        <div><dt>발급일</dt><dd>${c.issued}</dd></div>
      </dl>
      <figure class="media"><img src="${c.card}" width="1312" height="832" alt="${c.name} ${card}">
        <button class="action outline" data-zoom aria-haspopup="dialog">${card} 보기</button></figure>
      <nav class="related" aria-label="관련 교육">${[c.education,...c.related].map(link).join('')}</nav>
      <button class="action">목록으로</button>`
    detail.querySelector(':scope > button').onclick = ()=>{
      if (history.state?.entry===c.id) history.back()
      else {
        history.replaceState(null,'','#list')
        nav.track('list')
        document.querySelector('h1').focus()
      }
    }
    detail.querySelector('h2').focus({preventScroll:true})
    detail.scrollIntoView({block:'start'})
  }
  window.addEventListener('selection',render)
  render()
}
start()
