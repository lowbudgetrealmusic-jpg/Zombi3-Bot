// Simple server economy: balance, daily, work, pay, richest. Built by Zombi3.
module.exports=({usr,ok,S,save,db})=>{
 const cmds=[
  new S().setName('balance').setDescription('Check coins').addUserOption(o=>o.setName('user').setDescription('User')),
  new S().setName('daily').setDescription('Claim your daily coins'),
  new S().setName('work').setDescription('Work for coins (once an hour)'),
  new S().setName('pay').setDescription('Send coins to someone').addUserOption(o=>o.setName('user').setDescription('Who').setRequired(true)).addIntegerOption(o=>o.setName('amount').setDescription('Coins').setRequired(true).setMinValue(1)),
  new S().setName('richest').setDescription('Top 10 coin holders'),
 ];
 const coins=u=>u.coins=u.coins||0;
 return{commands:cmds,handlers:{
  balance:async i=>{const t=i.options.getUser('user')||i.user;return i.reply({embeds:[ok(`${t} has **${coins(usr(i.guild.id,t.id))}** 🪙`)],ephemeral:true})},
  daily:async i=>{const u=usr(i.guild.id,i.user.id);const left=(u.lastDaily||0)+86400000-Date.now();
   if(left>0)return i.reply({content:`Come back <t:${Math.floor((Date.now()+left)/1000)}:R>.`,ephemeral:true});
   const g=200+Math.floor(Math.random()*101);coins(u);u.coins+=g;u.lastDaily=Date.now();save();return i.reply(`💰 ${i.user} claimed **${g}** coins. Balance: ${u.coins}`)},
  work:async i=>{const u=usr(i.guild.id,i.user.id);const left=(u.lastWork||0)+3600000-Date.now();
   if(left>0)return i.reply({content:`You're tired. Try again <t:${Math.floor((Date.now()+left)/1000)}:R>.`,ephemeral:true});
   const g=50+Math.floor(Math.random()*101);coins(u);u.coins+=g;u.lastWork=Date.now();save();return i.reply(`🚜 ${i.user} worked the fields and earned **${g}** coins.`)},
  pay:async i=>{const t=i.options.getUser('user'),a=i.options.getInteger('amount');
   if(t.bot||t.id===i.user.id)return i.reply({content:'Pick someone else.',ephemeral:true});
   const s=usr(i.guild.id,i.user.id);if(coins(s)<a)return i.reply({content:'Not enough coins.',ephemeral:true});
   const r=usr(i.guild.id,t.id);coins(r);s.coins-=a;r.coins+=a;save();return i.reply(`💸 ${i.user} paid ${t} **${a}** coins.`)},
  richest:async i=>{const top=Object.entries(db.users).filter(([k,u])=>k.startsWith(i.guild.id+':')&&u.coins>0).sort((a,b)=>b[1].coins-a[1].coins).slice(0,10);
   return i.reply({embeds:[ok(top.map(([k,u],x)=>`${x+1}. <@${k.split(':')[1]}> - ${u.coins} 🪙`).join('\n')||'Nobody has coins yet.').setTitle('💰 Richest members')]})},
 }};
};
