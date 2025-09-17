// ========= بنك الأقمار — script.js (محسّن) =========

// حفظ/جلب البيانات من localStorage
let membersData = JSON.parse(localStorage.getItem('membersData')) || {};

// عناصر DOM
const tabs = document.querySelectorAll('.bottom-btn'); // <--- تم التصحيح هنا
const panels = document.querySelectorAll('[data-panel]');
const addBtn = document.getElementById('addBtn');
const nameInput = document.getElementById('memberName');
const balInput = document.getElementById('memberBalance');
const listArea = document.getElementById('listArea');
const toasts = document.getElementById('toasts');
const sortSelect = document.getElementById('sortSelect');
const sortSelectList = document.getElementById('sortSelectList');
const globalSearch = document.getElementById('globalSearch');
const downloadReportBtn = document.getElementById('downloadReport');
const downloadCsvBtn = document.getElementById('downloadCsv');
const importFile = document.getElementById('importFile');
const totalBalanceEl = document.getElementById('totalBalance');
const statDetails = document.getElementById('statDetails');
const pieCanvas = document.getElementById('pieChart');
const pingAudio = document.getElementById('pingAudio');
let pieChart = null;

// ===== Helpers =====
function saveData(){ localStorage.setItem('membersData', JSON.stringify(membersData)); renderAll(); }
function playPing(){ try{ pingAudio.currentTime = 0; pingAudio.play(); }catch(e){} }
function vibrate(ms){ if(navigator.vibrate) navigator.vibrate(ms); }
function showToast(msg, type = 'success', time = 2000){
  const t = document.createElement('div'); t.className = `toast ${type}`; t.textContent = msg;
  toasts.appendChild(t);
  setTimeout(()=> t.style.opacity = '0', time - 300);
  setTimeout(()=> t.remove(), time);
}
function padRight(str, len){ str = String(str); if(str.length >= len) return str; return str + ' '.repeat(len - str.length); }

// ===== Tabs Logic =====
function switchTab(tabButton){
  tabs.forEach(b=> b.classList.remove('active'));
  panels.forEach(p=> p.hidden = true);
  tabButton.classList.add('active');
  const id = tabButton.dataset.tab;
  const panel = document.getElementById(id);
  if(panel) panel.hidden = false;
}

tabs.forEach(btn=>{
  btn.addEventListener('click', () => switchTab(btn));
});


// ===== Data helpers =====
function normalizeName(n){ return (n||'').trim(); }
function nameExists(name){
  const target = name.toLowerCase();
  return Object.keys(membersData).some(k => k.toLowerCase() === target);
}

// ===== Render list (improved UI) =====
function getSortedArrayForList(){
  let arr = Object.entries(membersData);
  const q = (globalSearch?.value || '').trim();
  if(q) arr = arr.filter(([n]) => n.toLowerCase().includes(q.toLowerCase()));
  const s = sortSelectList ? sortSelectList.value : (sortSelect ? sortSelect.value : 'name');
  if(s === 'name') arr.sort((a,b)=> a[0].localeCompare(b[0], 'ar'));
  else arr.sort((a,b)=> b[1] - a[1]);
  return arr;
}

function renderList(){
  if (!listArea) return;
  listArea.innerHTML = '';
  const arr = getSortedArrayForList();
  if(arr.length === 0){ listArea.innerHTML = `<p style="color:var(--muted)">لا توجد أقمار لعرضها.</p>`; return; }

  arr.forEach(([name, balance])=>{
    const card = document.createElement('div'); card.className = 'moon-card';

    const left = document.createElement('div'); left.className = 'moon-left';
    const avatar = document.createElement('div'); avatar.className = 'avatar'; avatar.textContent = name.slice(0,2);
    const meta = document.createElement('div');
    const nm = document.createElement('p'); nm.className = 'moon-name'; nm.textContent = name;
    const bl = document.createElement('p'); bl.className = 'moon-balance'; bl.textContent = `💵 ${Number(balance).toLocaleString()} ¥`;
    meta.appendChild(nm); meta.appendChild(bl);
    left.appendChild(avatar); left.appendChild(meta);

    const actions = document.createElement('div'); actions.className = 'moon-actions';
    const input = document.createElement('input'); input.type = 'number'; input.placeholder = 'المبلغ';
    const dep = document.createElement('button'); dep.className = 'btn btn-primary'; dep.textContent = '➕ إيداع';
    dep.onclick = ()=>{
      const amt = Number(input.value);
      if(!amt || amt <= 0) return showToast('المبلغ غير صالح', 'warn');
      membersData[name] = (Number(membersData[name]||0) + amt);
      saveData(); showToast(`تم إيداع ${amt.toLocaleString()} ¥ إلى ${name}`, 'success'); playPing(); input.value='';
    };
    const wit = document.createElement('button'); wit.className = 'btn btn-accent'; wit.textContent = '➖ سحب';
    wit.onclick = ()=>{
      const amt = Number(input.value);
      if(!amt || amt <= 0) return showToast('المبلغ غير صالح', 'warn');
      membersData[name] = (Number(membersData[name]||0) - amt);
      saveData(); showToast(`تم سحب ${amt.toLocaleString()} ¥ من ${name}`, 'success'); playPing(); vibrate(60); input.value='';
    };
    const del = document.createElement('button'); del.className = 'btn btn-danger'; del.textContent = '❌ حذف';
    del.onclick = ()=> showConfirm(`هل تريد حذف ${name} نهائيًا؟`, ()=>{ delete membersData[name]; saveData(); showToast(`${name} تم حذفه`, 'danger'); playPing(); vibrate(120); });

    actions.append(input, dep, wit, del);
    card.append(left, actions);
    listArea.appendChild(card);
  });
}

// ===== Charts & stats (animated) =====
function renderChartsAndCircle(){
  if (!totalBalanceEl || !statDetails || !pieCanvas) return;
  const arr = Object.entries(membersData);
  const total = arr.reduce((s,[,b])=> s + Number(b||0), 0);
  const count = arr.length;
  animateNumber(totalBalanceEl, total, ' ¥');
  statDetails.innerHTML = `<div style="color:var(--muted)">🌙 عدد الأقمار: <strong style="color:#fff">${count}</strong></div>
                           <div style="color:var(--muted); margin-top:8px">أعلى رصيد: <strong style="color:var(--accent3)">${getMaxHolder()}</strong></div>`;

  const labels = arr.map(a=>a[0]);
  const data = arr.map(a=>Number(a[1]||0));
  const colors = ['#00f0ff','#ff6aff','#8aff00','#ffd700','#ff8a3b','#7a8bff','#4dd0e1','#ffcc80'];
  if(pieChart) pieChart.destroy();
  if(labels.length === 0){
    pieCanvas.style.display = 'none';
  } else {
    pieCanvas.style.display = 'block';
    const ctx = pieCanvas.getContext('2d');
    pieChart = new Chart(ctx, {
      type: 'pie',
      data: { labels, datasets: [{ data, backgroundColor: labels.map((_,i)=> colors[i % colors.length]) }] },
      options:{ responsive:true, plugins:{ legend:{ position:'bottom', labels:{ color:'#ddd' } } } }
    });
  }
}
function animateNumber(el, to, suffix = ''){
  const from = Number(el.dataset.current) || 0;
  const duration = 700;
  const start = performance.now();
  function frame(now){
    const t = Math.min(1, (now - start)/duration);
    const val = Math.round(from + (to - from)*easeOutCubic(t));
    el.textContent = `${val.toLocaleString()}${suffix}`;
    if(t < 1) requestAnimationFrame(frame);
    else el.dataset.current = to;
  }
  requestAnimationFrame(frame);
}
function easeOutCubic(t){ return 1 - Math.pow(1 - t, 3); }
function getMaxHolder(){
  const arr = Object.entries(membersData);
  if(arr.length === 0) return '—';
  let max = arr[0];
  arr.forEach(a=>{ if(Number(a[1]) > Number(max[1])) max = a; });
  return `${max[0]} (${Number(max[1]).toLocaleString()} ¥)`;
}

// ===== Download decorated TXT report =====
function downloadDecoratedReport(){
  const now = new Date();
  const dateStr = now.toLocaleDateString('ar-EG');
  const timeStr = now.toLocaleTimeString('ar-EG');
  let header = "┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓\n";
  header += `   🌙 بنك الأقمار - كشف الحساب\n   📅 ${dateStr} | 🕒 ${timeStr}\n`;
  header += "┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛\n\n";

  let arr = Object.entries(membersData).sort((a,b)=> a[0].localeCompare(b[0],'ar'));
  const nameMax = Math.max(...(arr.map(a=>a[0].length)), 6);

  let body = "";
  let currentLetter = "";
  arr.forEach(([name,balance])=>{
    const first = name[0];
    if(first !== currentLetter){
      currentLetter = first;
      body += `\n─── ${currentLetter} ───\n`;
    }
    const namePadded = padRight(name, nameMax + 2);
    const balStr = `💵 ${Number(balance).toLocaleString()} ¥`;
    body += `${namePadded} | ${balStr}\n`;
  });

  if(arr.length === 0) body = "(لا توجد بيانات)\n";

  const footer = `\n✦✦✦✦✦✦✦✦✦✦\n﴿اللَّهُ نُورُ السَّمَاوَاتِ وَالْأَرْضِ﴾ [النور:35]\n`;
  const full = header + body + footer;

  const blob = new Blob([full], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const fn = `كشف_الأقمار_${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}.txt`;
  a.download = fn;
  a.click();
  showToast('تم تنزيل كشف الحساب (TXT)', 'success');
  playPing();
}

// ===== Backup CSV =====
function downloadBackupCsv(){
  const now = new Date();
  const dateCode = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}`;
  let csv = "اسم القمر,الرصيد\n";
  for(let n in membersData){
    csv += `"${n.replace(/"/g,'""')}",${Number(membersData[n]||0)}\n`;
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `backup_${dateCode}.csv`;
  a.click();
  showToast('تم تنزيل النسخة الاحتياطية (CSV)', 'success');
  playPing();
}

// ===== Import CSV =====
function importCsvFile(file){
  const reader = new FileReader();
  reader.onload = ()=>{
    const text = reader.result;
    const lines = text.split(/\r?\n/).filter(l=>l.trim());
    if(lines.length && lines[0].toLowerCase().includes('اسم')) lines.shift();
    lines.forEach(line=>{
      const parts = line.split(',');
      if(parts.length < 2) return;
      const name = parts[0].replace(/^"|"$/g,'').trim();
      const bal = Number(parts.slice(1).join(',').trim()) || 0;
      if(name) membersData[name] = bal;
    });
    saveData();
    showToast('✅ تم الاستيراد من CSV', 'success');
    playPing();
  };
  reader.readAsText(file,'utf-8');
}

// ===== Custom confirm modal =====
const modalRoot = document.getElementById('modalRoot');
function showConfirm(message, onOk){
  modalRoot.innerHTML = '';
  const backdrop = document.createElement('div'); backdrop.className = 'modal-backdrop';
  const modal = document.createElement('div'); modal.className = 'modal';
  modal.innerHTML = `<h3>تأكيد</h3><div style="color:var(--muted)">${message}</div>`;
  const actions = document.createElement('div'); actions.className = 'modal-actions';
  const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = 'نعم';
  const cancel = document.createElement('button'); cancel.className = 'btn btn-danger'; cancel.textContent = 'لا';
  ok.onclick = ()=>{ backdrop.remove(); modalRoot.style.display = 'none'; if(onOk) onOk(); };
  cancel.onclick = ()=>{ backdrop.remove(); modalRoot.style.display = 'none'; };
  actions.appendChild(cancel); actions.appendChild(ok);
  modal.appendChild(actions);
  backdrop.appendChild(modal);
  modalRoot.appendChild(backdrop);
  modalRoot.style.display = 'block';
}

// ===== Events binding =====
if (addBtn) {
  addBtn.addEventListener('click', ()=>{
    const name = normalizeName(nameInput.value);
    const bal = Number(balInput.value) || 0;
    if(!name){ showToast('اكتب اسم القمر', 'warn'); return; }
    if(nameExists(name)){ showToast('الاسم موجود بالفعل', 'warn'); vibrate(80); return; }
    membersData[name] = bal;
    saveData();
    nameInput.value = ''; balInput.value = 0;
    showToast('✅ تمّت الإضافة', 'success');
    playPing();
  });
}

// download / import
if (downloadReportBtn) downloadReportBtn.addEventListener('click', downloadDecoratedReport);
if (downloadCsvBtn) downloadCsvBtn.addEventListener('click', downloadBackupCsv);
if (importFile) importFile.addEventListener('change', (e)=>{ const f = e.target.files[0]; if(f) importCsvFile(f); });

// enter to add
if (nameInput) nameInput.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') addBtn.click(); });
if (balInput) balInput.addEventListener('keydown', (e)=>{ if(e.key === 'Enter') addBtn.click(); });

// sort & search bindings
if (sortSelect) sortSelect.addEventListener('change', renderAll);
if (sortSelectList) sortSelectList.addEventListener('change', renderAll);
if (globalSearch) globalSearch.addEventListener('input', renderList); // <-- تحسين هنا ليعيد رسم القائمة فقط

// ===== Stars background (parallax + shooting stars) =====
const canvas = document.getElementById('stars'); const ctx = canvas.getContext('2d');
let layers = [];
let shooting = [];
function setupStars(){
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  layers = [
    {count: 120, speed: 0.2, size: [0.6,1.2], stars: []},
    {count: 80, speed: 0.4, size: [1.2,1.8], stars: []},
    {count: 40, speed: 0.9, size: [1.8,2.6], stars: []}
  ];
  layers.forEach(layer=>{
    layer.stars = Array.from({length: layer.count}, ()=>({
      x: Math.random()*canvas.width,
      y: Math.random()*canvas.height,
      r: Math.random()*(layer.size[1]-layer.size[0]) + layer.size[0],
      d: Math.random()*layer.speed + 0.05
    }));
  });
}
window.addEventListener('resize', setupStars);

function spawnShootingStar(){
  shooting.push({
    x: Math.random()*canvas.width,
    y: Math.random()*canvas.height*0.4,
    vx: - (6 + Math.random()*6),
    vy: 3 + Math.random()*2,
    len: 80 + Math.random()*160,
    life: 0
  });
}

function animateStars(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  layers.forEach((layer, li)=>{
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    layer.stars.forEach(s=>{
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
      ctx.fill();
      s.y += s.d * (1 + li*0.3);
      if(s.y > canvas.height) { s.y = 0; s.x = Math.random()*canvas.width; }
    });
  });
  shooting.forEach((st, idx)=>{
    st.x += st.vx; st.y += st.vy; st.life += 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.lineTo(st.x - st.vx*0.6, st.y - st.vy*0.6);
    ctx.stroke();
    if(st.x < -100 || st.y > canvas.height+100 || st.life > 120) shooting.splice(idx,1);
  });
  requestAnimationFrame(animateStars);
}

// ===== Render orchestration =====
function renderAll(){
  renderList();
  renderChartsAndCircle();
}

// ===== Initial Load =====
document.addEventListener('DOMContentLoaded', () => {
    setupStars();
    animateStars();
    setInterval(()=>{ if(Math.random() < 0.45) spawnShootingStar(); }, 1600);
    renderAll();
});
