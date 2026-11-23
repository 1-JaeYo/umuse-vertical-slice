// DOM contract check with synthetic data; not a browser or visual-layout test.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.style={}; this.attrs={}; }
  setAttribute(k,v) { this.attrs[k]=v; }
  append(...kids) { this.children.push(...kids); }
  querySelectorAll() { return []; }
  get textContent() { return this.children.map(c => typeof c === 'string' ? c : c.textContent).join(' '); }
}
const context = {document:{createElement(tag) { const node=new Element(tag);
  if(tag==='canvas') node.getContext=()=>({measureText:text=>({width:text.length*8})}); return node; },
  createTextNode:text=>text}, window:{}, getComputedStyle:()=>({font:'16px Arial'})};
vm.createContext(context);
vm.runInContext(fs.readFileSync('web/static/reading.js','utf8'),context);
for(const name of ['available','partial','unavailable']) {
  const wrapped=JSON.parse(fs.readFileSync(`/private/tmp/umuse-visual-check/${name}.fixture.json`));
  const data=wrapped.payload, page=new Element('main');
  context.renderReading(data,null,page);
  const text=page.textContent;
  assert(text.includes('Matches in chord movement and section length'));
  assert(!text.includes('undefined'));
  if(name==='unavailable') assert(text.includes('Melody: not analysed yet'));
  else { assert(text.includes('The vocal melody')); assert(text.includes('not been checked by a musician'));
    assert(text.includes('estimated sustained notes')); assert(text.includes('time includes gaps')); }
  if(name==='partial') assert(text.includes('range deliberately unavailable'));
}
console.log('Available, partial and legacy-unavailable reading contracts passed.');
