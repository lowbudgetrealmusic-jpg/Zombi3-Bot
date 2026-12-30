// Zombi3 Bot - built by Zombi3
require('dotenv').config();
const fs=require('fs'),path=require('path'),express=require('express'),crypto=require('crypto');
const D=require('discord.js');
const {Client,GatewayIntentBits:I,Partials,SlashCommandBuilder:S,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,ModalBuilder,TextInputBuilder,TextInputStyle,PermissionFlagsBits:P,ChannelType}=D;

// ---------- storage ----------
const FILE=process.env.DATA_FILE||path.join(__dirname,'data.json');
const emptyDb=()=>({guilds:{},users:{},jobs:[],accounts:{}});
let db=emptyDb();
try {
 const parsed=JSON.parse(fs.readFileSync(FILE,'utf8'));
 if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)) db={...emptyDb(),...parsed};
 else console.error('Data file has an invalid top-level structure; starting with an empty database.');
} catch(e) { if(e.code!=='ENOENT') console.error('Could not read data file; starting with an empty database:',e.message); }
if(!db.guilds||typeof db.guilds!=='object'||Array.isArray(db.guilds))db.guilds={};
if(!db.users||typeof db.users!=='object'||Array.isArray(db.users))db.users={};
if(!Array.isArray(db.jobs))db.jobs=[];
if(!db.accounts||typeof db.accounts!=='object'||Array.isArray(db.accounts))db.accounts={};
let savePending=false;
const save=()=>{
 const dir=path.dirname(FILE);fs.mkdirSync(dir,{recursive:true});
 const tmp=FILE+'.tmp';
 fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});
 fs.renameSync(tmp,FILE);savePending=false;
};
const saveTimer=setInterval(()=>{try{save()}catch(e){console.error('Periodic data save failed:',e.message)}},15000);saveTimer.unref?.();
const cfg=id=>db.guilds[id]??={welcomeMsg:'Welcome {user} to {server}!',reactionRoles:{},birthdays:{}};
const usr=(g,u)=>db.users[g+':'+u]??={xp:0,lastXp:0,warns:[],clock:{start:null,total:0},bday:null};

const client=new Client({intents:[I.Guilds,I.GuildMembers,I.GuildMessages,I.GuildMessageReactions,I.MessageContent,I.GuildModeration,I.GuildVoiceStates],partials:[Partials.Message,Partials.Channel,Partials.Reaction,Partials.User]});
const ok=(t,c=0x5865f2)=>new EmbedBuilder().setDescription(t).setColor(c);
const staff=P.ManageGuild;

// ---------- commands ----------
const cmds=[
new S().setName('config').setDescription('Configure Zombi3 Bot').setDefaultMemberPermissions(staff)
 .addStringOption(o=>o.setName('key').setDescription('Setting').setRequired(true).addChoices(...['welcome_channel','log_channel','birthday_channel','patch_channel','applications_channel','ticket_category','ticket_staff_role','autorole','level_channel','bump_channel','suggestion_channel','boost_channel'].map(k=>({name:k,value:k}))))
 .addChannelOption(o=>o.setName('channel').setDescription('Channel/category'))
 .addRoleOption(o=>o.setName('role').setDescription('Role')),
new S().setName('welcome').setDescription('Set welcome text ({user} {server})').setDefaultMemberPermissions(staff).addStringOption(o=>o.setName('text').setDescription('Message').setRequired(true)),
new S().setName('poll').setDescription('Create a poll').addStringOption(o=>o.setName('question').setDescription('Question').setRequired(true)).addStringOption(o=>o.setName('options').setDescription('Comma separated (max 10)').setRequired(true)),
new S().setName('embed').setDescription('Embed generator').setDefaultMemberPermissions(P.ManageMessages)
 .addStringOption(o=>o.setName('title').setDescription('Title').setRequired(true)).addStringOption(o=>o.setName('description').setDescription('Text').setRequired(true))
 .addStringOption(o=>o.setName('color').setDescription('Hex like #ff0000')).addStringOption(o=>o.setName('image').setDescription('Image URL')).addStringOption(o=>o.setName('footer').setDescription('Footer')),
new S().setName('ticketpanel').setDescription('Post the ticket panel').setDefaultMemberPermissions(staff),
new S().setName('applypanel').setDescription('Post the application panel').setDefaultMemberPermissions(staff),
new S().setName('reactionrole').setDescription('Add a reaction role').setDefaultMemberPermissions(P.ManageRoles)
 .addStringOption(o=>o.setName('message_id').setDescription('Message ID in this channel').setRequired(true)).addStringOption(o=>o.setName('emoji').setDescription('Emoji').setRequired(true)).addRoleOption(o=>o.setName('role').setDescription('Role').setRequired(true)),
new S().setName('birthday').setDescription('Birthdays')
 .addSubcommand(s=>s.setName('set').setDescription('Set yours').addIntegerOption(o=>o.setName('month').setDescription('1-12').setRequired(true).setMinValue(1).setMaxValue(12)).addIntegerOption(o=>o.setName('day').setDescription('1-31').setRequired(true).setMinValue(1).setMaxValue(31)))
 .addSubcommand(s=>s.setName('remove').setDescription('Remove yours')),
new S().setName('clock').setDescription('Time clock')
 .addSubcommand(s=>s.setName('in').setDescription('Clock in')).addSubcommand(s=>s.setName('out').setDescription('Clock out'))
 .addSubcommand(s=>s.setName('hours').setDescription('Total hours').addUserOption(o=>o.setName('user').setDescription('User'))),
new S().setName('blackjack').setDescription('Play blackjack'),
new S().setName('wordle').setDescription('Wordle')
 .addSubcommand(s=>s.setName('start').setDescription('New game')).addSubcommand(s=>s.setName('guess').setDescription('Guess').addStringOption(o=>o.setName('word').setDescription('5 letters').setRequired(true))),
new S().setName('translate').setDescription('Translate text').addStringOption(o=>o.setName('text').setDescription('Text').setRequired(true)).addStringOption(o=>o.setName('to').setDescription('Language code e.g. es, fr, de').setRequired(true)),
new S().setName('patch').setDescription('Post patch notes').setDefaultMemberPermissions(staff).addStringOption(o=>o.setName('version').setDescription('Version').setRequired(true)).addStringOption(o=>o.setName('notes').setDescription('Use | to separate lines').setRequired(true)),
new S().setName('rank').setDescription('Your level').addUserOption(o=>o.setName('user').setDescription('User')),
new S().setName('leaderboard').setDescription('Top 10 XP'),
new S().setName('buddy').setDescription('Get matched with a random buddy'),
new S().setName('ping').setDescription('Bot latency'),
new S().setName('avatar').setDescription('Show an avatar').addUserOption(o=>o.setName('user').setDescription('User')),
new S().setName('userinfo').setDescription('User info').addUserOption(o=>o.setName('user').setDescription('User')),
new S().setName('botinfo').setDescription('About Zombi3 Bot'),
new S().setName('remindme').setDescription('Set a reminder').addIntegerOption(o=>o.setName('minutes').setDescription('Minutes (max 10080)').setRequired(true).setMinValue(1).setMaxValue(10080)).addStringOption(o=>o.setName('text').setDescription('Reminder').setRequired(true)),
new S().setName('coinflip').setDescription('Flip a coin'),
new S().setName('roll').setDescription('Roll dice').addIntegerOption(o=>o.setName('sides').setDescription('Sides (default 6)').setMinValue(2).setMaxValue(1000)).addIntegerOption(o=>o.setName('count').setDescription('Dice (default 1)').setMinValue(1).setMaxValue(10)),
new S().setName('eightball').setDescription('Ask the magic 8-ball').addStringOption(o=>o.setName('question').setDescription('Question').setRequired(true)),
new S().setName('rps').setDescription('Rock paper scissors').addStringOption(o=>o.setName('choice').setDescription('Your move').setRequired(true).addChoices({name:'rock',value:'rock'},{name:'paper',value:'paper'},{name:'scissors',value:'scissors'})),
new S().setName('suggest').setDescription('Post a suggestion').addStringOption(o=>o.setName('text').setDescription('Your idea').setRequired(true)),
new S().setName('slowmode').setDescription('Set channel slowmode').setDefaultMemberPermissions(P.ManageChannels).addIntegerOption(o=>o.setName('seconds').setDescription('0 turns it off').setRequired(true).setMinValue(0).setMaxValue(21600)),
new S().setName('lock').setDescription('Lock this channel').setDefaultMemberPermissions(P.ManageChannels),
new S().setName('unlock').setDescription('Unlock this channel').setDefaultMemberPermissions(P.ManageChannels),
new S().setName('unban').setDescription('Unban by user ID').setDefaultMemberPermissions(P.BanMembers).addStringOption(o=>o.setName('user_id').setDescription('User ID').setRequired(true)),
new S().setName('untimeout').setDescription('Remove a timeout').setDefaultMemberPermissions(P.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)),
new S().setName('clearwarnings').setDescription('Clear a user\'s warnings').setDefaultMemberPermissions(P.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)),
new S().setName('nick').setDescription('Change a nickname').setDefaultMemberPermissions(P.ManageNicknames).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addStringOption(o=>o.setName('nickname').setDescription('Blank resets it')),
new S().setName('giveaway').setDescription('Start a giveaway').setDefaultMemberPermissions(staff).addIntegerOption(o=>o.setName('minutes').setDescription('Duration (max 10080)').setRequired(true).setMinValue(1).setMaxValue(10080)).addStringOption(o=>o.setName('prize').setDescription('Prize').setRequired(true)),
new S().setName('say').setDescription('Make the bot say something').setDefaultMemberPermissions(P.ManageMessages).addStringOption(o=>o.setName('message').setDescription('Message').setRequired(true)),
new S().setName('automod').setDescription('Basic automod: invite links, mass mentions, spam').setDefaultMemberPermissions(staff).addStringOption(o=>o.setName('mode').setDescription('on or off').setRequired(true).addChoices({name:'on',value:'on'},{name:'off',value:'off'})),
new S().setName('help').setDescription('List Zombi3 Bot commands'),
new S().setName('serverinfo').setDescription('Server info'),
new S().setName('kick').setDescription('Kick').setDefaultMemberPermissions(P.KickMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason')),
new S().setName('ban').setDescription('Ban').setDefaultMemberPermissions(P.BanMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason')),
new S().setName('timeout').setDescription('Timeout').setDefaultMemberPermissions(P.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addIntegerOption(o=>o.setName('minutes').setDescription('Minutes (1-40320)').setRequired(true).setMinValue(1).setMaxValue(40320)),
new S().setName('warn').setDescription('Warn').setDefaultMemberPermissions(P.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true)),
new S().setName('warnings').setDescription('View warnings').setDefaultMemberPermissions(P.ModerateMembers).addUserOption(o=>o.setName('user').setDescription('User').setRequired(true)),
new S().setName('purge').setDescription('Delete messages').setDefaultMemberPermissions(P.ManageMessages).addIntegerOption(o=>o.setName('count').setDescription('1-100').setRequired(true).setMinValue(1).setMaxValue(100)),
].map(c=>c.toJSON());

// ---------- helpers ----------
const logTo=async(g,e)=>{const id=cfg(g.id).log_channel;if(!id)return;const ch=g.channels.cache.get(id);ch?.send({embeds:[e]}).catch(()=>{})};
const ticketRow=()=>new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_open').setLabel('Open Ticket').setEmoji('🎫').setStyle(ButtonStyle.Primary));
const applyRow=()=>new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('apply_open').setLabel('Apply').setStyle(ButtonStyle.Success));
async function postPanel(g,chId,type){
 const ch=g.channels.cache.get(chId);if(!ch)throw new Error('Channel not found');
 return type==='ticket'?ch.send({embeds:[ok('Click below to open a support ticket.').setTitle('Support')],components:[ticketRow()]}):ch.send({embeds:[ok('Click below to submit an application.').setTitle('Applications')],components:[applyRow()]});
}
async function postPatch(g,version,notes,chId){
 const id=chId||cfg(g.id).patch_channel;const ch=g.channels.cache.get(id);if(!ch)throw new Error('Set a patch channel first');
 return ch.send({embeds:[new EmbedBuilder().setTitle('Patch '+version).setColor(0x57f287).setDescription(notes.split('|').map(s=>'• '+s.trim()).join('\n')).setTimestamp()]});
}
// ---------- optional modules (modules/*.js). Disable with DISABLED_MODULES=farmsim,alerts in .env ----------
const MOD={handlers:{},inits:[],buttons:[]};
const MDIR=path.join(__dirname,'modules');
if(fs.existsSync(MDIR))for(const f of fs.readdirSync(MDIR).filter(x=>x.endsWith('.js'))){
 const name=f.slice(0,-3);if((process.env.DISABLED_MODULES||'').split(',').map(x=>x.trim()).includes(name))continue;
 try{const m=require('./modules/'+f)({client,db,save,cfg,usr,ok,P,S,EmbedBuilder,logTo});
  (m.commands||[]).forEach(c=>cmds.push(c.toJSON()));Object.assign(MOD.handlers,m.handlers||{});if(m.init)MOD.inits.push(m.init);if(m.button)MOD.buttons.push(m.button);console.log('Module loaded:',name)}
 catch(e){console.error('Module failed:',name,e.message)}
}
const games=new Map(),wordles=new Map(),spam=new Map();
const BALL=['It is certain.','Without a doubt.','Yes, definitely.','Most likely.','Ask again later.','Cannot predict now.','Don\'t count on it.','My sources say no.','Very doubtful.','Outlook not so good.'];
const deck=()=>{const d=[];for(const s of '♠♥♦♣')for(const r of ['A',2,3,4,5,6,7,8,9,10,'J','Q','K'])d.push({r,s});return d.sort(()=>Math.random()-.5)};
const val=h=>{let t=0,a=0;for(const c of h){if(c.r==='A'){a++;t+=11}else if(typeof c.r==='string')t+=10;else t+=c.r}while(t>21&&a--)t-=10;return t};
const show=h=>h.map(c=>`${c.r}${c.s}`).join(' ');
const bjEmbed=(g,end,msg)=>ok(`**You** (${val(g.p)}): ${show(g.p)}\n**Dealer** (${end?val(g.d):'?'}): ${end?show(g.d):show([g.d[0]])+' ??'}${msg?'\n\n**'+msg+'**':''}`).setTitle('Blackjack');
const bjRow=off=>new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('bj_hit').setLabel('Hit').setStyle(ButtonStyle.Primary).setDisabled(off),new ButtonBuilder().setCustomId('bj_stand').setLabel('Stand').setStyle(ButtonStyle.Secondary).setDisabled(off));
const WORDS='about above actor adult after again angry apple arena begin black blame brave bread brown build cabin candy chair chase cheap clean climb clock close cloud coach crash crown dance dream drink eagle early earth enjoy faith field flame fruit ghost giant glass grape green heart horse house juice knife laugh light lemon magic money month mouse music night ocean paint party peace phone piano pilot plant power queen quick river robot round scale score sheep shine smile snake sound space spice storm sugar sweet table thing tiger toast touch tower train trust uncle voice water whale wheel world young zebra'.split(' ');

// ---------- ready ----------
client.once('ready',async()=>{
 console.log('Logged in as',client.user.tag);
 const gid=process.env.GUILD_ID;
 if(gid)await (await client.guilds.fetch(gid)).commands.set(cmds);else await client.application.commands.set(cmds);
 client.user.setActivity('Zombi3 Bot | /help');
 const lp=path.join(__dirname,'public','logo.png');
 if(fs.existsSync(lp)){const h=crypto.createHash('md5').update(fs.readFileSync(lp)).digest('hex');
  if(db.avatarHash!==h)await client.user.setAvatar(lp).then(()=>{db.avatarHash=h;save();console.log('Bot icon updated')}).catch(e=>console.log('Avatar:',e.message));}
 setInterval(birthdayCheck,60*60*1000);birthdayCheck();
 setInterval(()=>processDueJobs().catch(e=>console.error('Job scheduler:',e.message)),15000);
 await processDueJobs();
 for(const m of MOD.inits)try{m(client)}catch(e){console.error('Module init failed:',e.message)}
});
async function birthdayCheck(){
 const now=new Date(),key=`${now.getMonth()+1}-${now.getDate()}`,yr=now.getFullYear();
 for(const g of client.guilds.cache.values()){
  const c=cfg(g.id);if(!c.birthday_channel)continue;
  for(const [k,u] of Object.entries(db.users)){
   if(!k.startsWith(g.id+':')||u.bday!==key||u.bdayDone===yr)continue;
   u.bdayDone=yr;g.channels.cache.get(c.birthday_channel)?.send(`🎂 Happy birthday <@${k.split(':')[1]}>!`).catch(()=>{});
  }
 }
}
// Persistent scheduled jobs: reminders and giveaways survive process restarts.
let processingJobs=false;
async function processDueJobs(){
 if(processingJobs)return;processingJobs=true;
 try{
  const now=Date.now(),due=db.jobs.filter(j=>Number(j.runAt)<=now);
  for(const job of due){
   try{
    const guild=await client.guilds.fetch(job.guildId).catch(()=>null);
    const channel=guild?await guild.channels.fetch(job.channelId).catch(()=>null):null;
    if(!channel?.isTextBased?.()||!channel.send){job.runAt=Date.now()+5*60*1000;continue;}
    if(job.type==='reminder'){
     await channel.send({content:`⏰ <@${job.userId}> reminder: ${job.text}`,allowedMentions:{users:[job.userId]}});
    } else if(job.type==='bump') await channel.send('⏰ Time to bump! Use `/bump`.');
    else if(job.type==='giveaway'){
     const msg=await channel.messages.fetch(job.messageId).catch(()=>null);
     const reaction=msg?.reactions.cache.get('🎉');
     const users=reaction?await reaction.users.fetch():null;
     const entrants=users?users.filter(u=>!u.bot):[];
     const winner=entrants.random?.();
     await channel.send(winner?`🎉 Congratulations ${winner}! You won **${job.prize}**!`:`No entries for **${job.prize}**.`);
    }
    db.jobs=db.jobs.filter(j=>j.id!==job.id);save();
   }catch(e){console.error('Scheduled job failed; retrying in 5 minutes:',job.type,e.message);job.runAt=Date.now()+5*60*1000;try{save()}catch(saveError){console.error('Could not save retry state:',saveError.message)}}
  }
 }finally{processingJobs=false}
}

// ---------- events ----------
client.on('guildMemberAdd',async m=>{
 const c=cfg(m.guild.id);
 if(c.autorole)m.roles.add(c.autorole).catch(()=>{});
 if(c.welcome_channel)m.guild.channels.cache.get(c.welcome_channel)?.send(c.welcomeMsg.replace('{user}',`<@${m.id}>`).replace('{server}',m.guild.name)).catch(()=>{});
 logTo(m.guild,ok(`📥 ${m.user.tag} joined`,0x57f287));
});
client.on('guildMemberRemove',m=>logTo(m.guild,ok(`📤 ${m.user.tag} left`,0xed4245)));
client.on('messageDelete',m=>{if(m.guild&&!m.author?.bot)logTo(m.guild,ok(`🗑️ Message by ${m.author?.tag} deleted in <#${m.channelId}>:\n${m.content||'(unknown)'}`,0xfee75c))});
client.on('messageCreate',async m=>{
 if(!m.guild)return;
 if(m.author.id==='302050872383242240'&&/Bump done/i.test(m.embeds[0]?.description||'')){
  db.jobs.push({id:crypto.randomUUID(),type:'bump',guildId:m.guild.id,channelId:m.channelId,runAt:Date.now()+2*60*60*1000});save();return;
 }
 if(m.author.bot)return;
 const cg=cfg(m.guild.id);
 if(cg.automod&&!m.member?.permissions.has(P.ManageMessages)){
  if(/(discord\.gg|discord(app)?\.com\/invite)\//i.test(m.content)||m.mentions.users.size>5){
   m.delete().catch(()=>{});m.channel.send(`${m.author}, that isn't allowed here.`).then(x=>setTimeout(()=>x.delete().catch(()=>{}),5000)).catch(()=>{});
   logTo(m.guild,ok(`🚫 Automod removed a message from ${m.author.tag} in <#${m.channelId}>`,0xfee75c));return;
  }
  const k=m.guild.id+m.author.id,arr=(spam.get(k)||[]).filter(t=>Date.now()-t<5000);arr.push(Date.now());spam.set(k,arr);
  if(arr.length>=6){spam.delete(k);m.member?.timeout(5*60000,'Spam').catch(()=>{});m.channel.send(`${m.author} was timed out for 5 minutes for spam.`).catch(()=>{});return}
 }
 const u=usr(m.guild.id,m.author.id),now=Date.now();
 if(now-u.lastXp>60000){
  u.lastXp=now;const before=Math.floor(Math.sqrt(u.xp/50));u.xp+=15+Math.floor(Math.random()*11);
  const after=Math.floor(Math.sqrt(u.xp/50));
  if(after>before){const c=cfg(m.guild.id),ch=m.guild.channels.cache.get(c.level_channel)||m.channel;ch.send(`🎉 <@${m.author.id}> reached level **${after}**!`).catch(()=>{})}
 }
});
const rrKey=(mid,e)=>mid+':'+(e.id||e.name);
client.on('messageReactionAdd',async(r,user)=>{
 if(user.bot)return;if(r.partial)await r.fetch().catch(()=>{});
 const id=cfg(r.message.guildId).reactionRoles[rrKey(r.message.id,r.emoji)];
 if(id)(await r.message.guild.members.fetch(user.id)).roles.add(id).catch(()=>{});
});
client.on('messageReactionRemove',async(r,user)=>{
 if(user.bot)return;if(r.partial)await r.fetch().catch(()=>{});
 const id=cfg(r.message.guildId).reactionRoles[rrKey(r.message.id,r.emoji)];
 if(id)(await r.message.guild.members.fetch(user.id)).roles.remove(id).catch(()=>{});
});

client.on('interactionCreate',async i=>{
 try{
 if(!i.guild)return i.reply({content:'Zombi3 Bot commands are available inside a server.',ephemeral:true});
 if(i.isChatInputCommand())return await slash(i);
 if(i.isButton())return await button(i);
 if(i.isModalSubmit()&&i.customId==='apply_modal'){
  const ch=i.guild.channels.cache.get(cfg(i.guild.id).applications_channel);
  if(!ch)return i.reply({content:'Applications channel not configured.',ephemeral:true});
  const e=new EmbedBuilder().setTitle('New application').setAuthor({name:i.user.tag,iconURL:i.user.displayAvatarURL()}).addFields(['why','exp','extra'].map(k=>({name:{why:'Why do you want to join?',exp:'Experience',extra:'Anything else'}[k],value:i.fields.getTextInputValue(k)||'—'})));
  await ch.send({embeds:[e]});return i.reply({content:'Application submitted!',ephemeral:true});
 }
 }catch(e){console.error(e);if(!i.replied&&!i.deferred)i.reply({content:'Something went wrong.',ephemeral:true}).catch(()=>{})}
});

async function button(i){
 for(const b of MOD.buttons)if(i.customId.startsWith(b.prefix))return b.handler(i);
 const c=cfg(i.guild.id);
 if(i.customId==='ticket_open'){
  const name='ticket-'+i.user.username.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,20);
  if(i.guild.channels.cache.find(x=>x.name===name))return i.reply({content:'You already have a ticket.',ephemeral:true});
  const ow=[{id:i.guild.id,deny:[P.ViewChannel]},{id:i.user.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]},{id:client.user.id,allow:[P.ViewChannel,P.SendMessages,P.ManageChannels]}];
  if(c.ticket_staff_role)ow.push({id:c.ticket_staff_role,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]});
  const ch=await i.guild.channels.create({name,type:ChannelType.GuildText,parent:c.ticket_category||null,permissionOverwrites:ow});
  await ch.send({content:`<@${i.user.id}>${c.ticket_staff_role?` <@&${c.ticket_staff_role}>`:''}`,embeds:[ok('Describe your issue. Staff will be with you shortly.')],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('ticket_close').setLabel('Close').setStyle(ButtonStyle.Danger))]});
  return i.reply({content:`Ticket created: ${ch}`,ephemeral:true});
 }
 if(i.customId==='ticket_close'){await i.reply('Closing in 5 seconds...');setTimeout(()=>i.channel.delete().catch(()=>{}),5000);return}
 if(i.customId==='apply_open'){
  const t=(id,l,st)=>new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(l).setStyle(st).setRequired(id!=='extra'));
  return i.showModal(new ModalBuilder().setCustomId('apply_modal').setTitle('Application').addComponents(t('why','Why do you want to join?',TextInputStyle.Paragraph),t('exp','Experience',TextInputStyle.Paragraph),t('extra','Anything else',TextInputStyle.Paragraph)));
 }
 if(i.customId.startsWith('bj_')){
  const g=games.get(i.user.id);if(!g)return i.reply({content:'No active game. Use /blackjack.',ephemeral:true});
  if(i.customId==='bj_hit'){
   g.p.push(g.deck.pop());
   if(val(g.p)>21){games.delete(i.user.id);return i.update({embeds:[bjEmbed(g,true,'Bust! You lose.')],components:[bjRow(true)]})}
   return i.update({embeds:[bjEmbed(g)],components:[bjRow(false)]});
  }
  while(val(g.d)<17)g.d.push(g.deck.pop());
  const p=val(g.p),d=val(g.d);games.delete(i.user.id);
  const msg=d>21||p>d?'You win!':p===d?'Push.':'Dealer wins.';
  return i.update({embeds:[bjEmbed(g,true,msg)],components:[bjRow(true)]});
 }
}

async function slash(i){
 const n=i.commandName,c=cfg(i.guild.id),eph={ephemeral:true};
 switch(n){
 case 'config':{
  const k=i.options.getString('key'),ch=i.options.getChannel('channel'),ro=i.options.getRole('role');
  const v=(k==='autorole'||k==='ticket_staff_role')?ro?.id:ch?.id;
  if(!v)return i.reply({content:'Provide the matching channel/role option.',...eph});
  c[k]=v;save();return i.reply({content:`Set \`${k}\`.`,...eph});}
 case 'welcome':c.welcomeMsg=i.options.getString('text');save();return i.reply({content:'Welcome message updated.',...eph});
 case 'poll':{
  const opts=i.options.getString('options').split(',').map(s=>s.trim()).filter(Boolean).slice(0,10);
  if(opts.length<2)return i.reply({content:'Need at least 2 options.',...eph});
  const em=['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
  const msg=await i.reply({embeds:[ok(opts.map((o,x)=>`${em[x]} ${o}`).join('\n')).setTitle('📊 '+i.options.getString('question'))],fetchReply:true});
  for(let x=0;x<opts.length;x++)await msg.react(em[x]);return;}
 case 'embed':{
  const e=new EmbedBuilder().setTitle(i.options.getString('title')).setDescription(i.options.getString('description').replace(/\\n/g,'\n'));
  const col=i.options.getString('color');if(col&&/^#?[0-9a-f]{6}$/i.test(col))e.setColor(col.startsWith('#')?col:'#'+col);
  if(i.options.getString('image'))e.setImage(i.options.getString('image'));if(i.options.getString('footer'))e.setFooter({text:i.options.getString('footer')});
  await i.channel.send({embeds:[e]});return i.reply({content:'Sent.',...eph});}
 case 'ticketpanel':await postPanel(i.guild,i.channelId,'ticket');return i.reply({content:'Posted.',...eph});
 case 'applypanel':await postPanel(i.guild,i.channelId,'apply');return i.reply({content:'Posted.',...eph});
 case 'reactionrole':{
  const mid=i.options.getString('message_id'),em=i.options.getString('emoji'),role=i.options.getRole('role');
  const msg=await i.channel.messages.fetch(mid).catch(()=>null);if(!msg)return i.reply({content:'Message not found in this channel.',...eph});
  const r=await msg.react(em).catch(()=>null);if(!r)return i.reply({content:'Invalid emoji.',...eph});
  c.reactionRoles[rrKey(mid,r.emoji)]=role.id;save();return i.reply({content:'Reaction role added.',...eph});}
 case 'birthday':{
  const u=usr(i.guild.id,i.user.id);
  if(i.options.getSubcommand()==='set'){u.bday=`${i.options.getInteger('month')}-${i.options.getInteger('day')}`;return i.reply({content:'Birthday saved 🎂',...eph})}
  u.bday=null;return i.reply({content:'Removed.',...eph});}
 case 'clock':{
  const sub=i.options.getSubcommand(),u=usr(i.guild.id,i.user.id);
  if(sub==='in'){if(u.clock.start)return i.reply({content:'Already clocked in.',...eph});u.clock.start=Date.now();return i.reply({embeds:[ok(`✅ ${i.user} clocked in.`,0x57f287)]})}
  if(sub==='out'){if(!u.clock.start)return i.reply({content:'Not clocked in.',...eph});const d=Date.now()-u.clock.start;u.clock.total+=d;u.clock.start=null;return i.reply({embeds:[ok(`🔴 ${i.user} clocked out. Shift: ${(d/3600000).toFixed(2)}h`,0xed4245)]})}
  const t=i.options.getUser('user')||i.user,x=usr(i.guild.id,t.id).clock;
  return i.reply({embeds:[ok(`${t} total: **${((x.total+(x.start?Date.now()-x.start:0))/3600000).toFixed(2)}h**`)],...eph});}
 case 'blackjack':{
  const d=deck(),g={deck:d,p:[d.pop(),d.pop()],d:[d.pop(),d.pop()]};games.set(i.user.id,g);
  if(val(g.p)===21){games.delete(i.user.id);return i.reply({embeds:[bjEmbed(g,true,'Blackjack! You win!')]})}
  return i.reply({embeds:[bjEmbed(g)],components:[bjRow(false)]});}
 case 'wordle':{
  if(i.options.getSubcommand()==='start'){wordles.set(i.user.id,{w:WORDS[Math.floor(Math.random()*WORDS.length)],t:[]});return i.reply({content:'New Wordle! Use `/wordle guess`. 6 tries.',...eph})}
  const g=wordles.get(i.user.id);if(!g)return i.reply({content:'Start with /wordle start',...eph});
  const w=i.options.getString('word').toLowerCase();if(!/^[a-z]{5}$/.test(w))return i.reply({content:'5 letters only.',...eph});
  const res=Array(5).fill('⬛'),left=g.w.split('');
  for(let x=0;x<5;x++)if(w[x]===g.w[x]){res[x]='🟩';left[x]=null}
  for(let x=0;x<5;x++)if(res[x]==='⬛'&&left.includes(w[x])){res[x]='🟨';left[left.indexOf(w[x])]=null}
  g.t.push(res.join('')+' '+w.toUpperCase());
  let end='';if(w===g.w){end='\n🎉 Solved!';wordles.delete(i.user.id)}else if(g.t.length>=6){end=`\n❌ The word was **${g.w}**`;wordles.delete(i.user.id)}
  return i.reply({content:g.t.join('\n')+end,...eph});}
 case 'translate':{
  await i.deferReply();
  const url=(process.env.LIBRETRANSLATE_URL||'https://libretranslate.com')+'/translate';
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:i.options.getString('text'),source:'auto',target:i.options.getString('to'),api_key:process.env.LIBRETRANSLATE_KEY||undefined})});
  const j=await r.json();return i.editReply(j.translatedText?{embeds:[ok(j.translatedText).setTitle('Translation')]}:'Translation failed (check LibreTranslate URL/key).');}
 case 'patch':await postPatch(i.guild,i.options.getString('version'),i.options.getString('notes'));return i.reply({content:'Patch notes posted.',...eph});
 case 'rank':{const t=i.options.getUser('user')||i.user,u=usr(i.guild.id,t.id);return i.reply({embeds:[ok(`${t}\nLevel **${Math.floor(Math.sqrt(u.xp/50))}** · ${u.xp} XP`)]})}
 case 'leaderboard':{
  const top=Object.entries(db.users).filter(([k])=>k.startsWith(i.guild.id+':')).sort((a,b)=>b[1].xp-a[1].xp).slice(0,10);
  return i.reply({embeds:[ok(top.map(([k,u],x)=>`${x+1}. <@${k.split(':')[1]}> — ${u.xp} XP`).join('\n')||'No data yet.').setTitle('🏆 Leaderboard')]});}
 case 'buddy':{
  const ms=(await i.guild.members.fetch()).filter(m=>!m.user.bot&&m.id!==i.user.id);
  const b=ms.random();return i.reply({embeds:[ok(b?`Your buddy is ${b}! Say hi 👋`:'No one available.')]});}
 case 'help':return i.reply({embeds:[ok('**Fun:** /blackjack /wordle /rps /coinflip /roll /eightball /poll /giveaway\n**Community:** /rank /leaderboard /birthday /clock /buddy /suggest /remindme /translate\n**Music:** /play /pause /resume /skip /stop /queue /nowplaying /volume /loop /shuffle /remove /clearqueue /playlist /music\n**Economy:** /balance /daily /work /pay /richest\n**Farming Sim:** /fs setup|status|players|history\n**Server tools:** /emoji /invites /invitecreate /alerts\n**Info:** /help /ping /botinfo /serverinfo /userinfo /avatar\n**Setup (staff):** /config /welcome /automod /embed /say /ticketpanel /applypanel /reactionrole /patch\n**Moderation:** /kick /ban /unban /timeout /untimeout /warn /warnings /clearwarnings /purge /slowmode /lock /unlock /nick').setTitle('Zombi3 Bot commands')],...eph});
 case 'ping':return i.reply({content:`🏓 ${client.ws.ping}ms`,...eph});
 case 'avatar':{const t=i.options.getUser('user')||i.user;return i.reply({embeds:[new EmbedBuilder().setTitle(t.tag).setImage(t.displayAvatarURL({size:512})).setColor(0x5865f2)]});}
 case 'userinfo':{const t=i.options.getUser('user')||i.user,m=await i.guild.members.fetch(t.id).catch(()=>null);
  return i.reply({embeds:[ok(`ID: ${t.id}\nCreated: <t:${Math.floor(t.createdTimestamp/1000)}:D>${m?`\nJoined: <t:${Math.floor(m.joinedTimestamp/1000)}:D>\nRoles: ${m.roles.cache.filter(r=>r.id!==i.guild.id).map(r=>`${r}`).join(' ')||'none'}`:''}`).setTitle(t.tag).setThumbnail(t.displayAvatarURL())]});}
 case 'botinfo':return i.reply({embeds:[ok(`Servers: ${client.guilds.cache.size}\nUptime: ${Math.floor(process.uptime()/3600)}h ${Math.floor(process.uptime()/60)%60}m\nPing: ${client.ws.ping}ms\nBuilt by Zombi3`).setTitle('Zombi3 Bot')]});
 case 'remindme':{const mins=i.options.getInteger('minutes'),txt=i.options.getString('text').slice(0,1500);
  db.jobs.push({id:crypto.randomUUID(),type:'reminder',guildId:i.guild.id,channelId:i.channelId,userId:i.user.id,text:txt,runAt:Date.now()+mins*60000});save();
  return i.reply({content:`I'll remind you in ${mins} minute(s). Your reminder is saved and will survive bot restarts.`,...eph});}
 case 'coinflip':return i.reply(Math.random()<.5?'🪙 Heads!':'🪙 Tails!');
 case 'roll':{const sides=i.options.getInteger('sides')||6,cnt=i.options.getInteger('count')||1,r=[];for(let x=0;x<cnt;x++)r.push(1+Math.floor(Math.random()*sides));
  return i.reply(`🎲 ${r.join(', ')}${cnt>1?` (total ${r.reduce((a,b)=>a+b,0)})`:''}`);}
 case 'eightball':return i.reply({embeds:[ok(`**${i.options.getString('question')}**\n${BALL[Math.floor(Math.random()*BALL.length)]}`).setTitle('🎱 Magic 8-ball')]});
 case 'rps':{const ch=['rock','paper','scissors'],me=ch[Math.floor(Math.random()*3)],u=i.options.getString('choice');
  const res=u===me?'Tie!':(u==='rock'&&me==='scissors')||(u==='paper'&&me==='rock')||(u==='scissors'&&me==='paper')?'You win!':'I win!';
  return i.reply(`You: **${u}** | Me: **${me}**\n${res}`);}
 case 'suggest':{const ch=i.guild.channels.cache.get(c.suggestion_channel);if(!ch)return i.reply({content:'Suggestion channel not set. Staff: /config suggestion_channel.',...eph});
  const msg=await ch.send({embeds:[ok(i.options.getString('text')).setTitle('💡 Suggestion').setFooter({text:i.user.tag})]});await msg.react('👍');await msg.react('👎');
  return i.reply({content:'Suggestion posted!',...eph});}
 case 'slowmode':await i.channel.setRateLimitPerUser(i.options.getInteger('seconds'));return i.reply({content:'Slowmode updated.',...eph});
 case 'lock':await i.channel.permissionOverwrites.edit(i.guild.id,{SendMessages:false});return i.reply('🔒 Channel locked.');
 case 'unlock':await i.channel.permissionOverwrites.edit(i.guild.id,{SendMessages:null});return i.reply('🔓 Channel unlocked.');
 case 'unban':await i.guild.members.unban(i.options.getString('user_id'));logTo(i.guild,ok(`♻️ ${i.options.getString('user_id')} unbanned by ${i.user.tag}`,0x57f287));return i.reply({content:'Unbanned.',...eph});
 case 'untimeout':{const m=await i.guild.members.fetch(i.options.getUser('user').id);await m.timeout(null);return i.reply({content:'Timeout removed.',...eph});}
 case 'clearwarnings':usr(i.guild.id,i.options.getUser('user').id).warns=[];return i.reply({content:'Warnings cleared.',...eph});
 case 'nick':{const m=await i.guild.members.fetch(i.options.getUser('user').id);await m.setNickname(i.options.getString('nickname')||null);return i.reply({content:'Nickname updated.',...eph});}
 case 'say':await i.channel.send({content:i.options.getString('message'),allowedMentions:{parse:[]}});return i.reply({content:'Sent.',...eph});
 case 'automod':c.automod=i.options.getString('mode')==='on';save();return i.reply({content:`Automod is now ${c.automod?'ON':'OFF'}. (Deletes invite links and 6+ mentions; times out spammers for 5 min. Staff with Manage Messages are exempt.)`,...eph});
 case 'giveaway':{
  const mins=i.options.getInteger('minutes'),prize=i.options.getString('prize').slice(0,200),runAt=Date.now()+mins*60000;
  const msg=await i.channel.send({embeds:[ok(`React with 🎉 to enter!\nEnds <t:${Math.floor(runAt/1000)}:R>\nHosted by ${i.user}`).setTitle('🎉 Giveaway: '+prize)]});await msg.react('🎉');
  db.jobs.push({id:crypto.randomUUID(),type:'giveaway',guildId:i.guild.id,channelId:i.channelId,messageId:msg.id,prize,runAt});save();
  return i.reply({content:'Giveaway started. Its ending is saved and will survive bot restarts.',...eph});}
 case 'serverinfo':return i.reply({embeds:[ok(`Members: ${i.guild.memberCount}\nChannels: ${i.guild.channels.cache.size}\nRoles: ${i.guild.roles.cache.size}\nCreated: <t:${Math.floor(i.guild.createdTimestamp/1000)}:D>`).setTitle(i.guild.name)]});
 case 'kick':case 'ban':{
  const m=await i.guild.members.fetch(i.options.getUser('user').id).catch(()=>null),r=i.options.getString('reason')||'No reason';
  if(!m)return i.reply({content:'User not in server.',...eph});
  await (n==='kick'?m.kick(r):m.ban({reason:r}));logTo(i.guild,ok(`🔨 ${m.user.tag} ${n}ed by ${i.user.tag}: ${r}`,0xed4245));return i.reply({content:`${n} done.`,...eph});}
 case 'timeout':{const m=await i.guild.members.fetch(i.options.getUser('user').id);await m.timeout(i.options.getInteger('minutes')*60000);return i.reply({content:'Timed out.',...eph});}
 case 'warn':{const t=i.options.getUser('user');usr(i.guild.id,t.id).warns.push({r:i.options.getString('reason'),by:i.user.tag,at:Date.now()});logTo(i.guild,ok(`⚠️ ${t.tag} warned: ${i.options.getString('reason')}`,0xfee75c));return i.reply({content:`Warned ${t}.`})}
 case 'warnings':{const w=usr(i.guild.id,i.options.getUser('user').id).warns;return i.reply({embeds:[ok(w.map((x,k)=>`${k+1}. ${x.r} — ${x.by}`).join('\n')||'None.')],...eph})}
 case 'purge':{const d=await i.channel.bulkDelete(i.options.getInteger('count'),true);return i.reply({content:`Deleted ${d.size}.`,...eph})}
 default:{const h=MOD.handlers[n];if(h)return h(i,c)}
 }
}

// ---------- dashboard / web API ----------
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'100kb'}));app.use(express.static(path.join(__dirname,'public'),{dotfiles:'deny',index:'index.html'}));
const tokens=new Map(),SESSION_TTL=12*60*60*1000,PERMS=['send','panels','patch','mod','roles','settings','accounts'];
const hashPw=(p,salt)=>crypto.scryptSync(p,salt,32).toString('hex');
const same=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y)};
const fails=new Map();
setInterval(()=>{const now=Date.now();for(const [t,s] of tokens)if(s.expiresAt<=now)tokens.delete(t);for(const [ip,f] of fails)if(now-f.t>30*60*1000)fails.delete(ip)},10*60*1000).unref?.();
app.post('/api/login',(req,res)=>{
 const ip=req.ip||'x',f=fails.get(ip)||{n:0,t:Date.now()};if(Date.now()-f.t>900000){f.n=0;f.t=Date.now()}
 if(f.n>=10)return res.status(429).json({error:'Too many attempts. Try again in 15 minutes.'});
 const u=String(req.body.username||'').trim().toLowerCase(),p=String(req.body.password||'');let s=null;
 if(process.env.OWNER_PASSWORD&&u===(process.env.OWNER_USER||'Zombi3').toLowerCase()&&same(p,process.env.OWNER_PASSWORD))s={user:process.env.OWNER_USER||'Zombi3',role:'owner',perms:PERMS};
 else if(process.env.DASHBOARD_PASSWORD&&u===(process.env.DASHBOARD_USER||'admin').toLowerCase()&&same(p,process.env.DASHBOARD_PASSWORD))s={user:u,role:'admin',perms:PERMS.filter(x=>x!=='accounts')};
 else{const a=(db.accounts||{})[u];if(a&&same(hashPw(p,a.salt),a.hash))s={user:u,role:'staff',perms:a.perms}}
 if(!s){f.n++;fails.set(ip,f);return res.status(401).json({error:'Wrong username or password'})}
 fails.delete(ip);
 const t=crypto.randomBytes(24).toString('hex');tokens.set(t,{...s,expiresAt:Date.now()+SESSION_TTL});res.json({token:t,user:s.user,role:s.role,perms:s.perms,expiresAt:Date.now()+SESSION_TTL});
});
app.use('/api',(req,res,next)=>{const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');const s=tokens.get(token);if(!s||s.expiresAt<=Date.now()){if(token)tokens.delete(token);return res.status(401).json({error:'Unauthorized or session expired'});}req.s=s;next()});
const need=p=>(req,res,next)=>req.s.perms.includes(p)?next():res.status(403).json({error:'You do not have permission for this'});
const wrap=f=>async(req,res)=>{try{res.json(await f(req)||{ok:true})}catch(e){res.status(400).json({error:e.message})}};
const G=req=>{const g=client.guilds.cache.get(req.params.id);if(!g)throw new Error('Guild not found');return g};
app.get('/api/me',wrap(req=>({user:req.s.user,role:req.s.role,perms:req.s.perms})));
app.get('/api/guilds',wrap(()=>client.guilds.cache.map(g=>({id:g.id,name:g.name,members:g.memberCount}))));
app.get('/api/guild/:id',wrap(async req=>{
 const g=G(req);return{name:g.name,members:g.memberCount,config:cfg(g.id),
  channels:g.channels.cache.filter(c=>[0,4,5].includes(c.type)).map(c=>({id:c.id,name:c.name,type:c.type})),
  roles:g.roles.cache.filter(r=>r.id!==g.id).map(r=>({id:r.id,name:r.name}))}}));
app.post('/api/guild/:id/config',need('settings'),wrap(async req=>{const c=cfg(G(req).id),allowed=['welcomeMsg','welcome_channel','log_channel','birthday_channel','patch_channel','applications_channel','ticket_category','ticket_staff_role','autorole','level_channel','bump_channel','suggestion_channel','boost_channel','music','automod'];for(const [k,v] of Object.entries(req.body||{})){if(!allowed.includes(k))continue;if(typeof v==='string'&&v.length>2000)throw new Error('Setting value is too long');if(v!==null&&typeof v==='object'&&!Array.isArray(v)&&k!=='music')throw new Error('Invalid setting value');c[k]=v||undefined;}if(!c.welcomeMsg)c.welcomeMsg='Welcome {user}!';save()}));
app.post('/api/guild/:id/send',need('send'),wrap(async req=>{
 const g=G(req),{channel,content,title,description,color,image}=req.body,ch=g.channels.cache.get(channel);if(!ch)throw new Error('Pick a channel');
 const o={};if(content)o.content=content;
 if(title||description){const e=new EmbedBuilder().setDescription(description||'\u200b');if(title)e.setTitle(title);if(/^#?[0-9a-f]{6}$/i.test(color||''))e.setColor(color.startsWith('#')?color:'#'+color);if(image)e.setImage(image);o.embeds=[e]}
 if(!o.content&&!o.embeds)throw new Error('Nothing to send');await ch.send(o)}));
app.post('/api/guild/:id/panel',need('panels'),wrap(req=>postPanel(G(req),req.body.channel,req.body.type).then(()=>({ok:true}))));
app.post('/api/guild/:id/patch',need('patch'),wrap(req=>postPatch(G(req),req.body.version,req.body.notes,req.body.channel).then(()=>({ok:true}))));
app.post('/api/guild/:id/mod',need('mod'),wrap(async req=>{
 const g=G(req),{action,userId,reason,minutes}=req.body,m=await g.members.fetch(userId);
 if(action==='kick')await m.kick(reason);else if(action==='ban')await m.ban({reason});else if(action==='timeout')await m.timeout((minutes||10)*60000,reason);else throw new Error('Bad action');
 logTo(g,ok(`🔨 ${m.user.tag} ${action} via dashboard (${req.s.user}): ${reason||''}`,0xed4245))}));
app.post('/api/guild/:id/reactionrole',need('roles'),wrap(async req=>{
 const g=G(req),{channel,messageId,emoji,roleId}=req.body,msg=await g.channels.cache.get(channel).messages.fetch(messageId);
 const r=await msg.react(emoji);cfg(g.id).reactionRoles[rrKey(messageId,r.emoji)]=roleId;save()}));
app.get('/api/guild/:id/leaderboard',wrap(async req=>Object.entries(db.users).filter(([k])=>k.startsWith(req.params.id+':')).sort((a,b)=>b[1].xp-a[1].xp).slice(0,25).map(([k,u])=>({user:k.split(':')[1],xp:u.xp,hours:+((u.clock.total)/3600000).toFixed(2)}))));
const dropSessions=u=>{for(const [t,x] of tokens)if(x.role==='staff'&&x.user===u)tokens.delete(t)};
app.get('/api/accounts',need('accounts'),wrap(()=>Object.entries(db.accounts||{}).map(([u,a])=>({username:u,perms:a.perms}))));
app.post('/api/accounts',need('accounts'),wrap(req=>{
 const u=String(req.body.username||'').trim().toLowerCase(),pw=req.body.password;
 if(!/^[a-z0-9_.-]{3,32}$/.test(u))throw new Error('Username: 3-32 letters, numbers, . _ -');
 if(u===(process.env.OWNER_USER||'zombi3').toLowerCase()||u===(process.env.DASHBOARD_USER||'admin').toLowerCase())throw new Error('That name is reserved');
 db.accounts??={};const ex=db.accounts[u];
 if(!ex&&(!pw||pw.length<8))throw new Error('Password needs 8+ characters');
 if(pw&&pw.length<8)throw new Error('Password needs 8+ characters');
 const salt=ex?.salt||crypto.randomBytes(16).toString('hex');
 db.accounts[u]={salt,hash:pw?hashPw(pw,salt):ex.hash,perms:(req.body.perms||[]).filter(x=>PERMS.includes(x)&&x!=='accounts')};
 dropSessions(u);save()}));
app.delete('/api/accounts/:u',need('accounts'),wrap(req=>{const u=req.params.u.toLowerCase();delete (db.accounts||{})[u];dropSessions(u);save()}));
if(process.env.NODE_ENV==='production'){
 const required=['DISCORD_TOKEN','OWNER_PASSWORD','DASHBOARD_PASSWORD'];
 const missing=required.filter(k=>!process.env[k]||process.env[k].length<20||/REPLACE_|CHANGE_ME|PASTE_/i.test(process.env[k]));
 if(missing.length){console.error('Production startup blocked: set strong (20+ character) values for '+missing.join(', '));process.exit(1)}
 if(process.env.OWNER_PASSWORD===process.env.DASHBOARD_PASSWORD){console.error('Production startup blocked: owner and dashboard passwords must be different.');process.exit(1)}
}
const PORT=Number(process.env.PORT||3000),HOST=process.env.DASHBOARD_HOST||'127.0.0.1';
const server=app.listen(PORT,HOST,()=>console.log(`Dashboard listening on http://${HOST}:${PORT}`));
if(process.env.DISCORD_TOKEN)client.login(process.env.DISCORD_TOKEN).catch(e=>{console.error('Discord login failed:',e.message);if(process.env.NODE_ENV==='production')process.exit(1);});
else console.error('DISCORD_TOKEN is not set; dashboard is running without a Discord connection.');
let shuttingDown=false;
async function shutdown(signal){if(shuttingDown)return;shuttingDown=true;console.log(`Received ${signal}; shutting down...`);clearInterval(saveTimer);try{save()}catch(e){console.error('Final data save failed:',e)};server.close(()=>{});try{client.destroy()}catch{};setTimeout(()=>process.exit(0),500).unref();}
process.on('SIGINT',()=>shutdown('SIGINT'));process.on('SIGTERM',()=>shutdown('SIGTERM'));
process.on('uncaughtException',e=>{console.error('Uncaught exception:',e);try{save()}catch{};process.exit(1)});
process.on('unhandledRejection',e=>console.error('Unhandled rejection:',e));

