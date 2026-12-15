import fs from 'node:fs';import postcss from 'postcss';
const path='src/style.css';const root=postcss.parse(fs.readFileSync(path,'utf8'));
const unused=['.sidebar-note','.tiny-wave','.workspace-label','.local-badge','.sound-sculpture','.empty-notes','.page-foot','.eyebrow','.brand-symbol'];
root.walkRules(r=>{if(r.parent.type==='atrule'&&r.parent.name==='keyframes')return;const selectors=r.selectors.filter(s=>!unused.some(u=>s.includes(u)));if(!selectors.length)r.remove();else r.selectors=selectors});
// Merge duplicate selectors only within their own at-rule scope; last declaration wins.
function merge(parent){const rules=new Map();for(const node of [...parent.nodes||[]]){if(node.type==='atrule'){merge(node);continue;}if(node.type!=='rule')continue;if(rules.has(node.selector)){const prior=rules.get(node.selector);for(const d of [...node.nodes]){if(d.type==='decl'){prior.nodes.filter(x=>x.type==='decl'&&x.prop===d.prop).forEach(x=>x.remove());prior.append(d.clone());}}node.remove()}else rules.set(node.selector,node)}}
merge(root);fs.writeFileSync(path,root.toString());
