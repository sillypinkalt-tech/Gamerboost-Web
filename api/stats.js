import {read,settingsKey} from '../lib/core.js';
import pg from 'pg';
let pool;
const count = x => Number.isSafeInteger(x) && x >= 0 ? x : 0;
const str = x => typeof x === 'string' ? x.slice(0,120) : '';
const img = x => { try { const u=new URL(x); return u.protocol==='https:' && ['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname) ? u.href : null; } catch { return null; } };
export default async function handler(req,res) {
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 try {
 const id=process.env.WEBSITE_GUILD_ID;
 if(!/^\d{17,20}$/.test(id||'') || !process.env.DATABASE_URL || !process.env.DATABASE_CA_CERT) throw Error('Configuration missing');
 if(!pool){const u=new URL(process.env.DATABASE_URL); for(const k of ['sslmode','sslcert','sslkey','sslrootcert','uselibpqcompat'])u.searchParams.delete(k); pool=new pg.Pool({connectionString:u.href,ssl:{rejectUnauthorized:true,ca:process.env.DATABASE_CA_CERT.replace(/\\n/g,'\n')},max:1,connectionTimeoutMillis:8000,idleTimeoutMillis:10000});pool.on('error',()=>{});}
 const {rows}=await pool.query('SELECT content FROM public.boost_storage WHERE storage_key=$1',['website-'+id+'.json']);
 if(!rows.length)return res.status(503).json({error:'Waiting for bot snapshot'});
 const s=JSON.parse(rows[0].content); if(s.schema!==1||s.guildId!==id||!Array.isArray(s.staff))throw Error('Invalid snapshot');
 const cfg=await read(settingsKey())||{}; return res.status(200).json({appearance:{title:cfg.title,headline:cfg.headline,description:cfg.description,color:cfg.color},historicalCompleted:count(cfg.historicalCompleted),historicalVouches:count(cfg.historicalVouches),name:str(s.name),brand:str(s.brand),icon:img(s.icon),memberCount:count(s.memberCount),trackedCompleted:count(s.trackedCompleted),updatedAt:str(s.updatedAt),staff:s.staff.map(m=>({id:str(m.id),name:str(cfg.staff?.[m.id]?.name||m.name),extra:cfg.staff?.[m.id]||null,avatar:img(m.avatar),trackedClaimed:count(m.trackedClaimed),trackedCompleted:count(m.trackedCompleted),importedClaimed:count(m.importedClaimed),importedCompleted:count(m.importedCompleted),vouches:count(m.vouches),verifiedVouches:count(m.verifiedVouches)})),vouches:Array.isArray(s.vouches)?s.vouches.slice(0,500).map(v=>({id:str(v.id),middlemanId:str(v.middlemanId),createdAt:str(v.createdAt),source:v.source==='previous-server'?'previous-server':'verified-trade',label:v.source==='previous-server'?'Previous Server':'Verified trade vouch',rating:typeof v.rating==='number'&&v.rating>=1&&v.rating<=5?v.rating:null})):[]});
 }catch(error){ console.error('Website stats failed:', error); return res.status(503).json({error:'Statistics temporarily unavailable'}); }
}
