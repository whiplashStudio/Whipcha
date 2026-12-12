const enc = new TextEncoder();
const parse = s => { try { return JSON.parse(s || '{}'); } catch { return {}; } };
const origin = r => r.headers.get('Origin') || '';
const cors = o => ({'access-control-allow-origin':o,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type','vary':'Origin'});
const reply = (d,s=200,h={}) => new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
const b64 = a => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
async function sign(secret, data) { const k=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']); return b64(await crypto.subtle.sign('HMAC',k,enc.encode(data))); }
async function token(secret,p) { const body=b64(enc.encode(JSON.stringify(p))); return body+'.'+await sign(secret,body); }
async function decode(secret,t) { try { const [body,sig]=t.split('.'); if(await sign(secret,body)!==sig)return null; const p=JSON.parse(new TextDecoder().decode(un64(body))); return p.exp>Date.now()?p:null; } catch { return null; } }
export default { async fetch(req,env) {
 const u=new URL(req.url), o=origin(req);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors(o)});
 if(u.pathname==='/health')return reply({ok:true,service:'Whipcha',version:'1.0.0'});
 if(!u.pathname.startsWith('/api/'))return reply({error:'Not found'},404);
 if(!env.CHALLENGES||!env.WHIPCHA_SECRET)return reply({error:'Worker configuration missing.'},503);
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 let b;try{b=await req.json()}catch{return reply({error:'Invalid JSON'},400)}
 const key=String(b.sitekey||''), allow=parse(env.SITE_KEYS)[key]||[];
 if(!key||!(allow.includes('*')||allow.includes(o)))return reply({error:'Origin or site key not authorized.'},403,cors(o));
 if(u.pathname==='/api/challenge'){
  const x=crypto.getRandomValues(new Uint32Array(2)),a=x[0]%9+1,c=x[1]%9+1,sub=x[0]%2===0,lo=sub?Math.max(a,c):a,hi=sub?Math.min(a,c):c,op=sub?'-':'+',id=crypto.randomUUID();
  await env.CHALLENGES.put(id,JSON.stringify({answer:sub?lo-hi:lo+hi,key,origin:o}),{expirationTtl:120});
  return reply({challengeId:id,question:lo+' '+op+' '+hi+' = ?'},200,cors(o));
 }
 if(u.pathname==='/api/verify'){
  const id=String(b.challengeId||''),raw=await env.CHALLENGES.get(id,'json');
  if(!raw||raw.key!==key||raw.origin!==o)return reply({success:false,error:'Challenge expired. Please try again.'},400,cors(o));
  await env.CHALLENGES.delete(id);
  if(Number(b.answer)!==raw.answer)return reply({success:false,error:'Incorrect answer. Load a new challenge.'},400,cors(o));
  const t=await token(env.WHIPCHA_SECRET,{key,origin:o,iat:Date.now(),exp:Date.now()+300000,nonce:crypto.randomUUID()});
  return reply({success:true,token:t,expiresIn:300},200,cors(o));
 }
 if(u.pathname==='/api/siteverify'){
  const secrets=parse(env.SITE_SECRETS);if(!secrets[key]||b.secret!==secrets[key])return reply({success:false,error:'Invalid site secret.'},403);
  const p=await decode(env.WHIPCHA_SECRET,String(b.token||''));if(!p||p.key!==key)return reply({success:false,error:'Invalid or expired token.'},400);
  return reply({success:true,challenge_ts:new Date(p.iat).toISOString(),hostname:new URL(p.origin).hostname});
 }
 return reply({error:'Not found'},404,cors(o));
} };