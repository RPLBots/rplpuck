const STORAGE_KEY = 'rpl_league_data';
const ADMIN_PASSWORD_KEY = 'rpl_admin_password';
const DEFAULT_TEAMS = ['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
let data = loadData();
let isAdmin = false;

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.teams) && Array.isArray(saved.matches)) return saved;
  } catch (e) {}
  return { teams: DEFAULT_TEAMS.map((name,i)=>({id:'khl'+i,name})), matches: [] };
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  renderAdmin();
  setNotice('Изменения сохранены. Главная страница использует те же данные в этом браузере.');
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
document.getElementById('loginBtn').addEventListener('click', () => {
  const expected = localStorage.getItem(ADMIN_PASSWORD_KEY) || 'RPL2026!';
  if (document.getElementById('adminPassword').value === expected) {
    isAdmin = true;
    document.getElementById('loginPanel').style.display = 'none';
    document.getElementById('adminContent').style.display = 'block';
    renderAdmin();
  } else document.getElementById('loginNotice').textContent = 'Неверный пароль.';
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
document.getElementById('matchAdminList').addEventListener('click', e => {
  const id=e.target.dataset.deleteMatch;
  if (id && confirm('Удалить матч?')) { data.matches=data.matches.filter(m=>m.id!==id); saveData(); }
});
document.getElementById('changePass').addEventListener('click', () => {
  const p=prompt('Введите новый пароль (не менее 8 символов):');
  if (p && p.length>=8) { localStorage.setItem(ADMIN_PASSWORD_KEY,p); setNotice('Пароль изменён в этом браузере.'); }
  else if (p) alert('Пароль должен содержать не менее 8 символов.');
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
  isAdmin=false; document.getElementById('adminContent').style.display='none';
  document.getElementById('loginPanel').style.display='block';
  document.getElementById('adminPassword').value='';
});
window.addEventListener('storage', e => { if(e.key===STORAGE_KEY){data=loadData();renderAdmin();} });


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
