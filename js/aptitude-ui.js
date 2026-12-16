import {showFailure} from './main.js'
import {download,svgURL} from './aptitude-export.js'

const $ = selector => document.querySelector(selector)
const base = new URL('../assets/aptitude/',import.meta.url)
const buttons = [...document.querySelectorAll('.downloads button')]
const sheet = $('#sheet'), status = $('#status'), summary = $('#summary')
const choices = $('#choices'), confirmClear = $('#confirm-clear')
let questions, rules, messages, engine
let answers = {}, index = 0, version = 0
let work, ready, preview, queue = Promise.resolve()

function node(tag,text,cls) {
  const el = document.createElement(tag)
  el.textContent = text
  if (cls) el.className = cls
  return el
}
function lock(locked) {
  for (const button of buttons) button.disabled = locked
}
function discard() {
  version++
  work?.abort()
  ready = null
  lock(true)
  $('[data-zoom]').disabled = true
  if (preview) {
    const popup = $('#poster')
    if (popup.open) popup.close()
    const enlarged = popup.querySelector('img')
    enlarged.onerror = null
    enlarged.removeAttribute('src')
    URL.revokeObjectURL(preview)
    preview = null
  }
  $('#result figure img')?.remove()
  $('#result .failure')?.remove()
  sheet.replaceChildren()
  sheet.ariaBusy = 'false'
  summary.replaceChildren()
  status.replaceChildren()
}
async function get(file,signal) {
  const response = await fetch(new URL(file,base),{signal})
  if (!response.ok) throw Error()
  return response
}
async function load() {
  const host = $('#load')
  host.textContent = '자료를 불러오고 있습니다.'
  $('#start').disabled = true
  try {
    const read = async name => (await get('data/aptitude_'+name+'.json')).json()
    const [q,r,m,api] = await Promise.all([
      read('questions'),read('scoring'),read('result_messages'),
      import('../assets/aptitude/scripts/aptitude.mjs')
    ])
    if (q.length!==12 || r.questionCount!==12 || r.axes.length!==6 ||
        !r.axes.every(k=>m.traits[k]?.name && m.traits[k].analysis) ||
        r.bands.length!==5 || !r.bands.every(b=>m.results[b.id]?.label && m.results[b.id].analysis && m.results[b.id].department) ||
        !m.common || !m.final || !m.tie || !api.score || !api.render ||
        !q.every((item,i)=>item.id==='Q'+String(i+1).padStart(2,'0') && item.question &&
          item.options.length===4 && item.options.every((o,j)=>o.id===item.id+'_'+'ABCD'[j] &&
            o.text && o.explorationScore+o.defenseScore===r.perQuestion &&
            r.axes.includes(o.primaryTrait) && r.axes.includes(o.secondaryTrait)))) throw Error()
    questions=q
    rules=r
    messages=m
    engine=api
    host.replaceChildren()
    $('#start').disabled = false
  } catch {
    showFailure(host,'검사 자료를 불러오지 못했습니다.',()=>location.reload())
  }
}
function show(id,target) {
  for (const part of ['intro','step','result']) $('#'+part).hidden = part!==id
  $('#reset').hidden = id==='intro' && !Object.keys(answers).length
  if (!target) return
  target.focus({preventScroll:true})
  $('#exam').scrollIntoView({block:'start'})
}
function valid(q) {
  return q.options.some(o=>o.id===answers[q.id])
}
function question(i) {
  discard()
  index = i
  const q = questions[i]
  $('#count').textContent = (i+1)+'문항째 · 전체 12문항'
  $('progress').value = i+1
  const legend = $('#step legend')
  legend.replaceChildren(node('small',q.title),q.question)
  choices.replaceChildren()
  for (const option of q.options) {
    const input = document.createElement('input')
    input.type='radio'
    input.name='choice'
    input.autocomplete='off'
    input.value=option.id
    input.checked=answers[q.id]===option.id
    input.onchange=()=>{
      if (!input.checked || input.value!==option.id) return
      discard()
      answers[q.id]=option.id
      $('#next').disabled=false
      $('#hint').textContent=''
    }
    const label = document.createElement('label')
    label.append(input,node('span',option.text))
    choices.append(label)
  }
  $('#next').textContent = i===questions.length-1 ? '결과 확인' : '다음'
  $('#next').disabled = !valid(q)
  $('#hint').textContent = valid(q) ? '' : '답을 하나 선택해 주세요.'
  show('step',legend)
}
function describe(result) {
  const msg = messages.results[result.type]
  const heading = node('h2',msg.label)
  heading.tabIndex = -1
  const ratios = node('dl','','ratios')
  const indices = node('dl','','indices')
  function metric(list,name,value) {
    const row = node('div','')
    row.append(node('dt',name),node('dd',value))
    list.append(row)
  }
  metric(ratios,'개척학과',result.exploration+'%')
  metric(ratios,'방위학과',result.defense+'%')
  for (const k of rules.axes) metric(indices,messages.traits[k].name,result.indices[k])
  const top = result.dominant
  summary.append(heading,ratios,node('p',msg.analysis),node('h3','성향 지수'),indices,
    node('h3',top.map(k=>messages.traits[k].name).join(' · ')),
    node('p',top.length===1 ? messages.traits[top[0]].analysis : messages.tie),
    node('p',messages.common,'lead'),node('strong',messages.final))
  show('result',heading)
}
function prepare(result) {
  const token = ++version
  work = new AbortController()
  const signal = work.signal
  sheet.ariaBusy='true'
  status.textContent='결과지를 준비하고 있습니다.'
  queue = queue.then(async()=>{
    if (token!==version) return
    const response = await get('templates/aptitude_result_web.svg',signal)
    signal.throwIfAborted()
    const source = await response.text()
    signal.throwIfAborted()
    const doc = new DOMParser().parseFromString(source,'image/svg+xml')
    if (doc.querySelector('parsererror') || doc.documentElement.dataset.font!=='ArkReportKR') throw Error()
    const svg = document.importNode(doc.documentElement,true)
    sheet.replaceChildren(svg)
    await engine.render(svg,result,messages,rules)
    signal.throwIfAborted()
    const img = new Image()
    img.hidden = true
    img.alt = '학과 적성검사 결과지'
    img.src = preview = svgURL(svg)
    await img.decode()
    signal.throwIfAborted()
    if (token!==version) return
    sheet.after(img)
    sheet.ariaBusy='false'
    ready = svg
    status.replaceChildren()
    $('[data-zoom]').disabled=false
    lock(false)
  }).catch(()=>{
    if (token!==version) return
    if (preview) URL.revokeObjectURL(preview)
    preview=null
    sheet.replaceChildren()
    sheet.ariaBusy='false'
    showFailure(status,'결과지를 만들지 못했습니다. 결과 요약은 계속 확인할 수 있습니다.',()=>prepare(result))
  })
}
function finish() {
  const missing = questions.findIndex(q=>!valid(q))
  if (missing!==-1) return question(missing)
  discard()
  let result
  try { result=engine.score(answers,questions,rules) } catch {}
  if (!result) {
    showFailure($('#hint'),'응답을 확인해 주세요.',finish)
    return
  }
  choices.replaceChildren()
  describe(result)
  prepare(result)
}
async function save(scale) {
  if (!ready || buttons[0].disabled) return
  const token = version
  lock(true)
  status.textContent='이미지를 저장하고 있습니다.'
  try {
    await download(ready,scale,work.signal)
    if (token===version) status.replaceChildren()
  } catch {
    if (token===version) showFailure(status,'이미지를 저장하지 못했습니다. 다시 시도해 주세요.',()=>save(scale))
  } finally {
    if (token===version) lock(false)
  }
}
function clear() {
  discard()
  answers={}
  index=0
  choices.replaceChildren()
  $('#hint').replaceChildren()
  $('#step legend').replaceChildren()
  $('progress').value=1
  $('#count').textContent=''
  show('intro')
}
$('#start').onclick=()=>question(0)
$('#prev').onclick=()=>index ? question(index-1) : show('intro',$('#start'))
$('#next').onclick=()=>{
  if (valid(questions[index])) index===questions.length-1 ? finish() : question(index+1)
}
$('#edit').onclick=()=>question(questions.length-1)
buttons.forEach((button,i)=>button.onclick=()=>save(i+1))
for (const button of [$('#restart'),$('#reset')]) button.onclick=()=>{
  confirmClear.returnValue=''
  confirmClear.showModal()
  confirmClear.onclose=()=>{
    if (confirmClear.returnValue!=='clear') return
    clear()
    if (button.id==='restart') question(0)
    else show('intro',$('#start'))
  }
}
window.addEventListener('pagehide',()=>{
  confirmClear.onclose=null
  confirmClear.close()
  clear()
})
window.addEventListener('pageshow',event=>{if(event.persisted) clear()})
load()
