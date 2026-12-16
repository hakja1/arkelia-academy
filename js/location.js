export function bindLocation(doc, update, warn) {
  let current, pinned = false
  const anchors = [...document.querySelectorAll('[data-anchor]')]
  function followScroll() {
    if (!anchors.length || pinned || document.querySelector('dialog[open]')) return
    const active = anchors.filter(a => a.getBoundingClientRect().top <= 100)
    const bottom = scrollY>0 && innerHeight + scrollY >= document.documentElement.scrollHeight-2
    const target = bottom ? anchors.at(-1) : active.at(-1) || anchors[0]
    if (target.id !== current) apply(target.id,'replaceState')
  }
  if (anchors.length) {
    for (const event of ['wheel','touchmove','keydown','pointerdown']) {
      window.addEventListener(event,()=>{pinned=false},{passive:true})
    }
    window.addEventListener('scroll',followScroll,{passive:true})
  }
  function apply(key, mode, focus = false) {
    if (mode!=='replaceState') pinned = true
    const invalid = !doc.keys.includes(key)
    if (invalid) key = doc.keys[0]
    if (invalid || (mode && key !== current)) {
      history[invalid ? 'replaceState' : mode](history.state, '', '#' + key)
    }
    if (invalid || key !== current || mode) warn(invalid)
    if (key !== current) {
      current = key
      update(key)
      window.dispatchEvent(new CustomEvent('selection',{detail:key}))
    }
    if (invalid) {
      document.querySelector('#notice').scrollIntoView({block:'start'})
    } else if (focus && !document.querySelector('[data-dynamic]')) {
      const target = document.getElementById(key) || document.querySelector('h1')
      target.tabIndex = -1
      target.focus({preventScroll:true})
      target.scrollIntoView()
    }
  }
  function restore() {
    apply(location.hash.slice(1) || doc.keys[0])
  }
  for (const event of ['hashchange','popstate','pageshow']) window.addEventListener(event, restore)
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href]')
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target) return
    if (link.classList.contains('skip')) {
      e.preventDefault()
      document.querySelector('main').focus()
      return
    }
    const url = new URL(link.href)
    if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return
    e.preventDefault()
    apply(url.hash.slice(1), 'pushState', true)
  })
  const direct = doc.keys.includes(location.hash.slice(1))
  restore()
  if (direct && anchors.length) document.getElementById(current)?.scrollIntoView()
  return {
    get key() {return current},
    describe: label => update(current,label),
    select: key => apply(key, 'pushState'),
    track: key => apply(key, 'replaceState')
  }
}
