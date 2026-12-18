// RPL application. All league data is persisted by the server in PostgreSQL.
const DEFAULT_TEAMS=['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
let data={teams:DEFAULT_TEAMS.map((name,i)=>({id:'khl'+i,name})),matches:[]}, isAdmin=false, adminToken=null;
async function loadData(){try{const r=await fetch('/api/data');if(!r.ok)throw new Error('Не удалось загрузить данные');data=await r.json();render();}catch(e){console.error(e);}}
async function save(){try{const r=await fetch('/api/data',{method:'PUT',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminToken},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw new Error(result.error||'Ошибка сохранения');data=result.data;render();}catch(e){alert('Не удалось сохранить данные: '+e.message);}}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const ROUTES={home:'/',table:'/table',calendar:'/schedule',results:'/results',teams:'/teams',stats:'/stats',admin:'/adminka'};
const PATH_PAGES={'/':'home','/table':'table','/schedule':'calendar','/results':'results','/teams':'teams','/stats':'stats','/adminka':'admin'};
function showPage(p,push=true){
  if(!document.getElementById(p))p='home';
  document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));
  const next=document.getElementById(p);next.classList.add('active');
  document.querySelectorAll('.navbtn').forEach(x=>x.classList.toggle('active',x.dataset.page===p));
  if(push){history.pushState({page:p},'',ROUTES[p]||'/');}
  if(p==='admin')renderAdmin();if(p==='teams'||p==='stats')renderExtraPages();
  window.scrollTo({top:0,behavior:'smooth'});
}
document.querySelectorAll('.navbtn').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();showPage(a.dataset.page)}));
window.addEventListener('popstate',()=>{const p=PATH_PAGES[location.pathname]||'home';showPage(p,false)});
function routeFromPath(){
  const p=PATH_PAGES[location.pathname]||'home';
  showPage(p,false);
  if(p==='admin'){document.getElementById('loginPanel').style.display='block';document.getElementById('adminContent').style.display='none';}
}
function name(id){return data.teams.find(t=>t.id===id)?.name||'Удалённая команда'}
function stats(){return data.teams.map(t=>({id:t.id,name:t.name,gp:0,w:0,otw:0,otl:0,l:0,gf:0,ga:0,pts:0})).map(s=>{for(const m of data.matches.filter(x=>x.status==='played'&&(x.home===s.id||x.away===s.id))){s.gp++;let home=m.home===s.id,forUs=home?m.hs:m.as,against=home?m.as:m.hs;s.gf+=forUs;s.ga+=against;if(forUs>against){if(m.winType==='regular'){s.w++;s.pts+=2}else{s.otw++;s.pts+=2}}else if(forUs<against){if(m.winType==='regular'){s.l++}else{s.otl++;s.pts++}}}return s}).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name))}
function datefmt(v){if(!v)return 'Дата не указана';let d=new Date(v);return isNaN(d)?v:d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function teamColor(team){return crestFor(team)[1]||'#ed1c2e'}
function matchCard(m){
 const home=name(m.home),away=name(m.away),d=m.date?new Date(m.date):null;
 const valid=d&&!isNaN(d),time=valid?d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'ВРЕМЯ TBA';
 const date=valid?d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}):datefmt(m.date);
 return `<article class="match match-banner" style="--home-color:${teamColor(home)};--away-color:${teamColor(away)}">
 <div class="match-team home-team">${crestMarkup(home,'match-logo')}<b>${esc(home)}</b></div>
 <div class="match-center"><div class="eyebrow">${m.round?esc(m.round):'RPL • MATCH'}</div><div class="match-time">${time}</div><div class="match-date">${date}</div><div class="match-vs">${m.status==='played'?`${m.hs} : ${m.as}`:'VS'}</div></div>
 <div class="match-team away-team">${crestMarkup(away,'match-logo')}<b>${esc(away)}</b></div></article>`;
}
function crestFor(name){
 const map={
  'Автомобилист':['АВТ','#E30613'],
  'Адмирал':['АДМ','#0B1F3A'],
  'Амур':['АМР','#F36F21'],
  'Динамо Москва':['ДМ','#0054A6'],
  'Лада':['ЛАД','#002F6C'],
  'Локомотив':['ЛОК','#C8102E'],
  'Металлург':['МГ','#002D62'],
  'Нефтехимик':['НХК','#004B87'],
  'Салават Юлаев':['СЮ','#006847'],
  'Сибирь':['СИБ','#003DA5'],
  'Торпедо':['ТОР','#0033A0'],
  'Трактор':['ТРК','#FFFFFF'],
  'ЦСКА':['ЦСКА','#CE1126']
 };
 return map[name]||[name.slice(0,3).toUpperCase(),'#444444'];
}
const TEAM_LOGOS={
 'Автомобилист':'assets/team-logos/avtomobilist.png',
 'Адмирал':'assets/team-logos/admiral.png',
 'Амур':'assets/team-logos/amur.png',
 'Динамо Москва':'assets/team-logos/dynamo-moscow.png',
 'Лада':'assets/team-logos/lada.png',
 'Локомотив':'assets/team-logos/lokomotiv.png',
 'Металлург':'assets/team-logos/metallurg.png',
 'Нефтехимик':'assets/team-logos/neftekhimik.png',
 'Салават Юлаев':'assets/team-logos/salavat-yulaev.png',
 'Сибирь':'assets/team-logos/sibir.png',
 'Торпедо':'assets/team-logos/torpedo.png',
 'Трактор':'assets/team-logos/traktor.png',
 'ЦСКА':'assets/team-logos/cska.png'
};
function crestMarkup(team,extra=''){
 const logo=TEAM_LOGOS[team];
 if(logo)return `<div class="team-crest ${extra}"><img src="${logo}" alt="Логотип ${esc(team)}"></div>`;
 const c=crestFor(team);
 return `<div class="team-crest ${extra}" style="--crest:${c[1]}">${c[0]}</div>`;
}
function renderExtraPages(){
 const directory=document.getElementById('teamDirectory');
 if(directory)directory.innerHTML=data.teams.map(t=>{return `<article class="team-card">${crestMarkup(t.name)}<div><b>${esc(t.name)}</b><small>RPL • SEASON 6</small></div></article>`}).join('')||'<div class="empty">Команд пока нет.</div>';
 const s=stats(),played=data.matches.filter(m=>m.status==='played');
 const goals=played.reduce((n,m)=>n+Number(m.hs||0)+Number(m.as||0),0);
 const cards=document.getElementById('statsCards');
 if(cards)cards.innerHTML=`<div class="panel"><div class="metric">${data.teams.length}</div><div class="metriclabel">Команд</div></div><div class="panel"><div class="metric">${played.length}</div><div class="metriclabel">Сыграно матчей</div></div><div class="panel"><div class="metric">${goals}</div><div class="metriclabel">Заброшено шайб</div></div>`;
 const leaders=document.getElementById('statsLeaders');
 if(leaders)leaders.innerHTML=s.slice(0,10).map((x,i)=>`<div class="leader-row"><b>${i+1}. ${esc(x.name)}</b><span>${x.pts} очк.</span></div>`).join('')||'<div class="empty">Статистика появится после внесения результатов.</div>';
}
function render(){const s=stats(),played=data.matches.filter(m=>m.status==='played'),upcoming=data.matches.filter(m=>m.status!=='played').sort((a,b)=>(a.date||'').localeCompare(b.date||''));document.getElementById('teamCount').textContent=data.teams.length;document.getElementById('gameCount').textContent=played.length;document.getElementById('homeTeams').textContent=data.teams.length;document.getElementById('homeGames').textContent=played.length;document.getElementById('homeLeader').textContent=s[0]?.name||'—';

document.getElementById('standings').innerHTML=s.map((x,i)=>{return `<tr><td><span class="rank-pill">${i+1}</span></td><td><div class="team-cell">${crestMarkup(x.name)}<div><div class="teamname">${esc(x.name)}</div></div></div></td><td>${x.gp}</td><td>${x.w}</td><td>${x.otw}</td><td>${x.otl}</td><td>${x.l}</td><td>${x.gf}:${x.ga}</td><td class="points">${x.pts}</td></tr>`}).join('')||'<tr><td colspan="9">Добавьте команды через админ-панель</td></tr>';
document.getElementById('homeMatches').innerHTML=upcoming.slice(0,3).map(matchCard).join('')||'<div class="empty">Календарь пока пуст. Матчи появятся после добавления в админке.</div>';document.getElementById('homeResults').innerHTML=played.slice(-3).reverse().map(matchCard).join('')||'<div class="empty">Пока нет сыгранных матчей.</div>';
const filter=document.getElementById('calendarTeam').value,status=document.getElementById('calendarStatus').value;let cal=data.matches.filter(m=>(!filter||m.home===filter||m.away===filter)&&(!status||m.status===status)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));document.getElementById('calendarMatches').innerHTML=cal.map(matchCard).join('')||'<div class="empty">Матчи не найдены.</div>';document.getElementById('resultMatches').innerHTML=played.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(matchCard).join('')||'<div class="empty">Итогов пока нет.</div>';
const opts=data.teams.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');document.getElementById('calendarTeam').innerHTML='<option value="">Все команды</option>'+opts;document.getElementById('calendarTeam').value=filter;document.getElementById('matchHome').innerHTML=opts;document.getElementById('matchAway').innerHTML=opts;document.getElementById('resultMatch').innerHTML=data.matches.filter(m=>m.status!=='played').map(m=>`<option value="${m.id}">${esc(name(m.home))} — ${esc(name(m.away))} (${datefmt(m.date)})</option>`).join('')||'<option value="">Нет матчей для ввода</option>';
renderExtraPages();if(isAdmin)renderAdmin()}
document.getElementById('calendarTeam').onchange=render;document.getElementById('calendarStatus').onchange=render;
document.getElementById('loginBtn').onclick=async()=>{try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:document.getElementById('adminPassword').value})});const result=await r.json();if(!r.ok)throw new Error(result.error||'Неверный пароль');adminToken=result.token;isAdmin=true;document.getElementById('loginPanel').style.display='none';document.getElementById('adminContent').style.display='block';renderAdmin()}catch(e){alert(e.message)}};
document.getElementById('addTeam').onclick=()=>{let n=document.getElementById('newTeam').value.trim();if(!n)return alert('Введите название команды');if(data.teams.some(t=>t.name.toLowerCase()===n.toLowerCase()))return alert('Такая команда уже есть');data.teams.push({id:'t'+Date.now(),name:n});document.getElementById('newTeam').value='';save()};
document.getElementById('addMatch').onclick=()=>{let home=document.getElementById('matchHome').value,away=document.getElementById('matchAway').value,date=document.getElementById('matchDate').value;if(!home||!away||home===away)return alert('Выберите две разные команды');if(!date)return alert('Укажите дату матча');data.matches.push({id:'m'+Date.now(),home,away,date,round:document.getElementById('matchRound').value.trim(),status:'scheduled'});save();alert('Матч добавлен в календарь')};
document.getElementById('saveResult').onclick=()=>{let m=data.matches.find(x=>x.id===document.getElementById('resultMatch').value),hs=document.getElementById('homeScore').value,as=document.getElementById('awayScore').value;if(!m)return alert('Нет выбранного матча');if(hs===''||as===''||Number(hs)<0||Number(as)<0||Number(hs)===Number(as))return alert('Введите корректный счёт с победителем');m.hs=Number(hs);m.as=Number(as);m.winType=document.getElementById('winType').value;m.status='played';save();document.getElementById('homeScore').value='';document.getElementById('awayScore').value='';alert('Результат сохранён. Таблица пересчитана автоматически.')};
function renderAdmin(){if(!isAdmin)return;document.getElementById('teamAdminList').innerHTML=data.teams.map(t=>`<div class="adminrow"><b>${esc(t.name)}</b><button class="danger" onclick="deleteTeam('${t.id}')">Удалить</button></div>`).join('');document.getElementById('matchAdminList').innerHTML=data.matches.map(m=>`<div class="adminrow"><span><b>${esc(name(m.home))} — ${esc(name(m.away))}</b><br><span class="muted">${datefmt(m.date)} • ${m.status==='played'?m.hs+':'+m.as:'Ожидает'}</span></span><button class="danger" onclick="deleteMatch('${m.id}')">Удалить</button></div>`).join('')||'<div class="empty">Матчей пока нет.</div>'}
window.deleteTeam=id=>{if(data.matches.some(m=>m.home===id||m.away===id))return alert('Сначала удалите матчи этой команды.');if(confirm('Удалить команду?')){data.teams=data.teams.filter(t=>t.id!==id);save()}};
window.deleteMatch=id=>{if(confirm('Удалить матч?')){data.matches=data.matches.filter(m=>m.id!==id);save()}};
document.getElementById('logout').onclick=()=>{fetch('/api/logout',{method:'POST',headers:{'Authorization':'Bearer '+adminToken}});adminToken=null;isAdmin=false;document.getElementById('adminContent').style.display='none';document.getElementById('loginPanel').style.display='block';document.getElementById('adminPassword').value='';showPage('home')};
document.getElementById('changePass').onclick=async()=>{let p=prompt('Введите новый пароль (не менее 12 символов):');if(!p)return;if(p.length<12)return alert('Пароль должен содержать не менее 12 символов.');try{const r=await fetch('/api/change-password',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminToken},body:JSON.stringify({password:p})});const x=await r.json();if(!r.ok)throw new Error(x.error);alert('Пароль изменён на сервере.')}catch(e){alert(e.message)}};
document.getElementById('exportData').onclick=()=>{let blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rpl-data.json';a.click();URL.revokeObjectURL(a.href)};
document.getElementById('importFile').onchange=async e=>{try{let d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.teams)||!Array.isArray(d.matches))throw 0;if(confirm('Заменить текущие данные импортированными?')){data=d;save()}}catch(err){alert('Не удалось прочитать файл RPL JSON')}e.target.value=''};
render();
routeFromPath();
loadData();
