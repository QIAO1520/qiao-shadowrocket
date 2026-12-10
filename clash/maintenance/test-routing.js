const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../JIOZZself.conf'), 'utf8');
const section = source.split('[Rule]')[1].split('[Host]')[0];
const shadow = section.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const muse = shadow.slice(1, 10);
assert.match(shadow[0], /^RULE-SET,.*\/Lan\.list,DIRECT$/);
assert.equal(shadow.at(-1), 'FINAL,PROXY');
assert.equal(muse.length, 9);
assert(muse.every(rule => rule.endsWith(',AI')));
assert.equal(new Set(muse).size, muse.length);
assert(muse.includes('DOMAIN,meta-agents-apps.workers.dev,AI'));

function matchInline(rules, host) {
  return rules.find(rule => {
    const [type, value] = rule.split(',');
    return (type === 'DOMAIN' && host === value) ||
      (type === 'DOMAIN-SUFFIX' && (host === value || host.endsWith('.' + value)));
  });
}

const examples = ['muse.ai','auth.muse.ai','hatch.metaaivm.com','hatch-api.meta.ai',
  's.metaaiusercontent.com','s.ecto1usercontent.com','auth.meta.com','nest-static.fbcdn.net',
  'genai-graph.facebook.com','meta-agents-apps.workers.dev'];
const staticNodes = ['🇺🇸 US Test', '🇭🇰 HK Test', '套餐提示'].map((name, i) => ({
  name, type: 'ss', server: '192.0.2.' + (i + 10), port: 443,
  cipher: 'aes-128-gcm', password: 'test-only'
}));
const localProxyProvider = { type:'file', path:'./test-proxies.json' };

const variants = [
  {file:'常规版.js', legacy:'qiao-verge.js', profile:'regular', count:77, providers:49},
  {file:'轻量版.js', legacy:'qiao-verge-stable.js', profile:'lite', count:74, providers:46},
  {file:'公司版.js', legacy:'qiao-verge-office.js', profile:'office', count:75, providers:46}
];
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
assert.equal(manifest.providers.length, 49);
for (const provider of manifest.providers) {
  assert(fs.existsSync(path.join(__dirname, '../rules', provider.id + '.list')), provider.id);
}
for (const {file, legacy, profile, count, providers} of variants) {
  const raw = fs.readFileSync(path.join(__dirname, '../profiles', file));
  assert.deepEqual(raw, fs.readFileSync(path.join(__dirname, '..', legacy)), file + ' legacy parity');
  const main = vm.runInNewContext(raw.toString('utf8') + '\nmain');
  const office = profile === 'office';
  for (const scenario of ['static', 'provider', 'mixed']) {
    const input = scenario === 'static' ? {proxies: staticNodes} :
      {'proxy-providers': {airport: localProxyProvider}, ...(scenario === 'mixed' ? {proxies: staticNodes} : {})};
    const output = JSON.parse(JSON.stringify(main(structuredClone(input))));
    const rules = output.rules;
    assert.deepEqual(rules.slice(1, 10), muse);
    assert.equal(rules[0], 'RULE-SET,qiao-01,DIRECT');
    assert.equal(rules.at(-1), office ? 'MATCH,公司兜底' : 'MATCH,PROXY');
    assert.equal(rules.length, count);
    assert.equal(Object.keys(output['rule-providers']).length, providers);
    for (const [id, provider] of Object.entries(output['rule-providers'])) {
      assert.equal(provider.url, 'https://raw.githubusercontent.com/QIAO1520/qiao-shadowrocket/main/clash/rules/' + id + '.list');
      assert(fs.existsSync(path.join(__dirname, '../rules', id + '.list')));
    }
    const ps = new Set(output['proxy-groups'].map(g => g.name).concat(['DIRECT','REJECT']));
    assert(rules.every(r => ps.has(r.split(',').at(-1))));
    const groups = Object.fromEntries(output['proxy-groups'].map(g => [g.name,g]));
    function scan(name, visiting = new Set()) {
      if (!groups[name]) return;
      assert(!visiting.has(name), 'cycle: ' + name);
      for (const next of groups[name].proxies) scan(next, new Set([...visiting, name]));
    }
    Object.keys(groups).forEach(n => scan(n));
    if (office) {
      assert.deepEqual(groups['公司兜底'], {name:'公司兜底', type:'select', proxies:['DIRECT','PROXY']});
      assert.equal(matchInline(rules, 'www.figma.com'), 'DOMAIN-SUFFIX,figma.com,公司兜底');
      for (const id of [46,48,49]) assert(rules.includes('RULE-SET,qiao-' + id + ',公司兜底'));
    } else {
      assert.equal(groups['公司兜底'], undefined);
      for (const id of [46,48,49]) assert(rules.includes('RULE-SET,qiao-' + id + ',PROXY'));
    }
    const fallback = groups.PROXY;
    assert.equal(fallback.type, 'select');
    assert.equal(fallback.proxies[0], '🌟自动选择');
    assert(!fallback.proxies.includes('套餐提示'));
    if (scenario !== 'provider') assert(fallback.proxies.includes('🇺🇸 US Test'));
    if (scenario !== 'static') {
      assert.deepEqual(fallback.use, ['airport']);
      assert.match(fallback['exclude-filter'], /套餐/);
    }
    for (const host of examples) {
      assert(matchInline(shadow,host)?.endsWith(',AI'), host);
      assert(matchInline(rules,host)?.endsWith(',AI'), host);
    }
    for (const host of ['other.workers.dev','www.facebook.com','fake-muse.ai']) {
      assert(!matchInline(rules,host)?.endsWith(',AI'), host);
    }
    console.log(file + ': ' + scenario + ' passed');
    if (process.env.QIAO_MIHOMO_TEST_DIR && scenario !== 'mixed') {
      const dir = process.env.QIAO_MIHOMO_TEST_DIR;
      for (const [id, provider] of Object.entries(output['rule-providers'])) {
        provider.type = 'file';
        delete provider.url;
        provider.path = './rules/' + id + '.list';
      }
      fs.writeFileSync(path.join(dir,'test-proxies.json'), JSON.stringify({proxies:staticNodes}));
      fs.writeFileSync(path.join(dir,profile+'-'+scenario+'.json'), JSON.stringify(output));
    }
  }
}
