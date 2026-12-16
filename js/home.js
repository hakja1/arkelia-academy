import './dialog.js'
const decoration = document.querySelector('.vision img')
decoration.onerror = () => { decoration.hidden = true }
if (decoration.complete && !decoration.naturalWidth) decoration.hidden = true

const people = document.querySelector('.people')
const toggle = people.querySelector('button')
const members = document.querySelector('#members')
function setMembers(open) {
  toggle.setAttribute('aria-expanded', String(open))
  members.hidden = !open
}
toggle.onclick = () => setMembers(members.hidden)
for (const type of ['click','focusin']) {
  document.addEventListener(type, e => {
    if (!people.contains(e.target) || (type === 'click' && e.target.closest('a'))) setMembers(false)
  })
}
people.onkeydown = e => {
  if (e.key === 'Escape' && !members.hidden) {
    setMembers(false)
    toggle.focus()
  }
}
window.addEventListener('pagehide', () => setMembers(false))
