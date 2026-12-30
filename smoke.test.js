// Smoke test: starts the real bot/dashboard with a fake Discord token and checks the web API.
const {spawn}=require('child_process'),path=require('path'),os=require('os'),assert=require('assert');
const PORT=3999,B=`http://127.0.0.1:${PORT}`,DATA=path.join(os.tmpdir(),'zombi3-test-'+Date.now()+'.json');
const child=spawn(process.execPath,[path.join(__dirname,'..','index.js')],{stdio:'inherit',env:{...process.env,PORT:String(PORT),DISCORD_TOKEN:'invalid',OWNER_USER:'Tester',OWNER_PASSWORD:'owner-test-pass',DASHBOARD_USER:'admin',DASHBOARD_PASSWORD:'admin-test-pass',DATA_FILE:DATA}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function j(p,method,body,tok){
 const r=await fetch(B+p,{method:method||'GET',headers:{'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:body?JSON.stringify(body):undefined});
 let b={};try{b=await r.json()}catch{}return{s:r.status,b};
}
async function run(){
 let page=null;
 for(let i=0;i<30&&!page;i++){try{const r=await fetch(B+'/');if(r.ok)page=await r.text()}catch{}await sleep(500)}
 assert(page,'dashboard did not start');
 assert(page.includes('Zombi3 Bot'),'dashboard page missing branding');
 let r=await j('/api/login','POST',{username:'admin',password:'wrong'});assert.strictEqual(r.s,401,'wrong password must be rejected');
 r=await j('/api/login','POST',{username:'tester',password:'owner-test-pass'});assert.strictEqual(r.s,200,'owner login');assert.strictEqual(r.b.role,'owner');assert(r.b.expiresAt>Date.now(),'session expiry is returned');
 const own=r.b.token;
 r=await j('/api/me','GET',null,'nope');assert.strictEqual(r.s,401,'bad token rejected');
 r=await j('/api/login','POST',{username:'admin',password:'admin-test-pass'});assert.strictEqual(r.s,200,'admin login');
 const adm=r.b.token;r=await j('/api/accounts','GET',null,adm);assert.strictEqual(r.s,403,'admin cannot manage accounts');
 r=await j('/api/accounts','POST',{username:'mod1',password:'StrongPass1',perms:['mod']},own);assert.strictEqual(r.s,200,'create staff');
 r=await j('/api/login','POST',{username:'mod1',password:'StrongPass1'});assert.strictEqual(r.s,200,'staff login');
 const st=r.b.token;
 r=await j('/api/accounts','GET',null,st);assert.strictEqual(r.s,403,'staff cannot list accounts');
 r=await j('/api/guild/1/send','POST',{},st);assert.strictEqual(r.s,403,'staff without send permission blocked');
 r=await j('/api/accounts/mod1','DELETE',null,own);assert.strictEqual(r.s,200,'delete staff');
 r=await j('/api/login','POST',{username:'mod1',password:'StrongPass1'});assert.strictEqual(r.s,401,'deleted staff cannot log in');
}
run().then(()=>{console.log('ALL SMOKE TESTS PASSED');child.kill();try{require('fs').unlinkSync(DATA)}catch{};process.exit(0)}).catch(e=>{console.error('TEST FAILED:',e.message);child.kill();process.exit(1)});
