import pg from 'pg';
import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
let pool; export const guild=()=>process.env.WEBSITE_GUILD_ID;
export function db(){if(!pool){const u=new URL(process.env.DATABASE_URL);for(const k of ['sslmode','sslcert','sslkey','sslrootcert','uselibpqcompat'])u.searchParams.delete(k);pool=new pg.Pool({connectionString:u.href,ssl:{rejectUnauthorized:true,ca:process.env.DATABASE_CA_CERT.replace(/\\n/g,'\n')},max:2,connectionTimeoutMillis:8000});pool.on('error',()=>{});}return pool;}
export async function read(key){const {rows}=await db().query('SELECT content FROM public.boost_storage WHERE storage_key=$1',[key]);return rows.length?JSON.parse(rows[0].content):null;}
export const settingsKey=()=>`web-settings-${guild()}.json`;
export const nonce=()=>randomBytes(32).toString('hex');
const mac=s=>createHmac('sha256',process.env.SESSION_SECRET).update(s).digest('hex');
export function sign(obj){const s=Buffer.from(JSON.stringify(obj)).toString('base64url');return s+'.'+mac(s);}
export function cookie(req,name){return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);}
export function session(req){try{const [s,m]=cookie(req,'gb_session').split('.');if(!m||m.length!==64||!timingSafeEqual(Buffer.from(m),Buffer.from(mac(s))))return null;const o=JSON.parse(Buffer.from(s,'base64url'));return o.exp>Date.now()&&/^\d{17,20}$/.test(o.id)?o:null;}catch{return null;}}
export const setCookie=(name,value,age)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
export async function discord(path,opts={}){const r=await fetch('https://discord.com/api/v10'+path,{...opts,headers:{Authorization:'Bot '+process.env.DISCORD_BOT_TOKEN,...opts.headers}});if(!r.ok)throw Error('Discord request failed');return r.status===204?null:r.json();}
export async function identity(req){const s=session(req);if(!s)return null;const g=await discord('/guilds/'+guild());const m=await discord(`/guilds/${guild()}/members/${s.id}`);return {id:s.id,name:m.nick||m.user.global_name||m.user.username,roles:m.roles,owner:g.owner_id===s.id};}
export function guard(req,res){res.setHeader('Cache-Control','no-store');if(req.method==='POST'&&req.headers.origin!==new URL(process.env.DISCORD_REDIRECT_URI).origin){res.status(403).json({error:'Invalid origin'});return false;}return true;}
