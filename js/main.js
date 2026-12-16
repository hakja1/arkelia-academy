import {mountNavigation} from './navigation.js'
import {bindLocation} from './location.js'

// Keep the fictional year; use the current calendar date in Korea.
const academyDate = document.querySelector('header .utility time')
if (academyDate) {
  const koreaDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit'
  })
  let dateTimer
  function refreshAcademyDate() {
    clearTimeout(dateTimer)
    const now = new Date()
    const parts = koreaDate.formatToParts(now)
    const month = parts.find(part => part.type === 'month').value
    const day = parts.find(part => part.type === 'day').value
    academyDate.textContent = `2032.${month}.${day}`
    academyDate.dateTime = `2032-${month}-${day}`
    // KST is UTC+09:00 year-round; schedule the next local midnight.
    const dayMs = 86400000
    const kstMs = now.getTime() + 9 * 3600000
    dateTimer = setTimeout(refreshAcademyDate, dayMs - (kstMs % dayMs) + 50)
  }
  refreshAcademyDate()
  window.addEventListener('pageshow', refreshAcademyDate)
  window.addEventListener('focus', refreshAcademyDate)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshAcademyDate()
  })
}

const notice = document.querySelector('#notice')
const page = location.pathname.split('/').pop() || 'index.html'
for (const image of document.querySelectorAll('.brand img')) {
  const fallback = () => image.replaceWith(image.alt)
  image.addEventListener('error',fallback,{once:true})
  if (image.complete && !image.naturalWidth) fallback()
}
document.body.classList.toggle('home', page === 'index.html')
document.querySelector('#up').onclick = () => {
  document.querySelector('h1').focus({preventScroll:true})
  window.scrollTo(0,0)
}
export function showFailure(host, message, retry) {
  const button = document.createElement('button')
  button.textContent = '다시 시도'
  button.onclick = retry
  host.replaceChildren(message,button)
}
function warn(invalid) {
  if (!invalid) return notice.replaceChildren()
  const map = document.createElement('a')
  map.href = 'sitemap.html'
  map.textContent = '사이트맵'
  notice.replaceChildren('요청하신 항목을 찾을 수 없습니다. 사이트맵에서 다시 선택해 주세요.',map)
}
async function init() {
  notice.setAttribute('aria-busy','true')
  try {
    const response = await fetch('./data/navigation.json')
    if (!response.ok) throw Error()
    const data = await response.json()
    const doc = data.docs[page]
    if (!doc?.keys?.length || data.groups.length !== 5 ||
        ![...data.groups,{items:data.aux}].every(g => g.items.length && g.items.every(i => i.href && i.name))) throw Error()
    notice.replaceChildren()
    const update = mountNavigation(data,page,doc)
    return bindLocation(doc,update,warn)
  } catch {
    showFailure(notice,'자료를 불러오지 못했습니다.',() => location.reload())
  } finally {
    notice.removeAttribute('aria-busy')
  }
}
export const navigation = document.body.id === 'reading' ? null : init()
