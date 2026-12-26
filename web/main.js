const $=s=>document.querySelector(s)
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const hour=h=>String(h).padStart(2,'0')+':00'
let board,id=1,tab=0,busy=false,retry=null
const tone=v=>v.human?'warn':['Confirmed','Filled','Rescheduled'].includes(v.status)?'ok':''
const tag=v=>`<span class="tag ${tone(v)}">${safe(v.status)}</span>`
const tech=v=>board.technicians.find(t=>t.id===v.technician)
const active=v=>v.id===id?'active':''
const selected=()=>board.visits.find(v=>v.id===id)
let crew=1
const narrow=matchMedia('(max-width:680px)')
$('#crew').onchange=e=>{crew=Number(e.target.value);draw()}
narrow.onchange=()=>{if(board)draw()}
function draw(){
 const all=board.visits, scheduled=all.filter(v=>v.day===board.day)
 $('main').hidden=false
 $('#date').textContent='Tomorrow · '+new Date(board.day+'T12:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',year:'numeric'})
 $('#mode').textContent='Simulation  /  '+(board.model==='offline'?'Offline rules':board.model)
 $('#capacity').textContent=scheduled.length+' reserved  ·  '+(12-scheduled.length)+' open'
 let grid='<div class="time">IST</div>'
 $('#crew').innerHTML=board.technicians.map(t=>`<option value="${t.id}" ${crew===t.id?'selected':''}>${safe(t.name)}</option>`).join('')
 const visible=board.technicians.filter(t=>!narrow.matches||t.id===crew)
 for(const t of visible)grid+=`<div class="tech"><span class="avatar">${t.name.split(' ').map(x=>x[0]).join('')}</span>${safe(t.name)}<span class="grow"></span><small>${scheduled.filter(v=>v.technician===t.id).length}/4</small></div>`
 for(const h of [9,11,14,16]){
 grid+=`<div class="time">${hour(h)}<small>${hour(h+2)}</small></div>`
 for(const t of visible){
 const v=scheduled.find(v=>v.slot===h&&v.technician===t.id)
 grid+='<div>'+(v?`<button data-id="${v.id}" class="job ${tone(v)} ${active(v)}" aria-pressed="${id===v.id}"><b>${safe(v.name)}</b><small>${safe(v.appliance)} · ${safe(v.area)}</small>${tag(v)}</button>`:'<div class="empty">Open</div>')+'</div>'
 }}
 $('#grid').innerHTML=grid
 const groups=[all.filter(v=>!v.priority),all.filter(v=>v.priority),all.filter(v=>v.human)]
 $('nav').innerHTML=['Visits','Waiting list','Human review'].map((n,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${n} <span>${groups[i].length}</span></button>`).join('')
 $('#queue').innerHTML=groups[tab].map(v=>`<button class="entry ${active(v)}" data-id="${v.id}">${safe(v.name)}<small>${safe(tab===2?v.reason:v.slot?hour(v.slot)+' · '+tech(v).name:v.appliance+' · '+v.area)}</small>${v.priority?(v.authorized?'Preapproved':'Needs approval'):tag(v)}</button>`).join('')||'<div class="block">Queue is clear.</div>'
 panel()
}
function panel(){
 const v=selected(),history=board.calls.filter(c=>c.request.visit===id)
 const eligible=v.day===board.day&&!v.human&&!v.opted_out
 $('#panel').innerHTML=`<div class="block"><div class="row"><span class="label">Visit #${String(id).padStart(3,'0')}</span><span class="grow"></span>${tag(v)}</div>
 <h2>${safe(v.name)}</h2><p>${safe(v.appliance)} · ${safe(v.area)}</p>
 ${v.slot?hour(v.slot)+' – '+hour(v.slot+2)+'  /  '+safe(tech(v).name):''}
 ${!eligible||v.version?'<p>'+safe(v.reason)+'</p>':''}
 ${v.human&&v.slot?'<b class="warn">Window held · Do not dispatch</b>':''}
 ${v.opted_out?'<p>Calls suppressed</p>':''}
 ${history[0]?.status==='No answer'?'<p>Original window retained. No new confirmation.</p>':''}</div>
 ${eligible?`<form class="block"><h3>Call simulator</h3><p>Press 1 to confirm tomorrow’s visit, 2 to cancel, 3 to reschedule.</p>
 <div class="keys">${['Confirm','Cancel','Reschedule'].map((s,i)=>`<button type="button" data-key="${i+1}"><b>${i+1}</b>${s}</button>`).join('')}</div>
 <div id="extra" class="row"><input id="key" maxlength="1" aria-label="DTMF key" value="1" required><small>DTMF key</small><span class="grow"></span><button type="button" data-key="none">No answer</button></div>
 <div id="reply"><label for="text">Customer reply · English / हिन्दी</label>
 <p>What’s wrong? Which landmark is nearby? What time works?</p>
 <textarea id="text" maxlength="800" placeholder="Washer leaks, Metro gate, 09:00"></textarea>
 <small>${board.model==='offline'?'Use problem, landmark, time or ask a question.':'Synthetic examples only.'}</small></div>
 <button class="primary">Run simulation</button></form>`:''}
 <div class="block" id="history"><h3>Call history · ${history.length}</h3>
 ${history.map((c,i)=>`<details ${i?'':'open'}><summary>${tag(c)} · Key ${safe(c.request.key)}</summary>
 <p>${safe(c.path.join(' → '))} · ${safe(c.source||'rules')}</p>${safe(c.request.text)}
 ${c.transcript?'<details><summary>Transcript</summary>'+c.transcript.map(line=>'<p>'+safe(line)+'</p>').join('')+'</details>':''}
 <p>${safe(c.reason)}</p>${safe(c.answer||'')} ${c.citation?'['+safe(c.citation)+']':''}
 ${c.details?'<pre>'+safe(JSON.stringify(c.details,null,2))+'</pre>':''}</details>`).join('')||'<p>No simulated responses yet.</p>'}</div>`
 if(eligible){
 $('#key').oninput=()=>choose($('#key').value)
 choose('1')
 $('form').onsubmit=submit
 }
}
function choose(k){
 $('#key').value=k
 $('#key').maxLength=k==='none'?4:1
 for(const b of document.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',b.dataset.key===k)
 $('#reply').hidden=!['1','2','3'].includes(k)
 $('#reply p').textContent=k==='2'?'Leave blank to cancel. Any extra reply holds the window for review.':'What’s wrong? Which landmark is nearby? What time works?'
 $('#text').placeholder=k==='2'?'Optional clarification':'Washer leaks, Metro gate, 09:00'
 $('.primary').textContent=k==='none'?'Record no answer':'Run simulation'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b||busy)return
 const d=b.dataset
 if(d.id){id=Number(d.id);crew=selected().technician||crew;draw();$('#panel').focus();if(innerWidth<=970)$('#panel').scrollIntoView()}
 if(d.tab){tab=Number(d.tab);draw();$('[data-tab="'+tab+'"]').focus()}
 if(d.key)choose(d.key)
 if(b.id==='refresh')load()
})
async function submit(e){
 e.preventDefault()
 if(busy)return
 const data={visit:id,version:selected().version,key:$('#key').value,text:$('#reply').hidden?'':$('#text').value}
 const signature=JSON.stringify(data)
 if(retry?.signature!==signature)retry={signature,event:crypto.randomUUID()}
 await load({...data,event:retry.event})
}
async function load(data){
 busy=true
 $('main').inert=true
 $('#note').textContent=data?'Saving response…':'Refreshing…'
 try{
 if(data){
 const res=await fetch('/api/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!res.ok)throw Error()
 }
 const res=await fetch('/api/board')
 if(!res.ok)throw Error()
 board=await res.json()
 retry=null
 draw()
 $('#note').textContent=!board.synced?'MongoDB sync pending. Refresh to retry.':board.visits.some(v=>v.day&&v.day!==board.day)?'Seed date expired. Reset the demo.':''
 if(data)$('#history').scrollIntoView({block:'nearest'})
 }catch{$('#note').textContent='Unable to verify the board. Refresh before continuing.'}
 finally{busy=false;$('main').inert=false}
}
load()
