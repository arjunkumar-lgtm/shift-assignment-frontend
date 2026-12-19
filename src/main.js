import './style.css';
import { icon } from './icons.js';

const root = document.querySelector('#app');
const live = import.meta.env.VITE_DATA_MODE === 'live';
const today = new Date();
const monday = d => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - (x.getDay()+6)%7); return x; };
const plusDays = (d,n) => {const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const dayKey = d => {const x=new Date(d);return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-');};
const at = (d,h,m=0) => {const x=new Date(d);x.setHours(h,m,0,0);return x.toISOString();};
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateFmt = (d,opts) => new Intl.DateTimeFormat(undefined,opts).format(new Date(d));
const time = d => dateFmt(d,{hour:'numeric',minute:'2-digit'});
const shortTime = d => dateFmt(d,{hour:'numeric',minute:'2-digit'});
const seed = () => {
 const start=monday(today);
 const staff=[{id:'u1',name:'Alex Morgan',email:'alex@example.com'},{id:'u2',name:'Jamie Chen',email:'jamie@example.com'},{id:'u3',name:'Sam Rivera',email:'sam@example.com'},{id:'u4',name:'Taylor Brooks',email:'taylor@example.com'}];
 const titles=['Opening shift','Customer support','Operations shift','Evening cover','Inventory check','Opening shift','Team support','Weekend cover'];
 const shifts=titles.map((title,i)=>({id:'s'+i,title,startTime:at(plusDays(start,[0,0,1,2,3,4,4,5][i]),[9,14,10,16,9,8,14,10][i]),endTime:at(plusDays(start,[0,0,1,2,3,4,4,5][i]),[13,18,15,20,13,12,18,14][i])}));
 const assignments=shifts.slice(0,6).map((s,i)=>({id:'a'+i,shiftId:s.id,shiftTitle:s.title,staffId:staff[i%4].id,staffName:staff[i%4].name,startTime:s.startTime,endTime:s.endTime}));
 return {staff,shifts,assignments};
};
let data;
try { data=live?{staff:[],shifts:[],assignments:[]}:JSON.parse(localStorage.getItem('shiftboard-demo-v1')) || seed(); } catch {data=seed();}
let week=monday(today), selected=dayKey(today), page='Overview', modal='', notice='', busy=false;
const save = () => {if(!live) localStorage.setItem('shiftboard-demo-v1',JSON.stringify(data));};
async function request(path, method='GET', body) {
 const res=await fetch('/api'+path,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
 const result=await res.json().catch(()=>({}));
 if(!res.ok) throw new Error(result.message || ('Request failed ('+res.status+')'));
 return result.data ?? result;
}
async function refresh() {
 if(!live) return;
 try {
  const [shifts,staff,assignments]=await Promise.all([request('/shifts'),request('/users/staff'),request('/assignments')]);
  data={shifts,staff,assignments};
 } catch(e) {notice='Unable to load live data. '+e.message;}
}
const initials = name => String(name||'?').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const staffFor = id => data.assignments.filter(a=>a.shiftId===id);
const colors=['purple','blue','mint','orange'];
const avatar = (name,i=0) => `<span class="avatar ${colors[i%4]}">${esc(initials(name))}</span>`;
const navItems=[['Overview','grid'],['Schedule','calendar'],['Staff','users']];
function shell(content) {
 return `<div class="layout"><aside class="sidebar">
 <div class="brand"><span class="brand-icon">${icon('logo',25)}</span><span>Shiftboard<small>WORKSPACE</small></span></div>
 <div class="nav-label">WORKSPACE</div><nav>${navItems.map(([label,ic])=>`<button class="nav-item ${page===label?'active':''}" data-page="${label}">${icon(ic)}<span>${label}</span></button>`).join('')}</nav>
 <div class="side-bottom"><div class="workspace-icon">${icon('layers',19)}</div><div><strong>Shift workspace</strong><small>${live?'Live workspace':'Demo workspace'}</small></div></div>
 </aside><main><header class="topbar"><div class="breadcrumb">Workspace <span>/</span> <strong>${page}</strong></div><div class="status"><i></i>${live?'Live workspace':'Demo workspace'}</div></header>
 <div class="content">${notice?`<div class="notice" role="alert">${esc(notice)} <button data-action="dismiss" aria-label="Dismiss">${icon('close',16)}</button></div>`:''}${content}</div></main></div><div id="overlay"></div>`;
}
function heading(title,sub,action=true) {
 return `<div class="heading"><div><div class="eyebrow">SHIFT MANAGEMENT</div><h1>${title}</h1><p>${sub}</p></div>${action?`<button class="primary" data-action="new">${icon('plus',18)} Create shift</button>`:''}</div>`;
}
function summary() {
 const end=plusDays(week,7);
 const shifts=data.shifts.filter(s=>new Date(s.startTime)>=week && new Date(s.startTime)<end);
 const assigned=shifts.filter(s=>staffFor(s.id).length).length;
 const cards=[['Shifts this week',shifts.length,'calendar','purple'],['Assigned shifts',assigned,'check','mint'],['Staff members',data.staff.length,'users','blue'],['Unassigned shifts',shifts.length-assigned,'clock','orange']];
 return `<div class="stats">${cards.map(([label,value,ic,c])=>`<div class="stat"><span class="stat-icon ${c}">${icon(ic,21)}</span><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`).join('')}</div>`;
}
function shiftRow(s) {
 const assignments=staffFor(s.id), ix=data.shifts.indexOf(s)%4;
 return `<div class="shift-row"><div class="shift-mark ${colors[ix]}"></div>
 <div class="shift-info"><strong>${esc(s.title)}</strong><span>${icon('clock',14)} ${time(s.startTime)} – ${time(s.endTime)}</span></div>
 <div class="assigned">${assignments.length?assignments.map(a=>`<span class="person">${avatar(a.staffName,data.staff.findIndex(x=>x.id===a.staffId)+4)}<span>${esc(a.staffName)}</span></span>`).join(''):'<span class="unassigned">Unassigned</span>'}</div>
 <button class="subtle" data-assign="${esc(s.id)}" title="Manage assignment">Manage</button></div>`;
}
function schedule() {
 const days=Array.from({length:7},(_,i)=>plusDays(week,i));
 const shown=days.find(d=>dayKey(d)===selected) || days[0];
 const shifts=data.shifts.filter(s=>dayKey(s.startTime)===dayKey(shown)).sort((a,b)=>new Date(a.startTime)-new Date(b.startTime));
 const last=days[6];
 return `<section class="panel"><div class="panel-head"><div><div class="eyebrow">WEEKLY VIEW</div><h2>Shift schedule</h2></div><div class="week-controls"><button data-action="prev" aria-label="Previous week">${icon('left',17)}</button><span>${dateFmt(week,{month:'short',day:'numeric'})} – ${dateFmt(last,{month:'short',day:'numeric',year:'numeric'})}</span><button data-action="next" aria-label="Next week">${icon('right',17)}</button></div></div>
 <div class="days">${days.map(d=>`<button data-day="${dayKey(d)}" class="day ${dayKey(d)===dayKey(shown)?'selected':''}"><span>${dateFmt(d,{weekday:'short'})}</span><strong>${d.getDate()}</strong><i class="${data.shifts.some(s=>dayKey(s.startTime)===dayKey(d))?'has':''}"></i></button>`).join('')}</div>
 <div class="day-heading"><strong>${dateFmt(shown,{weekday:'long',month:'long',day:'numeric'})}</strong><span>${shifts.length} shift${shifts.length===1?'':'s'}</span></div>
 <div class="rows">${shifts.length?shifts.map(shiftRow).join(''):'<div class="empty">No shifts scheduled for this day.</div>'}</div></section>`;
}
function staffPage() {
 return heading('Staff directory','View the people in your shift workspace.',false)+`<section class="panel"><div class="panel-head"><h2>Staff members</h2><span class="count">${data.staff.length} members</span></div><div class="rows">${data.staff.map((s,i)=>`<div class="staff-row">${avatar(s.name,i)}<div class="shift-info"><strong>${esc(s.name)}</strong><span>${esc(s.email)}</span></div><span class="count">${data.assignments.filter(a=>a.staffId===s.id).length} assigned</span></div>`).join('') || '<div class="empty">No staff members found.</div>'}</div></section>`;
}
function render() {
 const content=page==='Staff'?staffPage():heading(page==='Overview'?'Workspace overview':'Shift schedule',page==='Overview'?'Plan shifts, track assignments and keep your team in sync.':'Browse and manage your weekly shifts.')+(page==='Overview'?summary():'')+schedule();
 root.innerHTML=shell(content);
 if(modal) renderModal();
}
function renderModal() {
 const overlay=document.querySelector('#overlay');
 let body='';
 if(modal==='new') {
  const date=selected;
  body=`<h2>Create shift</h2><p>Set the shift details and schedule.</p><form id="new-form"><label>Shift title<input name="title" required maxlength="100" placeholder="e.g. Morning shift"></label><label>Date<input name="date" type="date" value="${date}" required></label><div class="form-grid"><label>Start time<input name="start" type="time" value="09:00" required></label><label>End time<input name="end" type="time" value="17:00" required></label></div><div class="form-error" role="alert"></div><button class="primary" type="submit">Create shift</button></form>`;
 } else {
  const s=data.shifts.find(x=>x.id===modal);
  if(!s) return closeModal();
  const assigned=staffFor(s.id);
  body=`<h2>Manage shift</h2><p>${esc(s.title)} · ${time(s.startTime)} – ${time(s.endTime)}</p>
  ${assigned.map(a=>`<div class="assignment-line"><span class="person">${avatar(a.staffName)} ${esc(a.staffName)}</span><button class="subtle" data-unassign="${esc(a.id)}">Remove</button></div>`).join('')}
  <form id="assign-form"><label>Staff member<select name="staff" required><option value="">Choose a staff member</option>${data.staff.map(u=>`<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select></label><div class="form-error" role="alert"></div><button class="primary" type="submit">Assign staff</button></form>
  ${assigned.length?'':`<button class="danger" data-delete="${esc(s.id)}">Delete shift</button>`}`;
 }
 overlay.innerHTML=`<div class="backdrop"><section class="dialog" role="dialog" aria-modal="true"><button class="close" data-action="close" aria-label="Close">${icon('close')}</button>${body}</section></div>`;
 overlay.querySelector('input,select')?.focus();
}
function closeModal(){modal='';document.querySelector('#overlay').innerHTML='';}
function errorModal(e){const el=document.querySelector('.form-error');if(el) el.textContent=e.message;else{notice=e.message;modal='';render();}}
root.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.page){page=b.dataset.page;modal='';notice='';render();return;}
 if(b.dataset.day){selected=b.dataset.day;render();return;}
 if(b.dataset.assign){modal=b.dataset.assign;renderModal();return;}
 const action=b.dataset.action;
 if(action==='new'){modal='new';renderModal();}
 if(action==='close')closeModal();
 if(action==='dismiss'){notice='';render();}
 if(action==='prev'||action==='next'){week=plusDays(week,action==='prev'?-7:7);selected=dayKey(week);render();}
 try{
  if(b.dataset.unassign){
   if(live)await request('/assignments/'+b.dataset.unassign,'DELETE');
   else data.assignments=data.assignments.filter(a=>a.id!==b.dataset.unassign);
   save();await refresh();render();
  }
  if(b.dataset.delete){
   if(!confirm('Delete this shift?'))return;
   if(live)await request('/shifts/'+b.dataset.delete,'DELETE');
   else data.shifts=data.shifts.filter(s=>s.id!==b.dataset.delete);
   save();modal='';await refresh();render();
  }
 }catch(err){errorModal(err);}
});
root.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;
 const form=e.target; const f=new FormData(form);busy=true;
 try{
  if(form.id==='new-form'){
   const startTime=new Date(f.get('date')+'T'+f.get('start')).toISOString();
   const endTime=new Date(f.get('date')+'T'+f.get('end')).toISOString();
   if(endTime<=startTime)throw new Error('End time must be after start time.');
   const s={title:String(f.get('title')).trim(),startTime,endTime};
   if(!s.title)throw new Error('Enter a shift title.');
   if(live)await request('/shifts','POST',s);else data.shifts.push({...s,id:crypto.randomUUID()});
   week=monday(new Date(startTime));selected=dayKey(startTime);
  }else if(form.id==='assign-form'){
   const s=data.shifts.find(x=>x.id===modal), u=data.staff.find(x=>x.id===f.get('staff'));
   if(!u)throw new Error('Choose a staff member.');
   if(data.assignments.some(a=>a.staffId===u.id && new Date(a.startTime)<new Date(s.endTime) && new Date(a.endTime)>new Date(s.startTime)))throw new Error('This staff member already has an overlapping shift.');
   if(live)await request('/assignments','POST',{shiftId:s.id,staffId:u.id});
   else data.assignments.push({id:crypto.randomUUID(),shiftId:s.id,shiftTitle:s.title,staffId:u.id,staffName:u.name,startTime:s.startTime,endTime:s.endTime});
  }
  save();modal='';await refresh();render();
 }catch(err){errorModal(err);}finally{busy=false;}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal)closeModal();});
render();if(live)refresh().then(render);
