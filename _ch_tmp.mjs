const countries = new Set(['JM','TT','BB','BS','DO','HT','PR','CU','GY','SR','KN','LC','VC','AG','GD','DM','BZ','VE','AI','MS','TC','KY','VG','VI','AW','CW','BQ','SX','MQ','GP','GF']);
const want = new Set(['music','sports','movies','entertainment','kids','culture','general']);
const [ch, st] = await Promise.all([
  fetch('https://iptv-org.github.io/api/channels.json',{signal:AbortSignal.timeout(60000)}).then(r=>r.json()),
  fetch('https://iptv-org.github.io/api/streams.json',{signal:AbortSignal.timeout(60000)}).then(r=>r.json()),
]);
const byId = new Map(st.map(s=>[s.channel, s]));
const cands = ch.filter(c=>countries.has(c.country) && !c.closed && (c.categories||[]).some(x=>want.has(x)));
console.log('candidates:', cands.length);
const out=[]; let tested=0;
for (const c of cands) {
  if (tested>220) break;
  const s = byId.get(c.id);
  if (!s || !s.url || !/\.m3u8/.test(s.url) || !/^https:\/\//.test(s.url)) continue;
  tested++;
  let code=0;
  try { const r=await fetch(s.url,{signal:AbortSignal.timeout(9000),headers:{range:'bytes=0-2048'}}); code=r.status; } catch {}
  if (code===200||code===206) out.push({cc:c.country,id:c.id,name:c.name,cat:(c.categories||[])[0],web:c.website||'',url:s.url});
}
console.log('verified:', out.length);
console.log(JSON.stringify(out,null,1));
