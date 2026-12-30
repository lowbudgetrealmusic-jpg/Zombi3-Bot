// Farming Simulator server tracking (FS25 / FS22 / FS19 web stats feed). Built by Zombi3.
const dns=require('node:dns').promises,net=require('node:net');
function privateIp(ip){
 if(net.isIPv4(ip)){const a=ip.split('.').map(Number);return a[0]===0||a[0]===10||a[0]===127||a[0]===169&&a[1]===254||a[0]===172&&a[1]>=16&&a[1]<=31||a[0]===192&&a[1]===168||a[0]===100&&a[1]>=64&&a[1]<=127||a[0]===198&&(a[1]===18||a[1]===19)||a[0]>=224}
 if(net.isIPv6(ip)){const x=ip.toLowerCase();return x==='::'||x==='::1'||x.startsWith('fc')||x.startsWith('fd')||x.startsWith('fe8')||x.startsWith('fe9')||x.startsWith('fea')||x.startsWith('feb')||x.startsWith('::ffff:')}return true;
}
async function safeFeedUrl(raw){
 try{const u=new URL(raw);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname||u.hostname==='localhost'||u.hostname.endsWith('.local')||u.hostname.endsWith('.internal'))return false;
  const ips=net.isIP(u.hostname)?[u.hostname]:(await dns.lookup(u.hostname,{all:true,verbatim:true})).map(x=>x.address);return ips.length>0&&ips.every(ip=>!privateIp(ip));
 }catch{return false}
}
module.exports=({client,cfg,save,ok,P,S,EmbedBuilder})=>{
 const seen=new Map();
 const attr=(s,k)=>{const m=(s||'').match(new RegExp('\\b'+k+'="([^"]*)"'));return m?m[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'):null};
 function parse(xml){
  const sv=(xml.match(/<Server\b([^>]*)>/)||[])[1],sl=(xml.match(/<Slots\b([^>]*)>/)||[])[1];
  const players=[...xml.matchAll(/<Player\b([^>]*)>([^<]*)<\/Player>/g)].filter(m=>attr(m[1],'isUsed')!=='false'&&m[2].trim()).map(m=>({name:m[2].trim().replace(/&amp;/g,'&'),admin:attr(m[1],'isAdmin')==='true',mins:+attr(m[1],'uptime')||0}));
  return{name:attr(sv,'name')||'Server',map:attr(sv,'mapName')||'Unknown',game:attr(sv,'game')||'Farming Simulator',max:+attr(sl,'capacity')||0,used:+attr(sl,'numUsed')||players.length,players};
 }
 async function getStats(url){try{if(!await safeFeedUrl(url))return null;const r=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});return r.ok?parse(await r.text()):null}catch{return null}}
 const panel=st=>st?new EmbedBuilder().setTitle('🚜 '+st.name).setColor(0x57f287).addFields({name:'Players',value:`${st.used}/${st.max}`,inline:true},{name:'Map',value:st.map,inline:true},{name:'Online now',value:st.players.map(p=>(p.admin?'🛡️ ':'')+p.name+` (${p.mins}m)`).join('\n')||'Nobody online'}).setFooter({text:st.game}).setTimestamp()
  :new EmbedBuilder().setTitle('🚜 Server OFFLINE or unreachable').setColor(0xed4245).setTimestamp();
 function hist(c,n,e){c.fsHistory??=[];c.fsHistory.push({t:Date.now(),n,e});if(c.fsHistory.length>300)c.fsHistory.shift()}
 async function poll(g){
  const c=cfg(g.id),f=c.fs;if(!f?.url)return;
  const st=await getStats(f.url),ch=g.channels.cache.get(f.channel);
  if(ch){try{let m=f.messageId?await ch.messages.fetch(f.messageId).catch(()=>null):null;if(m)await m.edit({embeds:[panel(st)]});else{m=await ch.send({embeds:[panel(st)]});f.messageId=m.id;save()}}catch{}}
  if(!st)return;
  const now=new Set(st.players.map(p=>p.name)),prev=seen.get(g.id);
  if(prev){
   for(const p of st.players)if(!prev.has(p.name)){hist(c,p.name,'join');if(p.admin&&f.alerts)g.channels.cache.get(f.alerts)?.send(`🛡️ Admin logged in on **${st.name}**: **${p.name}**`).catch(()=>{})}
   for(const n of prev)if(!now.has(n))hist(c,n,'leave');
  }
  seen.set(g.id,now);
 }
 const cmd=new S().setName('fs').setDescription('Farming Simulator server tools')
  .addSubcommand(s=>s.setName('setup').setDescription('Link your server (staff)').addStringOption(o=>o.setName('url').setDescription('Link XML from your server web panel').setRequired(true)).addChannelOption(o=>o.setName('channel').setDescription('Channel for the live status panel').setRequired(true)).addChannelOption(o=>o.setName('alerts').setDescription('Channel for admin-login alerts')))
  .addSubcommand(s=>s.setName('status').setDescription('Server status'))
  .addSubcommand(s=>s.setName('players').setDescription('Who is online'))
  .addSubcommand(s=>s.setName('history').setDescription('Recent joins and leaves'))
  .addSubcommand(s=>s.setName('remove').setDescription('Unlink the server (staff)'));
 return{commands:[cmd],
  init(){setInterval(()=>client.guilds.cache.forEach(g=>poll(g).catch(()=>{})),60000)},
  handlers:{fs:async(i,c)=>{
   const sub=i.options.getSubcommand(),eph={ephemeral:true};
   if((sub==='setup'||sub==='remove')&&!i.memberPermissions.has(P.ManageGuild))return i.reply({content:'Staff only.',...eph});
   if(sub==='setup'){
    const url=i.options.getString('url');
    if(!/^https?:\/\//i.test(url)||!/dedicated-server-stats/.test(url)||!/code=/.test(url)||!await safeFeedUrl(url))return i.reply({content:'That feed URL is invalid or resolves to a private/local network address. Use a publicly reachable Farming Simulator dedicated-server stats URL.',...eph});
    c.fs={url,channel:i.options.getChannel('channel').id,alerts:i.options.getChannel('alerts')?.id,messageId:null};save();
    await i.deferReply(eph);await poll(i.guild);return i.editReply('Server linked. The live panel updates every minute.');
   }
   if(sub==='remove'){delete c.fs;save();return i.reply({content:'Server unlinked.',...eph})}
   if(!c.fs?.url)return i.reply({content:'No server linked. Staff: use /fs setup.',...eph});
   if(sub==='history'){const h=(c.fsHistory||[]).slice(-15).reverse();return i.reply({embeds:[ok(h.map(x=>`<t:${Math.floor(x.t/1000)}:R> ${x.e==='join'?'➡️':'⬅️'} ${x.n}`).join('\n')||'No activity recorded yet.').setTitle('Recent server activity')]})}
   await i.deferReply();const st=await getStats(c.fs.url);return i.editReply({embeds:[panel(st)]});
  }}};
};
