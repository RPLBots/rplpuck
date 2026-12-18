// RPL application. All league data is persisted by the server in PostgreSQL.
const DEFAULT_TEAMS=['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
let data={teams:DEFAULT_TEAMS.map((name,i)=>({id:'khl'+i,name})),matches:[]}, isAdmin=false, adminToken=null;
const CUPS=[{id:'challenge',name:'Кубок Вызова'},{id:'fphl',name:'Кубок FPHL'},{id:'opening',name:'Кубок Открытия'}];
function cupName(id){return CUPS.find(c=>c.id===id)?.name||'Кубок Вызова';}
function ensureCupData(){if(!Array.isArray(data.teams))data.teams=[];if(!Array.isArray(data.matches))data.matches=[];if(data.teams.some(t=>!t.tournament)){const shuffled=data.teams.slice().sort(()=>Math.random()-.5);shuffled.forEach((t,i)=>t.tournament=i<4?'challenge':i<8?'fphl':'opening');}data.matches.forEach(m=>{if(!m.tournament)m.tournament=data.teams.find(t=>t.id===m.home)?.tournament||'challenge';});}
async function loadData(){try{const r=await fetch('/api/data');if(!r.ok)throw new Error('Не удалось загрузить данные');data=await r.json();ensureCupData();render();}catch(e){console.error(e);}}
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
function stats(tournamentId){const teams=data.teams.filter(t=>!tournamentId||t.tournament===tournamentId);return teams.map(t=>({id:t.id,name:t.name,gp:0,w:0,otw:0,otl:0,l:0,gf:0,ga:0,pts:0})).map(s=>{for(const m of data.matches.filter(x=>x.status==='played'&&(!tournamentId||x.tournament===tournamentId)&&(x.home===s.id||x.away===s.id))){s.gp++;let home=m.home===s.id,forUs=home?m.hs:m.as,against=home?m.as:m.hs;s.gf+=forUs;s.ga+=against;if(forUs>against){if(m.winType==='regular'){s.w++;s.pts+=2}else{s.otw++;s.pts+=2}}else if(forUs<against){if(m.winType==='regular'){s.l++}else{s.otl++;s.pts++}}}return s}).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name))}
function datefmt(v){if(!v)return 'Дата не указана';let d=new Date(v);return isNaN(d)?v:d.toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function teamColor(team){return crestFor(team)[1]||'#ed1c2e'}
function matchCard(m){
 const home=name(m.home),away=name(m.away),d=m.date?new Date(m.date):null;
 const valid=d&&!isNaN(d),time=valid?d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'ВРЕМЯ TBA';
 const date=valid?d.toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}):datefmt(m.date);
 return `<article class="match match-banner" ${m.status==='played'?`data-match-id="${esc(m.id)}" title="Открыть протокол матча"`:""} style="--home-color:${teamColor(home)};--away-color:${teamColor(away)}">
 <div class="match-team home-team">${crestMarkup(home,'match-logo')}<b>${esc(home)}</b></div>
 <div class="match-center"><div class="eyebrow">${cupName(m.tournament)}${m.round?' • '+esc(m.round):' • MATCH'}</div><div class="match-time">${time}</div><div class="match-date">${date}</div><div class="match-vs">${m.status==='played'?`${m.hs} : ${m.as}`:'VS'}</div></div>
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
function getPuckTeamTotals(teamId){
 const total={gp:0,sog:0,passes:0,entries:0,exits:0,takeaways:0,turnovers:0,possession:0,goals:0,assists:0,xg:0};
 for(const m of data.matches.filter(x=>x.status==='played'&&x.puckStats)){
  const side=m.home===teamId?'home':m.away===teamId?'away':null;if(!side)continue;
  total.gp++;
  const redIsHome=m.puckStats.redTeamIs==='home';
  const color=(side==='home')===(redIsHome)?'Red':'Blue';
  const prefix=color.toLowerCase();const ts=m.puckStats.teamStats||{};
  total.sog+=Number(ts[prefix+'TeamSogs']||0);total.passes+=Number(ts[prefix+'TeamPasses']||0);
  total.entries+=Number(ts[prefix+'OZEntries']||0);total.exits+=Number(ts[prefix+'DZExits']||0);
  total.takeaways+=Number(ts[prefix+'Takeaways']||0);total.turnovers+=Number(ts[prefix+'Turnovers']||0);
  total.possession+=Number(ts[prefix+'TeamPossessionTime']||0);
  const players=(m.puckStats.players||[]).filter(p=>p.team===color);
  total.goals+=players.reduce((n,p)=>n+Number(p.goals||0),0);total.assists+=players.reduce((n,p)=>n+Number(p.assists||0),0);total.xg+=players.reduce((n,p)=>n+Number(p.xg||0),0);
 }
 return total;
}
function aggregatePuckPlayers(){
 const map=new Map();
 for(const m of data.matches.filter(x=>x.status==='played'&&x.puckStats))for(const p of m.puckStats.players||[]){
  if(!p.name||!['Red','Blue'].includes(p.team))continue;
  const id=p.steamId||p.name;let x=map.get(id);
  if(!x){x={id,name:p.name,team:new Set(),gp:0,g:0,a:0,sog:0,xg:0,toi:0,saves:0,shotsFaced:0,goalsAllowed:0,gsax:0};map.set(id,x)}
  x.team.add(name(p.team==='Red'?(m.puckStats.redTeamIs==='home'?m.home:m.away):(m.puckStats.redTeamIs==='home'?m.away:m.home)));
  x.gp++;x.g+=Number(p.goals||0);x.a+=Number(p.assists||0);x.sog+=Number(p.sog||0);x.xg+=Number(p.xg||0);x.toi+=Number(p.timeOnIce||0);x.saves+=Number(p.saves||0);x.shotsFaced+=Number(p.shotsFaced||0);x.goalsAllowed+=Number(p.goalsAllowed||0);x.gsax+=Number(p.gsax||0);
 }
 return [...map.values()].map(x=>({...x,team:[...x.team].join(', '),pts:x.g+x.a,svPct:x.shotsFaced?x.saves/x.shotsFaced:0}));
}
function renderExtraPages(){
 const directory=document.getElementById('teamDirectory');
 if(directory)directory.innerHTML=data.teams.map(t=>`<article class="team-card">${crestMarkup(t.name)}<div><b>${esc(t.name)}</b><small>${esc(cupName(t.tournament))} • PRESEASON</small></div></article>`).join('')||'<div class="empty">Команд пока нет.</div>';
 const played=data.matches.filter(m=>m.status==='played'),puckMatches=played.filter(m=>m.puckStats),goals=played.reduce((n,m)=>n+Number(m.hs||0)+Number(m.as||0),0);
 const cards=document.getElementById('statsCards');
 if(cards)cards.innerHTML=`<div class="panel"><div class="metric">${played.length}</div><div class="metriclabel">Сыграно матчей</div></div><div class="panel"><div class="metric">${goals}</div><div class="metriclabel">Заброшено шайб</div></div><div class="panel"><div class="metric">${puckMatches.length}</div><div class="metriclabel">Протоколов Puck</div></div><div class="panel"><div class="metric">${aggregatePuckPlayers().length}</div><div class="metriclabel">Игроков в статистике</div></div>`;
 const leaders=document.getElementById('statsLeaders');
 if(leaders){const rows=data.teams.map(t=>({team:t.name,...getPuckTeamTotals(t.id)})).filter(x=>x.gp).sort((a,b)=>b.goals-a.goals||b.sog-a.sog);
 leaders.innerHTML=rows.length?`<table class="stats-table"><thead><tr><th>Команда</th><th>И</th><th>Броски</th><th>Голы</th><th>Передачи</th><th>Входы</th><th>Выходы</th><th>Перехваты</th><th>Потери</th><th>Владение</th><th>xG</th></tr></thead><tbody>${rows.map(x=>`<tr><td><b>${esc(x.team)}</b></td><td>${x.gp}</td><td>${x.sog}</td><td>${x.goals}</td><td>${x.passes}</td><td>${x.entries}</td><td>${x.exits}</td><td>${x.takeaways}</td><td>${x.turnovers}</td><td>${Math.round(x.possession)}с</td><td>${x.xg.toFixed(2)}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Командная аналитика появится после загрузки файлов Puck.</div>';
 }
 const players=aggregatePuckPlayers().sort((a,b)=>b.pts-a.pts||b.g-a.g||b.xg-a.xg),pl=document.getElementById('playerLeaders');
 if(pl)pl.innerHTML=players.length?`<table class="stats-table"><thead><tr><th>Игрок</th><th>Команда</th><th>И</th><th>Г</th><th>П</th><th>О</th><th>Броски</th><th>xG</th><th>Сейвы</th><th>SV%</th><th>GSAx</th></tr></thead><tbody>${players.slice(0,40).map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.team)}</td><td>${x.gp}</td><td>${x.g}</td><td>${x.a}</td><td><b>${x.pts}</b></td><td>${x.sog}</td><td>${x.xg.toFixed(2)}</td><td>${x.saves}</td><td>${x.shotsFaced?(x.svPct*100).toFixed(1)+'%':'—'}</td><td>${x.gsax.toFixed(2)}</td></tr>`).join('')}</tbody></table>`:'<div class="empty">Индивидуальная статистика появится после загрузки файлов Puck.</div>';
}
function openMatchDetails(id){
 const m=data.matches.find(x=>x.id===id);if(!m)return;
 const home=name(m.home),away=name(m.away),p=m.puckStats,modal=document.getElementById('matchDetailsModal'),content=document.getElementById('matchDetailsContent');
 let html=`<div class="eyebrow">${esc(cupName(m.tournament))} • ${esc(m.round||'МАТЧ')}</div><div class="detail-teams"><div>${crestMarkup(home)}<br><b>${esc(home)}</b></div><div><div class="detail-score">${m.hs} : ${m.as}</div><small>${datefmt(m.date)}${m.technical?' • ТЕХНИЧЕСКОЕ ПОРАЖЕНИЕ':''}</small></div><div>${crestMarkup(away)}<br><b>${esc(away)}</b></div></div>`;
 if(m.technical)html+='<div class="detail-section"><p class="muted">Технический результат. Игровая статистика не начислялась.</p></div>';
 else if(p){
  const ts=p.teamStats||{},redHome=p.redTeamIs==='home',sideColor=(side)=>((side==='home')===redHome?'red':'blue'),teamStat=(side,key)=>Number(ts[sideColor(side)+key]||0);
  const metrics=[['Броски в створ','TeamSogs'],['Передачи','TeamPasses'],['Выходы из зоны','DZExits'],['Входы в зону','OZEntries'],['Перехваты','Takeaways'],['Потери','Turnovers']];
  html+=`<div class="detail-section"><h4>Командная статистика</h4><table class="detail-table"><thead><tr><th>Показатель</th><th>${esc(home)}</th><th>${esc(away)}</th></tr></thead><tbody>${metrics.map(([label,key])=>`<tr><td>${label}</td><td>${teamStat('home',key)}</td><td>${teamStat('away',key)}</td></tr>`).join('')}<tr><td>Время владения</td><td>${Math.round(teamStat('home','TeamPossessionTime'))} сек.</td><td>${Math.round(teamStat('away','TeamPossessionTime'))} сек.</td></tr></tbody></table></div>`;
  const players=(p.players||[]).filter(x=>x.team==='Red'||x.team==='Blue');const playerTeam=x=>((x.team==='Red')===redHome?home:away);
  html+=`<div class="detail-section"><h4>Игроки</h4><table class="detail-table"><thead><tr><th>Игрок</th><th>Команда</th><th>Поз.</th><th>Г</th><th>П</th><th>Броски</th><th>xG</th><th>+/-</th><th>Время</th><th>Сейвы</th><th>SV%</th></tr></thead><tbody>${players.sort((a,b)=>(Number(b.goals||0)+Number(b.assists||0))-(Number(a.goals||0)+Number(a.assists||0))).map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(playerTeam(x))}</td><td>${esc(x.position||'')}</td><td>${Number(x.goals||0)}</td><td>${Number(x.assists||0)}</td><td>${Number(x.sog||0)}</td><td>${Number(x.xg||0).toFixed(2)}</td><td>${Number(x.plusMinus||0)>0?'+':''}${Number(x.plusMinus||0)}</td><td>${Math.round(Number(x.timeOnIce||0)/60)}:${String(Math.round(Number(x.timeOnIce||0)%60)).padStart(2,'0')}</td><td>${x.saves??'—'}</td><td>${x.saveperc!==undefined?(Number(x.saveperc)*100).toFixed(1)+'%':'—'}</td></tr>`).join('')}</tbody></table></div>`;
  const ids=new Map(players.map(x=>[x.steamId,x.name]));const goals=p.goals||[];
  html+=`<div class="detail-section"><h4>Голевые события</h4>${goals.length?`<table class="detail-table"><thead><tr><th>Период</th><th>Время</th><th>Команда</th><th>Гол</th><th>Передачи</th><th>Решающий</th></tr></thead><tbody>${goals.map(g=>`<tr><td>${g.period||'—'}</td><td>${Math.floor(Number(g.gameTime||0)/60)}:${String(Math.floor(Number(g.gameTime||0)%60)).padStart(2,'0')}</td><td>${g.team==='Red'?esc(redHome?home:away):esc(redHome?away:home)}</td><td>${esc(ids.get(g.scorer)||'—')}</td><td>${[g.primaryAssist,g.secondaryAssist].filter(Boolean).map(id=>esc(ids.get(id)||'—')).join(', ')||'—'}</td><td>${g.gwg?'Да':'—'}</td></tr>`).join('')}</tbody></table>`:'<p class="muted">Голевые события не переданы в протоколе.</p>'}</div>`;
  const stars=p.stars||{};if(Object.keys(stars).length)html+=`<div class="detail-section"><h4>Звёзды матча</h4><div class="detail-grid">${['1','2','3'].filter(k=>stars[k]).map(k=>`<div class="detail-metric"><b>${k}★ ${esc(ids.get(stars[k])||'Игрок')}</b><small>Звезда матча</small></div>`).join('')}</div></div>`;
  html+=`<div class="detail-section"><small class="muted">Источник: ${esc(p.sourceFile||'Puck JSON')} • Вбрасывания исключены.</small></div>`;
 }else html+='<div class="detail-section"><p class="muted">Для этого матча сохранён только итоговый счёт без игрового протокола.</p></div>';
 content.innerHTML=html;modal.classList.add('open');modal.setAttribute('aria-hidden','false');
}
document.getElementById('resultMatches')?.addEventListener('click',e=>{const card=e.target.closest('[data-match-id]');if(card)openMatchDetails(card.dataset.matchId)});
document.getElementById('matchDetailsModal')?.addEventListener('click',e=>{if(e.target.hasAttribute('data-close-match')){const m=document.getElementById('matchDetailsModal');m.classList.remove('open');m.setAttribute('aria-hidden','true')}});
function render(){ensureCupData();const s=stats(),played=data.matches.filter(m=>m.status==='played'),upcoming=data.matches.filter(m=>m.status!=='played').sort((a,b)=>(a.date||'').localeCompare(b.date||''));document.getElementById('teamCount').textContent=data.teams.length;document.getElementById('gameCount').textContent=played.length;document.getElementById('homeTeams').textContent=data.teams.length;document.getElementById('homeGames').textContent=played.length;document.getElementById('homeLeader').textContent=s[0]?.name||'—';

CUPS.forEach(c=>{const body=document.getElementById('standings-'+c.id);if(!body)return;const rows=stats(c.id);body.innerHTML=rows.map((x,i)=>`<tr><td><span class="rank-pill">${i+1}</span></td><td><div class="team-cell">${crestMarkup(x.name)}<div><div class="teamname">${esc(x.name)}</div></div></div></td><td>${x.gp}</td><td>${x.w}</td><td>${x.otw}</td><td>${x.otl}</td><td>${x.l}</td><td>${x.gf}:${x.ga}</td><td class="points">${x.pts}</td></tr>`).join('')||'<tr><td colspan="9">Команды не назначены</td></tr>';});
document.getElementById('homeMatches').innerHTML=upcoming.slice(0,3).map(matchCard).join('')||'<div class="empty">Календарь пока пуст. Матчи появятся после добавления в админке.</div>';document.getElementById('homeResults').innerHTML=played.slice(-3).reverse().map(matchCard).join('')||'<div class="empty">Пока нет сыгранных матчей.</div>';
const filter=document.getElementById('calendarTeam').value,status=document.getElementById('calendarStatus').value,cupFilter=document.getElementById('calendarTournament').value;let cal=data.matches.filter(m=>(!cupFilter||m.tournament===cupFilter)&&(!filter||m.home===filter||m.away===filter)&&(!status||m.status===status)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));document.getElementById('calendarMatches').innerHTML=cal.map(matchCard).join('')||'<div class="empty">Матчи не найдены.</div>';document.getElementById('resultMatches').innerHTML=played.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')).map(matchCard).join('')||'<div class="empty">Итогов пока нет.</div>';
const cupSel=document.getElementById('calendarTournament'),activeCup=cupSel.value;const opts=data.teams.filter(t=>!activeCup||t.tournament===activeCup).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');document.getElementById('calendarTeam').innerHTML='<option value="">Все команды</option>'+opts;document.getElementById('calendarTeam').value=filter;const matchCup=document.getElementById('matchTournament')?.value||'challenge';const matchOpts=data.teams.filter(t=>t.tournament===matchCup).map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');document.getElementById('matchHome').innerHTML=matchOpts;document.getElementById('matchAway').innerHTML=matchOpts;document.getElementById('resultMatch').innerHTML=data.matches.filter(m=>m.status!=='played').map(m=>`<option value="${m.id}">${esc(name(m.home))} — ${esc(name(m.away))} (${datefmt(m.date)})</option>`).join('')||'<option value="">Нет матчей для ввода</option>';
renderExtraPages();if(isAdmin)renderAdmin()}
document.getElementById('calendarTeam').onchange=render;document.getElementById('calendarStatus').onchange=render;document.getElementById('calendarTournament').onchange=()=>{document.getElementById('calendarTeam').value='';render()};document.getElementById('matchTournament').onchange=render;
document.getElementById('loginBtn').onclick=async()=>{try{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:document.getElementById('adminPassword').value})});const result=await r.json();if(!r.ok)throw new Error(result.error||'Неверный пароль');adminToken=result.token;isAdmin=true;document.getElementById('loginPanel').style.display='none';document.getElementById('adminContent').style.display='block';renderAdmin()}catch(e){alert(e.message)}};
document.getElementById('addTeam').onclick=()=>{let n=document.getElementById('newTeam').value.trim();if(!n)return alert('Введите название команды');if(data.teams.some(t=>t.name.toLowerCase()===n.toLowerCase()))return alert('Такая команда уже есть');const counts=CUPS.map(c=>data.teams.filter(t=>t.tournament===c.id).length);const target=CUPS[counts.indexOf(Math.min(...counts))].id;data.teams.push({id:'t'+Date.now(),name:n,tournament:target});document.getElementById('newTeam').value='';save()};
document.getElementById('addMatch').onclick=()=>{let home=document.getElementById('matchHome').value,away=document.getElementById('matchAway').value,date=document.getElementById('matchDate').value;if(!home||!away||home===away)return alert('Выберите две разные команды');if(!date)return alert('Укажите дату матча');data.matches.push({id:'m'+Date.now(),home,away,date,round:document.getElementById('matchRound').value.trim(),status:'scheduled',tournament:document.getElementById('matchTournament').value});save();alert('Матч добавлен в календарь')};
document.getElementById('saveResult').onclick=()=>{let m=data.matches.find(x=>x.id===document.getElementById('resultMatch').value),hs=document.getElementById('homeScore').value,as=document.getElementById('awayScore').value;if(!m)return alert('Нет выбранного матча');if(hs===''||as===''||Number(hs)<0||Number(as)<0||Number(hs)===Number(as))return alert('Введите корректный счёт с победителем');m.hs=Number(hs);m.as=Number(as);m.winType=document.getElementById('winType').value;m.status='played';save();document.getElementById('homeScore').value='';document.getElementById('awayScore').value='';alert('Результат сохранён. Таблица пересчитана автоматически.')};
function renderAdmin(){if(!isAdmin)return;document.getElementById('teamAdminList').innerHTML=data.teams.map(t=>`<div class="adminrow"><b>${esc(t.name)}</b><span class="muted">${cupName(t.tournament)}</span><button class="danger" onclick="deleteTeam('${t.id}')">Удалить</button></div>`).join('');document.getElementById('matchAdminList').innerHTML=data.matches.map(m=>`<div class="adminrow"><span><b>${esc(name(m.home))} — ${esc(name(m.away))}</b><br><span class="muted">${datefmt(m.date)} • ${m.status==='played'?m.hs+':'+m.as:'Ожидает'}</span></span><button class="danger" onclick="deleteMatch('${m.id}')">Удалить</button></div>`).join('')||'<div class="empty">Матчей пока нет.</div>'}
window.deleteTeam=id=>{if(data.matches.some(m=>m.home===id||m.away===id))return alert('Сначала удалите матчи этой команды.');if(confirm('Удалить команду?')){data.teams=data.teams.filter(t=>t.id!==id);save()}};
window.deleteMatch=id=>{if(confirm('Удалить матч?')){data.matches=data.matches.filter(m=>m.id!==id);save()}};
document.getElementById('logout').onclick=()=>{fetch('/api/logout',{method:'POST',headers:{'Authorization':'Bearer '+adminToken}});adminToken=null;isAdmin=false;document.getElementById('adminContent').style.display='none';document.getElementById('loginPanel').style.display='block';document.getElementById('adminPassword').value='';showPage('home')};
document.getElementById('changePass').onclick=async()=>{let p=prompt('Введите новый пароль (не менее 12 символов):');if(!p)return;if(p.length<12)return alert('Пароль должен содержать не менее 12 символов.');try{const r=await fetch('/api/change-password',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+adminToken},body:JSON.stringify({password:p})});const x=await r.json();if(!r.ok)throw new Error(x.error);alert('Пароль изменён на сервере.')}catch(e){alert(e.message)}};
document.getElementById('exportData').onclick=()=>{let blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rpl-data.json';a.click();URL.revokeObjectURL(a.href)};
document.getElementById('importFile').onchange=async e=>{try{let d=JSON.parse(await e.target.files[0].text());if(!Array.isArray(d.teams)||!Array.isArray(d.matches))throw 0;if(confirm('Заменить текущие данные импортированными?')){data=d;save()}}catch(err){alert('Не удалось прочитать файл RPL JSON')}e.target.value=''};
render();
routeFromPath();
loadData();
