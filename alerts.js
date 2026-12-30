// Live alerts (YouTube RSS, Twitch) and server boost tracking. Built by Zombi3.
module.exports=({client,cfg,save,ok,P,S})=>{
 let twTok=null;
 async function twitchToken(){
  if(twTok)return twTok;const id=process.env.TWITCH_CLIENT_ID,sec=process.env.TWITCH_CLIENT_SECRET;if(!id||!sec)return null;
  const r=await fetch(`https://id.twitch.tv/oauth2/token?client_id=${id}&client_secret=${sec}&grant_type=client_credentials`,{method:'POST'});
  twTok=(await r.json()).access_token||null;return twTok;
 }
 async function check(g){
  const c=cfg(g.id);if(!c.alerts?.length)return;
  for(const a of c.alerts){
   const ch=g.channels.cache.get(a.channel);if(!ch)continue;
   try{
    if(a.type==='youtube'){
     const x=await (await fetch('https://www.youtube.com/feeds/videos.xml?channel_id='+encodeURIComponent(a.target),{signal:AbortSignal.timeout(8000)})).text();
     const id=(x.match(/<yt:videoId>([^<]+)</)||[])[1];if(!id)continue;
     if(a.last&&a.last!==id)await ch.send(`📺 New video! https://youtu.be/${id}`);
     if(a.last!==id){a.last=id;save()}
    }else if(a.type==='twitch'){
     const tok=await twitchToken();if(!tok)continue;
     const r=await fetch('https://api.twitch.tv/helix/streams?user_login='+encodeURIComponent(a.target),{headers:{'Client-Id':process.env.TWITCH_CLIENT_ID,Authorization:'Bearer '+tok},signal:AbortSignal.timeout(8000)});
     if(r.status===401){twTok=null;continue}
     const s=(await r.json()).data?.[0];
     if(s&&a.last!==s.id){a.last=s.id;save();await ch.send(`🔴 **${s.user_name}** is live: ${s.title}\nhttps://twitch.tv/${s.user_login}`)}
     else if(!s&&a.last){a.last=null;save()}
    }
   }catch{}
  }
 }
 const cmd=new S().setName('alerts').setDescription('Live stream / video alerts').setDefaultMemberPermissions(P.ManageGuild)
  .addSubcommand(s=>s.setName('add').setDescription('Add an alert').addStringOption(o=>o.setName('type').setDescription('Platform').setRequired(true).addChoices({name:'youtube (channel ID)',value:'youtube'},{name:'twitch (username)',value:'twitch'})).addStringOption(o=>o.setName('target').setDescription('YouTube channel ID (UC...) or Twitch username').setRequired(true)).addChannelOption(o=>o.setName('channel').setDescription('Where to post').setRequired(true)))
  .addSubcommand(s=>s.setName('list').setDescription('Show alerts'))
  .addSubcommand(s=>s.setName('remove').setDescription('Remove an alert').addStringOption(o=>o.setName('target').setDescription('Same target you added').setRequired(true)));
 return{commands:[cmd],
  init(){
   setInterval(()=>client.guilds.cache.forEach(g=>check(g)),3*60*1000);
   client.on('guildMemberUpdate',(o,n)=>{
    if(o.premiumSince||!n.premiumSince)return;
    n.guild.channels.cache.get(cfg(n.guild.id).boost_channel)?.send(`💜 ${n} just boosted the server! Thank you!`).catch(()=>{});
   });
  },
  handlers:{alerts:async(i,c)=>{
   const sub=i.options.getSubcommand(),eph={ephemeral:true};c.alerts??=[];
   if(sub==='add'){const type=i.options.getString('type'),target=i.options.getString('target').trim();
    if(type==='twitch'&&!process.env.TWITCH_CLIENT_ID)return i.reply({content:'Twitch needs TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in .env first.',...eph});
    c.alerts.push({type,target,channel:i.options.getChannel('channel').id,last:null});save();return i.reply({content:`Alert added for ${type}: ${target}. (Kick is not supported.)`,...eph})}
   if(sub==='remove'){const t=i.options.getString('target');c.alerts=c.alerts.filter(a=>a.target.toLowerCase()!==t.toLowerCase());save();return i.reply({content:'Removed.',...eph})}
   return i.reply({embeds:[ok(c.alerts.map(a=>`${a.type}: ${a.target} -> <#${a.channel}>`).join('\n')||'No alerts yet.').setTitle('Alerts')],...eph});
  }}};
};
