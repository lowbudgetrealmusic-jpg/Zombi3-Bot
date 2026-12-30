// Music module: Lavalink + Shoukaku. Spotify links are mapped to playable tracks via LavaSrc. Built by Zombi3.
const {ActionRowBuilder,ButtonBuilder,ButtonStyle}=require('discord.js');
module.exports=({client,cfg,save,db,usr,ok,P,S,EmbedBuilder})=>{
 if(!process.env.LAVALINK_HOST){console.log('Music module: LAVALINK_HOST not set -> music commands are off (see MUSIC.md).');return{}}
 if(!process.env.LAVALINK_PASSWORD||/CHANGE_ME|REPLACE_/i.test(process.env.LAVALINK_PASSWORD)){console.error('Music module: LAVALINK_PASSWORD is missing or a placeholder; music commands are disabled for safety.');return{}}
 let Shoukaku,Connectors;
 try{({Shoukaku,Connectors}=require('shoukaku'))}catch{console.log('Music module: shoukaku not installed (run npm install) -> music off.');return{}}
 const shoukaku=new Shoukaku(new Connectors.DiscordJS(client),[{name:'main',url:`${process.env.LAVALINK_HOST}:${process.env.LAVALINK_PORT||2333}`,auth:process.env.LAVALINK_PASSWORD,secure:process.env.LAVALINK_SECURE==='true'}],{resume:true,reconnectTries:10});
 shoukaku.on('error',(n,e)=>console.error('Lavalink error:',e?.message||e));
 shoukaku.on('ready',n=>console.log('Lavalink node ready:',n));

 const STATE=new Map();
 const gs=id=>{let s=STATE.get(id);if(!s){s={queue:[],current:null,loop:'off',volume:80,text:null,panel:null,channel:null,idle:null,paused:false};STATE.set(id,s)}return s};
 const fmt=ms=>{const t=Math.floor(ms/1000),m=Math.floor(t/60),sec=t%60,h=Math.floor(m/60);return h?`${h}:${String(m%60).padStart(2,'0')}:${String(sec).padStart(2,'0')}`:`${m}:${String(sec).padStart(2,'0')}`};
 const isDJ=(member,c)=>{const dj=c.music?.dj;return !dj||member.roles.cache.has(dj)||member.permissions.has(P.ManageGuild)};
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}};
 const btn=(id,emoji,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setEmoji(emoji).setStyle(style);
 const rows=()=>[new ActionRowBuilder().addComponents(btn('mus_pause','⏯️'),btn('mus_skip','⏭️'),btn('mus_stop','⏹️',ButtonStyle.Danger),btn('mus_shuffle','🔀'),btn('mus_loop','🔁')),
  new ActionRowBuilder().addComponents(btn('mus_vdown','🔉'),btn('mus_vup','🔊'),btn('mus_queue','📜'))];
 const np=s=>{
  const t=s.current;if(!t)return ok('Nothing playing. Use **/play** or type a song name or Spotify link in the request channel.').setTitle('🎵 Zombi3 Music');
  const e=new EmbedBuilder().setColor(0xb3121b).setTitle('🎵 '+String(t.info.title).slice(0,250)).setDescription(`by **${t.info.author}** · ${t.info.isStream?'🔴 LIVE':fmt(t.info.length)}\nRequested by <@${t.req}>`)
   .addFields({name:'Up next',value:s.queue.slice(0,3).map((q,x)=>`${x+1}. ${String(q.info.title).slice(0,60)}`).join('\n')||'Queue is empty',inline:false},{name:'Volume',value:s.volume+'%',inline:true},{name:'Loop',value:s.loop,inline:true},{name:'In queue',value:String(s.queue.length),inline:true});
  if(t.info.uri)e.setURL(t.info.uri);if(t.info.artworkUrl)e.setThumbnail(t.info.artworkUrl);return e};
 const qEmbed=s=>ok((s.current?`**Now:** ${s.current.info.title}\n\n`:'')+(s.queue.slice(0,15).map((q,x)=>`${x+1}. ${String(q.info.title).slice(0,70)} (${fmt(q.info.length)})`).join('\n')||'Queue is empty')+(s.queue.length>15?`\n...and ${s.queue.length-15} more`:'')).setTitle('📜 Queue');
 async function panel(s){
  if(!s.text)return;const body={embeds:[np(s)],components:s.current?rows():[]};
  try{if(s.panel)await s.panel.edit(body);else s.panel=await s.text.send(body)}catch{try{s.panel=await s.text.send(body)}catch{}}
 }
 async function leave(gid){
  const s=STATE.get(gid);
  if(s){clearTimeout(s.idle);s.queue=[];s.current=null;s.loop='off';try{await s.panel?.edit({embeds:[ok('⏹️ Stopped. Use **/play** or type a song in the request channel.').setTitle('🎵 Zombi3 Music')],components:[]})}catch{}}
  try{await shoukaku.leaveVoiceChannel(gid)}catch{}
  STATE.delete(gid);
 }
 async function next(guild,s){
  const p=shoukaku.players.get(guild.id);if(!p)return;
  clearTimeout(s.idle);const t=s.queue.shift();
  if(!t){s.current=null;await panel(s);if(!cfg(guild.id).music?.voice)s.idle=setTimeout(()=>leave(guild.id),5*60000);return}
  s.current=t;s.paused=false;
  try{await p.playTrack({track:{encoded:t.encoded}});await p.setGlobalVolume(s.volume)}
  catch{s.text?.send('⚠️ Could not play that track, skipping.').catch(()=>{});return next(guild,s)}
  await panel(s);
 }
 async function onEnd(guild,s,e){
  if(e?.reason==='replaced'||e?.reason==='cleanup')return;
  const t=s.current;
  if(t&&e?.reason==='finished'){if(s.loop==='track')s.queue.unshift(t);else if(s.loop==='queue')s.queue.push(t)}
  await next(guild,s);
 }
 async function ensure(guild,channelId,s){
  let p=shoukaku.players.get(guild.id);
  if(!p){
   p=await shoukaku.joinVoiceChannel({guildId:guild.id,channelId,shardId:guild.shardId||0,deaf:true});s.channel=channelId;
   p.on('end',e=>onEnd(guild,s,e).catch(()=>{}));
   p.on('exception',e=>s.text?.send(`⚠️ Playback error: ${e?.exception?.message||'unknown'}`).catch(()=>{}));
   p.on('stuck',()=>p.stopTrack().catch(()=>{}));
   p.on('closed',e=>{if(e?.code===4014)leave(guild.id)});
  }
  return p;
 }
 async function resolve(p,q,source){
  const pre=source==='soundcloud'?'scsearch:':'ytsearch:';
  const id=/^https?:\/\//i.test(q)?q:/^(ytsearch|ytmsearch|spsearch|scsearch):/.test(q)?q:pre+q;
  const r=await p.node.rest.resolve(id);
  if(!r)return{tracks:[]};
  if(r.loadType==='track')return{tracks:[r.data]};
  if(r.loadType==='search')return{tracks:r.data.slice(0,1)};
  if(r.loadType==='playlist')return{tracks:r.data.tracks.slice(0,100),name:r.data.info?.name};
  return{tracks:[],err:r.loadType==='error'?(r.data?.message||'Lavalink error'):null};
 }
 async function request(guild,member,textCh,q,source){
  const vc=member.voice?.channelId,s=gs(guild.id),c=cfg(guild.id);
  if(!vc)return{err:'Join a voice channel first!'};
  if(shoukaku.players.get(guild.id)&&s.channel!==vc)return{err:'Join the voice channel I am in.'};
  s.text=guild.channels.cache.get(c.music?.request)||textCh;
  const p=await ensure(guild,vc,s),r=await resolve(p,q,source);
  if(!r.tracks.length)return{err:r.err||'No results found.'};
  r.tracks.forEach(t=>t.req=member.id);s.queue.push(...r.tracks);
  if(!s.current)await next(guild,s);else await panel(s);
  return{ok:true,added:r.tracks.length,title:r.tracks[0].info.title,name:r.name};
 }
 const guard=async(i,c,dj=true)=>{
  const p=shoukaku.players.get(i.guild.id),s=gs(i.guild.id);
  if(!p||(!s.current&&dj)){await i.reply({content:'Nothing is playing.',ephemeral:true});return null}
  if(dj&&!isDJ(i.member,c)){await i.reply({content:'You need the DJ role for that.',ephemeral:true});return null}
  if(dj&&i.member.voice?.channelId!==s.channel){await i.reply({content:'Join my voice channel first.',ephemeral:true});return null}
  return{p,s};
 };

 const cmds=[
  new S().setName('play').setDescription('Play a song, YouTube link or Spotify link/playlist').addStringOption(o=>o.setName('query').setDescription('Song name or link').setRequired(true)).addStringOption(o=>o.setName('source').setDescription('Where to search names').addChoices({name:'youtube',value:'youtube'},{name:'soundcloud',value:'soundcloud'})),
  new S().setName('pause').setDescription('Pause the music'),
  new S().setName('resume').setDescription('Resume the music'),
  new S().setName('skip').setDescription('Skip the current song'),
  new S().setName('stop').setDescription('Stop music and leave voice'),
  new S().setName('queue').setDescription('Show the queue'),
  new S().setName('nowplaying').setDescription('Show the current song'),
  new S().setName('volume').setDescription('Set volume').addIntegerOption(o=>o.setName('level').setDescription('5-150').setRequired(true).setMinValue(5).setMaxValue(150)),
  new S().setName('loop').setDescription('Loop mode').addStringOption(o=>o.setName('mode').setDescription('Mode').setRequired(true).addChoices({name:'off',value:'off'},{name:'track',value:'track'},{name:'queue',value:'queue'})),
  new S().setName('shuffle').setDescription('Shuffle the queue'),
  new S().setName('remove').setDescription('Remove a song from the queue').addIntegerOption(o=>o.setName('position').setDescription('Position in /queue').setRequired(true).setMinValue(1)),
  new S().setName('clearqueue').setDescription('Clear the queue'),
  new S().setName('playlist').setDescription('Your saved playlists')
   .addSubcommand(s=>s.setName('save').setDescription('Save the current queue').addStringOption(o=>o.setName('name').setDescription('Playlist name').setRequired(true)))
   .addSubcommand(s=>s.setName('load').setDescription('Queue a saved playlist').addStringOption(o=>o.setName('name').setDescription('Playlist name').setRequired(true)))
   .addSubcommand(s=>s.setName('list').setDescription('List your playlists'))
   .addSubcommand(s=>s.setName('delete').setDescription('Delete a playlist').addStringOption(o=>o.setName('name').setDescription('Playlist name').setRequired(true))),
  new S().setName('music').setDescription('Music setup (staff)')
   .addSubcommand(s=>s.setName('setup').setDescription('Set the song-request channel, home voice channel and DJ role').addChannelOption(o=>o.setName('requests').setDescription('Text channel where people type songs')).addChannelOption(o=>o.setName('voice').setDescription('Home voice channel (bot stays here)')).addRoleOption(o=>o.setName('dj').setDescription('DJ role (optional)'))),
 ];

 return{commands:cmds,
  button:{prefix:'mus_',handler:async i=>{
   const c=cfg(i.guild.id),s=gs(i.guild.id),p=shoukaku.players.get(i.guild.id);
   if(!p||!s.current)return i.reply({content:'Nothing is playing.',ephemeral:true});
   if(!isDJ(i.member,c))return i.reply({content:'You need the DJ role for that.',ephemeral:true});
   if(i.member.voice?.channelId!==s.channel)return i.reply({content:'Join my voice channel first.',ephemeral:true});
   const a=i.customId.slice(4);
   if(a==='pause'){s.paused=!s.paused;await p.setPaused(s.paused)}
   else if(a==='skip')await p.stopTrack();
   else if(a==='stop'){await leave(i.guild.id);return i.reply({content:'⏹️ Stopped.',ephemeral:true})}
   else if(a==='shuffle')shuffle(s.queue);
   else if(a==='loop')s.loop={off:'track',track:'queue',queue:'off'}[s.loop];
   else if(a==='vdown'||a==='vup'){s.volume=Math.max(5,Math.min(150,s.volume+(a==='vup'?10:-10)));await p.setGlobalVolume(s.volume)}
   else if(a==='queue')return i.reply({embeds:[qEmbed(s)],ephemeral:true});
   return i.update({embeds:[np(s)],components:rows()});
  }},
  init(){
   client.on('messageCreate',async m=>{
    if(m.author.bot||!m.guild)return;
    const c=cfg(m.guild.id);if(!c.music?.request||m.channelId!==c.music.request)return;
    const q=m.content.trim();m.delete().catch(()=>{});if(!q)return;
    const r=await request(m.guild,m.member,m.channel,q).catch(e=>({err:e.message}));
    const msg=await m.channel.send(r.ok?`🎶 ${m.author} queued **${r.title}**${r.added>1?` and ${r.added-1} more`:''}`:`❌ ${m.author} ${r.err}`).catch(()=>null);
    if(msg)setTimeout(()=>msg.delete().catch(()=>{}),6000);
   });
  },
  handlers:{
   play:async(i,c)=>{await i.deferReply();const r=await request(i.guild,i.member,i.channel,i.options.getString('query'),i.options.getString('source')).catch(e=>({err:e.message}));
    return i.editReply(r.ok?`🎶 Queued **${r.title}**${r.added>1?` and ${r.added-1} more${r.name?` from *${r.name}*`:''}`:''}`:`❌ ${r.err}`)},
   pause:async(i,c)=>{const g=await guard(i,c);if(!g)return;g.s.paused=true;await g.p.setPaused(true);return i.reply('⏸️ Paused.')},
   resume:async(i,c)=>{const g=await guard(i,c);if(!g)return;g.s.paused=false;await g.p.setPaused(false);return i.reply('▶️ Resumed.')},
   skip:async(i,c)=>{const g=await guard(i,c);if(!g)return;await g.p.stopTrack();return i.reply('⏭️ Skipped.')},
   stop:async(i,c)=>{const g=await guard(i,c,false);if(!g)return;if(!isDJ(i.member,c))return i.reply({content:'You need the DJ role for that.',ephemeral:true});await leave(i.guild.id);return i.reply('⏹️ Stopped and left the voice channel.')},
   queue:async i=>i.reply({embeds:[qEmbed(gs(i.guild.id))],ephemeral:true}),
   nowplaying:async i=>i.reply({embeds:[np(gs(i.guild.id))],ephemeral:true}),
   volume:async(i,c)=>{const g=await guard(i,c);if(!g)return;g.s.volume=i.options.getInteger('level');await g.p.setGlobalVolume(g.s.volume);return i.reply(`🔊 Volume ${g.s.volume}%`)},
   loop:async(i,c)=>{const g=await guard(i,c);if(!g)return;g.s.loop=i.options.getString('mode');await panel(g.s);return i.reply(`🔁 Loop: ${g.s.loop}`)},
   shuffle:async(i,c)=>{const g=await guard(i,c);if(!g)return;shuffle(g.s.queue);await panel(g.s);return i.reply('🔀 Shuffled.')},
   remove:async(i,c)=>{const g=await guard(i,c);if(!g)return;const n=i.options.getInteger('position')-1;if(!g.s.queue[n])return i.reply({content:'No song at that position.',ephemeral:true});const [t]=g.s.queue.splice(n,1);await panel(g.s);return i.reply(`🗑️ Removed **${t.info.title}**`)},
   clearqueue:async(i,c)=>{const g=await guard(i,c);if(!g)return;g.s.queue=[];await panel(g.s);return i.reply('🧹 Queue cleared.')},
   playlist:async(i,c)=>{
    const u=usr(i.guild.id,i.user.id),sub=i.options.getSubcommand();u.playlists??={};const name=(i.options.getString('name')||'').toLowerCase().slice(0,32);
    if(sub==='list')return i.reply({content:Object.entries(u.playlists).map(([k,v])=>`• ${k} (${v.length} songs)`).join('\n')||'No playlists yet. Use /playlist save.',ephemeral:true});
    if(sub==='delete'){delete u.playlists[name];save();return i.reply({content:'Deleted.',ephemeral:true})}
    if(sub==='save'){const s=gs(i.guild.id),all=[s.current,...s.queue].filter(Boolean).map(t=>t.info.uri).filter(Boolean).slice(0,50);
     if(!all.length)return i.reply({content:'Nothing to save. Play something first.',ephemeral:true});u.playlists[name]=all;save();return i.reply({content:`💾 Saved **${name}** (${all.length} songs).`,ephemeral:true})}
    const list=u.playlists[name];if(!list)return i.reply({content:'No playlist with that name.',ephemeral:true});
    await i.deferReply();let n=0;for(const uri of list.slice(0,25)){const r=await request(i.guild,i.member,i.channel,uri).catch(e=>({err:e.message}));if(!r.ok){if(!n)return i.editReply(`❌ ${r.err}`);break}n++}
    return i.editReply(`📂 Loaded **${n}** songs from **${name}**.`);
   },
   music:async(i,c)=>{
    if(!i.memberPermissions.has(P.ManageGuild))return i.reply({content:'Staff only.',ephemeral:true});
    const req=i.options.getChannel('requests'),voice=i.options.getChannel('voice'),dj=i.options.getRole('dj');
    c.music={...(c.music||{})};if(req)c.music.request=req.id;if(voice)c.music.voice=voice.id;if(dj)c.music.dj=dj.id;save();
    await i.deferReply({ephemeral:true});
    const s=gs(i.guild.id);
    if(req){s.text=req;s.panel=null;await panel(s);await req.send({embeds:[ok('Join a voice channel, then type a **song name**, a **YouTube link** or a **Spotify track/playlist link** here. I will queue it and use the buttons on the player.').setTitle('🎶 Song requests')]}).catch(()=>{})}
    if(voice){try{await ensure(i.guild,voice.id,s)}catch(e){return i.editReply('Saved, but I could not join the voice channel: '+e.message)}}
    return i.editReply(`Music set up. Requests: ${c.music.request?`<#${c.music.request}>`:'not set'} | Voice: ${c.music.voice?`<#${c.music.voice}>`:'not set'} | DJ: ${c.music.dj?`<@&${c.music.dj}>`:'everyone'}`);
   },
  }};
};
