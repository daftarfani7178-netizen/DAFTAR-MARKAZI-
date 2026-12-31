export function normalizeState(raw,ids){const r=raw&&typeof raw==="object"?raw:{};const valid=x=>ids.includes(x);const list=x=>Array.isArray(x)?[...new Set(x.filter(v=>valid(v)&&!["dashboard","systems","settings","design-system"].includes(v)))]:[];return {route:valid(r.route)?r.route:"dashboard",theme:["light","dark","system"].includes(r.theme)?r.theme:"light",density:r.density==="compact"?"compact":"normal",collapsed:r.collapsed===true,favorites:list(r.favorites),recent:list(r.recent).slice(0,6)}}

export function navigate(s,id,ids){if(!ids.includes(id))return s;return {...s,route:id,recent:["dashboard","systems","settings","design-system"].includes(id)?s.recent:[id,...s.recent.filter(x=>x!==id)].slice(0,6)}}

export function favorite(s,id,ids){if(!ids.includes(id)||["dashboard","systems","settings","design-system"].includes(id))return s;return {...s,favorites:s.favorites.includes(id)?s.favorites.filter(x=>x!==id):[...s.favorites,id]}}

export function searchModules(items,q){const norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/ي/g,"ی").replace(/ك/g,"ک").replace(/\u200c/g," ").replace(/\s+/g," ").trim();return items.filter(m=>norm([m.label,m.description,m.id].join(" ")).includes(norm(q)))}
