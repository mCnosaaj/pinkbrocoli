(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let calm = motion.matches;
  const small = matchMedia('(max-width:760px)');
  const fmt = m => `${((m / 60 | 0) + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`;
  const money = n => '$' + (n % 1 ? n.toFixed(2) : n);

  /* ---------- menu + order review ---------- */
  const prices = {}, photos = {}, picked = new Map();
  const orderList=$('#orderList'), floatingOrder=$('#floatingOrder'), cartKey='pinkbroccoli-order-v1';
  let orderVisible=false, bookingVisible=false;
  const lineMoney = (name,quantity) => Math.round(prices[name]*100)*quantity/100;
  const totalUnits = () => [...picked.values()].reduce((n,q)=>n+q,0);
  const subtotal = () => [...picked].reduce((n,[k,q])=>n+Math.round(prices[k]*100)*q,0)/100;
  const orderMoney = n => '$'+n.toFixed(2);
  const itemLabel = n => n+' '+(n===1?'item':'items');
  $$('[data-dish]').forEach(li => {
    const [name, price, ,pic] = li.dataset.dish.split('|');
    prices[name]=+price; photos[name]=pic;
    const b=$('.dish',li);
    if(b){b.removeAttribute('aria-pressed');b.onclick=()=>changeQuantity(name,1); }
  });
  $$('[data-add]').forEach(b=>{b.removeAttribute('aria-pressed');b.onclick=()=>changeQuantity(b.dataset.add,1);});
  try {
    const saved=JSON.parse(sessionStorage.getItem(cartKey)||'[]');
    if(Array.isArray(saved)) for(const [k,q] of saved) if(Object.hasOwn(prices,k)&&Number.isInteger(q)&&q>0&&q<=99)picked.set(k,q);
  }catch{}
  function invalidateRequest(){const output=$('#sent');if(output)output.hidden=true;}
  function syncFloating(){floatingOrder.hidden=totalUnits()===0||orderVisible||bookingVisible;}
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const x of entries){if(x.target.id==='your-order')orderVisible=x.isIntersecting;else bookingVisible=x.isIntersecting;}
      syncFloating();
    },{threshold:0});
    observer.observe($('#your-order'));observer.observe($('#location-hours'));
  }
  function announce(message){$('#orderFeedback').textContent=message;}
  function changeQuantity(name,delta){
    if(!Object.hasOwn(prices,name))return;
    const old=picked.get(name)||0,q=clamp(old+delta,0,99);
    if(old===q)return;
    if(q)picked.set(name,q);else picked.delete(name);
    syncPicked();invalidateRequest();
    announce(q>old?'Added '+name+'. '+q+' in your order.':q?name+' quantity '+q: 'Removed '+name+' from your order.');
  }
  function actionButton(name,action,label,text){
    const b=document.createElement('button');b.type='button';b.dataset.name=name;b.dataset.action=action;b.setAttribute('aria-label',label+' '+name);b.textContent=text;return b;
  }
  function makeOrderItem(name,q){
    const li=document.createElement('li');li.className='order-item';
    const img=document.createElement('img');img.src='assets/img/plates/'+photos[name]+'.webp';img.alt='';img.width=320;img.height=320;img.loading='lazy';
    const content=document.createElement('div');content.className='order-item-name';
    const title=document.createElement('strong');title.textContent=name;
    const unit=document.createElement('small');unit.textContent=orderMoney(prices[name])+' each';
    content.append(title,unit);
    const qty=document.createElement('div');qty.className='order-qty';
    const minus=actionButton(name,'minus','Decrease quantity of','−'), plus=actionButton(name,'plus','Increase quantity of','+');plus.disabled=q>=99;
    const count=document.createElement('span');count.textContent=q;count.setAttribute('aria-label','Quantity '+q);qty.append(minus,count,plus);
    const total=document.createElement('div');total.className='order-line-total';
    const price=document.createElement('strong');price.textContent=orderMoney(lineMoney(name,q));
    const remove=actionButton(name,'remove','Remove','Remove');remove.className='order-remove';total.append(price,remove);
    li.append(img,content,qty,total);return li;
  }
  orderList.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');if(!b)return;
    const name=b.dataset.name,action=b.dataset.action;
    changeQuantity(name,action==='remove'?-(picked.get(name)||0):action==='plus'?1:-1);
    const next=[...orderList.querySelectorAll('button[data-action]')].find(x=>x.dataset.name===name&&x.dataset.action===action);
    if(next&&!next.disabled)next.focus({preventScroll:true});else if(picked.size)orderList.querySelector('button')?.focus({preventScroll:true});else $('#orderEmpty a').focus({preventScroll:true});
  });
  $('#clearOrder').onclick=()=>{picked.clear();syncPicked();invalidateRequest();announce('Order cleared.');$('#orderEmpty a').focus({preventScroll:true});};
  function syncPicked(){
    $$('.dish').forEach(b=>{
      const name=b.dataset.name,q=picked.get(name)||0;
      b.classList.toggle('in-order',q>0);const badge=$('.m',b);badge.textContent=q?q+' +':'+';
      b.setAttribute('aria-label','Add one '+name+', '+orderMoney(prices[name])+(q?', '+q+' in order':''));
      b.disabled=q>=99;
    });
    $$('[data-add]').forEach(b=>{const q=picked.get(b.dataset.add)||0;b.classList.toggle('on',q>0);$('span',b).textContent=q?'Add another · '+q+' in order':'Add to order';b.disabled=q>=99;});
    const n=totalUnits(),sum=subtotal(),text=itemLabel(n)+' · '+orderMoney(sum);
    $('#tally').textContent=n?text:'No dishes selected';
    $('#navCount').hidden=!n;$('#navCount').textContent=n;
    $('#orderCount').textContent=n;$('#orderUnits').textContent=n;$('#orderSubtotal').textContent=orderMoney(sum);
    $('#orderEmpty').hidden=!!n;orderList.hidden=!n;$('#clearOrder').hidden=!n;
    $('#orderSummaryNote').textContent=n?'Review your selections above. You can still edit them before preparing the request.':'Add dishes from the menu or continue with just a table request.';
    orderList.replaceChildren(...[...picked].map(([k,q])=>makeOrderItem(k,q)));
    $('#picked').hidden=!n;$('#bookingOrderLine').textContent=text;$('#floatingTotal').textContent=text;
    try{sessionStorage.setItem(cartKey,JSON.stringify([...picked]));}catch{}
    syncFloating();
  }

  const tabs = $$('[role=tab]');
  const openTab = t => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
    const bar = t.parentElement; bar.scrollTo({ left: t.offsetLeft - 40, behavior: calm ? 'auto' : 'smooth' });
  };
  tabs.forEach((t, i) => {
    t.onclick = () => openTab(t);
    t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; openTab(n); n.focus(); } };
  });

  /* plate that follows the cursor over the menu */
  const menu = $('#our-menu'), fp = $('#floatPlate'), fpi = $('img', fp), glow = $('#glow');
  const m = { x: innerWidth * .3, y: 300, px: 0, py: 0, r: 0, live: false };
  menu.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    m.x = e.clientX; m.y = e.clientY; m.live = true;
    const d = e.target.closest('.dish'), pic = d && d.dataset.pic;
    if (pic && fpi.dataset.pic !== pic) { fpi.dataset.pic = pic; fpi.src = `assets/img/plates/${pic}.webp`; m.r = -35; }
    fp.classList.toggle('on', !!pic && !calm); queueFrame();
  });
  menu.addEventListener('pointerleave', () => { fp.classList.remove('on'); m.live = false; queueFrame(); });
  addEventListener('scroll', () => { fp.classList.remove('on'); m.live = false; queueFrame(); }, { passive: true });

  // show keyboard menu preview while static thumbnails cover touch/reduced motion.
  menu.addEventListener('focusin', e => {
    const d = e.target.closest('.dish'), pic = d && d.dataset.pic;
    if (!pic || !d.matches(':focus-visible') || calm || small.matches) return;
    const rect=d.getBoundingClientRect();
    m.x=rect.left+rect.width*.62; m.y=rect.top+rect.height/2; m.live=true;
    fpi.dataset.pic=pic; fpi.src='assets/img/plates/'+pic+'.webp';
    fp.classList.add('on'); queueFrame();
  });
  menu.addEventListener('focusout', () => { fp.classList.remove('on'); m.live=false; queueFrame(); });

  /* ---------- pinned story ----------
     t runs 0..T, one unit is roughly one screen of scrolling.
     Each track is a list of [t, value] keyframes, eased between. */
  const story = $('#home'), T = 8;
  const at = (t, k) => {
    if (t <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) if (t < k[i][0]) {
      const [a, x] = k[i - 1], [b, y] = k[i]; let p = (t - a) / (b - a); p = p * p * (3 - 2 * p); return x + (y - x) * p;
    }
    return k[k.length - 1][1];
  };
  const slide = (a, b, c, d, rx, ry) => ({   // in from the right a→b, hold, out to the left c→d
    x: [[a, 140], [b, rx + 1.5], [c, rx - 1.5], [d, -45]], y: [[a, ry + 5], [b, ry], [c, ry], [d, ry - 5]],
    s: [[a, .92], [b, 1], [c, 1], [d, .95]], r: [[a, 75], [b, 4], [c, -4], [d, -80]]
  });
  const scenes = mob => {
    const rx = mob ? 48.5 : 50 + Math.min(17, 320 / innerWidth * 100), ry = mob ? 30.5 : 52;
    return {
      plates: {
        hero: mob
          ? { x: [[0, 49], [1.3, 51], [2, 49], [2.8, -60]], y: [[0, 34.5], [1.3, 28.5]], s: [[0, .94], [1.3, 1.06]], r: [[0, -10], [1.3, 14], [2, 18], [2.8, -50]] }
          : { x: [[0, rx + 1], [1.3, rx + 3], [2, rx + 2], [2.8, -50]], y: [[0, 59], [1.3, 53]], s: [[0, .96], [1.3, 1.17]], r: [[0, -10], [1.3, 14], [2, 18], [2.8, -50]] },
        bene: slide(2.1, 2.9, 3.5, 4.3, rx, ry), big: slide(3.6, 4.4, 5, 5.8, rx, ry), prawn: slide(5.1, 5.9, 6.4, 7.2, rx, ry)
      },
      bits: { // x, y in screen %, travelling faster or slower than the plates
        coffee: { x: [[2.2, 125], [2.9, 40], [3.5, 34], [4.1, -30]], y: [[0, mob ? 5 : -7]], r: [[0, 0]] },
        greens: { x: [[3.7, 130], [4.4, mob ? 70 : 36], [5, mob ? 60 : 30], [5.6, -40]], y: [[0, mob ? -4 : -5]], r: [[3.7, 200], [5.6, 160]] },
        raspberry: { x: [[0, mob ? 14 : 50], [1.2, mob ? 6 : 44], [2.4, -12]], y: [[0, mob ? 50 : 84], [2.4, mob ? 44 : 74]], r: [[0, 0], [2.4, -160]] },
        blueberry: { x: [[2.4, 120], [3, mob ? 84 : 44], [3.6, mob ? 74 : 38], [4.2, -12]], y: [[0, mob ? 52 : 80]], r: [[2.4, 200], [4.2, -120]] },
        blueberry2: { x: [[5.2, 115], [5.9, mob ? 10 : 42], [6.4, mob ? 6 : 38], [7, -12]], y: [[0, mob ? 14 : 18]], r: [[5.2, 200], [7, -120]] }
      }
    };
  };
  const windows = { hero: [-1, 0, .45, .8], story: [.95, 1.3, 1.95, 2.2], bene: [2.6, 2.9, 3.45, 3.7], big: [4.1, 4.4, 4.95, 5.2], prawn: [5.6, 5.9, 6.35, 6.6], vibe: [7.1, 7.45, 99, 100] };
  const plates = $$('.plate'), bits = $$('.bit'), copies = $$('[data-copy]'), leaves = $$('[data-leaf]');
  const vibe = $('#vibe'), vibeImg = $('img', vibe), mark = $('#wordmark'), nav = $('#nav'), pill = $('#pill');
  const stage = $('#stage'), chapterButtons = $$('[data-scene]'), chapters = chapterButtons.map(b => +b.dataset.scene);
  let sc = scenes(small.matches), W, H, len, cur = null, last = '', flow = false, scheduled = false, lastFrame = null;
  function queueFrame() { if (!scheduled) { scheduled = true; requestAnimationFrame(frame); } }
  const measure = () => {
    calm = motion.matches;
    flow = calm || (small.matches && innerHeight <= 720) || (!small.matches && innerHeight < 520);
    document.body.classList.toggle('no-motion', flow);
    W = document.documentElement.clientWidth; H = stage.offsetHeight; len = Math.max(1, story.offsetHeight - H); sc = scenes(small.matches);
    $('#our-story').style.top = (flow ? $('[data-copy=story]').offsetTop : len * chapters[1] / T) + 'px';
    if (flow) copies.forEach(c => {c.inert = false; c.removeAttribute('aria-hidden');});
    cur = null; last = ''; queueFrame();
  };
  addEventListener('resize', measure, {passive:true}); addEventListener('load', measure); motion.addEventListener('change', measure);
  const goChapter = t => window.scrollTo({top:story.offsetTop + len*t/T, behavior:calm ? 'instant' : 'smooth'});
  chapterButtons.forEach(b => b.addEventListener('click', () => goChapter(+b.dataset.scene)));
  pill.addEventListener('click', () => {
    const next = chapters.find(t => t > (cur ?? 0) + .25);
    if(next !== undefined) goChapter(next); else $('#our-menu').scrollIntoView({behavior:calm?'instant':'smooth'});
  });

  function paint(t) {
    for (const p of plates) {
      const k = sc.plates[p.dataset.plateId], x = at(t, k.x);
      p.style.visibility = x > 135 || x < -40 || t > 7.3 ? 'hidden' : 'visible';
      p.style.transform = `translate3d(${x * W / 100}px,${at(t, k.y) * H / 100}px,0) scale(${at(t, k.s)})`;
      p.lastElementChild.style.transform = `rotate(${calm ? 0 : at(t, k.r)}deg)`;
    }
    for (const b of bits) {
      const k = sc.bits[b.dataset.bit];
      b.style.transform = `translate3d(${at(t, k.x) * W / 100}px,${at(t, k.y) * H / 100}px,0) rotate(${at(t, k.r)}deg)`;
    }
    for (const c of copies) {
      const [a, b, d, e] = windows[c.dataset.copy], o = Math.min(at(t, [[a, 0], [b, 1]]), at(t, [[d, 1], [e, 0]]));
      c.style.opacity = o; c.style.visibility = o > .01 ? 'visible' : 'hidden'; c.style.translate = calm ? '' : `0 ${(1 - o) * (t < b ? 26 : -26)}px`; c.inert = o < .15; c.setAttribute('aria-hidden', String(o < .15));
    }
    leaves.forEach((l, i) => l.style.transform = `translate3d(${[-9, 12, -14][i] * Math.sin(t * .8 + i)}vw,${[3, -2, 4][i] * Math.sin(t * .6)}vh,0) rotate(${3 * Math.sin(t + i)}deg)`);
    mark.style.transform = `translate3d(${at(t, [[0, 0], [2, -115]])}vw,0,0)`;
    const n = at(t, [[6.5, 0], [7.2, 1]]);
    vibe.style.opacity = n; vibe.style.visibility = n > .005 ? 'visible' : 'hidden'; vibeImg.style.transform = `scale(${at(t, [[6.5, 1.28], [8, 1]])})`;
    const mins = 390 + Math.round(clamp(t / 7.6, 0, 1) * 510 / 15) * 15; // 6:30 AM to 3:00 PM
    $('#navTime').textContent = fmt(mins);
    $('#navHour').setAttribute('transform', `rotate(${mins / 2} 12 12)`); $('#navMin').setAttribute('transform', `rotate(${mins * 6} 12 12)`);
    stage.classList.toggle('evening', t > 6.85);
    const active = chapters.reduce((best,value,i) => Math.abs(value-t) < Math.abs(chapters[best]-t) ? i : best,0);
    chapterButtons.forEach((b,i) => i === active ? b.setAttribute('aria-current','step') : b.removeAttribute('aria-current'));
    pill.setAttribute('aria-label',active === chapters.length-1 ? 'Scroll to our menu' : 'Scroll to the next chapter');
  }
  function frame(now) {
    scheduled = false;
    const delta=lastFrame===null?16:Math.max(1,now-lastFrame); lastFrame=now;
    const y = scrollY, end = story.offsetTop + len, goal = clamp((y-story.offsetTop)/len,0,1)*T;
    if (!flow) {
      cur = cur === null || calm || document.hidden || Math.abs(goal-cur)<.001 ? goal : cur + (goal-cur)*(1-Math.exp(-delta/125));
      const key=cur.toFixed(4); if(key!==last){last=key;paint(cur);}
    }
    const menuTop=menu.getBoundingClientRect().top;
    const evening=!flow && y >= end-len*(T-6.85)/T;
    // Use actual viewport position rather than the delayed animated plate state.
    nav.classList.toggle('night', evening || menuTop <= 84);
    nav.classList.toggle('solid', menuTop <= 84);
    nav.classList.toggle('branded', goal>.7 || flow);
    let hoverMoving=false;
    if(m.live){
      const s=fp.offsetWidth,right=m.x+60+s<W,tx=right?m.x+60:m.x-s-60,ty=clamp(m.y-s/2,84,innerHeight-s-10),e=calm?1:.19;
      m.px+=(tx-m.px)*e;m.py+=(ty-m.py)*e;m.r+=(0-m.r)*(calm?1:.16);
      fp.style.transform=`translate3d(${m.px}px,${m.py}px,0) rotate(${m.r}deg)`;
      const mr=menu.getBoundingClientRect();glow.style.transform=`translate(${m.x-mr.left}px,${m.y-mr.top}px)`;
      hoverMoving=fp.classList.contains('on') && (Math.abs(tx-m.px)+Math.abs(ty-m.py)+Math.abs(m.r)>.5);
    }
    if((!flow && Math.abs(goal-cur)>.001) || hoverMoving) queueFrame(); else lastFrame=null;
  }
  document.body.classList.add('enhanced'); measure();

  /* ---------- nav + gallery ---------- */
  const burger = $('#burger'), setNav = o => { nav.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; };
  burger.onclick = () => setNav(!nav.classList.contains('open'));
  $$('#links a').forEach(a => a.addEventListener('click', e => { setNav(false); if(a.getAttribute('href')==='#our-story'){e.preventDefault(); if(flow) $('[data-copy=story]').scrollIntoView({behavior:calm?'instant':'smooth'}); else goChapter(chapters[1]); } }));
  addEventListener('keydown', e => { if(e.key === 'Escape' && nav.classList.contains('open')) {setNav(false);burger.focus();} });

  /* ---------- visit: clock + request ---------- */
  const NS = 'http://www.w3.org/2000/svg', ticks = $('#ticks'), dial = $('#dial'), hand = $('#hand'), minuteHand = $('#minuteHand'), dateEl = $('#date');
  const pt = (deg, r) => [200 + Math.sin(deg * Math.PI / 180) * r, 200 - Math.cos(deg * Math.PI / 180) * r];
  for (let i = 0; i < 48; i++) {
    const l = document.createElementNS(NS, 'line'), [a, b] = pt(i * 7.5, i % 4 ? 128 : 126), [c, d] = pt(i * 7.5, i % 4 ? 134 : 139);
    Object.entries({ x1: a, y1: b, x2: c, y2: d, stroke: '#f8ede2', 'stroke-width': i % 4 ? 1 : 2.4 }).forEach(e => l.setAttribute(...e)); ticks.append(l);
  }
  for (let h = 1; h <= 12; h++) { const t = document.createElementNS(NS, 'text'), [x, y] = pt(h * 30, 162); t.setAttribute('x', x); t.setAttribute('y', y); t.textContent = h; t.dataset.hour=h; if (h > 3 && h < 6) t.classList.add('off'); ticks.append(t); }

  // The café's own date and time, wherever the visitor is
  const nz = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }; };
  const plus = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const LAST = 885; // 2:45 PM, the last quarter hour before closing at 3:00
  let time = 540, guests = 2, day;
  const opens = () => { const wd = new Date(day + 'T12:00:00Z').getUTCDay(), o = wd % 6 ? 390 : 450, now = nz(); return day === now.day ? Math.max(o, Math.ceil((now.min + 1) / 15) * 15) : o; };
  const quickTimes = $$('[data-time]');
  const hint = $('#dialHint'), hoverDot = $('#hoverDot');
  const defaultHint = 'Drag either hand or tap a time. Arrow keys adjust in 15-minute steps.';
  function updateSummary() {
    const n=nz(), label=day===n.day?'Today':day===plus(n.day,1)?'Tomorrow':new Date(day+'T12:00:00Z').toLocaleDateString('en-NZ',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
    $('#bookingSummary').textContent = label+' · '+fmt(time)+' · '+guests+' '+(guests===1?'guest':'guests');
  }
  function setTime(v) {
    invalidateRequest();
    const lo = opens(); time = clamp(Math.round(v / 15) * 15, lo, LAST);
    hand.setAttribute('transform', `rotate(${time / 2} 200 200)`); minuteHand.setAttribute('transform','rotate('+((time%60)*6)+' 200 200)'); $('#timeOut').textContent = fmt(time); $('#dialTime').textContent=fmt(time);
    $$('#ticks text').forEach(t=>t.classList.toggle('active-hour',Number(t.dataset.hour)===(Math.floor(time/60)%12||12)));
    quickTimes.forEach(b=>{const v=+b.dataset.time;b.disabled=v<lo||v>LAST;b.setAttribute('aria-pressed',String(v===time));});
    const steps=$$('[data-t]');steps[0].disabled=time<=lo;steps[1].disabled=time>=LAST;
    updateSummary();
    Object.entries({ 'aria-valuemin': lo, 'aria-valuemax': LAST, 'aria-valuenow': time, 'aria-valuetext': fmt(time) }).forEach(e => dial.setAttribute(...e));
    const arc = (start,end) => {const a=pt(start/2,183),b=pt(end/2,183);return end>start?'M'+a+' A183 183 0 '+(end-start>360?1:0)+' 1 '+b:'';};
    $('#openArc').setAttribute('d',arc(lo,LAST)); $('#selectedArc').setAttribute('d',arc(lo,time));
  }
  function setDay(d) {
    const n = nz(); day = d < n.day ? n.day : d; if (day === n.day && n.min >= LAST) day = plus(n.day, 1);
    dateEl.min = n.day; dateEl.value = day;
    const c = $$('[data-day]'); c[0].classList.toggle('on', day === n.day); c[1].classList.toggle('on', day === plus(n.day, 1)); c[0].disabled = n.min >= LAST; c[0].style.opacity = c[0].disabled ? .4 : 1;
    c.forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('on')))); dateEl.classList.toggle('on', day > plus(n.day, 1)); setTime(time);
  }
  $$('[data-day]').forEach(b => b.onclick = () => setDay(plus(nz().day, +b.dataset.day)));
  dateEl.onchange = () => setDay(dateEl.value || nz().day);
  $$('[data-t]').forEach(b => b.onclick = () => setTime(time + +b.dataset.t));
  quickTimes.forEach(b=>b.onclick=()=>setTime(+b.dataset.time));
  $$('[data-g]').forEach(b => b.onclick = () => {$('#guests').textContent = guests = clamp(guests + +b.dataset.g, 1, 30);updateSummary();invalidateRequest();});
  // Resolve the nearest selectable quarter hour on the open arc.
  const pointTime = e => {
    const r=dial.getBoundingClientRect(), x=e.clientX-r.left-r.width/2, y=r.top+r.height/2-e.clientY;
    if(Math.hypot(x,y)<r.width*.10) return time;
    const angle=(Math.atan2(x,y)*180/Math.PI+360)%360;
    let best=time, delta=Infinity;
    for(let candidate=opens();candidate<=LAST;candidate+=15){
      const d=Math.abs((candidate/2-angle+540)%360-180);
      if(d<delta){best=candidate;delta=d;}
    }
    return best;
  };
  let dragMode='hour', minuteStart=0, minuteAngle=0, minuteTravel=0;
  const angleAt = e => {
    const r=dial.getBoundingClientRect(), x=e.clientX-r.left-r.width/2, y=r.top+r.height/2-e.clientY;
    if(Math.hypot(x,y)<r.width*.10) return minuteAngle;
    return (Math.atan2(x,y)*180/Math.PI+360)%360;
  };
  const showPreview = v => {
    if(dragMode==='minute'){hoverDot.setAttribute('opacity','0');hint.textContent='Set minutes · '+fmt(v);return;}
    const [x,y]=pt(v/2,183);hoverDot.setAttribute('cx',x);hoverDot.setAttribute('cy',y);hoverDot.setAttribute('opacity','1');hint.textContent='Select '+fmt(v);
  };
  const clearPreview = () => {hoverDot.setAttribute('opacity','0');hint.textContent=defaultHint;dial.classList.remove('dragging');dragMode='hour';};
  dial.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    dial.focus({preventScroll:true});dial.setPointerCapture(e.pointerId);dial.classList.add('dragging');
    dragMode=e.target.closest('#minuteHand')?'minute':'hour';
    if(dragMode==='minute'){minuteStart=time;minuteAngle=angleAt(e);minuteTravel=0;showPreview(time);}
    else {const v=pointTime(e);setTime(v);showPreview(v);}
  });
  dial.addEventListener('pointermove',e=>{
    if(dial.hasPointerCapture(e.pointerId)){
      if(dragMode==='minute'){const a=angleAt(e);minuteTravel+=((a-minuteAngle+540)%360)-180;minuteAngle=a;setTime(minuteStart+minuteTravel/6);showPreview(time);}
      else {const v=pointTime(e);setTime(v);showPreview(v);}
    }else if(e.pointerType==='mouse'){
      dragMode=e.target.closest('#minuteHand')?'minute':'hour';
      showPreview(dragMode==='minute'?time:pointTime(e));
    }
  });
  dial.addEventListener('pointerup',clearPreview);
  dial.addEventListener('pointercancel',clearPreview);
  dial.addEventListener('lostpointercapture',clearPreview);
  dial.addEventListener('pointerleave',e=>{if(!dial.hasPointerCapture(e.pointerId))clearPreview();});
  dial.addEventListener('keydown',e=>{
    const d={ArrowUp:15,ArrowRight:15,ArrowDown:-15,ArrowLeft:-15,PageUp:60,PageDown:-60}[e.key];
    if(d!==undefined||e.key==='Home'||e.key==='End'){e.preventDefault();setTime(e.key==='Home'?opens():e.key==='End'?LAST:time+d);}
  });
  setDay(plus(nz().day, 1)); syncPicked();

  $('#form').addEventListener('submit', e => {
    e.preventDefault(); setDay(day);
    const name = $('#name'), phone = $('#phone'), okN = !!name.value.trim(), okP = phone.value.replace(/\D/g, '').length >= 7;
    name.setAttribute('aria-invalid', !okN); phone.setAttribute('aria-invalid', !okP);
    $('#error').textContent = !okN ? 'Please add your name.' : !okP ? 'Please add a phone number we can reach you on.' : '';
    if (!okN || !okP) return (okN ? phone : name).focus();
    const nice = new Date(day + 'T12:00:00Z').toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const lines = [`Table request for ${nice}, ${fmt(time)}`, `Guests: ${guests}`, `Name: ${name.value.trim()}`, `Phone: ${phone.value.trim()}`];
    if ($('#notes').value.trim()) lines.push(`Dietary or allergy requirements: ${$('#notes').value.trim()}`);
    if (picked.size) lines.push('', 'Selected dishes:', ...[...picked].map(([k,q]) => q+' × '+k+' ('+orderMoney(lineMoney(k,q))+')'), 'Food subtotal: '+orderMoney(subtotal())+' NZD');
    $('#msg').textContent = lines.join('\n'); $('#sent').hidden = false; $('#copy').textContent = 'Copy request';
    $('#emailRequest').href = `mailto:hello@pinkbroccoli.nz?subject=${encodeURIComponent(lines[0])}&body=${encodeURIComponent(lines.join('\r\n'))}`;
    $('#sent').scrollIntoView({behavior:calm?'instant':'smooth',block:'nearest'});
  });
  ['name','phone','notes'].forEach(id => $('#'+id).addEventListener('input', invalidateRequest));
  $('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText($('#msg').textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('#msg')); b.textContent = 'Selected, now press Ctrl+C'; } };
})();
