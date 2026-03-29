// ── State ──────────────────────────────────────────────────────────────────
const today      = new Date();
let viewDate     = fmtDate(today);
let calYear      = today.getFullYear();
let calMonth     = today.getMonth() + 1;
let selectedPri  = 1;
let perfChart    = null;

// ── Quotes ─────────────────────────────────────────────────────────────────
const QUOTES = [
  "Why do we fall? So we can learn to pick ourselves up.",
  "It's not who I am underneath, but what I do that defines me.",
  "You either die a hero or live long enough to see yourself become the villain.",
  "Endure, master Wayne. Take it. They'll hate you for it, but that's the point.",
  "A hero can be anyone, even a man doing something as simple as putting a coat around a boy's shoulders.",
  "The night is darkest just before the dawn.",
  "I wear a mask. And that mask is not to hide who I am — but to create who I am.",
  "You either die a champion or you survive long enough to become ordinary.",
  "Discipline is the bridge between goals and accomplishment.",
  "Every day is another chance to be extraordinary.",
  "Gotham needs a symbol that cannot be corrupted — so do you.",
  "The training is nothing. The will is everything.",
];

// ── Helpers ────────────────────────────────────────────────────────────────
function fmtDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function parseDateLocal(s) {
  const [y,m,d] = s.split('-').map(Number);
  return new Date(y, m-1, d);
}
function fmtDisplay(s) {
  const d = parseDateLocal(s);
  return d.toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}
function fmtShort(s) {
  const d = parseDateLocal(s);
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
}
function addDays(s, n) {
  const d = parseDateLocal(s);
  d.setDate(d.getDate() + n);
  return fmtDate(d);
}
async function api(url, method='GET', body=null) {
  const opts = {method, headers:{'Content-Type':'application/json'}};
  if (body) opts.body = JSON.stringify(body);
  const r = await fetch(url, opts);
  return r.json();
}

// ── Clock & Date ───────────────────────────────────────────────────────────
function updateClock() {
  const now = new Date();
  document.getElementById('time-display').textContent =
    now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
}
function initClock() {
  const now = new Date();
  document.getElementById('date-display').textContent =
    now.toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'}).toUpperCase();
  updateClock();
  setInterval(updateClock, 1000);
}

// ── Quote ticker ───────────────────────────────────────────────────────────
function initQuote() {
  const el = document.getElementById('quote-ticker');
  let i = Math.floor(Math.random() * QUOTES.length);
  const show = () => { el.textContent = `"${QUOTES[i]}"`;  i = (i+1) % QUOTES.length; };
  show();
  setInterval(show, 8000);
}

// ── Priority selector ──────────────────────────────────────────────────────
const PRI_HINTS = {
  1: 'Standard mission — 1 star on completion',
  2: 'Moderate mission — 2 stars on completion',
  3: 'Important mission — 3 stars on completion',
  4: 'Critical mission — 4 stars on completion',
  5: '⚡ VITAL MISSION — 5 stars. Batman-level priority.',
};
document.querySelectorAll('.pri-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.pri-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedPri = parseInt(btn.dataset.v);
    document.getElementById('pri-hint').textContent = PRI_HINTS[selectedPri];
  });
});

// ── Add task ───────────────────────────────────────────────────────────────
document.getElementById('btn-add').addEventListener('click', async () => {
  const title = document.getElementById('task-title').value.trim();
  if (!title) { document.getElementById('task-title').focus(); return; }
  await api('/api/tasks', 'POST', {title, priority: selectedPri, date: viewDate});
  document.getElementById('task-title').value = '';
  loadDay();
});
document.getElementById('task-title').addEventListener('keydown', e => {
  if (e.key === 'Enter') document.getElementById('btn-add').click();
});

// ── Task list ──────────────────────────────────────────────────────────────
async function loadDay() {
  const tasks = await api(`/api/tasks/${viewDate}`);
  renderTasks(tasks);
  updateSummary(tasks);
  document.getElementById('nav-date-lbl').textContent = fmtDisplay(viewDate).toUpperCase();
  // disable next-day if today
  document.getElementById('next-day').disabled = viewDate >= fmtDate(today);
}

function renderTasks(tasks) {
  const list  = document.getElementById('task-list');
  const empty = document.getElementById('empty-tasks');
  list.querySelectorAll('.task-card').forEach(el => el.remove());

  if (!tasks.length) { empty.style.display='block'; return; }
  empty.style.display='none';

  tasks.forEach(t => {
    const card = document.createElement('div');
    card.className = `task-card ${t.done ? 'done' : ''}`;
    card.innerHTML = `
      <div class="task-check ${t.done?'checked':''}" data-id="${t.id}">${t.done?'✓':''}</div>
      <div class="task-body">
        <div class="task-title">${esc(t.title)}</div>
        <div class="task-stars">${starIcons(t.priority, t.done)}</div>
      </div>
      <span class="pri-badge pri-${t.priority}">${priLabel(t.priority)}</span>
      <button class="task-del" data-id="${t.id}" title="Delete">✕</button>
    `;
    card.querySelector('.task-check').addEventListener('click', async () => {
      await api(`/api/tasks/${t.id}/toggle`, 'PATCH');
      loadDay(); loadGraph(); loadCalendar(); loadMonthStats();
    });
    card.querySelector('.task-del').addEventListener('click', async () => {
      card.style.opacity='0'; card.style.transform='translateX(-10px)';
      card.style.transition='all .2s';
      setTimeout(async () => {
        await api(`/api/tasks/${t.id}`, 'DELETE');
        loadDay(); loadGraph(); loadCalendar(); loadMonthStats();
      }, 200);
    });
    list.appendChild(card);
  });
}

function starIcons(count, done) {
  return Array.from({length:5}, (_,i) =>
    `<span class="task-star${i<count?'':' empty'}">${i<count?(done?'★':'☆'):'·'}</span>`
  ).join('');
}
function priLabel(p) {
  return ['','LOW','MED','HIGH','CRIT','VITAL'][p] || '';
}

// ── Summary ring & verdict ─────────────────────────────────────────────────
function updateSummary(tasks) {
  const earned   = tasks.filter(t=>t.done).reduce((a,t)=>a+t.priority,0);
  const possible = tasks.reduce((a,t)=>a+t.priority,0);
  const done     = tasks.filter(t=>t.done).length;
  const rem      = tasks.length - done;

  document.getElementById('star-earned').textContent  = earned;
  document.getElementById('star-possible').textContent= `/ ${possible} possible`;
  document.getElementById('sb-done').textContent  = done;
  document.getElementById('sb-rem').textContent   = rem;
  document.getElementById('sb-total').textContent = tasks.length;

  // ring — circumference of r=52 circle = 327
  const circ = 327;
  const pct  = possible > 0 ? earned/possible : 0;
  document.getElementById('ring-fill').setAttribute('stroke-dasharray',`${Math.round(pct*circ)} ${circ}`);

  // verdict
  const vEl  = document.getElementById('day-verdict');
  vEl.className = 'day-verdict';
  if (!tasks.length) {
    vEl.textContent = '— AWAITING MISSION DATA —';
  } else if (pct === 1) {
    vEl.textContent = '★ PERFECT DAY — GOTHAM IS SAFE ★';
    vEl.classList.add('verdict-perfect');
  } else if (pct >= 0.8) {
    vEl.textContent = '◆ GREAT DAY — WELL EXECUTED';
    vEl.classList.add('verdict-great');
  } else if (pct >= 0.6) {
    vEl.textContent = '● GOOD DAY — KEEP THE MOMENTUM';
    vEl.classList.add('verdict-good');
  } else if (pct >= 0.4) {
    vEl.textContent = '▲ AVERAGE — RAISE YOUR STANDARD';
    vEl.classList.add('verdict-avg');
  } else {
    vEl.textContent = '✖ BELOW STANDARD — ADAPT & OVERCOME';
    vEl.classList.add('verdict-below');
  }
}

// ── Date navigation ────────────────────────────────────────────────────────
document.getElementById('prev-day').addEventListener('click', () => {
  viewDate = addDays(viewDate, -1);
  loadDay();
});
document.getElementById('next-day').addEventListener('click', () => {
  if (viewDate < fmtDate(today)) {
    viewDate = addDays(viewDate, 1);
    loadDay();
  }
});

// ── 30-day graph ───────────────────────────────────────────────────────────
async function loadGraph() {
  const data = await api('/api/graph');
  const labels = data.map(d => fmtShort(d.date));
  const earned = data.map(d => d.earned);
  const possible = data.map(d => d.possible);

  const ctx = document.getElementById('perf-chart').getContext('2d');
  if (perfChart) perfChart.destroy();
  perfChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Stars Earned',
          data: earned,
          backgroundColor: data.map(d => {
            const p = d.possible > 0 ? d.earned/d.possible : 0;
            if (p >= 1)   return 'rgba(255,215,0,0.8)';
            if (p >= 0.8) return 'rgba(0,255,136,0.7)';
            if (p >= 0.6) return 'rgba(0,188,212,0.7)';
            if (p >= 0.4) return 'rgba(255,153,0,0.6)';
            if (p > 0)    return 'rgba(255,51,51,0.6)';
            return 'rgba(30,30,40,0.4)';
          }),
          borderColor: 'transparent',
          borderRadius: 2,
        },
        {
          label: 'Stars Possible',
          data: possible,
          backgroundColor: 'rgba(255,255,255,0.04)',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          borderRadius: 2,
          type: 'bar',
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      animation: { duration: 600 },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0a0a0f',
          borderColor: '#FFD700',
          borderWidth: 1,
          titleColor: '#FFD700',
          bodyColor: '#c8c8e0',
          titleFont: { family: 'Share Tech Mono', size: 11 },
          bodyFont:  { family: 'Share Tech Mono', size: 11 },
          callbacks: {
            title: items => data[items[0].dataIndex].date,
            label: item => `Earned: ${data[item.dataIndex].earned} / ${data[item.dataIndex].possible} possible`,
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#555570', font: {family:'Share Tech Mono', size:9}, maxRotation:45 },
          grid:  { color: 'rgba(255,255,255,0.03)' },
        },
        y: {
          ticks: { color: '#555570', font: {family:'Share Tech Mono', size:10} },
          grid:  { color: 'rgba(255,255,255,0.05)' },
          beginAtZero: true,
        }
      }
    }
  });
}

// ── Calendar ───────────────────────────────────────────────────────────────
async function loadCalendar() {
  document.getElementById('cal-month-lbl').textContent =
    new Date(calYear, calMonth-1, 1).toLocaleDateString('en-US',{month:'long',year:'numeric'}).toUpperCase();

  const data = await api(`/api/calendar/${calYear}/${calMonth}`);
  renderCalendar(data);
}

function renderCalendar(data) {
  const grid    = document.getElementById('cal-grid');
  grid.innerHTML = '';
  const todayStr = fmtDate(today);

  // day headers
  ['SUN','MON','TUE','WED','THU','FRI','SAT'].forEach(d => {
    const el = document.createElement('div');
    el.className='cal-day-label';
    el.textContent=d;
    grid.appendChild(el);
  });

  const first = new Date(calYear, calMonth-1, 1);
  const last  = new Date(calYear, calMonth, 0);

  // blank leading cells
  for (let i=0; i<first.getDay(); i++) {
    const el=document.createElement('div');
    el.className='cal-day empty';
    grid.appendChild(el);
  }

  for (let d=1; d<=last.getDate(); d++) {
    const ds  = `${calYear}-${String(calMonth).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const info= data[ds];
    const el  = document.createElement('div');
    const isToday = ds === todayStr;

    let cls = 'cal-day no-data';
    let starsText = '';

    if (info && info.possible > 0) {
      const pct = info.earned / info.possible;
      if (pct >= 1)        cls = 'cal-day perfect';
      else if (pct >= 0.8) cls = 'cal-day great';
      else if (pct >= 0.6) cls = 'cal-day good';
      else if (pct >= 0.4) cls = 'cal-day avg';
      else                 cls = 'cal-day below';
      starsText = `<div class="cal-star">★${info.earned}</div>`;
    }

    if (isToday) cls += ' today';
    el.className = cls;
    el.innerHTML = `<div class="cal-n">${d}</div>${starsText}`;
    el.title     = info ? `${ds}: ${info.earned}/${info.possible} stars` : ds;

    // click to navigate
    if (ds <= todayStr) {
      el.style.cursor='pointer';
      el.addEventListener('click', () => {
        viewDate = ds;
        loadDay();
      });
    }
    grid.appendChild(el);
  }
}

document.getElementById('cal-prev').addEventListener('click', () => {
  calMonth--;
  if (calMonth < 1) { calMonth=12; calYear--; }
  loadCalendar();
});
document.getElementById('cal-next').addEventListener('click', () => {
  calMonth++;
  if (calMonth > 12) { calMonth=1; calYear++; }
  loadCalendar();
});

// ── Monthly stats ──────────────────────────────────────────────────────────
async function loadMonthStats() {
  const d   = new Date();
  const data= await api(`/api/stats/${d.getFullYear()}/${d.getMonth()+1}`);
  document.getElementById('s-perfect').textContent = data.buckets.perfect;
  document.getElementById('s-great').textContent   = data.buckets.great;
  document.getElementById('s-good').textContent    = data.buckets.good;
  document.getElementById('s-avg').textContent     = data.buckets.average;
  document.getElementById('s-below').textContent   = data.buckets.below;
  document.getElementById('s-streak').textContent  = data.best_streak;
  document.getElementById('s-total-stars').textContent = data.total_stars;
  document.getElementById('s-active').textContent  = data.active_days;

  const mn = new Date().toLocaleDateString('en-US',{month:'short',year:'numeric'}).toUpperCase();
  document.getElementById('month-label').textContent = mn;
}

// ── Utilities ──────────────────────────────────────────────────────────────
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── Boot ───────────────────────────────────────────────────────────────────
initClock();
initQuote();
loadDay();
loadGraph();
loadCalendar();
loadMonthStats();
