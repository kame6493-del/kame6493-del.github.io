// English screens (for foreign residents). Same data store and same purchase as the Japanese screens.
import { buildTimelineEn, PHASE_EN } from './en_timeline.js';
import { PHRASES } from './en_docs.js';
import { npEstimate, epiEstimate, epiRate, factor, NP_PREMIUM, SOURCE as LS_SRC, SOURCE_EN as LS_SRC_EN, CHECKED as LS_CHECKED } from './lumpsum.js';
import { estimate, TABLES } from './kihon.js';
import { isFree } from './notify.js';

export const FULL_EN = 'Full version';
export const TITLES_EN = { todo: 'Checklist', letter: 'Documents', money: 'Money', settings: 'Settings' };
export const TABS_EN = { todo: 'Checklist', letter: 'Documents', money: 'Money', settings: 'Settings' };
export const SUB_TITLES_EN = { lump: 'Pension refund estimate', buy: FULL_EN, show: 'Show at the counter' };

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function enDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${WDE[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${MON[m - 1]} ${d}, ${y}`;
}
const REFORM = 'https://www.mhlw.go.jp/content/12401000/001592624.pdf';
const TRACK = [['sent', 'Claim form sent'], ['notice', 'Payment notice received'], ['paid', 'Refund paid to your account'], ['filed', 'Tax return filed by your representative'], ['taxback', 'Tax refund received']];
export const yenEn = (n) => (n == null ? '—' : '¥' + Math.round(n).toLocaleString('en-US'));

/** ctx: { S, esc, unlocked(), shop, storeName(), canNotify(), holidays, today(), sub } */
export function makeEnViews(ctx) {
  const { esc } = ctx;
  const S = () => ctx.S();
  const lockNote = (what) => `<div class="lock">${esc(what)} is in the ${FULL_EN}.<br><button class="s" data-sub="buy">About the ${FULL_EN}</button></div>`;

  function timelineEn() {
    const s = S();
    return buildTimelineEn({ retireDate: s.retireDate, plan: s.en.plan, departDate: s.en.departDate, visa: s.en.visa,
      noticeDays: s.noticeDays, paidLeft: s.paidLeft, holidays: ctx.holidays, today: ctx.today() });
  }

  function planOpts(v) {
    return [['stay_job', 'Stay in Japan: I already have a next job'], ['stay_search', 'Stay in Japan: I will look for a job'], ['leave', 'Leave Japan']]
      .map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('');
  }
  function visaOpts(v) {
    return [['work', 'Engineer/Specialist in Humanities/International Services, Specified Skilled Worker, Skilled Labor, Nursing Care, Researcher, Entertainer, Highly Skilled Professional (i)(a)(b)'],
      ['activity', 'Instructor, Intra-company Transferee, Business Manager, Professor, Legal/Accounting, Medical Services, Technical Intern Training, Highly Skilled Professional (i)(c)'],
      ['other', 'Permanent resident, spouse or child, long-term resident, or other']]
      .map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('');
  }

  function viewOnboard() {
    return `
    <div class="hero"><img src="img/intro.jpg" alt=""></div>
    <h2 style="font-size:20px;color:var(--ink)">Quitting a job in Japan? Tell us 4 things</h2>
    <p class="muted">We make a checklist with deadlines: immigration, health insurance, pension, tax, and the pension refund if you leave Japan.</p>
    <div class="q"><span class="n">1</span><span class="qt">Your last day of employment</span><div class="muted">A planned date is fine. You can change it later.</div><input type="date" id="en-ob-date"></div>
    <div class="q"><span class="n">2</span><span class="qt">What next?</span><select id="en-ob-plan">${planOpts('stay_search')}</select>
      <div class="muted">If you leave Japan, add the date you fly out:</div><input type="date" id="en-ob-depart"></div>
    <div class="q"><span class="n">3</span><span class="qt">Your status of residence</span><select id="en-ob-visa">${visaOpts('work')}</select></div>
    <div class="q"><span class="n">4</span><span class="qt">Paid leave days left</span><input type="number" id="en-ob-paid" min="0" max="60" value="0" inputmode="numeric"></div>
    <div class="lockline">What you enter stays on this device. Nothing is sent.</div>
    <p><button class="p wide" id="en-ob-go">Start</button></p>`;
  }

  function viewTodo() {
    const s = S();
    if (!s.retireDate) return viewOnboard();
    const tl = timelineEn();
    const unlocked = ctx.unlocked();
    let h = `<div class="datecard"><span>Last day: ${esc(enDate(tl.retire))}${tl.depart ? `<br>Fly out: ${esc(enDate(tl.depart))}` : ''}</span><button class="s" data-go="settings">Change</button></div>`;
    h += `<div class="row" style="margin-top:8px">${s.en.plan === 'leave' ? '<button class="s" data-sub="lump">Pension refund estimate</button>' : ''}<button class="s" data-go="letter">Phrases for the counter</button></div>`;
    if (s.en.plan === 'leave' && !tl.depart) h += `<div class="notice">Add your departure date in Settings to see the leaving-Japan steps.</div>`;
    for (const ph of ['before', 'day', 'after', 'leave']) {
      const list = tl.items.filter((it) => it.phase === ph);
      if (!list.length) continue;
      h += `<div class="band">${PHASE_EN[ph]}</div>`;
      for (const it of list) {
        const done = s.done.includes(it.id);
        const left = it.left == null ? '' : it.left > 0 ? `${it.left} days left` : it.left === 0 ? 'Today' : 'Past due';
        const pill = done || it.id === 'en_retire' ? '' : `<span class="pill${it.left < 0 ? ' over' : it.left > 30 ? ' calm' : ''}">${left}</span>`;
        const bell = it.notify && (unlocked || isFree(it)) ? ' · reminder' : '';
        h += `<div class="task${done ? ' done' : ''}">
        <button class="box" data-done="${it.id}" aria-label="Mark as done"></button>
        <div class="main"><div class="d">${esc(enDate(it.dueStr))}<span class="muted">${bell}</span></div>
        <div>${esc(it.title)}</div>
        ${it.body || it.src ? `<details><summary class="muted">Details</summary>
          ${it.body ? `<div class="body">${esc(it.body)}</div>` : ''}
          ${it.left != null && it.left < 0 && !done ? `<div class="body">This date has passed. Ask the office what to do now.</div>` : ''}
          ${it.src ? `<div class="body"><a href="${esc(it.src)}" target="_blank" rel="noopener">Official page</a></div>` : ''}
        </details>` : ''}</div>
        ${pill}
      </div>`;
      }
    }
    h += `<p class="muted">General steps, not legal or tax advice. The rules of your company, city hall, Immigration and the Japan Pension Service come first.</p>`;
    if (!unlocked) h += `<p class="muted">Reminders are on for up to 3 key deadlines. The ${FULL_EN} reminds you of every deadline.</p>`;
    if (!ctx.canNotify()) h += unlocked ? `<p><button class="s" id="ics">Add to calendar (.ics)</button></p>` : lockNote('Calendar export');
    return h;
  }

  function viewLump() {
    const s = S(), L = s.en;
    const unlocked = ctx.unlocked();
    let h = `<p><button class="s" data-sub="">← Checklist</button></p>
    <div class="notice strong">Rough estimate only. The Japan Pension Service decides the real amount from its records.</div>
    <div class="card body">
      <p>Who can claim: people without Japanese nationality who paid into the Japanese pension for 6 months or more, have less than 10 years in total, no longer live in Japan, and claim within 2 years after that.</p>
      <p>Up to 60 months (5 years) count. Getting the refund cancels those pension periods. If your country has a pension agreement with Japan, adding up the periods later may be better: check first.</p>
      <p>The Employees' Pension refund is paid after income tax is withheld. Part of it may come back if a tax representative files a return for you. Check with the National Tax Agency.</p>
      <p class="muted">A 2025 law (Act No. 74 of 2025) will raise the limit from 5 to 8 years and stop the refund while a re-entry permit is still valid. The start date is to be set by Cabinet Order, within 4 years of the law. This app shows the current rules. <a href="${esc(REFORM)}" target="_blank" rel="noopener">MHLW summary (Japanese)</a></p>
      <p class="muted">Source: <a href="${esc(LS_SRC_EN)}" target="_blank" rel="noopener">Japan Pension Service (English)</a> · <a href="${esc(LS_SRC)}" target="_blank" rel="noopener">calculation (Japanese)</a> · checked ${esc(LS_CHECKED)}</p>
    </div>
    <h2>Employees' Pension (kosei nenkin): most company workers</h2>
    <label class="f">Months covered</label><input type="number" id="en-epi-m" min="0" max="600" value="${L.epiMonths || ''}" placeholder="e.g. 36"> months
    <label class="f">Average monthly standard remuneration (yen)</label><input type="number" id="en-epi-avg" value="${L.epiAvg || ''}" placeholder="e.g. 300000">
    <div class="muted">Close to your average monthly pay before tax, bonuses included. Your pension record (nenkin net / teiki-bin) shows the exact figures.</div>`;
    const fe = factor(L.epiMonths);
    if (L.epiMonths) h += `<div class="muted">Payment rate for ${fe || 0} counted months: ${fe ? epiRate(L.epiMonths) : '—'} (insurance rate 18.3% × 1/2 × ${fe})</div>`;
    h += `<h2>National Pension (kokumin nenkin): months you paid yourself</h2>
    <label class="f">Months paid</label><input type="number" id="en-np-m" min="0" max="600" value="${L.npMonths || ''}" placeholder="e.g. 8"> months
    <label class="f">Last month you paid</label><input type="month" id="en-np-last" value="${esc(L.npLast || '')}">`;
    const e = epiEstimate({ months: L.epiMonths, avgStandard: L.epiAvg });
    const n = npEstimate({ months: L.npMonths, lastPaidMonth: L.npLast || '2026-04' });
    let total = 0;
    h += `<div class="card">`;
    if (e.ok) { total += e.amount; h += `<div>Employees' Pension: <span class="big">${yenEn(e.amount)}</span></div><div class="muted">${yenEn(L.epiAvg)} × ${e.rate} · before income tax</div>`; }
    else if (L.epiMonths) h += `<div class="muted">Employees' Pension: ${e.reason === 'short' ? 'less than 6 months, no refund' : 'enter your average remuneration'}</div>`;
    if (n.ok) { total += n.amount; h += `<div>National Pension: <span class="big">${yenEn(n.amount)}</span></div><div class="muted">${yenEn(n.premium)} × 1/2 × ${n.factor}</div>`; }
    else if (L.npMonths) h += `<div class="muted">National Pension: ${n.reason === 'short' ? 'less than 6 months, no refund' : 'this app only has the FY2026 premium; check the Japan Pension Service table for other years'}</div>`;
    if (total) h += `<div style="margin-top:6px">Total (rough): <b>${yenEn(total)}</b></div>`;
    h += `</div><p class="muted">Each pension is counted separately and needs 6 months or more on its own.</p>`;
    // after you leave: claim and tax refund tracker (full version)
    h += `<h2>After you leave: track your claim</h2>`;
    if (!unlocked) return h + lockNote('Tracking your claim and tax refund');
    const T = L.track || {};
    for (const [k, t] of TRACK) h += `<label class="f">${esc(t)}</label><input type="date" class="en-track" data-k="${k}" value="${esc(T[k] || '')}">`;
    h += `<p class="muted">Write down the dates so you know what to ask about. The claim must reach the Japan Pension Service within 2 years after you no longer have an address in Japan.</p>`;
    return h;
  }

  function viewDocs() {
    const s = S(), unlocked = ctx.unlocked();
    let h = `<p class="muted">Show these at the counter. They are simple requests in Japanese with the English meaning.</p>`;
    for (const p of PHRASES) {
      const open = unlocked || p.free;
      h += `<div class="card"><div class="muted">${esc(p.where)}</div>
        ${open ? `<div class="ja" lang="ja" style="font-size:18px;margin:6px 0">${esc(p.ja)}</div><div class="body">${esc(p.en)}</div>
        <p><button class="s" data-show="${p.id}">Show large</button></p>` : `<div class="body">${esc(p.en)}</div><div class="muted">Japanese text in the ${FULL_EN}</div>`}</div>`;
    }
    if (!unlocked) h += lockNote('All phrases');
    // resignation letter (Japanese companies expect a Japanese, vertical letter)
    const L = s.letter;
    h += `<h2>Resignation letter (Japanese)</h2>
    <div class="notice">Many Japanese companies ask for a short handwritten letter in Japanese: taishoku todoke (notice) or taishoku negai (request). If your company has its own form, use that.</div>
    <div class="row"><div class="seg" id="lt-kind">${[['todoke', 'Notice (todoke)'], ['negai', 'Request (negai)']].map(([v, t]) => `<button data-v="${v}" class="${v === L.kind ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="seg" id="lt-mode">${[['trace', 'Trace'], ['clean', 'Print as is']].map(([v, t]) => `<button data-v="${v}" class="${v === L.mode ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
    if (unlocked) {
      h += `<label class="f">Date you hand it in</label><input type="date" id="lt-sd" value="${esc(L.submitDate || ctx.today())}">
      <label class="f">Department (as written in Japanese)</label><input id="lt-dept" value="${esc(L.dept)}">
      <label class="f">Your name (katakana or as registered)</label><input id="lt-name" value="${esc(L.name)}">
      <label class="f">Company name (official, in Japanese)</label><input id="lt-co" value="${esc(L.company)}">
      <label class="f">President's name (Japanese)</label><input id="lt-ceo" value="${esc(L.ceo)}">`;
    } else {
      h += `<p class="muted">Sample with example names. A letter with your own name, dates and company is in the ${FULL_EN}.</p>`;
    }
    h += `<p><canvas class="preview" id="lt-cv"></canvas></p>`;
    h += unlocked ? `<p class="row"><button class="p" id="lt-pdf">Make a PDF (letter and envelope)</button></p>` : lockNote('Your own letter as a PDF');
    h += `<div class="card body"><p>Trace: print the light text and trace it with a black pen. Write on plain white paper, fold in three, and put it in a plain white envelope with 退職届 (or 退職願) on the front.</p></div>`;
    return h;
  }

  function viewShow(id) {
    const p = PHRASES.find((x) => x.id === id);
    if (!p || !(ctx.unlocked() || p.free)) return `<p><button class="s" data-sub="">← Back</button></p>`;
    return `<p><button class="s" data-sub="">← Back</button></p>
    <div lang="ja" style="font-size:28px;line-height:1.6;font-weight:600;color:var(--ink);margin:16px 0">${esc(p.ja)}</div>
    <p class="muted">${esc(p.en)}</p>`;
  }

  function viewMoney() {
    const M = S().money;
    const total6 = M.monthly.reduce((a, b) => a + (+b || 0), 0);
    let h = `<div class="row" style="margin-bottom:8px"><button class="s" data-sub="lump">Pension refund estimate (leaving Japan)</button></div>
    <h2>Unemployment benefit (staying in Japan and job hunting)</h2>
    <div class="notice strong">Rough estimate. Hello Work decides the real amount and days. You must be able to work and be looking for a job in Japan.</div>
    <label class="f">Age on your last day</label><input type="number" id="mn-age" min="15" max="64" value="${M.age}">
    <label class="f">Why the job ended</label><select id="mn-kind">
      <option value="general" ${M.kind === 'general' ? 'selected' : ''}>I quit (my own reasons)</option>
      <option value="specific" ${M.kind === 'specific' ? 'selected' : ''}>Company reasons (dismissal, bankruptcy)</option>
      <option value="unknown" ${M.kind === 'unknown' ? 'selected' : ''}>Not sure (show both)</option></select>
    <label class="f">Years in employment insurance (total)</label><input type="number" id="mn-years" min="0" max="50" step="0.5" value="${M.years}">
    <label class="f">Monthly pay for the last 6 months (before tax, no bonuses)</label>
    <div class="row">${M.monthly.map((v, i) => `<input type="number" class="mn-m" data-i="${i}" value="${v || ''}" placeholder="${6 - i} mo ago" style="width:7.5em">`).join('')}</div>`;
    if (!(total6 > 0)) return h + `<p class="muted">Enter your pay to see an estimate.</p>`;
    if (M.age >= 65) return h + `<p class="notice">People aged 65+ get a different one-time benefit. Ask Hello Work.</p>`;
    const kinds = M.kind === 'unknown' ? ['general', 'specific'] : [M.kind];
    const show = ctx.unlocked() ? kinds : kinds.slice(0, 1);
    for (const k of show) {
      const e = estimate({ age: +M.age, kind: k, years: +M.years, sixMonthTotal: total6, selfCount5y: M.selfCount5y });
      h += `<div class="card"><div class="muted">${k === 'general' ? 'If you quit for your own reasons' : 'If it was for company reasons'}</div>
        <div>Per day <span class="big">${yenEn(e.daily)}</span></div>
        <div>Days <b>${e.days ?? '—'}</b> · total <b>${yenEn(e.total)}</b></div>
        <div class="body">No payment for the first 7 days after you apply.${e.restrictionMonths ? ` Then a ${e.restrictionMonths}-month waiting period for people who quit.` : ''}</div>
        <div class="muted">Table: Ministry of Health, Labour and Welfare (${esc(TABLES[0].label)}) · <a href="${esc(e.source)}" target="_blank" rel="noopener">source</a></div></div>`;
    }
    if (kinds.length > show.length) h += lockNote('Comparing both reasons');
    return h;
  }

  function viewBuy() {
    const shop = ctx.shop, st = shop.state;
    let act = '';
    if (shop.unlocked()) act = `<div class="goodline">You have the ${FULL_EN}.</div>`;
    else if (st.phase === 'open') act = `<p><button class="p wide" id="shop-buy" ${st.working ? 'disabled' : ''}>Get the ${FULL_EN}${st.priceText ? ' (' + esc(st.priceText) + ')' : ''}</button></p>`;
    else if (st.phase === 'loading') act = `<p class="muted">Contacting the store…</p>`;
    else if (st.phase === 'nokey') act = `<p class="muted">Purchases are not ready yet.</p>`;
    else if (st.phase === 'closed') act = `<p class="muted">Could not reach the store. Check your connection and try again later.</p>`;
    else act = `<p class="muted">You can buy it in the iPhone or Android app, not in the browser version. <a href="../en/#get">How to get the app ›</a></p>`;
    const canRestore = st.phase === 'open' || st.phase === 'closed';
    return `<p><button class="s" data-sub="">← Back</button></p>
    <h2 style="font-size:20px;color:var(--ink)">Stay on top of every deadline, from your last day at work to your next chapter.</h2>
    <div class="goodline">One-time purchase. No ads. No subscription.</div>
    ${act}
    <ul class="buy">
      <li>Reminders for every deadline, and calendar export</li>
      <li>Track your pension claim and tax refund after you leave</li>
      <li>All 12 Japanese phrase cards for city hall, the bank, the tax office and Hello Work</li>
      <li>Your Japanese resignation letter and envelope as a PDF</li>
      <li>Unemployment benefit: compare both reasons</li>
    </ul>
    <p class="muted">The pension refund estimate and the checklist stay available without buying. The Japanese screens are included.</p>
    ${st.note ? `<p class="notice">${esc(st.note)}</p>` : ''}
    ${canRestore && !shop.unlocked() ? `<p><button class="s" id="shop-restore">Restore purchase</button></p>` : ''}
    <p class="muted">Payment is handled by ${ctx.storeName()}. This app never sees your card details.</p>`;
  }

  function viewSettings() {
    const s = S();
    return `<div class="list">
      <div><div class="lt">Last day of employment</div><input type="date" id="st-date" value="${esc(s.retireDate || '')}"></div>
      <div><div class="lt">What next?</div><select id="en-st-plan">${planOpts(s.en.plan)}</select></div>
      <div><div class="lt">Date you fly out (if leaving)</div><input type="date" id="en-st-depart" value="${esc(s.en.departDate || '')}"></div>
      <div><div class="lt">Status of residence</div><select id="en-st-visa">${visaOpts(s.en.visa)}</select></div>
      <div><div class="lt">Notice period</div><div class="muted">From your work rules</div><input type="number" id="st-notice" min="14" max="120" value="${s.noticeDays}"> days</div>
      ${ctx.canNotify() ? `<div><label><input type="checkbox" id="st-notify" ${s.notifyOn ? 'checked' : ''}> <span class="lt">Deadline reminders</span></label><div class="muted">9 am the day before and on the day</div></div>` : ''}
      <div><div class="lt">Language / 言語</div><select id="st-lang"><option value="en" selected>English</option><option value="ja">日本語</option></select></div>
      <div><div class="lt">${FULL_EN}</div><button class="s" data-sub="buy">What you get</button></div>
      <div><div class="lt">Delete all data</div><div class="muted">Your data is saved only on this device and never sent.</div><button class="s" id="st-clear">Delete all</button></div>
    </div>
    <h2>Sources (checked ${LS_CHECKED})</h2><ul class="muted">
      <li><a href="https://www.moj.go.jp/isa/applications/procedures/nyuukokukanri10_00015.html" target="_blank" rel="noopener">Immigration Services Agency: notification of the contracting organization (14 days)</a></li>
      <li><a href="https://www.moj.go.jp/isa/applications/faq/hennou.html" target="_blank" rel="noopener">Immigration Services Agency: returning the residence card</a></li>
      <li><a href="${LS_SRC_EN}" target="_blank" rel="noopener">Japan Pension Service: Lump-sum Withdrawal Payments</a></li>
      <li><a href="https://www.hellowork.mhlw.go.jp/insurance/insurance_procedure.html" target="_blank" rel="noopener">Hello Work: unemployment benefit procedure</a></li>
      <li><a href="https://www.mhlw.go.jp/stf/newpage_74837.html" target="_blank" rel="noopener">MHLW: daily benefit amounts from Aug 1, 2026</a></li>
      <li><a href="https://www.city.fukuoka.lg.jp/soki/kokusai/english/citytax.html" target="_blank" rel="noopener">Example city page: resident tax when leaving Japan (Fukuoka)</a></li></ul>
    <p class="muted">General steps, not legal or tax advice.</p>`;
  }

  return { viewTodo, viewLump, viewDocs, viewShow, viewMoney, viewBuy, viewSettings, timelineEn };
}
