'use strict';
const endpoint='https://script.google.com/macros/s/AKfycbxekVjrVXNL99sgLIeAM6WrKYP0vFOFwNZO5MrPJlLmNQC126P7wIBmRbdrkBRshJE9rw/exec';
const $=id=>document.getElementById(id), view=$('view'), nav=$('nav');
let token=localStorage.getItem('sl_token')||'',page='dashboard',days=7,state=null,rest=0,weight=0,reps=12,seconds=30,unit='kg',busy=false;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number(v||0).toLocaleString('th-TH',{maximumFractionDigits:2});
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Bangkok'});
const duration=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
function notice(s){$('notice').textContent=s||''}
async function api(action,data={}){const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,data,token}),redirect:'follow'});const j=await r.json();if(!j.success){if(j.code==='UNAUTHORIZED'){logout()}throw Error(j.error||j.message||'API error')}return action==='login'?j:j.data}
async function run(fn){if(busy)return;busy=true;const overlay=$('loadingOverlay');overlay.hidden=false;$('loadingText').textContent='กำลังโหลดหรือประมวลผลข้อมูล…';notice('');try{await fn();notice('')}catch(e){notice(e.message)}finally{busy=false;overlay.hidden=true}}
function logout(){token='';localStorage.removeItem('sl_token');login()}
function login(){nav.hidden=true;nav.style.display='none';view.innerHTML='<div class="card" id="login"><h1>StrengthLog</h1><p>เข้าสู่ระบบการฝึกส่วนตัว</p><form id="loginForm"><input id="password" type="password" autocomplete="current-password" required placeholder="รหัสผ่าน"><p><label><input style="width:auto" type="checkbox" id="remember" checked> จดจำ 30 วัน</label></p><button>เข้าสู่ระบบ</button></form></div>'; $('loginForm').onsubmit=e=>{e.preventDefault();run(async()=>{const j=await api('login',{password:$('password').value});token=j.token;if($('remember').checked)localStorage.setItem('sl_token',token);await show('dashboard')})}}
const menus={dashboard:'ภาพรวม',workout:'ฝึก',history:'ประวัติ',progress:'พัฒนาการ',body:'InBody',coach:'AI Coach',admin:'จัดการ'};
function button(label,fn,cls=''){const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>run(fn);return b}
function add(id,label,fn,cls){$(id).append(button(label,fn,cls))}
function card(title,body){return '<article class="card"><h3>'+esc(title)+'</h3>'+body+'</article>'}
function table(rows,keys){return '<div class="scroll"><table><thead><tr>'+keys.map(k=>'<th>'+esc(k[1])+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+keys.map(k=>'<td>'+esc(r[k[0]])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'}
async function show(p){page=p;nav.hidden=false;nav.style.display='flex';nav.replaceChildren();Object.entries(menus).forEach(([k,v])=>nav.append(button(v,()=>show(k),k===p?'active':'')));view.innerHTML='<p>กำลังโหลด…</p>';await ({dashboard,workout,history,progress,body:bodyPage,coach,admin}[p])()}
async function dashboard(){const d=await api('getDashboard',{days});const s=d.summary;view.innerHTML='<h1>ภาพรวมการฝึก</h1><div class="row" id="period"></div><p>'+esc(d.period.start_date)+' – '+esc(d.period.end_date)+'</p><div class="grid">'+[['วันฝึก',s.training_days],['เซต',s.completed_sets],['ปริมาณ kg',s.volume_kg],['นาที',s.duration_minutes]].map(([k,v])=>card(k,'<div class="metric">'+num(v)+'</div>')).join('')+'</div>'+card('ปริมาณการฝึกแต่ละวัน',d.daily.map(x=>'<p>'+esc(x.date)+' · '+num(x.volume_kg)+' kg</p><div class="bar"><span style="width:'+Math.min(100,100*x.volume_kg/Math.max(1,...d.daily.map(y=>y.volume_kg)))+'%"></span></div>').join(''))+card('Muscle Training Status · ปัจจุบัน','<div id="heat"></div><div id="muscles"></div>')+card('เปรียบเทียบช่วงก่อนหน้า',table(Object.entries(d.comparison||{}).map(([k,v])=>({k,...v})),[['k','รายการ'],['current','ปัจจุบัน'],['previous','ก่อนหน้า'],['difference','ต่าง']]))+card('รายท่าฝึก',table(d.exercises,[['name','ท่า'],['sets','เซต'],['volume_kg','kg'],['max_weight_kg','สูงสุด']]));[3,7,14,30,90].forEach(n=>add('period',n+' วัน',async()=>{days=n;await dashboard()},n===days?'':'muted'));if(d.heatmap){renderHeatModes(d.heatmap);}else{$('heat').textContent='ไม่พบข้อมูล Heatmap ใหม่ กรุณาตรวจสอบ Backend';}}
async function workout(){state=await api('getActiveWorkout');if(state){renderWorkout(true);return}const ps=await api('getPrograms');view.innerHTML='<h1>เลือกโปรแกรม</h1><div class="grid" id="programs"></div>';ps.forEach(p=>{const el=document.createElement('div');el.className='card';el.innerHTML='<h2>'+esc(p.name)+'</h2><p>'+num(p.total_sets)+' เซต</p>';el.append(button('เริ่มการฝึก',async()=>{state=await api('startWorkout',{program_id:p.program_id});renderWorkout(true)}));$('programs').append(el)})}
const LBKG=.45359237;
const roundLoad=v=>Math.round(v*1000000)/1000000;
function splitLoad(v,u){v=Math.max(0,Number(v)||0);if(u!=='lb')return {base:v,extra:0};const base=Math.floor((v+1e-7)/10)*10,raw=(v-base)*LBKG,q=Math.round(raw*4)/4;return Math.abs(raw-q)<.005?{base,extra:q}:{base:v,extra:0}}
function loadLabel(v,u){if(v==null||v==='')return '—';const p=splitLoad(v,u);return num(p.base)+' '+u+(p.extra?' + '+num(p.extra)+' kg':'')}
function loadAdvice(rows,targets,timed){if(timed||!rows.length)return null;const valid=rows.filter(x=>x.reps!==''&&x.reps!=null&&[1,2,3].includes(Number(x.effort)));if(valid.length!==rows.length)return null;const goals=valid.map(x=>Number(targets.find(t=>String(t.set_number)===String(x.set_number)&&t.side===x.side)?.target_reps||0));if(goals.some(x=>!x))return null;const full=valid.every((x,i)=>Number(x.reps)>=goals[i]);if(full&&valid.every(x=>Number(x.effort)===1))return {delta:.5,label:'ทดลองเพิ่มน้ำหนัก',reason:'ครบทุกเซตและรู้สึกง่าย'};if(valid.filter((x,i)=>Number(x.reps)<goals[i]&&Number(x.effort)===3).length>=2)return {delta:-.5,label:'พิจารณาลดน้ำหนัก',reason:'ไม่ครบเป้าหมายและหนักหลายเซต'};return {delta:0,label:'คงน้ำหนักเดิม',reason:'ประเมินจากจำนวนครั้งและความหนักล่าสุด'}}

function renderWorkout(reset){
 const sid=state.session.session_id,skipKey='sl_skip_'+sid;let skipped=[];try{skipped=JSON.parse(localStorage.getItem(skipKey)||'[]')}catch(e){};const original=state.next_set;const n=original&&!skipped.includes(original.program_exercise_id)?original:(state.sets||[]).find(x=>!x.completed&&!skipped.includes(x.program_exercise_id));
 const key='sl_draft_'+sid;
 let draft;try{draft=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
 const group=n?(state.sets||[]).filter(x=>x.program_exercise_id===n.program_exercise_id):[];
 const id=x=>String(x.set_number)+'_'+x.side;
 const timed=n?.tracking_type==='time',bw=n?.load_type==='bodyweight';
 if(n&&(!draft||draft.slot!==n.program_exercise_id)){
 const u=n.suggested?.unit||n.preferred_unit||'kg',w=Number(n.suggested?.weight||0);
 const prior=n.suggested?.previous_session_sets||[];const sideWeight=s=>{const p=prior.find(x=>x.side===s&&x.weight!==''&&x.weight!=null);return p?Number(p.weight)*(p.unit&&p.unit!==u?(u==='kg'?.45359237:1/.45359237):1):w};draft={slot:n.program_exercise_id,unit:u,weights:{both:w,left:sideWeight('left'),right:sideWeight('right')},rows:{}};
 for(const x of group)draft.rows[id(x)]={count:timed?(Number(x.target_seconds)||30):(Number(x.target_reps)||12),effort:null,override:null};
 }
 const persist=()=>{if(draft)localStorage.setItem(key,JSON.stringify(draft))};
 if(n){draft.parts=draft.parts||{};for(const side of Object.keys(draft.weights))if(!draft.parts[side])draft.parts[side]=splitLoad(draft.weights[side],draft.unit);persist();}
 view.innerHTML='<div class="card timer"><h2>'+esc(state.program?.name||'Workout')+'</h2><div class="workoutTimes"><div><small>เริ่มฝึก</small><strong>'+clock(state.session.started_at)+'</strong></div><div><small>เวลาปัจจุบัน</small><strong id="workoutClock"></strong></div><div><small>ระยะเวลาฝึก</small><strong id="elapsed"></strong></div></div><p>'+state.completed_sets+' / '+state.total_sets+' เซต</p><div class="bar"><span style="width:'+state.progress_pct+'%"></span></div></div>';
 if(n){
 const sides=[...new Set(group.map(x=>x.side))],sideLabel=s=>s==='left'?'LEFT · ซ้าย':s==='right'?'RIGHT · ขวา':'น้ำหนักร่วมทุกเซต';
 const previous=n.suggested?.previous_session_sets||[];
 view.insertAdjacentHTML('beforeend',card(n.exercise_name,'<div class="workoutMeta"><details class="priorSets"><summary>ดูการฝึกครั้งก่อน</summary><p>'+(previous.length?previous.map(x=>esc('SET '+x.set_number+' '+sideLabel(x.side)+' · '+loadLabel(x.weight,x.unit||draft.unit)+' × '+(timed?(x.duration_seconds??'—'):(x.reps??'—')))).join('<br>'):'ยังไม่มีข้อมูล')+'</p></details><label id="batchUnitLabel">หน่วย<select id="batchUnit"><option>kg</option><option>lb</option></select></label></div><div id="batchWeights"></div><div id="batchRows"></div><div id="batchSave"></div>'));
 $('batchRows').classList.toggle('pairedSets',sides.length>1);if(!n.suggested&&skipped.length&&!bw){$('batchWeights').insertAdjacentHTML('beforebegin','<p class="manualLoadNotice">ท่าหลังข้าม: ตรวจสอบน้ำหนักด้วยตนเอง หากไม่มีข้อมูลครั้งก่อน</p>');}
 $('batchUnitLabel').hidden=bw;$('batchUnit').value=draft.unit;$('batchUnit').onchange=()=>{const u=$('batchUnit').value,f=u==='kg'?.45359237:1/.45359237;for(const s of Object.keys(draft.weights))draft.weights[s]=roundLoad(draft.weights[s]*f);for(const r of Object.values(draft.rows))if(r.override!=null)r.override=roundLoad(r.override*f);draft.unit=u;draft.parts={};persist();renderWorkout(false)};
 const localButton=(label,fn,cls='muted')=>{const b=document.createElement('button');b.textContent=label;b.className=cls;b.onclick=()=>{try{fn()}catch(e){notice(e.message)}};return b};
 const redraw=()=>{persist();renderWorkout(false)};
 if(bw)$('batchWeights').textContent='BODYWEIGHT · ใช้น้ำหนักตัว';
 for(const side of (bw?[]:sides)){
 const p=draft.parts[side]||(draft.parts[side]=splitLoad(draft.weights[side],draft.unit));
 const sync=()=>{draft.weights[side]=roundLoad(p.base+p.extra*(draft.unit==='lb'?1/LBKG:1));redraw()};
 const el=document.createElement('div');el.className='compactWeight';
 el.innerHTML='<h3>'+esc(sideLabel(side))+'</h3><div class="loadPair"><div><small>น้ำหนักหลัก ('+esc(draft.unit)+')</small><input class="weightInput" type="number" min="0" step="any" value="'+esc(p.base)+'"><div class="weightGrid mainSteps"></div></div><div><small>แผ่นเสริม (kg)</small><strong class="extraValue">'+num(p.extra)+'</strong><div class="weightGrid extraSteps"></div></div></div><p class="loadTotal">น้ำหนักรวม '+num(draft.weights[side])+' '+esc(draft.unit)+'</p>';
 const inp=el.querySelector('input');inp.onchange=()=>{if(!inp.checkValidity()||inp.value==='')return;const v=Number(inp.value);if(draft.unit==='lb'&&v%10!==0){notice('น้ำหนักเครื่องต้องเป็นจำนวนเท่าของ 10 lb');inp.value=p.base;return}p.base=v;sync()};
 for(const sign of [-1,1])for(const step of (draft.unit==='lb'?[10]:[.25,.5,1,2.5]))el.querySelector('.mainSteps').append(localButton((sign<0?'−':'+')+step,()=>{p.base=Math.max(0,roundLoad(p.base+sign*step));sync()}));
 for(const step of [-.5,-.25,.25,.5])el.querySelector('.extraSteps').append(localButton((step>0?'+':'')+step,()=>{p.extra=Math.max(0,roundLoad(p.extra+step));if(draft.unit==='lb'&&p.extra>4.5){p.extra-=step;notice('เพิ่มน้ำหนักหลักแทนเมื่อแผ่นเสริมถึงขั้นถัดไป');return}sync()}));
 const prior=previous.filter(x=>x.side===side),advice=loadAdvice(prior,group,timed);
 if(advice){const box=document.createElement('div');box.className='loadAdvice';box.textContent=advice.label+' · '+advice.reason;if(advice.delta&&prior.every(x=>x.weight!==''&&x.weight!=null&&x.unit===prior[0].unit&&Number(x.weight)===Number(prior[0].weight))){const last=prior.find(x=>x.weight!==''&&x.weight!=null);const baseline=last?Number(last.weight)*(last.unit&&last.unit!==draft.unit?(draft.unit==='kg'?LBKG:1/LBKG):1):0;const total=Math.max(0,roundLoad(baseline+advice.delta*(draft.unit==='lb'?1/LBKG:1)));const candidate=splitLoad(total,draft.unit);if(draft.unit==='kg'||(candidate.base%10===0&&candidate.extra<=4.5)){box.append(localButton('ใช้ '+loadLabel(total,draft.unit),()=>{draft.parts[side]=candidate;draft.weights[side]=total;redraw()}))}}el.append(box)}
 $('batchWeights').append(el);
 }

 for(const x of group){const k=id(x),r=draft.rows[k]||(draft.rows[k]={count:timed?(Number(x.target_seconds)||30):(Number(x.target_reps)||12),effort:null,override:null});const el=document.createElement('div');el.className='setPanel '+(x.side==='left'?'leftSide':x.side==='right'?'rightSide':'');el.innerHTML='<h2>SET '+esc(x.set_number)+(x.side==='left'?' · LEFT (ซ้าย)':x.side==='right'?' · RIGHT (ขวา)':'')+'</h2>';
 if(x.completed){el.insertAdjacentHTML('beforeend','<p>✓ บันทึกแล้ว</p>');$('batchRows').append(el);continue}
 const count=document.createElement('div');count.className='countRow';count.append(localButton('−',()=>{r.count=Math.max(timed?1:0,r.count-(timed?5:1));redraw()}));const val=document.createElement('strong');val.textContent=r.count;count.append(val,localButton('+',()=>{r.count=Math.min(timed?(Number(x.target_seconds)||3600):(Number(x.target_reps)||12),r.count+(timed?5:1));redraw()}));el.append(count);el.insertAdjacentHTML('beforeend','<p class="countUnit">'+(timed?'วินาที':'ครั้ง')+'</p><details class="overrideWeight" '+(bw?'hidden':'')+'><summary>แก้น้ำหนักเฉพาะเซต</summary><label><input type="number" min="0" step="any" value="'+esc(r.override??'')+'" placeholder="'+esc(draft.weights[x.side]??0)+'"></label></details>');const override=el.querySelector('input');override.onchange=()=>{if(!override.checkValidity())return;r.override=override.value===''?null:Number(override.value);persist()};const effort=document.createElement('div');effort.className='row';['ง่าย','กลาง','หนัก'].forEach((l,i)=>effort.append(localButton((r.effort===i+1?'✓ ':'')+l,()=>{r.effort=i+1;redraw()},['green','amber','red'][i]+(r.effort===i+1?' selectedEffort':''))));el.append(effort);$('batchRows').append(el)}
 add('batchSave','บันทึกทั้งท่า และไปท่าถัดไป',async()=>{
 const pending=group.filter(x=>!x.completed);if(pending.some(x=>!draft.rows[id(x)]?.effort))throw Error('กรุณาเลือกระดับความหนักให้ครบทุกเซต');
 persist();for(let i=0;i<pending.length;i++){const x=pending[i],r=draft.rows[id(x)];$('loadingText').textContent='กำลังบันทึก '+(i+1)+' / '+pending.length+' เซต';try{const result=await api('saveWorkoutSet',{session_id:sid,program_exercise_id:x.program_exercise_id,set_number:x.set_number,side:x.side,weight:bw?'':(r.override??draft.weights[x.side]??0),unit:draft.unit,...(timed?{duration_seconds:r.count}:{reps:r.count}),effort:r.effort});state=result.workout}catch(e){try{state=await api('getWorkoutState',{session_id:sid});renderWorkout(false)}catch(ignore){}throw e}}
 localStorage.removeItem(key);renderWorkout(true)
 },'green');
 add('batchSave','ข้ามท่า',async()=>{if(!confirm('ข้ามท่านี้โดยไม่บันทึกเซตที่เหลือ?'))return;skipped.push(n.program_exercise_id);localStorage.setItem(skipKey,JSON.stringify(skipped));localStorage.removeItem(key);renderWorkout(true)},'muted skipButton');
 }
 if(skipped.length){view.insertAdjacentHTML('beforeend','<div class="skipSummary">ข้าม '+skipped.length+' ท่า · <span id="undoSkip"></span></div>');add('undoSkip','กลับไปท่าที่ข้าม',async()=>{if(n&&draft&&Object.values(draft.rows).some(r=>r.effort)&&!confirm('ละทิ้งข้อมูลที่ยังไม่ได้บันทึก?'))return;localStorage.removeItem(skipKey);localStorage.removeItem(key);renderWorkout(true)},'muted');}
 view.insertAdjacentHTML('beforeend','<div class="finishCompact" id="finish"></div>');if(Number(state.completed_sets)===0){add('finish','ยกเลิกการฝึก',async()=>{if(!confirm('ยกเลิกการฝึกครั้งนี้? ข้อมูลที่ยังไม่ได้บันทึกจะถูกละทิ้ง'))return;await api('cancelWorkout',{session_id:sid});localStorage.removeItem(key);localStorage.removeItem(skipKey);state=null;rest=0;await workout()},'muted')}else add('finish','จบการฝึก',async()=>{if(n&&draft&&Object.values(draft.rows).some(r=>r.effort)&&!confirm('ยังมีเซตที่อาจไม่ได้บันทึก ต้องการจบการฝึกหรือไม่?'))return;if(!confirm('ยืนยันจบการฝึก?'))return;const r=await api('finishWorkout',{session_id:sid,allow_incomplete:true});localStorage.removeItem(key);localStorage.removeItem(skipKey);state=null;rest=0;view.innerHTML=card('ฝึกเสร็จแล้ว','<div class="metric">'+duration(r.duration_seconds)+'</div><p>'+r.completed_sets+' เซต</p><div id="finishedAI"></div>');await finishedAI(sid)},'green');tick()
}
async function history(source='all'){view.innerHTML='<h1>ประวัติการฝึก</h1><div class="row" id="filters"></div><p id="historyCount">กำลังโหลดข้อมูล…</p><div id="hist"></div>';[['all','ทั้งหมด'],['coros','COROS (ประวัติเดิม)'],['strengthlog','StrengthLog']].forEach(([k,v])=>add('filters',v,()=>history(k),k===source?'':'muted'));let d;try{d=await api('getSeparatedHistory',{source});$('historyCount').textContent=num(d.total_count)+' ครั้ง · '+num(d.total_sets)+' เซต'}catch(e){if($('historyCount'))$('historyCount').textContent='โหลดประวัติไม่สำเร็จ: '+e.message;return}d.records.forEach(r=>{const el=document.createElement('article');el.className='card';el.innerHTML='<h3>'+esc(r.program_name)+'</h3><p>'+esc(r.training_date)+' · '+num(r.total_sets)+' เซต</p><p>'+esc(r.source_label)+'</p>';if(!r.read_only)el.append(button('รายละเอียด',async()=>{const s=await api('getWorkoutState',{session_id:r.session_id});view.innerHTML=card(r.program_name,table(s.sets.filter(x=>x.actual).map(x=>({...x.actual,name:x.exercise_name,weight:loadLabel(x.actual.weight,x.actual.unit)})),[['name','ท่า'],['weight','น้ำหนัก'],['reps','ครั้ง'],['effort','หนัก']]))}));$('hist').append(el)})}
let progressDays=90;
async function progress(){
 const [lib,programs,d]=await Promise.all([api('getExerciseLibrary'),api('getPrograms'),api('getDashboard',{days:progressDays})]);
 const details=await Promise.all(programs.map(p=>api('getProgramDetail',{program_id:p.program_id})));
 const stats=new Map((d.exercises||[]).map(e=>[e.exercise_id,e]));
 const results=new Map(), active=lib.filter(e=>stats.has(e.exercise_id));
 for(let i=0;i<active.length;i+=4){await Promise.all(active.slice(i,i+4).map(async e=>{try{results.set(e.exercise_id,await api('getExerciseProgress',{exercise_id:e.exercise_id,period:{days:progressDays}}))}catch(err){results.set(e.exercise_id,{error:err.message})}}));$('loadingText').textContent='กำลังสรุปพัฒนาการ '+Math.min(i+4,active.length)+' / '+active.length+' ท่า'}
 const fmt=v=>v==null||v===''?'—':num(v);
 const row=e=>{const id=e.exercise_id,s=stats.get(id),r=results.get(id),pts=r?.points||[],first=pts[0],last=pts[pts.length-1],timed=e.tracking_type==='time',key=timed?'duration_seconds':e.load_type==='bodyweight'?'reps':'max_weight_kg',unit=timed?' วินาที':e.load_type==='bodyweight'?' ครั้ง':' kg',a=first?.[key],b=last?.[key],diff=a!=null&&b!=null?Number(b)-Number(a):null;return '<tr><td><button class="linklike" data-exercise="'+esc(id)+'">'+esc(e.name)+'</button></td><td>'+esc(r?.error?'โหลดไม่สำเร็จ':fmt(a)+(a!=null?unit:''))+'</td><td>'+esc(fmt(b)+(b!=null?unit:''))+'</td><td>'+esc(diff==null?'—':(diff>0?'+':'')+fmt(diff)+unit)+'</td><td>'+esc(s?.sessions??0)+'</td></tr>'};
 const byId=new Map(lib.map(e=>[e.exercise_id,e])),seen=new Set();
 const group=(name,items)=>card(name,'<div class="scroll"><table><thead><tr><th>ท่าฝึก</th><th>ครั้งแรก</th><th>ล่าสุด</th><th>ผลต่าง</th><th>ฝึก (ครั้ง)</th></tr></thead><tbody>'+items.map(row).join('')+'</tbody></table></div>');
 let groups=details.map(p=>group(p.program.name,(p.exercises||[]).map(e=>{seen.add(e.exercise_id);return byId.get(e.exercise_id)||e}))).join('');
 const other=lib.filter(e=>!seen.has(e.exercise_id));if(other.length)groups+=group('ท่าอื่น ๆ',other);
 view.innerHTML='<h1>พัฒนาการ</h1><div class="row" id="progressPeriod"></div><p>สรุปทุกท่าในช่วงที่เลือก · น้ำหนักสูงสุดต่อครั้งฝึก / จำนวนครั้งรวมสำหรับท่าน้ำหนักตัว / เวลารวมสำหรับท่าจับเวลา</p><p>ข้อมูล COROS เดิมไม่มีรายละเอียดรายท่า จึงไม่นำมาคำนวณ</p>'+groups+'<div id="progressDetail"></div>';
 [3,7,14,30,90].forEach(n=>add('progressPeriod',n+' วัน',async()=>{progressDays=n;await progress()},n===progressDays?'':'muted'));
 view.querySelectorAll('[data-exercise]').forEach(b=>b.onclick=()=>run(async()=>{const id=b.dataset.exercise,r=results.get(id);if(r?.error)throw Error(r.error);$('progressDetail').innerHTML=card(byId.get(id)?.name||id,r?.points?.length?table(r.points,[['date','วันที่'],['max_weight_kg','kg สูงสุด'],['reps','ครั้ง'],['duration_seconds','วินาที'],['volume_kg','Volume']]):'<p>ยังไม่มีข้อมูลในช่วงนี้</p>');$('progressDetail').scrollIntoView({behavior:'smooth'})}));
}
const bodyFields=[['weight_kg','น้ำหนัก (kg)'],['body_fat_pct','ไขมัน (%)'],['fat_mass_kg','มวลไขมัน (kg)'],['skeletal_muscle_kg','มวลกล้ามเนื้อโครงร่าง (kg)'],['visceral_fat_level','ระดับไขมันช่องท้อง'],['lean_arm_left_kg','แขนซ้าย (kg)'],['lean_arm_right_kg','แขนขวา (kg)'],['lean_trunk_kg','ลำตัว (kg)'],['lean_leg_left_kg','ขาซ้าย (kg)'],['lean_leg_right_kg','ขาขวา (kg)']];
async function bodyPage(){
 const d=await api('getBodyProgress',{days:90});
 view.innerHTML='<h1>InBody และข้อมูลร่างกาย</h1>'+card('บันทึกผล InBody','<label>วันที่ตรวจ<input id="bodyDate" type="date"></label><div class="grid">'+bodyFields.map(([k,l])=>'<label>'+esc(l)+'<input id="body_'+k+'" type="number" min="0" step="any" '+(k==='body_fat_pct'?'max="100"':'')+'></label>').join('')+'</div><label>หมายเหตุ<textarea id="bodyNotes"></textarea></label><div class="row" id="bodyActions"></div>')+card('อ่านผลจากภาพด้วย AI','<input id="bodyImage" type="file" accept="image/jpeg,image/png,image/webp" multiple><p><label><input id="bodyConsent" type="checkbox" style="width:auto"> ยินยอมส่งภาพผลตรวจไปยัง OpenAI API</label></p><div id="bodyImport"></div><p id="bodyWarning"></p>')+card('ผลล่าสุดและผลต่าง 90 วัน',table(bodyFields.map(([k,l])=>({name:l,latest:d.composition_changes?.[k]?.latest??'—',change:d.composition_changes?.[k]?.difference??'—'})),[['name','รายการ'],['latest','ล่าสุด'],['change','ผลต่าง']]))+card('ประวัติ InBody',table(d.composition||[],[['measured_at','วันที่'],['weight_kg','น้ำหนัก'],['body_fat_pct','ไขมัน %'],['skeletal_muscle_kg','กล้ามเนื้อ kg']]));
 $('bodyDate').value=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 add('bodyActions','บันทึกผล InBody',async()=>{const data={measured_at:$('bodyDate').value,notes:$('bodyNotes').value};if(!data.measured_at)throw Error('กรุณาระบุวันที่');for(const [k] of bodyFields){const el=$('body_'+k);if(!el.checkValidity())throw Error('กรุณาตรวจสอบค่าที่กรอก');if(el.value!=='')data[k]=Number(el.value)}if(!bodyFields.some(([k])=>data[k]!=null))throw Error('กรุณากรอกข้อมูลอย่างน้อยหนึ่งรายการ');await api('saveBodyComposition',data);await bodyPage();alert('บันทึกผล InBody แล้ว')});
 add('bodyImport','อ่านภาพและตรวจสอบก่อนบันทึก',async()=>{if(!$('bodyConsent').checked)throw Error('กรุณายืนยันการส่งภาพ');const files=Array.from($('bodyImage').files);if(!files.length||files.length>8)throw Error('เลือกภาพ 1–8 ภาพ');if(files.some(f=>f.size>5*1024*1024)||files.reduce((s,f)=>s+f.size,0)>17*1024*1024)throw Error('ภาพมีขนาดใหญ่เกินไป');$('loadingText').textContent='AI กำลังอ่านผล InBody…';const images=await Promise.all(files.map(f=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({mime_type:f.type,base64:String(reader.result).split(',')[1]});reader.onerror=reject;reader.readAsDataURL(f)})));const r=await api('importInBodyAI',{images});if(!r.record)throw Error('ไม่พบข้อมูลผลตรวจ');for(const [k] of bodyFields)$('body_'+k).value=r.record[k]??'';if(r.record.measured_at)$('bodyDate').value=String(r.record.measured_at).slice(0,10);$('bodyNotes').value=r.record.notes||'';$('bodyWarning').textContent='ตรวจสอบข้อมูลด้านบนก่อนกดบันทึก · '+(r.warnings||[]).join(' · ');$('bodyDate').scrollIntoView({behavior:'smooth'})});
}
const coachKey='sl_coach_reports_v1';
function coachMarkup(raw){
 const inline=v=>esc(v).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_\n]+)__/g,'<strong>$1</strong>');
 const lines=String(raw).replace(/\r/g,'').split('\n');let out='',list='';
 const close=()=>{if(list){out+='</'+list+'>';list=''}};
 const cells=l=>l.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
 for(let i=0;i<lines.length;i++){const l=lines[i].trim();if(!l){close();continue}
 if(l.includes('|')&&/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i+1]||'')){close();const h=cells(l);i++;out+='<div class="scroll"><table><thead><tr>'+h.map(x=>'<th>'+inline(x)+'</th>').join('')+'</tr></thead><tbody>';while(i+1<lines.length&&lines[i+1].includes('|')&&cells(lines[i+1]).length===h.length){out+='<tr>'+cells(lines[++i]).map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>'}out+='</tbody></table></div>';continue}
 const h=l.match(/^#{1,6}\s+(.+)$/)||l.match(/^\*\*([^*]+)\*\*\s*:?\s*$/);if(h){close();out+='<h3>'+inline(h[1])+'</h3>';continue}
 const m=l.match(/^([-*+•]|\d+[.)])\s+(.+)$/);if(m){const t=/^\d/.test(m[1])?'ol':'ul';if(list!==t){close();list=t;out+='<'+t+'>'}out+='<li>'+inline(m[2])+'</li>';continue}
 close();out+=/^[-*_]{3,}$/.test(l)?'<hr>':'<p>'+inline(l)+'</p>';
 }close();return out;
}
function coachReports(){const v=JSON.parse(localStorage.getItem(coachKey)||'[]');if(!Array.isArray(v))throw Error('ประวัติ AI ไม่ถูกต้อง');return v}
function coachDate(t){return new Date(t).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'})}
const aiAutoKey='sl_ai_auto_v2',aiPendingKey='sl_ai_pending_v2';
const thaiDay=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'});
const aiDayOffset=n=>new Date(Date.now()-n*86400000).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'});
function pendingAI(){try{return JSON.parse(localStorage.getItem(aiPendingKey)||'[]')}catch{return []}}
function storePendingAI(r){localStorage.setItem(aiPendingKey,JSON.stringify([r,...pendingAI().filter(x=>x.report_id!==r.report_id)]))}
const watchConfigKey='sl_watch_config_v1';
function watchConfig(){try{return JSON.parse(localStorage.getItem(watchConfigKey)||'{}')}catch{return {}}}
async function watchPush(message, test=false){
 const c=watchConfig();const topic=c.topic||'sl-watch-8f3c92b7e641ad05c829f74b';
 if(!/^[A-Za-z0-9_-]{1,64}$/.test(topic))throw Error('ชื่อ Topic ไม่ถูกต้อง');
 const privateMode=Boolean(c.token&&c.privateTopic);
 const body=test?'ทดสอบการแจ้งเตือน StrengthLog':privateMode?message:'รายงาน AI พร้อมอ่านใน StrengthLog';
 if(!body)throw Error('ไม่มีข้อความสรุป');
 const headers={'Content-Type':'text/plain;charset=UTF-8'};
 if(privateMode){headers.Authorization='Bearer '+c.token;headers.Title='StrengthLog';}
 const response=await fetch('https://ntfy.sh/'+encodeURIComponent(topic),{method:'POST',headers,body,cache:'no-store'});
 if(!response.ok)throw Error('ntfy HTTP '+response.status);
}
async function notifyWorkout(r){
 if(!watchConfig().enabled)return '';
 const key='sl_watch_sent_'+r.report_id;if(localStorage.getItem(key))return 'แจ้งเตือนแล้ว';
 await watchPush(r.short_report||'');localStorage.setItem(key,'yes');return 'ส่งแจ้งเตือนแล้ว';
}
async function persistAI(r){storePendingAI(r);await api('saveAIReport',r);localStorage.setItem(aiPendingKey,JSON.stringify(pendingAI().filter(x=>x.report_id!==r.report_id)));return r}
async function createAIReport(q,from,to,sid=''){
 const id=sid?'workout-'+sid:crypto.randomUUID();
 const saved=await api('getAIReports',{limit:200});
 const old=saved.find(x=>x.report_id===id);if(old)return old;
 const pending=pendingAI().find(x=>x.report_id===id);if(pending)return persistAI(pending);
 const days=Math.max(1,Math.round((Date.parse(to)-Date.parse(from))/86400000)+1);
 const question=q+'\nช่วงวันที่ '+from+' ถึง '+to+(sid?' เน้น session_id '+sid:'')+'\nใช้เฉพาะข้อมูลที่มีจริงในช่วงที่ขอ หากไม่สามารถระบุช่วงหรือเซสชันได้ให้แจ้งตรงๆ ไม่เดา เปรียบเทียบย้อนหลังเมื่อมีข้อมูลจริง จัด Markdown ภาษาไทย หัวข้อ ## ภาพรวมการฝึก, สิ่งที่ทำได้ดี, สิ่งที่ควรปรับปรุง, เพิ่มน้ำหนัก, คงน้ำหนัก, ลดน้ำหนัก, คำแนะนำครั้งถัดไป ระบุชื่อท่า น้ำหนัก หน่วย จำนวนครั้ง เหตุผล และความล้าที่สังเกตได้ ไม่วินิจฉัยสุขภาพ ปิดท้ายด้วยหัวข้อ ## สรุปสำหรับนาฬิกา ตามด้วยข้อความไทยธรรมดา 3 บรรทัดสั้น ไม่ใช้รหัสหรืออีโมจิ';
 const d=await api('askAICoach',{question,days,period:{days,start_date:from,end_date:to},session_id:sid});
 const answer=d.answer||d.analysis;if(typeof answer!=='string'||!answer.trim())throw Error('ไม่ได้รับรายงาน AI');
 const marker=answer.match(/(?:^|\n)#{1,6}\s*สรุปสำหรับนาฬิกา[^\n]*\n([\s\S]*)/);
 const short=marker?marker[1].trim().split('\n').map(x=>x.trim()).filter(Boolean).slice(0,3).join('\n'):'';
 return persistAI({report_id:id,session_id:sid,report_type:sid?'workout':'manual',date_from:from,date_to:to,question:q,full_report:answer,short_report:short,created_at:new Date().toISOString()});
}
async function finishedAI(sid){
 const host=$('finishedAI');if(!host)return;
 const analyze=async()=>{host.textContent='กำลังวิเคราะห์ AI…';try{const r=await createAIReport('วิเคราะห์การฝึกครั้งที่เพิ่งจบ',thaiDay(),thaiDay(),sid);host.textContent='บันทึกรายงาน AI แล้ว';host.append(button('เปิดรายงาน',()=>show('coach')));try{const status=await notifyWorkout(r);if(status)host.append(document.createTextNode(' · '+status))}catch(e){host.append(document.createTextNode(' · แจ้งเตือนไม่สำเร็จ: '+e.message));host.append(button('ลองส่งแจ้งเตือนอีกครั้ง',async()=>{try{await notifyWorkout(r);host.append(document.createTextNode(' · ส่งแจ้งเตือนแล้ว'))}catch(err){alert(err.message)}},'muted'))}}catch(e){host.textContent='บันทึกการฝึกสำเร็จ แต่ AI ไม่สำเร็จ: '+e.message;host.append(button('ลองอีกครั้ง',analyze,'muted'))}};
 if(localStorage.getItem(aiAutoKey)==='yes')await analyze();else host.append(button('วิเคราะห์การฝึกครั้งนี้',async()=>{if(confirm('ยินยอมส่งข้อมูลการฝึกไปยัง OpenAI API?'))await analyze()}));
}
async function coach(){
 view.innerHTML='<h1>AI Coach</h1>'+card('วิเคราะห์การฝึก','<p id="aiQuota"></p><p><label><input type="checkbox" style="width:auto" id="autoAI"> วิเคราะห์อัตโนมัติเมื่อจบการฝึก (ยินยอมส่งข้อมูลไป OpenAI API)</label></p><label>ช่วงเวลา <select id="aiDays"><option value="1">วันนี้</option><option value="5">5 วัน</option><option value="7" selected>7 วัน</option><option value="14">14 วัน</option><option value="30">30 วัน</option><option value="custom">กำหนดเอง</option></select></label><div id="aiDates" hidden><label>จาก <input type="date" id="aiFrom"></label><label>ถึง <input type="date" id="aiTo"></label></div><textarea id="question" maxlength="2200" placeholder="คำถามเพิ่มเติม (ไม่บังคับ)"></textarea><p><label><input type="checkbox" style="width:auto" id="consent"> ยินยอมส่งข้อมูลการฝึกไปยัง OpenAI API</label></p><div class="row" id="aiButtons"></div>')+card('รายงาน AI Coach','<p id="reportDate" class="coachMeta"></p><div id="answer" class="coachReport">เลือกรายงานเพื่อเปิดดู</div><div id="reportActions" class="row"></div>')+card('ประวัติรายงาน','<label>กรองวันที่ <input type="date" id="reportFilter"></label><div id="reportHistory"></div>');
 const wc=watchConfig();const panel=document.createElement('div');panel.innerHTML='<h3>แจ้งเตือนนาฬิกา ntfy</h3><label><input type="checkbox" id="watchEnabled" style="width:auto"> ส่งทันทีหลังจบการฝึก</label><label>Topic <input id="watchTopic" autocomplete="off"></label><p>ช่องสาธารณะส่งเพียงข้อความว่ารายงานพร้อมอ่าน ไม่ส่งข้อมูลการฝึก</p><label>Access token สำหรับช่องส่วนตัว (ถ้ามี) <input type="password" id="watchToken" autocomplete="off"></label><label><input type="checkbox" id="watchPrivate" style="width:auto"> ยืนยันว่า Topic จำกัดสิทธิ์อ่านและเขียนแล้ว</label><div id="watchButtons" class="row"></div><p id="watchStatus"></p>'; $('aiButtons').after(panel);
 $('watchEnabled').checked=wc.enabled!==false;$('watchTopic').value=wc.topic||'sl-watch-8f3c92b7e641ad05c829f74b';$('watchToken').value=wc.token||'';$('watchPrivate').checked=!!wc.privateTopic;
 const saveWatch=()=>{const c={enabled:$('watchEnabled').checked,topic:$('watchTopic').value.trim(),token:$('watchToken').value.trim(),privateTopic:$('watchPrivate').checked};if(!/^[A-Za-z0-9_-]{1,64}$/.test(c.topic))throw Error('ชื่อ Topic ไม่ถูกต้อง');if(c.privateTopic&&!c.token)throw Error('กรุณาระบุ Access token');localStorage.setItem(watchConfigKey,JSON.stringify(c));$('watchStatus').textContent='บันทึกการตั้งค่าแล้ว';};
 add('watchButtons','บันทึกการแจ้งเตือน',saveWatch,'muted');add('watchButtons','ทดสอบส่งทันที',async()=>{try{saveWatch();$('watchStatus').textContent='กำลังส่งข้อความทดสอบ…';await watchPush('',true);$('watchStatus').textContent='เซิร์ฟเวอร์รับข้อความทดสอบแล้ว'}catch(e){$('watchStatus').textContent='ส่งไม่สำเร็จ: '+e.message}},'muted');
 $('autoAI').checked=localStorage.getItem(aiAutoKey)==='yes';$('autoAI').onchange=()=>localStorage.setItem(aiAutoKey,$('autoAI').checked?'yes':'no');
 $('aiFrom').value=aiDayOffset(6);$('aiTo').value=thaiDay();$('aiDays').onchange=()=>{$('aiDates').hidden=$('aiDays').value!=='custom'};
 const display=r=>{$('reportDate').textContent=(r.date_from||'')+' – '+(r.date_to||'')+' · '+r.question;$('answer').innerHTML=coachMarkup(r.full_report);$('reportActions').replaceChildren();add('reportActions','ส่งออก TXT',()=>{const url=URL.createObjectURL(new Blob([r.full_report],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='StrengthLog-AI.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},'muted')};
 let rows=[];const render=()=>{const h=$('reportHistory');h.replaceChildren();const f=$('reportFilter').value;for(const r of rows.filter(r=>!f||(r.date_from<=f&&r.date_to>=f))){const el=document.createElement('div');el.className='coachHistoryItem';const p=document.createElement('p');p.textContent=r.date_from+' – '+r.date_to+' · '+r.question;el.append(p,button('เปิดดู',()=>display(r),'muted'));h.append(el)}if(!h.children.length)h.textContent='ยังไม่มีรายงานในช่วงนี้'};
 const refresh=async()=>{try{rows=await api('getAIReports',{limit:200});render()}catch(e){$('reportHistory').textContent='โหลดรายงานไม่ได้: '+e.message}};
 $('reportFilter').onchange=render;
 add('aiButtons','วิเคราะห์และบันทึก',async()=>{if(!$('consent').checked)throw Error('กรุณายืนยันการส่งข้อมูล');const v=$('aiDays').value;const from=v==='custom'?$('aiFrom').value:aiDayOffset(Number(v)-1),to=v==='custom'?$('aiTo').value:thaiDay();if(!from||!to||from>to||to>thaiDay())throw Error('ช่วงวันที่ไม่ถูกต้อง');const r=await createAIReport($('question').value.trim()||'วิเคราะห์การฝึก',from,to);display(r);await refresh()});
 add('aiButtons','บันทึกรายงานที่ค้าง',async()=>{for(const r of pendingAI())await persistAI(r);await refresh()},'muted');
 try{for(const r of coachReports()){const el=document.createElement('p');el.textContent='รายงานเดิมในเครื่อง: '+coachDate(r.date);el.append(button('เปิดดู',()=>display({question:r.question,full_report:r.answer}),'muted'));$('reportActions').append(el)}}catch{}
 await refresh();try{const q=await api('getAIStatus');$('aiQuota').textContent='เหลือ '+q.remaining_today+' ครั้งวันนี้'}catch{$('aiQuota').textContent='ตรวจสอบจำนวนครั้งไม่ได้'}
}
async function admin(){const d=await api('getAdminOverview');view.innerHTML='<h1>จัดการระบบ</h1>'+card('สถานะระบบ',table(Object.entries(d).map(([k,v])=>({k,v})),[['k','รายการ'],['v','ค่า']]))+card('ลบประวัติ StrengthLog','<p>ไม่กระทบ COROS โปรแกรม หรือข้อมูลร่างกาย</p><label>วันที่ฝึก <input type="date" id="deleteDate"></label><div class="row" id="deleteButtons"></div><div id="deleteConfirm"></div>')+card('บัญชี','<div id="logout"></div>');add('logout','ออกจากระบบ',logout,'muted');const del=async(scope)=>{const date=$('deleteDate').value;if(scope==='day'&&!date)throw Error('กรุณาเลือกวันที่');const p=await api('previewHistoryDeletion',{scope,date});if(!p.sessions){alert('ไม่มีข้อมูลที่จะลบ');return}const msg='ยืนยันลบ '+p.sessions+' ครั้ง / '+p.sets+' เซต '+(scope==='day'?date:'ทั้งหมด')+'? ไม่สามารถย้อนกลับได้';const execute=async(password)=>{const result=await api('deleteTrainingHistory',{scope,date,confirmed:true,expected_sessions:p.sessions,expected_sets:p.sets,password});alert('ลบแล้ว '+result.deleted_sessions+' ครั้ง');await admin()};if(scope==='day'){if(confirm(msg))await execute('');return}const panel=$('deleteConfirm');panel.replaceChildren();const label=document.createElement('p');label.textContent=msg;panel.append(label);const input=document.createElement('input');input.type='password';input.placeholder='Admin Password';input.autocomplete='current-password';panel.append(input);panel.append(button('ยืนยันลบทั้งหมด',async()=>{const pw=input.value;input.value='';if(!pw)throw Error('กรุณากรอกรหัสผ่าน');await execute(pw)},'red'),button('ยกเลิก',()=>panel.replaceChildren(),'muted'));input.focus()};add('deleteButtons','ลบรายวัน',()=>del('day'),'red');add('deleteButtons','ลบทั้งหมด',()=>del('all'),'red')}
function tick(){$('clock').textContent=clock(Date.now());if($('workoutClock'))$('workoutClock').textContent=clock(Date.now());if($('elapsed')&&state)$('elapsed').textContent=duration(Math.max(0,Math.floor((Date.now()-new Date(state.session.started_at))/1000)));if($('rest'))$('rest').textContent=duration(Math.max(0,Math.ceil((rest-Date.now())/1000))).slice(3)}
setInterval(tick,1000);tick();if(token)run(async()=>{await api('verifySession');await show('dashboard')});else login();

async function checkBackendVersion(){const el=$('backendVersion');if(!el)return;try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'ping'}),redirect:'follow'});const d=await r.json();if(!d.success||!d.version)throw Error('version unavailable');el.textContent='Backend V'+d.version+(d.version==='1.0.9'?'':' · ต้องการ API V1.0.9');}catch(e){el.textContent='Backend: ตรวจสอบไม่ได้';}}
checkBackendVersion();


window.drawHeat=function(host,rows,onSelect){
 const regions=[
 ['chest','อก','M211 267 Q258 242 325 269 L325 351 Q270 378 218 347Z','M333 269 Q400 242 450 267 L442 347 Q390 378 333 351Z'],
 ['lateraldelt','ไหล่ข้าง','M145 280 Q154 251 175 251 L170 323 L145 337Z','M485 251 Q506 251 515 280 L515 337 L490 323Z'],
 ['frontdelt','ไหล่หน้า','M151 300 Q156 250 212 251 Q232 280 206 330 L177 354Z','M447 251 Q503 250 509 300 L483 354 Q438 329 447 251Z'],
 ['biceps','หน้าแขน','M145 354 Q175 320 205 342 Q216 380 176 444 Q146 462 137 427Z','M455 342 Q485 320 515 354 L523 427 Q514 462 484 444 Q444 380 455 342Z'],
 ['forearms','ปลายแขน','M132 438 Q157 454 175 450 Q162 530 130 607 L103 606 Q97 523 132 438Z','M485 450 Q503 454 528 438 Q563 523 557 606 L530 607 Q498 530 485 450Z'],
 ['abs','หน้าท้อง','M282 365 Q330 347 378 365 L375 493 Q330 526 285 493Z'],
 ['obliques','เอวด้านข้าง','M220 355 Q249 367 278 391 L280 506 L239 528 Q245 470 220 410Z','M440 355 Q411 367 382 391 L380 506 L421 528 Q415 470 440 410Z'],
 ['quadriceps','ต้นขาหน้า','M185 757 L300 762 Q286 815 259 850 Q229 869 205 832Z','M360 762 L475 757 L455 832 Q431 869 401 850 Q374 815 360 762Z'],
 ['calves','น่อง','M178 905 Q222 878 251 916 Q252 984 219 1108 L183 1118 Q166 1012 178 905Z','M409 916 Q438 878 482 905 Q494 1012 477 1118 L441 1108 Q408 984 409 916Z','M724 907 Q767 874 798 915 Q798 987 765 1108 L730 1120 Q710 1012 724 907Z','M936 915 Q967 874 1010 907 Q1024 1012 1004 1120 L969 1108 Q936 987 936 915Z'],
 ['traps','บ่า','M809 185 L866 207 L925 185 Q940 225 983 247 L912 280 L868 358 L822 280 L751 247 Q794 225 809 185Z'],
 ['reardelt','ไหล่หลัง','M693 299 Q697 252 754 251 Q788 263 783 303 L742 346 Q711 337 693 299Z','M951 303 Q946 263 980 251 Q1037 252 1041 299 Q1023 337 992 346Z'],
 ['triceps','หลังแขน','M685 345 Q713 321 740 348 Q750 390 714 451 Q683 469 674 428Z','M994 348 Q1021 321 1049 345 L1060 428 Q1051 469 1020 451 Q984 390 994 348Z'],
 ['upperback','หลังส่วนบน','M778 305 Q813 286 858 353 L853 413 Q807 395 768 354Z','M876 353 Q921 286 956 305 L966 354 Q927 395 881 413Z'],
 ['lats','ปีกหลัง','M757 357 Q805 403 850 416 L846 486 Q789 462 766 430Z','M884 416 Q929 403 977 357 L968 430 Q945 462 888 486Z'],
 ['lowerback','หลังล่าง','M852 417 L868 365 L884 417 L908 510 L868 525 L828 510Z'],
 ['glutes','ก้น','M768 535 Q814 522 865 548 L865 646 Q805 668 745 620Z','M869 548 Q920 522 966 535 L989 620 Q929 668 869 646Z'],
 ['hamstrings','ต้นขาหลัง','M729 758 L840 763 Q827 818 794 868 Q754 867 740 825Z','M894 763 L1005 758 L994 825 Q980 867 940 868 Q907 818 894 763Z']
 ];
 const aliases={lateraldelt:['lateraldelt','lateraldelts','lateraldeltoid','sidedelt','sidedelts'],chest:['chest','pectorals','pecs','upperchest'],frontdelt:['frontdelt','frontdelts','anteriordeltoid','frontdeltoid'],biceps:['biceps','brachialis'],forearms:['forearms','forearm','brachioradialis'],abs:['abs','abdominals','core'],obliques:['obliques','oblique'],quadriceps:['quadriceps','quads'],calves:['calves','calf'],traps:['traps','trapezius'],reardelt:['reardelt','reardelts','posteriordeltoid','reardeltoid'],triceps:['triceps'],upperback:['upperback','middleback','midback','rhomboids'],lats:['lats','latissimusdorsi'],lowerback:['lowerback','erectors'],glutes:['glutes','gluteus','lateralglutes'],hamstrings:['hamstrings']};
 const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const score=r=>Number(r.heat_score??(Number(r.primary_sets||0)+.5*Number(r.secondary_sets||0)))||0;
 const max=100;
 const color=v=>{const stops=[[0,[156,163,175]],[5,[156,163,175]],[15,[147,197,253]],[30,[59,130,246]],[50,[234,179,8]],[75,[249,115,22]],[100,[239,68,68]]];v=Math.min(100,Math.max(0,v));for(let i=1;i<stops.length;i++){const [a,x]=stops[i-1],[b,y]=stops[i];if(v<=b)return 'rgb('+x.map((n,j)=>Math.round(n+(y[j]-n)*(v-a)/(b-a))).join(',')+')'}return '#ef4444'};
 host.innerHTML='<svg viewBox="0 0 1200 1250" role="img" aria-label="Muscle heatmap"><image href="muscle-avatar.png" width="1200" height="1250" preserveAspectRatio="none"/><g id="heatRegions"></g></svg><div class="heatLegend">'+(rows.some(r=>r.accumulated)?'เทา → แดง · จำนวนเซตสะสม ไม่ลดค่าตามเวลา':'เทา → ฟ้า → เหลือง → ส้ม → แดง · ภาระการฝึกตามเวลา ไม่ใช่การวัดการฟื้นตัว')+'</div><div class="heatDetail" aria-live="polite">แตะบริเวณกล้ามเนื้อเพื่อดูรายละเอียด</div>';
 if(window.heatTimer)clearInterval(window.heatTimer);window.heatTimer=setInterval(()=>{if(!host.isConnected){clearInterval(window.heatTimer);return}host.querySelectorAll('path').forEach(p=>p.refreshHeat?.())},60000);
 const g=host.querySelector('#heatRegions'),detail=host.querySelector('.heatDetail');
 for(const [key,label,...paths] of regions){
 const matches=rows.filter(r=>aliases[key].includes(norm(r.muscle)));const live=()=>Math.max(0,...matches.map(r=>Array.isArray(r.events)?100/(r.reference_sets||6)*r.events.reduce((sum,e)=>{const h=(Date.now()-Date.parse(e.at))/3600000;return sum+(h>=0&&h<168?Number(e.factor)*Math.pow(.5,h/24):0)},0):score(r)));const v=live();
 for(const d of paths){const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('fill',color(v));p.setAttribute('fill-opacity',v?'.85':'.42');p.setAttribute('stroke','transparent');p.setAttribute('tabindex','0');p.setAttribute('role','button');p.setAttribute('aria-label',label);const click=()=>{detail.textContent=label+' · '+(matches.map(r=>{if(r.accumulated)return r.muscle+' · '+r.primary_sets+' เซตหลัก · '+r.secondary_sets+' เซตรอง';if(!r.last_trained_at)return r.muscle+': ไม่มีประวัติ';const h=Math.max(0,Math.floor((Date.now()-Date.parse(r.last_trained_at))/3600000));return r.muscle+' · '+new Date(r.last_trained_at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})+' · '+Math.floor(h/24)+' วัน '+h%24+' ชม. · '+r.last_primary_sets+' เซตหลักล่าสุด'}).join(' | ')||'ไม่มีข้อมูลจับคู่')};p.refreshHeat=()=>{const n=live();p.setAttribute('fill',color(n));p.setAttribute('fill-opacity',n>5?'.85':'.42')};p.onclick=click;p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}};g.append(p)}
 }
};

function renderHeatModes(h){
 const host=$('heat'),controls=$('muscles');controls.innerHTML='';
 const panel=document.createElement('div');panel.style.cssText='display:grid;gap:10px;margin:0 0 14px';
 const bar=document.createElement('div');bar.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:8px';
 const periods=document.createElement('div');periods.style.cssText='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:10px 0;border-top:1px solid #e2e8f0';
 const label=document.createElement('small');label.textContent='ช่วงเวลาสะสมย้อนหลัง';label.style.display='block';
 const periodPanel=document.createElement('div');periodPanel.append(label,periods);
 panel.append(bar,periodPanel);host.before(panel);
 let mode='current',n=7;const modes=[],ranges=[];
 function paint(){periodPanel.hidden=mode==='current';modes.forEach(([k,b])=>{b.className=k===mode?'':'muted';b.setAttribute('aria-pressed',String(k===mode))});ranges.forEach(([k,b])=>{b.className=k===n?'':'muted';b.setAttribute('aria-pressed',String(k===n))});if(mode==='current'){window.drawHeat(host,h.muscles.map(r=>({...r,reference_sets:h.reference_sets||12})),()=>{});return}const rows=h.accumulated?.[n];if(!rows){if(window.heatTimer)clearInterval(window.heatTimer);host.textContent='กรุณาอัปเดต Heatmap.gs เพื่อใช้โหมดสะสม';return}window.drawHeat(host,rows.map(r=>({...r,accumulated:true})),()=>{})}
 for(const [key,title] of [['current','สถานะปัจจุบัน'],['total','ปริมาณสะสม']]){const b=document.createElement('button');b.textContent=title;b.style.cssText='min-width:0;padding:10px 4px;font-size:14px';b.onclick=()=>{mode=key;paint()};bar.append(b);modes.push([key,b])}
 for(const k of [7,14,30,90]){const b=document.createElement('button');b.textContent=k+' วัน';b.style.cssText='min-width:0;padding:9px 3px;font-size:13px';b.onclick=()=>{n=k;paint()};periods.append(b);ranges.push([k,b])}paint()
}
