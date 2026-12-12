(function(w){'use strict';
function render(target,opt){
var root=typeof target==='string'?document.querySelector(target):target;
if(!root)throw Error('Whipcha target not found');
if(!opt||!opt.apiUrl||!opt.sitekey)throw Error('Whipcha requires apiUrl and sitekey');
var api=opt.apiUrl.replace(/\/$/,''),id=null,busy=false;
root.innerHTML='<div class="whipcha-box"><b>Verify you are human</b><div class="whipcha-question" aria-live="polite">Loading…</div><input class="whipcha-answer" inputmode="numeric" autocomplete="off" aria-label="Answer" placeholder="Your answer"><div class="whipcha-actions"><button class="whipcha-submit" type="button">Verify</button><button class="whipcha-refresh" type="button">New challenge</button></div><div class="whipcha-message" role="status" aria-live="polite"></div></div>';
var q=root.querySelector('.whipcha-question'),a=root.querySelector('.whipcha-answer'),m=root.querySelector('.whipcha-message'),s=root.querySelector('.whipcha-submit'),r=root.querySelector('.whipcha-refresh');
function say(t,c){m.textContent=t;m.className='whipcha-message '+(c||'')}
async function post(path,data){var res=await fetch(api+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(Object.assign({sitekey:opt.sitekey},data))});var d=await res.json();if(!res.ok)throw Error(d.error||'Request failed');return d}
async function load(){if(busy)return;busy=true;s.disabled=r.disabled=true;q.textContent='Loading challenge…';a.value='';say('');try{var d=await post('/api/challenge',{});id=d.challengeId;q.textContent=d.question;a.focus()}catch(e){id=null;q.textContent='Challenge unavailable';say(e.message,'error')}finally{busy=false;s.disabled=r.disabled=false}}
async function verify(){if(busy||!id)return;if(!a.value.trim()){say('Enter your answer.','error');return}busy=true;s.disabled=r.disabled=true;say('Checking…');try{var d=await post('/api/verify',{challengeId:id,answer:a.value.trim()});id=null;q.textContent='✓ Verification complete';a.disabled=true;say('You are verified.','success');if(typeof opt.onSuccess==='function')opt.onSuccess(d.token)}catch(e){id=null;say((e.message||'Verification failed.')+' Select New challenge to try again.','error')}finally{busy=false;s.disabled=r.disabled=false}}
s.addEventListener('click',verify);a.addEventListener('keydown',function(e){if(e.key==='Enter')verify()});r.addEventListener('click',function(){a.disabled=false;load()});load();return{reset:function(){a.disabled=false;load()}}
}w.Whipcha={render:render};})(window);