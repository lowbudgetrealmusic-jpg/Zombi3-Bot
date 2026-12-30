// Cross-platform syntax check for the bot and all optional modules.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const files=[path.join(root,'index.js'),...['modules','tests'].flatMap(dir=>fs.readdirSync(path.join(root,dir)).filter(f=>f.endsWith('.js')).map(f=>path.join(root,dir,f)))].filter(f=>path.basename(f)!=='syntax.test.js');
let failed=false;
for(const file of files){const r=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});if(r.status!==0){failed=true;console.error(`SYNTAX ERROR: ${path.relative(root,file)}\n${r.stderr||r.stdout}`)}else console.log(`OK ${path.relative(root,file)}`)}
if(failed)process.exit(1);
console.log(`All ${files.length} JavaScript files passed syntax checks.`);
