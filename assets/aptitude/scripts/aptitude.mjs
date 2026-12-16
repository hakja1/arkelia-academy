// Pure functions. The answer map is the current selection, keyed by question ID.
export function classify(percent, rules) {
  if (!Number.isInteger(percent) || percent<0 || percent>100) throw RangeError('percent')
  return rules.bands.find(b=>percent>=b.min && percent<=b.max).id
}
export function score(answers, questions, rules) {
  const {axes,primary,secondary,questionCount,perQuestion}=rules
  if (questions.length!==questionCount) throw Error('question count')
  const raw={},max={},indices={}
  const value=(o,k)=>Number(o.primaryTrait===k)*primary+Number(o.secondaryTrait===k)*secondary
  const selected=questions.map(q=>q.options.find(o=>o.id===answers?.[q.id]))
  if (selected.some(o=>!o)) return null
  for(const k of axes){
    raw[k]=selected.reduce((a,o)=>a+value(o,k),0)
    max[k]=questions.reduce((a,q)=>a+Math.max(...q.options.map(o=>value(o,k))),0)
    indices[k]=Math.round(raw[k]/max[k]*100)
  }
  const dominant=axes.filter(k=>axes.every(j=>raw[k]*max[j]>=raw[j]*max[k]))
  const E=selected.reduce((a,o)=>a+o.explorationScore,0)
  const D=selected.reduce((a,o)=>a+o.defenseScore,0)
  const exploration=Math.round(E/(questionCount*perQuestion)*100)
  return {E,D,exploration,defense:100-exploration,type:classify(exploration,rules),raw,max,indices,dominant}
}
export function point(index,value){
  const angle=(-90+60*index)*Math.PI/180
  return [280+132*value/100*Math.cos(angle),788+132*value/100*Math.sin(angle)].map(v=>+v.toFixed(4))
}
// Mount an independent SVG in the document before calling. Keep it measurable.
export async function render(svg,result,messages,rules){
  if(!result || !svg.isConnected || !svg.getBoundingClientRect().width) throw Error('Complete answers and mounted SVG required')
  const get=id=>svg.querySelector('#'+id)
  const text=(id,s)=>{get(id).textContent=s}
  const set=(el,o)=>Object.entries(o).forEach(([k,v])=>el.setAttribute(k,v))
  const {type,indices,dominant}=result
  const m=messages.results[type]
  svg.dataset.result=type
  text('result-type',type==='balanced'?'학과 선택 안내':type.endsWith('_primary')?'우선 권장':'권장')
  text('recommended-department',m.department)
  for (const k of ['exploration','defense','balanced']){
    get('result-logo-'+k).setAttribute('display',type.split('_')[0]===k?'inline':'none')
    if(k!=='balanced'){
      text(k+'-score',result[k]+'%')
      set(get(k+'-bar-fill'),{width:660*result[k]/100})
    }
  }
  const points=rules.axes.map((k,i)=>{
    text('radar-value-'+k,indices[k])
    const [cx,cy]=point(i,indices[k])
    set(get('radar-data-points').children[i],{cx,cy})
    return [cx,cy].join(',')
  })
  set(get('radar-data-polygon'),{points:points.join(' ')})
  const font=svg.dataset.font
  if(font) for(const w of [400,700]) {
    const faces=await document.fonts.load(w+' 24px "'+font+'"','학원')
    if(!faces.length) throw Error('Font unavailable')
  }
  await document.fonts.ready
  function wrap(id,content){
    const el=get(id),{width,lines,step}=el.dataset
    el.replaceChildren()
    let span
    function next(){
      if(el.children.length>=+lines) throw Error(id+' overflow')
      span=document.createElementNS(svg.namespaceURI,'tspan')
      set(span,{x:el.getAttribute('x'),y:+el.getAttribute('y')+el.children.length*step})
      el.append(span)
    }
    next()
    for(const word of content.split(' ')){
      const old=span.textContent
      span.textContent=old?old+' '+word:word
      if(span.getComputedTextLength()>+width){
        if(!old) throw Error(id+' word too wide')
        span.textContent=old
        next()
        span.textContent=word
        if(span.getComputedTextLength()>+width) throw Error(id+' word too wide')
      }
    }
  }
  wrap('dominant-traits',dominant.map(k=>messages.traits[k].name).join(' · ').replaceAll(' ·','\u00a0·'))
  wrap('system-analysis',m.analysis)
  wrap('trait-analysis',dominant.length===1?messages.traits[dominant[0]].analysis:messages.tie)
  wrap('common-disclaimer',messages.common)
  text('final-message',messages.final)
  return svg
}
