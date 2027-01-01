const $ = id => document.getElementById(id);
const number = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const fmt = value => number(value).toLocaleString();
const completed = m => number(m.trackedCompleted) + number(m.importedCompleted) + number(m.extra?.completed);
const claimed = m => number(m.trackedClaimed) + number(m.importedClaimed) + number(m.extra?.claimed);
const vouches = m => number(m.vouches) + number(m.extra?.vouches);
let staff = [];
let vouchRecords = [];
let settings = {};
let loading = false;
let favorites = new Set();
let selectedProfiles = new Set();
let visibleCount = 12;
try {
  const saved = JSON.parse(localStorage.getItem('gameboost.savedProfiles') || '[]');
  if (Array.isArray(saved)) favorites = new Set(saved.filter(id => typeof id === 'string'));
} catch { /* Storage may be unavailable. */ }

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  try { localStorage.setItem('gameboost.savedProfiles', JSON.stringify([...favorites])); } catch {}
  renderDirectory();
}
function toggleCompare(id) {
  if (selectedProfiles.has(id)) selectedProfiles.delete(id);
  else if (selectedProfiles.size < 3) selectedProfiles.add(id);
  renderDirectory();
}
function updateCompareBar() {
  $('compareBar').hidden = selectedProfiles.size === 0;
  $('compareCount').textContent = selectedProfiles.size + ' of 3 selected';
  $('openCompare').disabled = selectedProfiles.size < 2;
}
function showComparison() {
  const root = $('compareContent');
  root.replaceChildren();
  for (const m of staff.filter(person => selectedProfiles.has(person.id))) {
    const card = element('article', undefined, 'person');
    card.append(avatar(m), element('h3', m.name), statList(m));
    root.append(card);
  }
  $('compareDialog').showModal();
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function avatar(m) {
  if (!m.avatar) return element('span', (m.name || '?').slice(0, 1).toUpperCase(), 'avatar');
  const img = element('img');
  img.src = m.avatar;
  img.alt = '';
  img.loading = 'lazy';
  return img;
}
function statList(m) {
  const list = element('dl');
  for (const [label, value] of [['Claimed', claimed(m)], ['Completed', completed(m)], ['Vouches', vouches(m)]]) {
    list.append(element('dt', label), element('dd', fmt(value)));
  }
  return list;
}
function ranked() {
  return [...staff].sort((a, b) => completed(b) - completed(a) || vouches(b) - vouches(a) || a.name.localeCompare(b.name));
}
function showProfile(m) {
  const content = $('profilecontent');
  content.replaceChildren(avatar(m), element('h2', m.name), element('p', 'Middleman profile'), statList(m));
  const rank = ranked().findIndex(person => person.id === m.id) + 1;
  content.append(element('p', 'Leaderboard rank #' + rank));
  $('profile').showModal();
}
function renderDirectory() {
  const query = $('search').value.trim().toLowerCase();
  const sort = $('sort').value;
  const people = staff.filter(m => m.name.toLowerCase().includes(query) &&
    (!$('favoritesOnly').checked || favorites.has(m.id)));
  people.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) :
    sort === 'vouches' ? vouches(b) - vouches(a) || completed(b) - completed(a) :
    completed(b) - completed(a) || vouches(b) - vouches(a));
  const root = $('people');
  root.replaceChildren();
  for (const m of people.slice(0, visibleCount)) {
    const card = element('article', undefined, 'person');
    const button = element('button', 'View profile', 'secondary');
    button.type = 'button';
    button.onclick = () => showProfile(m);
    const save = element('button', favorites.has(m.id) ? '★ Saved' : '☆ Save profile', 'secondary');
    save.type = 'button';
    save.setAttribute('aria-pressed', String(favorites.has(m.id)));
    save.onclick = () => toggleFavorite(m.id);
    const compare = element('button', selectedProfiles.has(m.id) ? 'Remove from compare' : 'Compare', 'secondary');
    compare.type = 'button';
    compare.disabled = selectedProfiles.size >= 3 && !selectedProfiles.has(m.id);
    compare.setAttribute('aria-pressed', String(selectedProfiles.has(m.id)));
    compare.onclick = () => toggleCompare(m.id);
    const actions = element('div', undefined, 'card-actions');
    actions.append(button, save, compare);
    card.append(avatar(m), element('h3', m.name), statList(m), actions);
    root.append(card);
  }
  $('resultCount').textContent = people.length + ' of ' + staff.length + ' profiles';
  $('moreProfiles').hidden = people.length <= visibleCount;
  updateCompareBar();
  if (!people.length) root.append(element('p', $('favoritesOnly').checked ? 'No saved profiles match.' : query ? 'No matching middlemen.' : 'No middlemen in the latest snapshot.'));
}
function renderVouches() {
  const root = $('vouchList');
  root.replaceChildren();
  const people = new Map(staff.map(m => [m.id, m]));
  const records = [...vouchRecords].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  $('vouchCount').textContent = records.length.toLocaleString() + ' verified records';
  for (const v of records) {
    const person = people.get(v.middlemanId);
    const card = element('article', undefined, 'vouch-card');
    const top = element('div', undefined, 'vouch-top');
    top.append(element('strong', person?.name || 'Middleman'), element('span', v.source === 'previous-server' ? 'Previous Server' : 'Verified trade', 'vouch-tag'));
    card.append(top, element('p', 'A participant in a completed trade submitted an anonymous vouch.'));
    const meta = element('div', undefined, 'vouch-meta');
    const date = new Date(v.createdAt);
    meta.append(element('span', Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString()));
    meta.append(element('span', v.rating ? `${v.rating}/5` : 'Rating not recorded'));
    card.append(meta);
    root.append(card);
  }
  if (!records.length) root.append(element('p', 'No verified vouch records are available in the latest bot snapshot.'));
}
function renderRanking() {
  const root = $('ranking');
  root.replaceChildren();
  const metric = $('rankMetric').value;
  const value = {completed, vouches, claimed}[metric] || completed;
  const labels = {completed: 'completed', vouches: 'vouches', claimed: 'claimed'};
  [...staff].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name)).slice(0, 10).forEach((m, i) => {
    const row = element('article', undefined, 'rankrow');
    row.append(element('strong', '#' + (i + 1) + ' · ' + m.name), element('span', fmt(value(m)) + ' ' + labels[metric]));
    root.append(row);
  });
  if (!staff.length) root.append(element('p', 'No rankings available yet.'));
}
async function request(url, options) {
  const response = await fetch(url, options);
  let data;
  try { data = await response.json(); } catch { throw Error('Unable to read response'); }
  if (!response.ok) throw Error(data.error || 'Request failed');
  return data;
}
function post(url, body) {
  return request(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
}
async function load() {
  if (loading) return;
  loading = true;
  try {
    const s = await request('/api/stats');
    staff = Array.isArray(s.staff) ? s.staff : [];
    vouchRecords = Array.isArray(s.vouches) ? s.vouches : [];
    selectedProfiles = new Set([...selectedProfiles].filter(id => staff.some(m => m.id === id)));
    const appearance = s.appearance || {};
    const name = appearance.title || 'GameBoost';
    $('brand').textContent = '◈ ' + name;
    $('footer').textContent = name + ' · Community statistics';
    document.title = name + ' | Community';
    $('headline').textContent = appearance.headline || 'Welcome to ' + name;
    $('description').textContent = appearance.description || 'Explore our community and middleman records, updated from Discord.';
    if (/^#[0-9a-f]{6}$/i.test(appearance.color || '')) document.documentElement.style.setProperty('--accent', appearance.color);
    else document.documentElement.style.removeProperty('--accent');
    const metrics = [
      ['Server members', s.memberCount],
      ['Completed trades', number(s.trackedCompleted) + number(s.historicalCompleted) + staff.reduce((n, m) => n + number(m.importedCompleted) + number(m.extra?.completed), 0)],
      ['Listed middlemen', staff.length],
      ['Vouches', number(s.historicalVouches) + staff.reduce((n, m) => n + vouches(m), 0)]
    ];
    $('metrics').replaceChildren();
    for (const [label, value] of metrics) {
      const tile = element('div', undefined, 'tile');
      tile.append(element('span', label), element('strong', fmt(value)));
      $('metrics').append(tile);
    }
    const date = new Date(s.updatedAt);
    $('status').textContent = Number.isNaN(date.getTime()) ? 'Update time unavailable' : 'Snapshot: ' + date.toLocaleString();
    $('retry').hidden = true;
    renderDirectory();
    renderRanking();
    renderVouches();
  } catch {
    $('status').textContent = 'Statistics unavailable' + (staff.length ? ' · Showing previous data' : '');
    $('retry').hidden = false;
  } finally { loading = false; }
}
const fieldIds = {title: 'title', headline: 'editHeadline', description: 'editDescription', color: 'color',
  verifiedRole: 'verifiedRole', historicalCompleted: 'historicalCompleted', historicalVouches: 'historicalVouches'};
function showSettings(cfg) {
  settings = cfg;
  for (const [key, id] of Object.entries(fieldIds)) {
    $(id).value = cfg[key] ?? (key === 'color' ? '#7562ed' : key.startsWith('historical') ? 0 : '');
  }
  updatePreview();
  const root = $('staffedit');
  root.replaceChildren();
  for (const m of staff) {
    const row = element('fieldset');
    row.dataset.id = m.id;
    row.append(element('legend', m.name));
    for (const key of ['name', 'claimed', 'completed', 'vouches']) {
      const label = element('label', key === 'name' ? 'Display name override' : 'Additional ' + key);
      const input = element('input');
      input.name = key;
      input.type = key === 'name' ? 'text' : 'number';
      if (key !== 'name') { input.min = '0'; input.max = '100000000'; }
      input.value = cfg.staff?.[m.id]?.[key] ?? (key === 'name' ? '' : 0);
      label.append(input);
      row.append(label);
    }
    root.append(row);
  }
  $('admin').hidden = false;
}
function updatePreview() {
  const name = $('title').value.trim() || 'GameBoost';
  $('brandPreview').textContent = 'Name preview · ◈ ' + name;
}
async function account() {
  try {
    const m = await request('/api/account');
    $('login').hidden = true;
    $('accountlink').hidden = false;
    $('account').hidden = false;
    $('who').textContent = m.name + (m.owner ? ' · Owner' : m.verified ? ' · Verified' : ' · Member');
    $('verify').hidden = m.verified;
    if (m.owner) showSettings(await request('/api/admin'));
  } catch { /* Visitors can browse without signing in. */ }
}
$('settings').onsubmit = async event => {
  event.preventDefault();
  const body = {staff: {...settings.staff}};
  for (const [key, id] of Object.entries(fieldIds)) body[key] = key.startsWith('historical') ? Number($(id).value) : $(id).value;
  for (const row of $('staffedit').children) {
    body.staff[row.dataset.id] = Object.fromEntries([...row.querySelectorAll('input')].map(input =>
      [input.name, input.type === 'number' ? Number(input.value) : input.value]));
  }
  $('save').disabled = true;
  $('saved').textContent = 'Saving…';
  try {
    await post('/api/admin', body);
    settings = body;
    $('saved').textContent = 'Settings saved.';
    await load();
  } catch (error) { $('saved').textContent = error.message; }
  finally { $('save').disabled = false; }
};
$('verify').onclick = async () => {
  try { await post('/api/account', {action: 'verify'}); location.reload(); }
  catch (error) { $('accountstatus').textContent = error.message; }
};
$('logout').onclick = async () => {
  try { await post('/api/account', {action: 'logout'}); location.reload(); }
  catch (error) { $('accountstatus').textContent = error.message; }
};
function resetDirectory() { visibleCount = 12; renderDirectory(); }
$('search').oninput = resetDirectory;
$('sort').onchange = resetDirectory;
$('favoritesOnly').onchange = resetDirectory;
$('moreProfiles').onclick = () => { visibleCount += 12; renderDirectory(); };
$('openCompare').onclick = showComparison;
$('closeCompare').onclick = () => $('compareDialog').close();
$('clearCompare').onclick = () => { selectedProfiles.clear(); renderDirectory(); };
$('rankMetric').onchange = renderRanking;
$('clearFilters').onclick = () => {
  $('search').value = '';
  $('sort').value = 'completed';
  $('favoritesOnly').checked = false;
  resetDirectory();
};
$('title').oninput = updatePreview;
$('retry').onclick = load;
$('closeprofile').onclick = () => $('profile').close();
window.addEventListener('scroll', () => { $('backTop').hidden = window.scrollY < 600; }, {passive: true});
await load();
await account();
setInterval(load, 60000);
