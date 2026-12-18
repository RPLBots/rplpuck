const DEFAULT_TEAMS = ['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
let data = {teams:DEFAULT_TEAMS.map((name,i)=>({id:'khl'+i,name})),matches:[]};
let isAdmin = false, adminToken = null;
const CUPS=[{id:'challenge',name:'Кубок Вызова'},{id:'fphl',name:'Кубок FPHL'},{id:'opening',name:'Кубок Открытия'}];
function cupName(id){return CUPS.find(c=>c.id===id)?.name||'Кубок Вызова';}
function ensureCupData(){if(data.teams.some(t=>!t.tournament)){const shuffled=data.teams.slice().sort(()=>Math.random()-.5);shuffled.forEach((t,i)=>t.tournament=i<4?'challenge':i<8?'fphl':'opening');}data.matches.forEach(m=>{if(!m.tournament)m.tournament=data.teams.find(t=>t.id===m.home)?.tournament||'challenge';});}
async function loadData(){try{const r=await fetch('/api/data');if(!r.ok)throw new Error('Не удалось загрузить данные');data=await r.json();ensureCupData();}catch(e){setNotice(e.message);}}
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
  const selectedCup=document.getElementById('matchTournament').value||'challenge';
  const opts = data.teams.filter(t=>t.tournament===selectedCup).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  document.getElementById('matchHome').innerHTML = opts || '<option value="">В этом кубке нет команд</option>';
  document.getElementById('matchAway').innerHTML = opts || '<option value="">В этом кубке нет команд</option>';
  const pending = data.matches.filter(m=>m.status!=='played');
  document.getElementById('resultMatch').innerHTML = pending.map(m=>`<option value="${esc(m.id)}">${esc(teamName(m.home))} — ${esc(teamName(m.away))} (${cupName(m.tournament)} • ${datefmt(m.date)})</option>`).join('') || '<option value="">Нет матчей для ввода</option>';
  fillManualTeams();
  document.getElementById('teamAdminList').innerHTML = data.teams.map(t=>`<div class="adminrow"><b>${esc(t.name)}</b><select data-team-cup="${esc(t.id)}">${CUPS.map(c=>`<option value="${c.id}" ${t.tournament===c.id?'selected':''}>${c.name}</option>`).join('')}</select><button class="danger" data-delete-team="${esc(t.id)}">УДАЛИТЬ</button></div>`).join('') || '<div class="muted">Команд пока нет.</div>';
  document.getElementById('matchAdminList').innerHTML = data.matches.map(m=>`<div class="adminrow"><span><b>${esc(teamName(m.home))} — ${esc(teamName(m.away))}</b><br><span class="muted">${cupName(m.tournament)} • ${datefmt(m.date)} • ${m.status==='played'?`${m.hs}:${m.as}${m.technical?' • ТП':''}`:'Ожидает'}</span></span><button class="danger" data-delete-match="${esc(m.id)}">УДАЛИТЬ</button></div>`).join('') || '<div class="muted">Матчей пока нет.</div>';
}
function fillManualTeams(){
 const cup=document.getElementById('manualTournament').value||'challenge';
 const opts=data.teams.filter(t=>t.tournament===cup).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
 const h=document.getElementById('manualHome'),a=document.getElementById('manualAway');
 const oldH=h.value,oldA=a.value;h.innerHTML=opts;a.innerHTML=opts;
 if(data.teams.some(t=>t.id===oldH&&t.tournament===cup))h.value=oldH;
 if(data.teams.some(t=>t.id===oldA&&t.tournament===cup))a.value=oldA;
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
  const counts=CUPS.map(c=>data.teams.filter(t=>t.tournament===c.id).length);const target=CUPS[counts.indexOf(Math.min(...counts))].id;data.teams.push({id:'t'+Date.now(),name,tournament:target});
  document.getElementById('newTeam').value='';
  saveData();
});
document.getElementById('addMatch').addEventListener('click', () => {
  const home=document.getElementById('matchHome').value, away=document.getElementById('matchAway').value;
  const date=document.getElementById('matchDate').value;
  if (!home || !away || home===away) return alert('Выберите две разные команды.');
  if (!date) return alert('Укажите дату матча.');
  data.matches.push({id:'m'+Date.now(),home,away,date,round:document.getElementById('matchRound').value.trim(),status:'scheduled',tournament:document.getElementById('matchTournament').value});
  document.getElementById('matchRound').value='';
  saveData();
});
let puckJson=null, puckFileName='';
function updateResultMode(){
 const manual=document.getElementById('resultMode').value==='manual';
 document.getElementById('scheduledResultFields').style.display=manual?'none':'grid';
 document.getElementById('manualResultFields').style.display=manual?'grid':'none';
}
function updateResultControls(){
 const tp=document.getElementById('technicalLoss').checked,hasPuck=!!puckJson;
 document.getElementById('technicalFields').style.display=tp?'block':'none';
 document.getElementById('manualScoreFields').style.display=(tp||hasPuck)?'none':'grid';
 document.getElementById('puckMappingFields').style.display=hasPuck&&!tp?'grid':'none';
 if(tp){document.getElementById('puckMatchFile').value='';puckJson=null;puckFileName='';document.getElementById('puckFileNotice').textContent='Для технического поражения файл Puck не нужен.';}
}
function sanitizePuckPlayer(p){
 const out={};
 const allowed=['steamId','name','team','position','goals','assists','sog','iCF','onIceTeamShotAttempts','iCFPct','passes','exits','entries','hits','xHits','turnovers','takeaways','puckTouches','possessionTimeSeconds','timeOnIce','D-ZonePossession','N-ZonePossession','O-ZonePossession','D-ZoneTOI','N-ZoneTOI','O-ZoneTOI','postHits','xg','plusMinus','shotsFaced','saves','goalsAllowed','saveperc','bodySaves','padSaves','stickSaves','xga','gsax'];
 for(const k of allowed)if(p[k]!==undefined)out[k]=p[k];
 return out;
}
function puckScore(doc){
 const events=Array.isArray(doc.teamStats?.goals)?doc.teamStats.goals:[];
 if(events.length)return {Red:events.filter(g=>g.team==='Red').length,Blue:events.filter(g=>g.team==='Blue').length};
 const p=(doc.players||[]).filter(x=>x.team==='Red'||x.team==='Blue');
 return {Red:p.filter(x=>x.team==='Red').reduce((n,x)=>n+Number(x.goals||0),0),Blue:p.filter(x=>x.team==='Blue').reduce((n,x)=>n+Number(x.goals||0),0)};
}
document.getElementById('resultMode').addEventListener('change',updateResultMode);
document.getElementById('manualTournament').addEventListener('change',fillManualTeams);
document.getElementById('technicalLoss').addEventListener('change',updateResultControls);
document.getElementById('puckMatchFile').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;
 try{const parsed=JSON.parse(await file.text());if(!Array.isArray(parsed.players)||!parsed.teamStats||typeof parsed.teamStats!=='object')throw new Error('В JSON не найдены players и teamStats.');
 puckJson=parsed;puckFileName=file.name;const sc=puckScore(parsed);document.getElementById('puckFileNotice').textContent=`Файл принят: ${file.name}. Счёт по голевым событиям Puck: Red ${sc.Red} : ${sc.Blue} Blue. Вбрасывания будут исключены.`;updateResultControls();
 }catch(err){puckJson=null;puckFileName='';e.target.value='';document.getElementById('puckFileNotice').textContent='Ошибка чтения файла: '+err.message;}
});
document.getElementById('saveResult').addEventListener('click',()=>{
 const manual=document.getElementById('resultMode').value==='manual';
 let match=manual?null:data.matches.find(m=>m.id===document.getElementById('resultMatch').value);
 let home=manual?document.getElementById('manualHome').value:match?.home;
 let away=manual?document.getElementById('manualAway').value:match?.away;
 let tournament=manual?document.getElementById('manualTournament').value:match?.tournament;
 if(!home||!away||home===away)return alert('Выберите две разные команды.');
 if(!manual&&!match)return alert('Выберите матч из расписания.');
 if(data.teams.find(t=>t.id===home)?.tournament!==tournament||data.teams.find(t=>t.id===away)?.tournament!==tournament)return alert('Обе команды должны быть из выбранного кубка.');
 let hs,as,winType='regular',puckStats=null,technical=document.getElementById('technicalLoss').checked;
 if(technical){const winner=document.getElementById('technicalWinner').value;hs=winner==='home'?3:0;as=winner==='away'?3:0;}
 else if(puckJson){
  const sc=puckScore(puckJson),redHome=document.getElementById('redTeamMapping').value==='home';
  hs=redHome?sc.Red:sc.Blue;as=redHome?sc.Blue:sc.Red;
  if(hs===as)return alert('В файле Puck не определён победитель: ничейный счёт нельзя записать в таблицу. Проверьте голевые события.');
  const players=(puckJson.players||[]).filter(p=>p.team==='Red'||p.team==='Blue').map(sanitizePuckPlayer);
  puckStats={source:'Puck',sourceFile:puckFileName,importedAt:new Date().toISOString(),players,teamStats:puckJson.teamStats,goals:puckJson.teamStats.goals||[],gwg:puckJson.teamStats.gwg||null,stars:puckJson.teamStats.stars||{},gameTimeMinutes:puckJson.teamStats.gameTimeMinutes||null,redTeamIs:redHome?'home':'away'};
  // Deliberately omit faceoffWins, faceoffLosses, blueFaceoffsWon/Lost and redFaceoffsWon/Lost.
  for(const k of Object.keys(puckStats.teamStats))if(/faceoff/i.test(k))delete puckStats.teamStats[k];
  puckStats.players.forEach(p=>{delete p.faceoffWins;delete p.faceoffLosses;});
 } else {
  const h=document.getElementById('homeScore').value,a=document.getElementById('awayScore').value;
  if(h===''||a===''||Number(h)<0||Number(a)<0||Number(h)===Number(a))return alert('Введите корректный счёт с победителем.');
  hs=Number(h);as=Number(a);winType=document.getElementById('winType').value;
 }
 if(!match){match={id:'m'+Date.now(),home,away,date:document.getElementById('manualDate').value||new Date().toISOString(),round:document.getElementById('manualRound').value.trim(),status:'played',tournament};data.matches.push(match);}
 match.home=home;match.away=away;match.tournament=tournament;match.hs=hs;match.as=as;match.winType=winType;match.status='played';match.technical=technical;match.puckStats=puckStats||undefined;
 document.getElementById('homeScore').value='';document.getElementById('awayScore').value='';document.getElementById('puckMatchFile').value='';document.getElementById('puckFileNotice').textContent='';puckJson=null;puckFileName='';document.getElementById('technicalLoss').checked=false;updateResultControls();
 saveData();
});
document.getElementById('teamAdminList').addEventListener('click', e => {
  const id=e.target.dataset.deleteTeam;
  if (!id) return;
  if (data.matches.some(m=>m.home===id||m.away===id)) return alert('Сначала удалите матчи этой команды.');
  if (confirm('Удалить команду?')) { data.teams=data.teams.filter(t=>t.id!==id); saveData(); }
});
document.getElementById('matchTournament').addEventListener('change', renderAdmin);
document.getElementById('teamAdminList').addEventListener('change', e => {
  const id=e.target.dataset.teamCup;
  if(!id)return;
  const team=data.teams.find(t=>t.id===id);
  if(team){team.tournament=e.target.value;saveData();}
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
  const selectedCup=document.getElementById('matchTournament').value;
  if(pair.a.tournament!==selectedCup||pair.b.tournament!==selectedCup) return {error:`Строка ${lineNo}: обе команды должны относиться к выбранному кубку (${cupName(selectedCup)}).`};
  return {match:{id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),home:pair.a.id,away:pair.b.id,date:`${year}-${month}-${day}T${tm[1].padStart(2,'0')}:${tm[2]}`,round,status:'scheduled',tournament:document.getElementById('matchTournament').value}};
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

updateResultMode();updateResultControls();
loadData();
