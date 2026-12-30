// Emoji management and invite management. Built by Zombi3.
module.exports=({ok,P,S})=>{
 const perm=P.ManageGuildExpressions||P.ManageEmojisAndStickers;
 const cmds=[
  new S().setName('emoji').setDescription('Emoji management').setDefaultMemberPermissions(perm)
   .addSubcommand(s=>s.setName('add').setDescription('Add an emoji from an image URL').addStringOption(o=>o.setName('name').setDescription('Emoji name').setRequired(true)).addStringOption(o=>o.setName('url').setDescription('Image URL').setRequired(true)))
   .addSubcommand(s=>s.setName('steal').setDescription('Copy a custom emoji from another server').addStringOption(o=>o.setName('emoji').setDescription('Paste the emoji').setRequired(true)))
   .addSubcommand(s=>s.setName('remove').setDescription('Delete a server emoji').addStringOption(o=>o.setName('emoji').setDescription('Paste the emoji').setRequired(true))),
  new S().setName('invites').setDescription('List server invites and uses').setDefaultMemberPermissions(P.ManageGuild),
  new S().setName('invitecreate').setDescription('Create an invite for this channel').setDefaultMemberPermissions(P.CreateInstantInvite)
   .addIntegerOption(o=>o.setName('max_uses').setDescription('0 = unlimited').setMinValue(0).setMaxValue(100)).addIntegerOption(o=>o.setName('hours').setDescription('0 = never expires').setMinValue(0).setMaxValue(168)),
 ];
 const parse=t=>{const m=String(t).match(/<(a?):(\w+):(\d+)>/);return m?{animated:!!m[1],name:m[2],id:m[3]}:null};
 return{commands:cmds,handlers:{
  emoji:async i=>{const sub=i.options.getSubcommand(),eph={ephemeral:true};
   if(sub==='add'){const e=await i.guild.emojis.create({attachment:i.options.getString('url'),name:i.options.getString('name')});return i.reply({content:`Added ${e}`,...eph})}
   const p=parse(i.options.getString('emoji'));if(!p)return i.reply({content:'Paste a custom emoji like <:name:123>.',...eph});
   if(sub==='steal'){const e=await i.guild.emojis.create({attachment:`https://cdn.discordapp.com/emojis/${p.id}.${p.animated?'gif':'png'}`,name:p.name});return i.reply({content:`Copied ${e}`,...eph})}
   await i.guild.emojis.delete(p.id);return i.reply({content:'Emoji deleted.',...eph});},
  invites:async i=>{const inv=await i.guild.invites.fetch();const top=[...inv.values()].sort((a,b)=>(b.uses||0)-(a.uses||0)).slice(0,10);
   return i.reply({embeds:[ok(top.map(v=>`\`${v.code}\` - ${v.uses||0} uses - by ${v.inviter?.tag||'unknown'}`).join('\n')||'No invites.').setTitle('Server invites')],ephemeral:true})},
  invitecreate:async i=>{const inv=await i.channel.createInvite({maxUses:i.options.getInteger('max_uses')||0,maxAge:(i.options.getInteger('hours')||0)*3600});return i.reply({content:inv.url,ephemeral:true})},
 }};
};
