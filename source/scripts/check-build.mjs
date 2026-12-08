import {readdirSync,readFileSync,statSync} from 'node:fs'
import {join,extname} from 'node:path'
const root=process.argv[2]
const bad=[]
const exts=new Set(['.js','.mjs','.html','.css','.webmanifest','.svg'])
function walk(d){
  for(const f of readdirSync(d)){
    const p=join(d,f), st=statSync(p)
    if(st.isDirectory()){walk(p);continue}
    if(!exts.has(extname(p))) continue
    const s=readFileSync(p,'utf8')
    if(/\bDBG\b|_debug\b/.test(s)) bad.push(p)
  }
}
walk(root)
if(bad.length){console.error('debug markers found:\n'+bad.join('\n'));process.exit(1)}
console.log('clean:',root)
