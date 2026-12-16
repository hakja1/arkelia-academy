const $ = s => document.querySelector(s)
function element(tag, text, cls) {
  const el = document.createElement(tag)
  if (text) el.textContent = text
  if (cls) el.className = cls
  return el
}
function link(item) {
  const a = element('a', item.name, item.parent ? 'nested' : '')
  a.href = item.href
  return a
}
function toggle(label, id) {
  const b = element('button')
  b.setAttribute('aria-label', label + ' 하위 메뉴')
  b.setAttribute('aria-controls', id)
  expand(b, false)
  return b
}
function expand(button, value) {
  button.setAttribute('aria-expanded', String(value))
}
function list(group, id) {
  const block = element('div', '', 'links')
  block.id = id
  block.append(...group.items.map(link))
  return block
}
function groupHead(group, button, active) {
  const head = element('div', '', active ? 'group active' : 'group')
  head.append(link({name:group.label, href:group.items[0].href}), button)
  return head
}

export function mountNavigation({groups, aux}, page, doc) {
  const desktop = $('#desktop'), drawer = $('#drawer'), opener = $('#open')
  const narrow = matchMedia('(max-width:1023px)')
  const active = groups.find(g => g.label === doc.group)
  const panels = [], columns = element('div', '', 'wrap')
  const mega = element('div')
  mega.id = 'mega'
  mega.hidden = true
  mega.append(columns)
  let trigger = null
  function collapse(restore = false) {
    if (!trigger) return
    expand(trigger, false)
    mega.hidden = true
    const previous = trigger
    trigger = null
    if (restore) previous.focus()
  }
  function accordion(index) {
    panels.forEach(({btn, block}, i) => {
      expand(btn, i === index)
      block.hidden = i !== index
    })
  }
  groups.forEach((group, i) => {
    const pc = toggle(group.label, 'mega')
    desktop.append(groupHead(group, pc, group === active))
    const col = element('section', '', group === active ? 'active' : '')
    const heading = element('strong')
    heading.append(link({name:group.label, href:group.items[0].href}))
    col.append(heading, list(group, 'column-' + i))
    columns.append(col)
    pc.onclick = () => {
      const close = trigger === pc
      collapse()
      if (!close) {
        trigger = pc
        expand(pc, true)
        mega.hidden = false
        mega.scrollTop = 0
      }
    }
    const block = list(group, 'mobile-' + i)
    const btn = toggle(group.label, block.id)
    panels.push({btn,block})
    btn.onclick = () => accordion(block.hidden ? i : -1)
    drawer.querySelector('nav').append(groupHead(group,btn,group === active),block)
  })
  desktop.append(mega)
  $('#utility').append(...aux.slice().reverse().map(link))
  $('#bottom').append(...groups.slice(0,2).map(g => link({name:g.label,href:g.items[0].href})),...aux.map(link))
  opener.hidden = false
  opener.onclick = () => {
    accordion(groups.indexOf(active))
    drawer.showModal()
    drawer.scrollTop = 0
    expand(opener,true)
    document.documentElement.classList.add('locked')
  }
  function dismiss() {
    if (!drawer.open) return
    drawer.close()
    expand(opener,false)
    document.documentElement.classList.remove('locked')
    accordion(-1)
    if (narrow.matches) opener.focus()
    else desktop.querySelector('a').focus()
  }
  $('#close').onclick = dismiss
  drawer.oncancel = e => { e.preventDefault(); dismiss() }
  drawer.onkeydown = e => {
    if (e.key !== 'Tab') return
    const controls = [...drawer.querySelectorAll('a,button')].filter(el => el.getClientRects().length)
    const first = controls[0], last = controls.at(-1)
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
  }
  drawer.onclick = e => {
    if (e.target.closest('a') || e.clientX < drawer.getBoundingClientRect().left && e.target === drawer) dismiss()
  }
  let side, sideButton, sideList
  function setSide(open) {
    if (!side) return
    sideList.hidden = !open
    expand(sideButton,open)
  }
  if (active) {
    const banner = element('div','','banner')
    const inner = element('div','','wrap')
    inner.append(element('strong',active.label),element('span',active.english))
    banner.append(inner)
    $('main').prepend(banner)
    side = element('nav')
    side.id = 'side'
    side.setAttribute('aria-label','하위 메뉴')
    sideList = list(active,'sub-links')
    sideButton = toggle(active.label,sideList.id)
    sideButton.onclick = () => setSide(sideList.hidden)
    side.append(element('strong',active.label),sideButton,sideList)
    $('#frame').prepend(side)
    setSide(!narrow.matches)
  }
  const crumb = element('nav','','wrap')
  crumb.id = 'crumb'
  crumb.setAttribute('aria-label','현재 위치')
  if (page !== 'index.html') $('#frame').before(crumb)
  function closeOutside(e) {
    if (!desktop.contains(e.target)) collapse()
    if (side && narrow.matches && !side.contains(e.target)) setSide(false)
  }
  document.addEventListener('focusin',closeOutside)
  document.addEventListener('click',e => {
    closeOutside(e)
    if (e.target.closest('a')) {
      collapse()
      if (narrow.matches) setSide(false)
    }
  })
  document.addEventListener('keydown',e => {
    if (e.key !== 'Escape' || drawer.open || e.defaultPrevented) return
    if (trigger) collapse(true)
    else if (side && narrow.matches && !sideList.hidden) {
      setSide(false)
      sideButton.focus()
    }
  })
  narrow.onchange = () => {
    const fromDesktop = desktop.contains(document.activeElement)
    const fromSide = side?.contains(document.activeElement)
    const fromOpen = document.activeElement === opener
    collapse()
    dismiss()
    setSide(!narrow.matches)
    if (fromDesktop && narrow.matches) opener.focus()
    if (fromOpen && !narrow.matches) desktop.querySelector('a').focus()
    if (fromSide) (narrow.matches ? sideButton : sideList.querySelector('[aria-current],a')).focus()
  }
  window.addEventListener('pagehide', () => {collapse(); dismiss(); setSide(!narrow.matches)})
  return (key,detail) => {
    const items = active?.items || aux
    const section = key.startsWith('campus-') ? 'facilities' : key.startsWith('city-') ? 'city' : key
    const item = items.find(i => i.href === page + '#' + section)
      || items.find(i => i.href.split('#')[0] === page)
    document.querySelectorAll('#desktop a,#drawer a,#utility a,#bottom a,#side a').forEach(a => {
      a.removeAttribute('aria-current')
      if (item && a.closest('.links,#utility,#bottom') && a.getAttribute('href') === item.href)
        a.setAttribute('aria-current',item.href.includes('#') ? 'location' : 'page')
    })
    if (side) sideButton.textContent = item?.name || doc.title
    crumb.replaceChildren(link({name:'홈',href:'index.html'}))
    if (active) crumb.append('›',link({name:active.label,href:active.items[0].href}))
    const last = element('span',item?.name || doc.title)
    last.setAttribute('aria-current','location')
    crumb.append('›',last)
    if (detail && detail!==last.textContent) {
      last.removeAttribute('aria-current')
      const choice = element('span',detail)
      choice.setAttribute('aria-current','location')
      crumb.append('›',choice)
    }
  }
}
