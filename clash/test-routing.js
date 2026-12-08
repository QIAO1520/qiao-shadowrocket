const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../JIOZZself.conf'), 'utf8');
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

for (const file of ['qiao-verge.js', 'qiao-verge-stable.js']) {
  const code = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const main = vm.runInNewContext(code + '\nmain');
  const stable = file === 'qiao-verge-stable.js';
  for (const scenario of ['static', 'provider', 'mixed']) {
    const input = scenario === 'static' ? {proxies: staticNodes} :
      {'proxy-providers': {airport: localProxyProvider}, ...(scenario === 'mixed' ? {proxies: staticNodes} : {})};
    const output = JSON.parse(JSON.stringify(main(structuredClone(input))));
    const rules = output.rules;
    assert.deepEqual(rules.slice(1, 10), muse);
    assert.equal(rules[0], 'RULE-SET,qiao-01,DIRECT');
    assert.equal(rules.at(-1), 'MATCH,PROXY');
    assert.equal(rules.length, stable ? 74 : 77);
    assert.equal(Object.keys(output['rule-providers']).length, stable ? 46 : 49);
    const ps = new Set(output['proxy-groups'].map(g => g.name).concat(['DIRECT','REJECT']));
    assert(rules.every(r => ps.has(r.split(',').at(-1))));
    const groups = Object.fromEntries(output['proxy-groups'].map(g => [g.name,g]));
    function scan(name, visiting = new Set()) {
      if (!groups[name]) return;
      assert(!visiting.has(name), 'cycle: ' + name);
      for (const next of groups[name].proxies) scan(next, new Set([...visiting, name]));
    }
    Object.keys(groups).forEach(n => scan(n));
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
      fs.writeFileSync(path.join(dir,file.replace('.js','-')+scenario+'.json'), JSON.stringify(output));
    }
  }
}
