const DEFAULT_TEAMS = ['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
let data = {teams:DEFAULT_TEAMS.map((name,i)=>({id:'khl'+i,name})),matches:[]};
let isAdmin = false, adminToken = null;
async function loadData(){try{const r=await fetch('/api/data');if(!r.ok)throw new Error('Не удалось загрузить данные');data=await r.json();}catch(e){setNotice(e.message);}}
async function saveData() {
  try {
    const r=await fetch('/api/data',{method:'PUT',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminToken},body:JSON.stringify(data)});
    const result=await r.json();if(!r.ok)throw new Error(result.error||'Ошибка сохранения');
    data=result.data;renderAdmin();setNotice('Изменения сохранены в PostgreSQL и доступны всем посетителям сайта.');
  } catch(e) { setNotice('Ошибка сохранения: '+e.message); }
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function teamName(id) { return data.teams.find(t=>t.id===id)?.name || 'Удалённая команда'; }
function datefmt(value) {
  if (!value) return 'Дата не указана';
  const d = new Date(value);
  return isNaN(d) ? value : d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
}
function setNotice(message) { const el=document.getElementById('adminNotice'); if(el) el.textContent=message; }
function renderAdmin() {
  if (!isAdmin) return;
  const opts = data.teams.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  document.getElementById('matchHome').innerHTML = opts || '<option value="">Нет команд</option>';
  document.getElementById('matchAway').innerHTML = opts || '<option value="">Нет команд</option>';
  const pending = data.matches.filter(m=>m.status!=='played');
  document.getElementById('resultMatch').innerHTML = pending.map(m=>`<option value="${esc(m.id)}">${esc(teamName(m.home))} — ${esc(teamName(m.away))} (${datefmt(m.date)})</option>`).join('') || '<option value="">Нет матчей для ввода</option>';
  document.getElementById('teamAdminList').innerHTML = data.teams.map(t=>`<div class="adminrow"><b>${esc(t.name)}</b><button class="danger" data-delete-team="${esc(t.id)}">УДАЛИТЬ</button></div>`).join('') || '<div class="muted">Команд пока нет.</div>';
  document.getElementById('matchAdminList').innerHTML = data.matches.map(m=>`<div class="adminrow"><span><b>${esc(teamName(m.home))} — ${esc(teamName(m.away))}</b><br><span class="muted">${datefmt(m.date)} • ${m.status==='played'?`${m.hs}:${m.as}`:'Ожидает'}</span></span><button class="danger" data-delete-match="${esc(m.id)}">УДАЛИТЬ</button></div>`).join('') || '<div class="muted">Матчей пока нет.</div>';
}
document.getElementById('loginBtn').addEventListener('click', async () => {
  try {
    const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:document.getElementById('adminPassword').value})});
    const result=await r.json();if(!r.ok)throw new Error(result.error||'Неверный пароль');
    adminToken=result.token;isAdmin=true;
    document.getElementById('loginPanel').style.display='none';
    document.getElementById('adminContent').style.display='block';renderAdmin();
  } catch(e) { document.getElementById('loginNotice').textContent=e.message; }
});
document.getElementById('adminPassword').addEventListener('keydown', e => { if(e.key==='Enter') document.getElementById('loginBtn').click(); });

document.getElementById('addTeam').addEventListener('click', () => {
  const name = document.getElementById('newTeam').value.trim();
  if (!name) return alert('Введите название команды.');
  if (data.teams.some(t=>t.name.toLowerCase()===name.toLowerCase())) return alert('Такая команда уже есть.');
  data.teams.push({id:'t'+Date.now(),name});
  document.getElementById('newTeam').value='';
  saveData();
});
document.getElementById('addMatch').addEventListener('click', () => {
  const home=document.getElementById('matchHome').value, away=document.getElementById('matchAway').value;
  const date=document.getElementById('matchDate').value;
  if (!home || !away || home===away) return alert('Выберите две разные команды.');
  if (!date) return alert('Укажите дату матча.');
  data.matches.push({id:'m'+Date.now(),home,away,date,round:document.getElementById('matchRound').value.trim(),status:'scheduled'});
  document.getElementById('matchRound').value='';
  saveData();
});
document.getElementById('saveResult').addEventListener('click', () => {
  const match=data.matches.find(m=>m.id===document.getElementById('resultMatch').value);
  const hs=document.getElementById('homeScore').value, as=document.getElementById('awayScore').value;
  if (!match) return alert('Нет выбранного матча.');
  if (hs==='' || as==='' || Number(hs)<0 || Number(as)<0 || Number(hs)===Number(as)) return alert('Введите корректный счёт с победителем.');
  match.hs=Number(hs); match.as=Number(as); match.winType=document.getElementById('winType').value; match.status='played';
  document.getElementById('homeScore').value=''; document.getElementById('awayScore').value='';
  saveData();
});
document.getElementById('teamAdminList').addEventListener('click', e => {
  const id=e.target.dataset.deleteTeam;
  if (!id) return;
  if (data.matches.some(m=>m.home===id||m.away===id)) return alert('Сначала удалите матчи этой команды.');
  if (confirm('Удалить команду?')) { data.teams=data.teams.filter(t=>t.id!==id); saveData(); }
});
document.getElementById('deleteAllMatches').addEventListener('click', () => {
  if (!data.matches.length) return setNotice('Расписание уже пустое.');
  const ok = confirm(`Удалить ВСЕ матчи и результаты (${data.matches.length})? Команды останутся. Это действие нельзя отменить.`);
  if (!ok) return;
  data.matches = [];
  saveData();
});

document.getElementById('matchAdminList').addEventListener('click', e => {
  const id=e.target.dataset.deleteMatch;
  if (id && confirm('Удалить матч?')) { data.matches=data.matches.filter(m=>m.id!==id); saveData(); }
});
document.getElementById('changePass').addEventListener('click', async () => {
  const p=prompt('Введите новый пароль (не менее 12 символов):');
  if(!p)return;if(p.length<12)return alert('Пароль должен содержать не менее 12 символов.');
  try{const r=await fetch('/api/change-password',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminToken},body:JSON.stringify({password:p})});const x=await r.json();if(!r.ok)throw new Error(x.error);setNotice('Пароль изменён на сервере.');}catch(e){setNotice(e.message);}
});
document.getElementById('exportData').addEventListener('click', () => {
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download='rpl-data.json'; a.click(); URL.revokeObjectURL(url);
});
document.getElementById('importFile').addEventListener('change', async e => {
  try {
    if (!e.target.files[0]) return;
    const imported=JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(imported.teams)||!Array.isArray(imported.matches)) throw new Error('invalid');
    if (confirm('Заменить текущие данные импортированными?')) { data=imported; saveData(); }
  } catch(err) { alert('Не удалось прочитать файл RPL JSON.'); }
  e.target.value='';
});
document.getElementById('logout').addEventListener('click', () => {
  fetch('/api/logout',{method:'POST',headers:{'Authorization':'Bearer '+adminToken}});adminToken=null;isAdmin=false; document.getElementById('adminContent').style.display='none';
  document.getElementById('loginPanel').style.display='block';
  document.getElementById('adminPassword').value='';
});



function parseMatchTxtLine(line, lineNo) {
  const raw=line.trim();
  if(!raw || raw.startsWith('#')) return {skip:true};
  const teams=data.teams.slice().sort((a,b)=>b.name.length-a.name.length);
  const tm=raw.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const dm=raw.match(/\b(\d{2})\.(\d{2})\.(\d{4})\b/);
  if(!tm || !dm) return {error:`Строка ${lineNo}: не найдены время ЧЧ:ММ и дата ДД.ММ.ГГГГ.`};
  const prefix=raw.slice(0,tm.index).trim(), round=raw.slice(dm.index+dm[0].length).trim();
  const [,day,month,year]=dm;
  const check=new Date(Number(year),Number(month)-1,Number(day));
  if(check.getFullYear()!==Number(year)||check.getMonth()!==Number(month)-1||check.getDate()!==Number(day))
    return {error:`Строка ${lineNo}: некорректная дата.`};
  let pair=null;
  for(const a of teams){
    if(!prefix.startsWith(a.name+' ')) continue;
    const second=prefix.slice(a.name.length+1);
    const b=teams.find(t=>t.name===second);
    if(b&&a.id!==b.id){pair={a,b};break;}
  }
  if(!pair) return {error:`Строка ${lineNo}: не удалось определить две команды. Проверьте названия и порядок.`};
  return {match:{id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),home:pair.a.id,away:pair.b.id,date:`${year}-${month}-${day}T${tm[1].padStart(2,'0')}:${tm[2]}`,round,status:'scheduled'}};
}
function importMatchesText(text) {
  const parsed=[],errors=[];
  text.split(/\r?\n/).forEach((line,i)=>{const r=parseMatchTxtLine(line,i+1);if(r.error)errors.push(r.error);else if(r.match)parsed.push(r.match)});
  const notice=document.getElementById('txtImportNotice');
  if(errors.length){notice.textContent=errors.slice(0,8).join(' ')+(errors.length>8?` И ещё ошибок: ${errors.length-8}.`:'');return;}
  if(!parsed.length){notice.textContent='В файле не найдено матчей.';return;}
  data.matches.push(...parsed);saveData();notice.textContent=`Успешно добавлено матчей: ${parsed.length}.`;
}
document.getElementById('matchesTxtFile').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  document.getElementById('matchesTxt').value=await file.text();
  document.getElementById('txtImportNotice').textContent=`Файл загружен: ${file.name}. Нажмите «Импортировать матчи».`;
});
document.getElementById('importMatchesTxt').addEventListener('click',()=>importMatchesText(document.getElementById('matchesTxt').value));

loadData();
