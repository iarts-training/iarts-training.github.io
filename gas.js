/* الاتصال بالمنصة على حساب قوقل. يحل محل الخادم في النسخة المجانية */
(() => {
  const KEY = 'tdp-token', mem = {}, get = () => { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || mem.t; } catch { return mem.t; } };
  const put = (t, keep) => { mem.t = t || ''; try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (t) (keep ? localStorage : sessionStorage).setItem(KEY, t); } catch { /* التخزين مقفل */ } };
  const kept = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
  const fail = (m, s) => Object.assign(new Error(m), { status: s });
  let st = null;
  /* جاي من زر منصة الموظفين: #sso رمز دخول لمرة وحدة، و#link يربط الحساب القديم بعد الدخول */
  const from = /^#(sso|link)=([a-z0-9]{32})$/.exec(location.hash), hop = { sso: '', link: '' }; if (from) { hop[from[1]] = from[2]; history.replaceState(null, '', location.pathname + '#home'); }
  const say = (m, n = 0) => setTimeout(() => { try { toast(m); } catch { if (n < 20) say(m, n + 1); } }, 900);
  async function send(a, b, again) {
    if (!window.API) throw fail('الموقع ما انربط بحساب قوقل للحين', 503);
    let j;
    try { const r = await fetch(window.API, { method: 'POST', body: JSON.stringify({ a, b, t: get(), st: 1 }) }); j = JSON.parse(await r.text()); }
    catch { if (again) { await new Promise(r => setTimeout(r, 900)); return send(a, b); } throw fail('تعذر الاتصال. تأكدي من الإنترنت وحاولي مرة ثانية', 502); }
    if (j.error) { if (j.status === 401 && a !== 'login') put(''); throw fail(j.error, j.status); }
    if (j.token) put(j.token, a === 'login' ? b.remember !== false : a === 'password' ? kept() : true);
    if (j.st) st = { v: j.st, at: Date.now() };
    return j.data;
  }
  const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(fail('تعذر قراءة الملف')); r.readAsDataURL(f); });
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  /* الصور والكتيبات: مكانها فاضي إلى أن تقرب من الشاشة، وبعدها تنفتح */
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#', blobs = {}, keys = {}, wait = {}; let timer = 0;
  const bookKey = k => keys[k] = keys[k] || send('bookkey', { k }, true).then(r => crypto.subtle.importKey('raw', Uint8Array.from(r.key.match(/../g), x => parseInt(x, 16)), 'AES-GCM', false, ['decrypt'])).catch(e => { delete keys[k]; throw e; });
  async function page(b, n) {
    const k = b === 'gallery' && !n ? 'gallery0' : b, [key, r] = await Promise.all([bookKey(k), fetch(`b/${b}-${String(n).padStart(2, '0')}.bin`)]);
    if (!r.ok) throw fail('الصفحة غير موجودة'); const d = new Uint8Array(await r.arrayBuffer());
    return URL.createObjectURL(new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12))], { type: 'image/webp' }));
  }
  const photo = id => new Promise((ok, no) => {
    (wait[id] = wait[id] || []).push([ok, no]);
    clearTimeout(timer); timer = setTimeout(async () => {
      const l = Object.keys(wait).map(i => [i, wait[i]]); for (const [i] of l) delete wait[i];
      for (let x = 0; x < l.length; x += 8) { const p = l.slice(x, x + 8); send('photos', { ids: p.map(z => z[0]) }, true).then(r => p.forEach(([i, w]) => { const g = r[i]; if (!g || !g.d) return w.forEach(f => f[1](fail('الصورة غير موجودة'))); const u = URL.createObjectURL(new Blob([bytes(g.d)], { type: g.type })); w.forEach(f => f[0](u)); }), e => p.forEach(([, w]) => w.forEach(f => f[1](e)))); }
    }, 40);
  });
  const load = k => blobs[k] = blobs[k] || (k[0] === 'p' ? photo(k.slice(2)) : page(k.split(':')[1], +k.split(':')[2])).then(u => { ready[k] = u; return u; }).catch(e => { delete blobs[k]; throw e; }), ready = {};
  const src = k => ready[k] || BLANK + k;
  const io = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); const i = e.target, k = i.src.split('#')[1]; if (k) load(k).then(u => { if (i.src.endsWith('#' + k)) i.src = u; }, () => {}); } }), { rootMargin: '900px' });
  new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) for (const i of n.matches('img') ? [n] : n.querySelectorAll('img')) if (i.src.startsWith(BLANK)) io.observe(i); }))).observe(document.documentElement, { childList: true, subtree: true });

  let early = null;
  window.GAS = {
    async call(a, b) {
      if (early && early.a === a) { const e = early; early = null; if (Date.now() - e.at < 15e3) return e.p; }
      if (a === 'state' && hop.sso) { const k = hop.sso; hop.sso = ''; try { await send('sso', { k }, true); } catch (e) { say(e.message); } }
      if (a === 'state' && hop.link && !get()) say('ادخل بحسابك القديم في التدريب مرة وحدة، وينربط بمنصة الموظفين');
      if (a === 'state' && hop.link && get()) { const k = hop.link; hop.link = ''; send('ssolink', { k }).then(r => r.ok && say('انربط حسابك بمنصة الموظفين'), () => {}); }
      if (a === 'state') { if (!get()) throw fail('لازم تسجيل الدخول', 401); if (st && Date.now() - st.at < 5000) { const v = st.v; st = null; return v; } return send('state', {}, true); }
      if (a === 'public') return send(a, {}, true);
      st = null; if (a === 'logout') { put(''); return {}; }
      return send(a, b);
    },
    ready: () => Promise.all([...document.images].filter(i => i.src.startsWith(BLANK)).map(i => { const k = i.src.split('#')[1]; return load(k).then(u => { i.src = u; return i.decode(); }).catch(() => {}); })),
    book: (b, n) => src(`b:${b}:${+n}`), photo: id => src('p:' + id),
    async upload(f) { if (f.size > 10 * 1024 * 1024) throw fail('الملف أكبر من 10 ميجا'); return (await send('upload', { name: f.name, d: await b64(f) })).id; },
    async get(id) { const r = await send('file', { id }, true), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes(r.d)])); a.download = r.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3); }
  };
  /* نطلب البيانات من أول لحظة، قبل ما تنزل باقي الملفات */
  if (window.API) { const a = get() || hop.sso ? 'state' : 'public', p = window.GAS.call(a); p.catch(() => {}); early = { a, p, at: Date.now() }; }
})();
