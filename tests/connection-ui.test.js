import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const source=await fs.readFile(new URL('../app.js',import.meta.url),'utf8');
test('connection page controls never invoke the workspace renderer',async()=>{const listeners=new Map(),errors=[];const context=vm.createContext({document:{querySelector:()=>null,addEventListener:(name,handler)=>{const rows=listeners.get(name)||[];rows.push(handler);listeners.set(name,rows);}},render:()=>{throw new Error('Workspace rendered before data loaded');},toast:e=>errors.push(e)});const start=source.indexOf("document.addEventListener('click',async e=>");const end=source.indexOf('\nconst localCache=',start);vm.runInContext(source.slice(start,end),context);for(const type of ['click','input','change','keydown']){const target={id:'remember-token',checked:true,closest:()=>null};for(const handler of listeners.get(type)||[])await handler({target,key:'Escape',ctrlKey:false,metaKey:false});}assert.deepEqual(errors,[]);});
