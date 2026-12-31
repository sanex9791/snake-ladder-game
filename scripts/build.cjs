const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'public');
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const name of ['index.html','online.html','snake-demo.html','css','js','assets','manifest.json','sw.js'])fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
fs.copyFileSync(path.join(root,'tests/responsive.html'),path.join(out,'qa-responsive.html'));

fs.copyFileSync(path.join(root,'tests/route-visual.html'),path.join(out,'qa-routes.html'));
