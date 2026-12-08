/* Catalogue des widgets. Chaque entrée : nom, icône, description, taille par défaut,
   render(body, w, ctx) -> fonction de nettoyage facultative, fields / custom pour les réglages. */
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v; else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
};
/* Icônes au trait (SVG), posées dans une pastille de verre. */
const ICONS = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  cloud: '<path d="M7 18a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 18z"/>',
  note: '<path d="M5 4h10l4 4v12H5zM9 11h6M9 15h6"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.5l2.5 2.5 4.5-5.5"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4M9 2h6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-8 8"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  home: '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  plug: '<path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5"/>',
  fan: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1.5"/><path d="M12 10.5V5M13.3 12.8l4.7 2.7M10.7 12.8L6 15.5"/>',
  thermo: '<path d="M10 4a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0zM12 9v7"/>',
  blind: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M4 13h16"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
  battery: '<rect x="3" y="8" width="16" height="8" rx="2"/><path d="M21 11v2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.900l1.4 1.400M17.7 17.700l1.4 1.400M4.9 19.100l1.4-1.400M17.7 6.300l1.4-1.4"/>',
  door: '<rect x="6" y="3" width="12" height="18" rx="1.5"/><circle cx="14.5" cy="12" r=".8"/>',
  car: '<path d="M5 16v-3l2-5h10l2 5v3M4 16h16"/><circle cx="8" cy="16.5" r="1.5"/><circle cx="16" cy="16.5" r="1.5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
  toggle: '<rect x="3" y="7" width="18" height="10" rx="5"/><circle cx="16" cy="12" r="2.5"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  pause: '<rect x="7" y="5" width="3.5" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="3.5" height="14" rx="1" fill="currentColor"/>',
  next: '<path d="M6 5l9 7-9 7z" fill="currentColor"/><path d="M18 5v14"/>',
  prev: '<path d="M18 5l-9 7 9 7z" fill="currentColor"/><path d="M6 5v14"/>',
  voldown: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9.500a3.5 3.5 0 0 1 0 5"/>',
  volup: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9.500a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.home}</svg>`;
const ico = (name, cls = '') => el('span', { class: 'gi ' + cls, innerHTML: svg(name) }); // pastille de verre
const every = (ms, fn) => { fn(); const i = setInterval(fn, ms); return () => clearInterval(i); };
const WX = {
  0: ['☀️', 'Ciel dégagé'], 1: ['🌤️', 'Peu nuageux'], 2: ['⛅', 'Partiellement nuageux'], 3: ['☁️', 'Couvert'],
  45: ['🌫️', 'Brouillard'], 48: ['🌫️', 'Brouillard givrant'], 51: ['🌦️', 'Bruine légère'], 53: ['🌦️', 'Bruine'], 55: ['🌧️', 'Bruine forte'],
  56: ['🌧️', 'Bruine verglaçante'], 57: ['🌧️', 'Bruine verglaçante'], 61: ['🌦️', 'Pluie faible'], 63: ['🌧️', 'Pluie'], 65: ['🌧️', 'Pluie forte'],
  66: ['🌧️', 'Pluie verglaçante'], 67: ['🌧️', 'Pluie verglaçante'], 71: ['🌨️', 'Neige faible'], 73: ['🌨️', 'Neige'], 75: ['❄️', 'Neige forte'], 77: ['🌨️', 'Grésil'],
  80: ['🌦️', 'Averses'], 81: ['🌧️', 'Averses'], 82: ['⛈️', 'Fortes averses'], 85: ['🌨️', 'Averses de neige'], 86: ['❄️', 'Averses de neige'],
  95: ['⛈️', 'Orage'], 96: ['⛈️', 'Orage, grêle'], 99: ['⛈️', 'Orage, grêle'],
};
const HA_ACT = ['light', 'switch', 'fan', 'input_boolean', 'cover', 'media_player', 'scene', 'script', 'button', 'input_button', 'climate', 'humidifier', 'siren', 'vacuum'];
const HA_ON = ['on', 'open', 'playing', 'home', 'heat', 'cool', 'unlocked', 'cleaning'];

// Remplace une icône au trait par la vraie icône Windows de la cible, quand elle existe.
const realIcon = (holder, target) => { api.icon(target).then((u) => { if (u) holder.replaceChildren(el('img', { src: u, alt: '', draggable: false })); }).catch(() => {}); return holder; };
const kindIcon = (t) => (/^https?:/i.test(t) ? 'globe' : /\.[a-z0-9]{2,5}$/i.test(t) ? 'file' : 'folder');

window.WIDGETS = {
  clock: {
    name: 'Horloge', icon: 'clock', desc: 'Heure et date du jour', w: 300, h: 150,
    fields: [{ k: 'seconds', label: 'Afficher les secondes', type: 'bool' }, { k: 'short', label: 'Date courte (mar. 8 déc.)', type: 'bool' }],
    render(b, w) {
      const t = el('div', { class: 'time' }), s = el('div', { class: 'sub' });
      b.append(el('div', { class: 'center clock' + (w.cfg.seconds ? ' sec' : '') }, t, s));
      return every(1000, () => {
        const d = new Date();
        t.textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...(w.cfg.seconds ? { second: '2-digit' } : {}) });
        s.textContent = d.toLocaleDateString('fr-FR', w.cfg.short ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'long', day: 'numeric', month: 'long' });
      });
    },
  },

  calendar: {
    name: 'Calendrier', icon: 'calendar', desc: 'Le mois ; le stylo déplie tes événements', w: 300, h: 290,
    defaults: { v3: 1 },
    render(b, w, ctx) {
      w.cfg.events = w.cfg.events || {};
      const EXTRA = 150;
      const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const fromKey = (k) => new Date(k + 'T00:00:00');
      let view = new Date(); view.setDate(1); let sel = key(new Date()), open = false;
      const title = el('span', { class: 'calhead' }), grid = el('div', { class: 'cal' }), dayT = el('div', { class: 'wtitle' }), list = el('div', { class: 'evs' });
      const nav = (n) => el('button', { class: 'pill', onclick: () => { if (n === 0) { view = new Date(); view.setDate(1); sel = key(new Date()); } else view.setMonth(view.getMonth() + n); draw(); } }, n < 0 ? '‹' : n > 0 ? '›' : 'Auj.');
      const input = el('input', { class: 'add', placeholder: 'Ajouter (ex. 14h30 Dentiste)…', onkeydown: (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) { (w.cfg.events[sel] = w.cfg.events[sel] || []).push(e.target.value.trim()); w.cfg.events[sel].sort(); e.target.value = ''; ctx.save(); draw(); }
      } });
      const panel = el('div', { class: 'calx' }, dayT, list, input);
      const pen = el('button', { class: 'pill pen', title: 'Événements', innerHTML: svg('pencil'), onclick: () => setOpen(!open) });
      const setOpen = (v) => { open = v; panel.classList.toggle('open', v); pen.classList.toggle('on', v); panel.style.height = v ? EXTRA + 'px' : '0px'; ctx.grow(v ? EXTRA : 0); if (v) setTimeout(() => input.focus(), 350); };
      const draw = () => {
        const now = new Date(), today = key(now), y = view.getFullYear(), m = view.getMonth();
        title.textContent = view.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
        grid.replaceChildren(...['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => el('span', { class: 'dow' }, x)));
        const start = (new Date(y, m, 1).getDay() + 6) % 7;
        for (let i = 0; i < 42; i++) {
          const d = new Date(y, m, i - start + 1), k = key(d);
          if (i >= 35 && d.getMonth() !== m) break;
          const cls = [d.getMonth() !== m ? 'out' : '', k === today ? 'today' : '', k === sel && open ? 'sel' : '', (w.cfg.events[k] || []).length ? 'ev' : ''].join(' ');
          grid.append(el('button', { class: cls, onclick: () => { sel = k; if (d.getMonth() !== m) view = new Date(d.getFullYear(), d.getMonth(), 1); if (!open) setOpen(true); draw(); } }, String(d.getDate())));
        }
        const mine = w.cfg.events[sel] || [];
        dayT.textContent = sel === today ? 'Aujourd’hui' : fromKey(sel).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        const row = (txt, k, i, dim) => el('div', { class: 'evrow' + (dim ? ' dim' : '') }, el('span', {}, txt),
          el('button', { class: 'x', onclick: () => { w.cfg.events[k].splice(i, 1); if (!w.cfg.events[k].length) delete w.cfg.events[k]; ctx.save(); draw(); } }, '✕'));
        if (mine.length) list.replaceChildren(...mine.map((t, i) => row(t, sel, i)));
        else {
          const next = Object.keys(w.cfg.events).filter((k) => k > sel && k >= today).sort().slice(0, 3);
          list.replaceChildren(el('div', { class: 'empty' }, next.length ? 'Rien ce jour-là. À venir :' : 'Rien de prévu.'),
            ...next.flatMap((k) => w.cfg.events[k].map((t, i) => row(fromKey(k).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) + ' · ' + t, k, i, true))));
        }
      };
      b.append(el('div', { class: 'calnav' }, title, pen, nav(-1), nav(0), nav(1)), grid, panel);
      const stop = every(60000, draw);
      return () => { stop(); ctx.grow(0); };
    },
  },

  weather: {
    name: 'Météo', icon: 'cloud', desc: 'Temps actuel et 3 jours', w: 300, h: 210,
    fields: [{ k: 'city', label: 'Ville', type: 'text' }],
    defaults: { city: 'Soissons' },
    render(b, w, ctx) {
      const box = el('div', { class: 'center', style: 'align-items:stretch;text-align:left' }, el('div', { class: 'empty' }, 'Chargement…'));
      b.append(box);
      const load = async () => {
        try {
          const city = (w.cfg.city || 'Soissons').trim();
          if (!w.cfg.geo || w.cfg.geo.q !== city) {
            const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(city))).json();
            if (!g.results || !g.results[0]) throw new Error('Ville introuvable : ' + city);
            w.cfg.geo = { q: city, name: g.results[0].name, lat: g.results[0].latitude, lon: g.results[0].longitude }; ctx.save();
          }
          const { lat, lon, name } = w.cfg.geo;
          const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4`)).json();
          const [em, lab] = WX[f.current.weather_code] || ['🌡️', ''];
          const days = f.daily.time.slice(1).map((t, i) => el('div', {},
            el('b', {}, new Date(t).toLocaleDateString('fr-FR', { weekday: 'short' })),
            el('i', {}, (WX[f.daily.weather_code[i + 1]] || ['🌡️'])[0]),
            `${Math.round(f.daily.temperature_2m_min[i + 1])}° / ${Math.round(f.daily.temperature_2m_max[i + 1])}°`));
          box.replaceChildren(
            el('div', { class: 'wtitle' }, name),
            el('div', { class: 'wx-now' }, el('div', { class: 'em' }, em),
              el('div', {}, el('div', { class: 't' }, Math.round(f.current.temperature_2m) + '°'),
                el('div', { class: 'd' }, `${lab} · vent ${Math.round(f.current.wind_speed_10m)} km/h`))),
            el('div', { class: 'wx-days' }, days));
        } catch (e) { box.replaceChildren(el('div', { class: 'empty' }, /introuvable/.test(e.message) ? e.message : 'Météo indisponible (connexion ?)')); }
      };
      return every(15 * 60000, load);
    },
  },

  notes: {
    name: 'Notes', icon: 'note', desc: 'Un pense-bête libre', w: 280, h: 220,
    render(b, w, ctx) {
      b.append(el('div', { class: 'wtitle' }, 'Notes'),
        el('textarea', { class: 'notes', placeholder: 'Écris ici…', value: w.cfg.text || '', oninput: (e) => { w.cfg.text = e.target.value; ctx.save(); } }));
    },
  },

  todo: {
    name: 'À faire', icon: 'check', desc: 'Liste de tâches à cocher', w: 280, h: 260,
    render(b, w, ctx) {
      w.cfg.items = w.cfg.items || [];
      const list = el('div', { class: 'todo' });
      const draw = () => list.replaceChildren(...w.cfg.items.map((it, i) => el('label', {},
        el('input', { type: 'checkbox', checked: !!it.done, onchange: (e) => { it.done = e.target.checked; ctx.save(); draw(); } }),
        el('span', { class: it.done ? 'done' : '' }, it.t),
        el('button', { class: 'x', onclick: (e) => { e.preventDefault(); w.cfg.items.splice(i, 1); ctx.save(); draw(); } }, '✕'))));
      draw();
      b.append(el('div', { class: 'wtitle' }, 'À faire'), list,
        el('input', { class: 'add', placeholder: 'Ajouter une tâche…', onkeydown: (e) => {
          if (e.key === 'Enter' && e.target.value.trim()) { w.cfg.items.push({ t: e.target.value.trim() }); e.target.value = ''; ctx.save(); draw(); }
        } }));
    },
  },

  timer: {
    name: 'Minuteur', icon: 'timer', desc: 'Compte à rebours avec alerte', w: 240, h: 190,
    render(b, w, ctx) {
      let total = (w.cfg.min || 25) * 60, left = total, run = false, last = 0;
      const big = el('div', { class: 'big' }), go = el('button', { class: 'pill on' });
      const show = () => { big.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(Math.floor(left % 60)).padStart(2, '0')}`; go.textContent = run ? 'Pause' : 'Démarrer'; };
      const set = (m) => { w.cfg.min = m; ctx.save(); total = left = m * 60; run = false; show(); };
      go.onclick = () => { if (left <= 0) left = total; run = !run; last = Date.now(); show(); };
      b.append(el('div', { class: 'center' }, big,
        el('div', { class: 'pills' }, [5, 15, 25, 45].map((m) => el('button', { class: 'pill', onclick: () => set(m) }, m + ' min'))),
        el('div', { class: 'pills' }, go, el('button', { class: 'pill', onclick: () => { left = total; run = false; show(); } }, 'Remise à zéro'))));
      show();
      const i = setInterval(() => {
        if (!run) return;
        const n = Date.now(); left -= (n - last) / 1000; last = n;
        if (left <= 0) {
          left = 0; run = false;
          try { new Notification('Minuteur terminé', { body: `${w.cfg.min || 25} minutes écoulées` }); } catch { /* notifications coupées */ }
          try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + 1.2); o.start(); o.stop(a.currentTime + 1.2); } catch { /* pas de son */ }
        }
        show();
      }, 250);
      return () => clearInterval(i);
    },
  },

  countdown: {
    name: 'Jour J', icon: 'target', desc: 'Jours restants avant une date', w: 220, h: 160,
    fields: [{ k: 'label', label: 'Événement', type: 'text' }, { k: 'date', label: 'Date', type: 'date' }],
    render(b, w) {
      const big = el('div', { class: 'big' }), sub = el('div', { style: 'margin-top:8px;opacity:.85' });
      b.append(el('div', { class: 'center' }, big, sub));
      return every(60000, () => {
        if (!w.cfg.date) { big.textContent = 'J-?'; sub.textContent = 'Choisis une date dans les réglages'; return; }
        const t = new Date(); t.setHours(0, 0, 0, 0);
        const n = Math.round((new Date(w.cfg.date + 'T00:00:00') - t) / 864e5);
        big.textContent = n === 0 ? 'Jour J' : n > 0 ? 'J-' + n : 'J+' + -n;
        sub.textContent = w.cfg.label || new Date(w.cfg.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
      });
    },
  },

  shortcuts: {
    name: 'Raccourcis', icon: 'grid', desc: 'Applis, dossiers et sites en un clic', w: 320, h: 190,
    render(b, w) {
      const items = w.cfg.items || [];
      b.append(el('div', { class: 'wtitle' }, w.cfg.title || 'Raccourcis'));
      if (!items.length) return void b.append(el('div', { class: 'center empty' }, 'Ajoute des raccourcis dans les réglages (⚙)'));
      b.append(el('div', { class: 'sc' }, items.map((it) => el('button', { title: it.target, onclick: () => api.open(it.target) },
        realIcon(ico(kindIcon(it.target)), it.target), el('span', {}, it.name)))));
    },
    custom(body, w, ctx) {
      w.cfg.items = w.cfg.items || [];
      const list = el('div', { class: 'rowlist' });
      const name = el('input', { class: 'inp', placeholder: 'Nom' }), url = el('input', { class: 'inp', placeholder: 'https://…' });
      const draw = () => { list.replaceChildren(...w.cfg.items.map((it, i) => el('div', {}, el('span', { class: 'grow' }, it.name, ' ', el('small', {}, it.target)),
        el('button', { class: 'btn', onclick: () => { w.cfg.items.splice(i, 1); draw(); ctx.changed(); } }, 'Retirer')))); };
      const add = (n, t) => { if (!t) return; w.cfg.items.push({ name: n || t.split(/[\\/]/).filter(Boolean).pop().replace(/\.(exe|lnk)$/i, ''), target: t }); draw(); ctx.changed(); };
      draw();
      body.append(list,
        el('div', { class: 'field' }, name, url, el('button', { class: 'btn', onclick: () => { add(name.value.trim(), url.value.trim()); name.value = url.value = ''; } }, 'Ajouter le site')),
        el('div', { class: 'actions' },
          el('button', { class: 'btn', onclick: async () => add('', await api.pickFile('file')) }, '＋ Appli ou fichier…'),
          el('button', { class: 'btn', onclick: async () => add('', await api.pickFile('folder')) }, '＋ Dossier…')));
    },
  },

  search: {
    name: 'Recherche', icon: 'search', desc: 'Recherche web rapide', w: 360, h: 64,
    fields: [{ k: 'engine', label: 'Moteur (URL de recherche)', type: 'text' }],
    defaults: { engine: 'https://www.google.com/search?q=' },
    render(b, w) {
      b.append(el('div', { class: 'search' }, el('span', { class: 'si', innerHTML: svg('search') }), el('input', { placeholder: 'Rechercher sur le web…', onkeydown: (e) => {
        if (e.key === 'Enter' && e.target.value.trim()) { api.open((w.cfg.engine || 'https://www.google.com/search?q=') + encodeURIComponent(e.target.value.trim())); e.target.value = ''; }
      } })));
    },
  },

  photo: {
    name: 'Photo', icon: 'image', desc: 'Une image dans un cadre en verre', w: 260, h: 200,
    render(b, w, ctx) {
      const pick = async () => { const p = await api.pickFile('image'); if (p) { w.cfg.path = p; ctx.save(); ctx.rerender(); } };
      if (!w.cfg.path) return void b.append(el('div', { class: 'center' }, el('button', { class: 'pill', onclick: pick }, 'Choisir une image…')));
      b.append(el('img', { class: 'photo', src: w.cfg.path.startsWith('data:') ? w.cfg.path : 'file:///' + encodeURI(w.cfg.path.replace(/\\/g, '/')).replace(/#/g, '%23') }));
    },
    custom(body, w, ctx) {
      body.append(el('p', { class: 'muted' }, w.cfg.path || 'Aucune image choisie'),
        el('button', { class: 'btn', onclick: async () => { const p = await api.pickFile('image'); if (p) { w.cfg.path = p; ctx.changed(); ctx.close(); } } }, 'Choisir une image…'));
    },
  },

  media: {
    name: 'Lecture en cours', icon: 'music', desc: 'Grande jaquette, titre et commandes au survol', w: 240, h: 240,
    fields: [{ k: 'always', label: 'Toujours afficher titre et commandes', type: 'bool' }],
    render(b, w) {
      const art = el('div', { class: 'art', innerHTML: svg('music') });
      const tt = el('div', { class: 'tt' }, '—'), ar = el('div', { class: 'ar' }, 'Rien en lecture');
      const pp = el('button', { class: 'pp', innerHTML: svg('play'), onclick: () => key('play') });
      const eq = el('div', { class: 'eq' }, el('i'), el('i'), el('i'), el('i'));
      const key = (k) => { api.media.key(k); setTimeout(poll, 400); };
      const cb = (name, k, title) => el('button', { innerHTML: svg(name), title, onclick: () => key(k) });
      const box = el('div', { class: 'np' + (w.cfg.always ? ' always' : '') }, art, eq,
        el('div', { class: 'npo' }, el('div', { class: 'minfo' }, tt, ar),
          el('div', { class: 'ctl' }, cb('voldown', 'down', 'Volume −'), cb('prev', 'prev', 'Précédent'), pp, cb('next', 'next', 'Suivant'), cb('volup', 'up', 'Volume +'))));
      let last = null, playing = null;
      const poll = async () => {
        const m = await api.media.get(), id = (m.title || '') + '|' + (m.artist || '');
        tt.textContent = m.title || '—'; ar.textContent = m.title ? (m.artist || '') : m.error ? 'Erreur : ' + m.error : 'Rien en lecture';
        if ((m.status === 'Playing') !== playing) { playing = m.status === 'Playing'; pp.innerHTML = svg(playing ? 'pause' : 'play'); box.classList.toggle('playing', playing); }
        if (id !== last) {
          last = id;
          const t = m.title ? await api.media.thumb() : null;
          box.classList.toggle('noart', !t);
          if (t) art.replaceChildren(el('img', { src: t, draggable: false })); else art.innerHTML = svg('music');
        }
      };
      box.classList.add('noart');
      b.classList.add('flush'); b.append(box);
      return every(2500, poll);
    },
  },

  dock: {
    name: 'Dock', icon: 'grid', desc: 'Barre d’applis flottante, avec lanceur et recherche', w: 620, h: 66,
    defaults: { items: [], clock: true, battery: true },
    fields: [{ k: 'clock', label: 'Afficher l’heure', type: 'bool' }, { k: 'battery', label: 'Afficher la batterie', type: 'bool' }],
    render(b, w) {
      const bar = el('div', { class: 'dock' });
      const btn = (title, child, fn) => el('button', { class: 'dk', title, onclick: fn }, child);
      bar.append(btn('Applications', el('span', { class: 'dki', innerHTML: svg('grid') }), () => openLauncher(w)));
      const items = w.cfg.items || [];
      if (items.length) bar.append(el('span', { class: 'dsep' }));
      for (const it of items) bar.append(btn(it.name, realIcon(el('span', { class: 'dki', innerHTML: svg(kindIcon(it.target)) }), it.target), () => api.open(it.target)));
      if (!items.length) bar.append(el('span', { class: 'dhint' }, 'Ajoute tes applis via ⚙ (mode édition)'));
      const stops = [];
      if (w.cfg.clock || w.cfg.battery) bar.append(el('span', { class: 'dsep' }));
      if (w.cfg.clock) { const c = el('span', { class: 'dclock' }); bar.append(c); stops.push(every(5000, () => { c.textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); })); }
      if (w.cfg.battery && navigator.getBattery) {
        const ring = el('span', { class: 'dbat', title: 'Batterie' }, el('b'));
        bar.append(ring);
        navigator.getBattery().then((x) => {
          const up = () => { const p = Math.round(x.level * 100); ring.style.setProperty('--p', p); ring.firstChild.textContent = p; ring.classList.toggle('chg', x.charging); };
          up(); x.addEventListener('levelchange', up); x.addEventListener('chargingchange', up);
        }).catch(() => ring.remove());
      }
      b.classList.add('flush'); b.append(bar);
      return () => stops.forEach((s) => s());
    },
    custom(body, w, ctx) { WIDGETS.shortcuts.custom(body, w, ctx); },
  },

  system: {
    name: 'Système', icon: 'chart', desc: 'Processeur, mémoire, batterie', w: 260, h: 170,
    render(b) {
      const bar = (label) => { const v = el('span', {}), f = el('i', {}); return { node: el('div', { class: 'meter' }, el('div', {}, el('b', {}, label), v), el('div', { class: 'track' }, f)), set: (pct, txt) => { f.style.width = pct + '%'; v.textContent = txt; } }; };
      const cpu = bar('Processeur'), ram = bar('Mémoire'), bat = bar('Batterie');
      b.append(el('div', { class: 'wtitle' }, 'Système'), cpu.node, ram.node);
      let battery = null;
      if (navigator.getBattery) navigator.getBattery().then((x) => { battery = x; b.append(bat.node); }).catch(() => {});
      return every(2000, async () => {
        const s = await api.sys();
        cpu.set(s.cpu, s.cpu + ' %');
        ram.set(s.ramUsed / s.ramTotal * 100, `${s.ramUsed.toFixed(1).replace('.', ',')} / ${Math.round(s.ramTotal)} Go`);
        if (battery) bat.set(battery.level * 100, Math.round(battery.level * 100) + ' %' + (battery.charging ? ' ⚡' : ''));
      });
    },
  },

  ha: {
    name: 'Home Assistant', icon: 'home', desc: 'Tuiles : lumières, capteurs, chauffage, volets', w: 340, h: 300,
    render(b, w) {
      const ids = w.cfg.entities || [];
      const grid = el('div', { class: 'hat' });
      b.append(el('div', { class: 'wtitle' }, w.cfg.title || 'Maison'), grid);
      if (!ids.length) return void grid.append(el('div', { class: 'empty' }, 'Choisis des entités dans les réglages (⚙)'));
      let hold = 0, lastSig = '';
      const num = (v) => (isFinite(v) && v !== '' && v !== null ? String(Math.round(v * 10) / 10).replace('.', ',') : v);
      const icon = (s, dom) => ({ light: 'bulb', switch: 'plug', fan: 'fan', climate: 'thermo', cover: 'blind', media_player: 'music', scene: 'spark', script: 'play', button: 'spark', input_button: 'spark',
        lock: 'lock', person: 'user', device_tracker: 'user', camera: 'camera', vacuum: 'fan', input_boolean: 'toggle', weather: 'cloud', sun: 'sun', alarm_control_panel: 'lock' }[dom]
        || { temperature: 'thermo', humidity: 'drop', power: 'bolt', energy: 'bolt', battery: 'battery', illuminance: 'sun', door: 'door', garage_door: 'car', window: 'blind', motion: 'eye', occupancy: 'eye', presence: 'user', moisture: 'drop' }[s.dc] || 'home');
      const text = (s, dom) => {
        const st = s.state;
        if (dom === 'climate') return `${s.cur != null ? num(s.cur) + '°' : '—'} · ${{ heat: 'Chauffage', cool: 'Clim', off: 'Arrêt', auto: 'Auto', heat_cool: 'Auto', dry: 'Déshu.', fan_only: 'Ventil.' }[st] || st}`;
        if (dom === 'binary_sensor' && ['door', 'window', 'garage_door', 'opening'].includes(s.dc)) return st === 'on' ? 'Ouvert' : 'Fermé';
        if (dom === 'binary_sensor' && ['motion', 'occupancy', 'presence'].includes(s.dc)) return st === 'on' ? 'Détecté' : 'RAS';
        if (dom === 'light' && st === 'on' && s.bri != null) return `${s.bri} %`;
        if (['scene', 'script', 'button', 'input_button'].includes(dom)) return 'Lancer';
        return { on: 'Allumé', off: 'Éteint', unavailable: 'Indisponible', unknown: 'Inconnu', open: 'Ouvert', closed: 'Fermé', opening: 'Ouverture…', closing: 'Fermeture…', home: 'Présent', not_home: 'Absent',
          playing: 'Lecture', paused: 'Pause', idle: 'Inactif', locked: 'Verrouillé', unlocked: 'Déverrouillé', '?': 'Introuvable' }[st] || `${num(st)}${s.unit ? ' ' + s.unit : ''}`;
      };
      const call = async (d, svc, data) => { await api.ha.call(d, svc, data); setTimeout(poll, 600); };
      const btn = (label, fn) => el('button', { class: 'pill', onclick: (e) => { e.stopPropagation(); fn(); } }, label);
      const tile = (s) => {
        const dom = s.id.split('.')[0], on = HA_ON.includes(s.state), simple = HA_ACT.includes(dom) && dom !== 'climate' && dom !== 'cover';
        const value = ['sensor', 'binary_sensor', 'person', 'device_tracker', 'weather', 'sun'].includes(dom);
        const t = el('div', { class: 'tile' + (on ? ' on' : '') + (simple ? ' act' : '') + (s.state === 'unavailable' ? ' off' : '') },
          el('div', { class: 'th' }, ico(icon(s, dom)),
            el('div', { class: 'tn' }, el('small', {}, s.name), el('b', { class: value ? 'val' : '' }, text(s, dom)))));
        if (simple) t.onclick = (e) => { if (e.target.closest('input')) return; lastSig = ''; t.classList.toggle('on'); api.ha.act(s.id).then(() => setTimeout(poll, 600)); };
        if (dom === 'light' && on && s.bri != null) t.append(el('input', { type: 'range', min: 1, max: 100, value: s.bri, title: 'Luminosité',
          onpointerdown: () => { hold = Date.now(); }, onchange: (e) => { hold = 0; call('light', 'turn_on', { entity_id: s.id, brightness_pct: +e.target.value }); } }));
        if (dom === 'climate' && s.target != null) t.append(el('div', { class: 'trow' },
          btn('−', () => call('climate', 'set_temperature', { entity_id: s.id, temperature: s.target - 0.5 })),
          el('b', {}, num(s.target) + '°'), btn('+', () => call('climate', 'set_temperature', { entity_id: s.id, temperature: s.target + 0.5 }))));
        if (dom === 'cover') t.append(el('div', { class: 'trow' }, btn('▲', () => call('cover', 'open_cover', { entity_id: s.id })),
          btn('■', () => call('cover', 'stop_cover', { entity_id: s.id })), btn('▼', () => call('cover', 'close_cover', { entity_id: s.id }))));
        return t;
      };
      const poll = async () => {
        if (hold && Date.now() - hold < 8000) return; // on ne redessine pas pendant le réglage d'un curseur
        const r = await api.ha.states(ids);
        if (!r.ok) return grid.replaceChildren(el('div', { class: 'empty' }, r.error));
        const sig = JSON.stringify(r.data); if (sig === lastSig) return; lastSig = sig; // rien n'a changé : on ne touche pas aux tuiles
        grid.replaceChildren(...r.data.map(tile));
      };
      return every(5000, poll);
    },
    fields: [{ k: 'title', label: 'Titre', type: 'text' }],
    async custom(body, w, ctx) {
      w.cfg.entities = w.cfg.entities || [];
      const q = el('input', { class: 'inp', placeholder: 'Filtrer (nom ou entité)…', style: 'width:100%' }), list = el('div', { class: 'rowlist' }, el('div', {}, 'Chargement des entités…'));
      body.append(q, list);
      const r = await api.ha.list();
      if (!r.ok) return list.replaceChildren(el('div', { class: 'err' }, r.error + ' — renseigne l’adresse et le jeton via le bouton « Home Assistant ».'));
      const draw = () => {
        const f = q.value.toLowerCase(), sel = w.cfg.entities;
        const rows = r.data.filter((s) => !f || s.name.toLowerCase().includes(f) || s.id.includes(f))
          .sort((a, b2) => sel.includes(b2.id) - sel.includes(a.id)).slice(0, 80);
        list.replaceChildren(...rows.map((s) => el('label', {},
          el('input', { type: 'checkbox', checked: sel.includes(s.id), onchange: (e) => { e.target.checked ? sel.push(s.id) : sel.splice(sel.indexOf(s.id), 1); ctx.changed(); } }),
          el('span', { class: 'grow' }, s.name, ' ', el('small', {}, s.id)), el('small', {}, s.state))));
      };
      q.oninput = draw; draw();
    },
  },
};
