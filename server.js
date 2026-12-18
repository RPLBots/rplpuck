const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Pool } = require("pg");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: false } : false });
const DEFAULT_TEAMS = ['Автомобилист','Адмирал','Амур','Динамо Москва','Лада','Локомотив','Металлург','Нефтехимик','Салават Юлаев','Сибирь','Торпедо','Трактор','ЦСКА'];
const sessions = new Map();
const loginAttempts = new Map();
const MIME = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".ico":"image/x-icon"};

function send(res, status, body, type="application/json; charset=utf-8") { res.writeHead(status, {"Content-Type":type,"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"}); res.end(typeof body==="string"?body:JSON.stringify(body)); }
function readBody(req) { return new Promise((resolve,reject)=>{let raw="";req.on("data",c=>{raw+=c;if(raw.length>2e6){reject(new Error("Payload too large"));req.destroy();}});req.on("end",()=>{try{resolve(raw?JSON.parse(raw):{});}catch{reject(new Error("Invalid JSON"));}});req.on("error",reject);});}
function hashPassword(password, salt=crypto.randomBytes(16).toString("hex")) { const hash=crypto.scryptSync(password,salt,64).toString("hex"); return `${salt}:${hash}`; }
function verifyPassword(password, stored) { if(!stored)return false;const [salt,hex]=stored.split(":");const actual=crypto.scryptSync(password,salt,64);const expected=Buffer.from(hex,"hex");return actual.length===expected.length&&crypto.timingSafeEqual(actual,expected); }
function tokenFor(req) { const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");return token&&sessions.has(token)?token:null; }
function requireAdmin(req,res) { if(!tokenFor(req)){send(res,401,{error:"Требуется авторизация администратора"});return false;}return true; }

async function initDb() {
  await pool.query(`CREATE TABLE IF NOT EXISTS teams(id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, home TEXT NOT NULL, away TEXT NOT NULL, match_date TEXT, round TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'scheduled', home_score INTEGER, away_score INTEGER, win_type TEXT)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
  // Полный снимок состояния лиги: сохраняет не только известные поля,
  // но и любые дополнительные поля/разделы, добавленные в приложении в будущем.
  await pool.query(`CREATE TABLE IF NOT EXISTS league_state(id SMALLINT PRIMARY KEY CHECK (id = 1), payload JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);

  const count=await pool.query("SELECT COUNT(*)::int AS n FROM teams");
  if(count.rows[0].n===0){
    for(let i=0;i<DEFAULT_TEAMS.length;i++)
      await pool.query("INSERT INTO teams(id,name) VALUES($1,$2) ON CONFLICT DO NOTHING",["khl"+i,DEFAULT_TEAMS[i]]);
  }

  // Однократная миграция уже существующих команд и матчей в единый JSONB-снимок.
  const snapshot=await pool.query("SELECT 1 FROM league_state WHERE id=1");
  if(!snapshot.rowCount) {
    const [t,m]=await Promise.all([
      pool.query("SELECT id,name FROM teams ORDER BY name"),
      pool.query(`SELECT id,home,away,match_date AS date,round,status,home_score AS hs,away_score AS "as",win_type AS "winType" FROM matches ORDER BY match_date NULLS LAST`)
    ]);
    const initial={
      teams:t.rows,
      matches:m.rows.map(x=>({...x,hs:x.hs===null?undefined:x.hs,as:x.as===null?undefined:x.as,winType:x.winType||undefined}))
    };
    await pool.query("INSERT INTO league_state(id,payload) VALUES(1,$1::jsonb) ON CONFLICT(id) DO NOTHING",[JSON.stringify(initial)]);
  }

  // Initialize the three preseason cups once. Team allocation is shuffled and then
  // persisted in the league snapshot, so every visitor sees the same draw.
  const stateRow = await pool.query("SELECT payload FROM league_state WHERE id=1");
  if (stateRow.rowCount) {
    const state = stateRow.rows[0].payload || {};
    const cups = ["challenge", "fphl", "opening"];
    if (Array.isArray(state.teams) && state.teams.length && (state.teams.some(t => !t.tournament) || (state.matches || []).some(m => !m.tournament))) {
      if (state.teams.some(t => !t.tournament)) {
        const shuffled = state.teams.slice().sort(() => Math.random() - 0.5);
        shuffled.forEach((team, index) => {
          team.tournament = index < 4 ? cups[0] : index < 8 ? cups[1] : cups[2];
        });
      }
      state.matches = Array.isArray(state.matches) ? state.matches : [];
      for (const match of state.matches) {
        if (!match.tournament) {
          match.tournament = state.teams.find(t => t.id === match.home)?.tournament || cups[0];
        }
      }
      await pool.query("UPDATE league_state SET payload=$1::jsonb,updated_at=NOW() WHERE id=1", [JSON.stringify(state)]);
    }
  }

  // Railway ADMIN_PASSWORD is synchronized only when its value changes.
  // This updates stale credentials without resetting a password changed in the admin UI
  // on every ordinary restart.
  const envPassword = process.env.ADMIN_PASSWORD;
  if (!envPassword || envPassword.length < 8) {
    console.warn("ADMIN_PASSWORD is missing or shorter than 8 characters. Admin login may be unavailable.");
  } else {
    const envFingerprint = crypto.createHash("sha256").update(envPassword, "utf8").digest("hex");
    const savedFingerprint = await pool.query("SELECT value FROM app_settings WHERE key='admin_password_env_fingerprint'");
    if (!savedFingerprint.rowCount || savedFingerprint.rows[0].value !== envFingerprint) {
      await pool.query(
        "INSERT INTO app_settings(key,value) VALUES('admin_password_hash',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
        [hashPassword(envPassword)]
      );
      await pool.query(
        "INSERT INTO app_settings(key,value) VALUES('admin_password_env_fingerprint',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",
        [envFingerprint]
      );
      console.log("Admin password synchronized from Railway ADMIN_PASSWORD.");
    }
  }
}
async function getData(){
  const r=await pool.query("SELECT payload FROM league_state WHERE id=1");
  if(r.rowCount) return r.rows[0].payload;
  const [t,m]=await Promise.all([
    pool.query("SELECT id,name FROM teams ORDER BY name"),
    pool.query(`SELECT id,home,away,match_date AS date,round,status,home_score AS hs,away_score AS "as",win_type AS "winType" FROM matches ORDER BY match_date NULLS LAST`)
  ]);
  return {teams:t.rows,matches:m.rows.map(x=>({...x,hs:x.hs===null?undefined:x.hs,as:x.as===null?undefined:x.as,winType:x.winType||undefined}))};
}
async function replaceData(data){
  if(!data || typeof data!=="object" || !Array.isArray(data.teams) || !Array.isArray(data.matches) || data.teams.length>500 || data.matches.length>10000)
    throw new Error("Некорректный набор данных");
  const teamIds=new Set(data.teams.map(t=>String(t.id)));
  for(const t of data.teams) {
    if(!t || !t.id || !String(t.name||"").trim()) throw new Error("У каждой команды должны быть ID и название");
  }
  for(const m of data.matches) {
    if(!m || !m.id || !teamIds.has(String(m.home)) || !teamIds.has(String(m.away)) || m.home===m.away)
      throw new Error("Матч содержит неизвестную или одинаковую команду");
    if(m.status==="played" && (!Number.isInteger(Number(m.hs)) || !Number.isInteger(Number(m.as)) || Number(m.hs)<0 || Number(m.as)<0))
      throw new Error("У завершённого матча должен быть корректный итоговый счёт");
  }

  // В одной транзакции обновляем нормализованные таблицы и полный JSONB-снимок.
  // JSONB нужен, чтобы не терять дополнительные поля результатов/матчей/команд.
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("DELETE FROM matches");
    await client.query("DELETE FROM teams");
    for(const t of data.teams)
      await client.query("INSERT INTO teams(id,name) VALUES($1,$2)",[String(t.id),String(t.name).trim().slice(0,120)]);
    for(const m of data.matches)
      await client.query(
        `INSERT INTO matches(id,home,away,match_date,round,status,home_score,away_score,win_type)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [String(m.id),String(m.home),String(m.away),m.date||null,m.round||"",m.status==="played"?"played":"scheduled",m.hs??null,m.as??null,m.winType||null]
      );
    await client.query(
      `INSERT INTO league_state(id,payload,updated_at) VALUES(1,$1::jsonb,NOW())
       ON CONFLICT(id) DO UPDATE SET payload=EXCLUDED.payload,updated_at=NOW()`,
      [JSON.stringify(data)]
    );
    await client.query("COMMIT");
  } catch(e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
function sendFile(res,file){fs.readFile(file,(err,body)=>{if(err)return send(res,404,"Not found","text/plain; charset=utf-8");res.writeHead(200,{"Content-Type":MIME[path.extname(file).toLowerCase()]||"application/octet-stream","X-Content-Type-Options":"nosniff"});res.end(body);});}

const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,"http://localhost"), pathname=url.pathname;
  if(pathname==="/health"||pathname==="/healthz")return send(res,200,"ok","text/plain; charset=utf-8");
  if(pathname==="/api/data"&&req.method==="GET")return send(res,200,await getData());
  if(pathname==="/api/login"&&req.method==="POST"){
   const ip=req.socket.remoteAddress||"unknown", now=Date.now(), attempts=loginAttempts.get(ip)||{count:0,until:0};
   if(attempts.until>now)return send(res,429,{error:"Слишком много попыток. Попробуйте позже."});
   const {password}=await readBody(req);const r=await pool.query("SELECT value FROM app_settings WHERE key='admin_password_hash'");
   if(!r.rowCount||!verifyPassword(String(password||""),r.rows[0].value)){
    attempts.count++;if(attempts.count>=8){attempts.until=now+15*60*1000;attempts.count=0;}loginAttempts.set(ip,attempts);
    return send(res,401,{error:"Неверный пароль"});
   }
   loginAttempts.delete(ip);const token=crypto.randomBytes(32).toString("hex");sessions.set(token,true);return send(res,200,{token});
  }
  if(pathname==="/api/logout"&&req.method==="POST"){const token=tokenFor(req);if(token)sessions.delete(token);return send(res,200,{ok:true});}
  if(pathname==="/api/data"&&req.method==="PUT"){
   if(!requireAdmin(req,res))return;const body=await readBody(req);await replaceData(body);return send(res,200,{ok:true,data:await getData()});
  }
  if(pathname==="/api/change-password"&&req.method==="POST"){
   if(!requireAdmin(req,res))return;const {password}=await readBody(req);if(typeof password!=="string"||password.length<8)return send(res,400,{error:"Пароль должен содержать не менее 8 символов"});
   await pool.query("INSERT INTO app_settings(key,value) VALUES('admin_password_hash',$1) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value",[hashPassword(password)]);return send(res,200,{ok:true});
  }
  if(req.method!=="GET"&&req.method!=="HEAD")return send(res,405,"Method not allowed","text/plain; charset=utf-8");
  if(pathname==="/adminka"||pathname==="/adminka/")return sendFile(res,path.join(ROOT,"adminka.html"));
  const requested=path.resolve(ROOT,"."+decodeURIComponent(pathname));
  if(!requested.startsWith(ROOT+path.sep)&&requested!==ROOT)return send(res,403,"Forbidden","text/plain; charset=utf-8");
  fs.stat(requested,(err,stat)=>{if(!err&&stat.isFile())return sendFile(res,requested);if(!err&&stat.isDirectory())return sendFile(res,path.join(requested,"index.html"));return sendFile(res,path.join(ROOT,"index.html"));});
 }catch(e){console.error(e);if(!res.headersSent)send(res,500,{error:"Внутренняя ошибка сервера"});}
});
initDb().then(()=>server.listen(PORT,"0.0.0.0",()=>console.log(`RPL listening on ${PORT}`))).catch(e=>{console.error("Database initialization failed:",e);process.exit(1);});
