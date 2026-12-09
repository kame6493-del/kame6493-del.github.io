// English checklist for foreign residents who quit a job in Japan (stay and change jobs / stay and look for work / leave Japan).
// General steps only. Not legal or tax advice. Sources and check dates: notes/overseas_1210.md.
import { parseDate, fmt, addDays, diffDays, isOff, lastWorkDay } from './timeline.js';

export const SRC_EN = {
  minpo: 'https://laws.e-gov.go.jp/law/129AC0000000089',
  isa: 'https://www.moj.go.jp/isa/applications/procedures/nyuukokukanri10_00015.html',
  isaAct: 'https://www.moj.go.jp/isa/applications/procedures/nyuukokukanri10_00014.html',
  isaCancel: 'https://www.moj.go.jp/isa/applications/procedures/torikeshi_00002.html',
  nhi: 'https://laws.e-gov.go.jp/law/333AC0000000192',
  np: 'https://www.nenkin.go.jp/international/english/japanese-system/nationalpension/nationalpension.html',
  hw: 'https://www.hellowork.mhlw.go.jp/insurance/insurance_procedure.html',
  lumpsum: 'https://www.nenkin.go.jp/international/english/japanese-system/benefit/payment.html',
  leave: 'https://www.nenkin.go.jp/international/english/scene/leavejapan/index.html',
  restax: 'https://www.city.fukuoka.lg.jp/soki/kokusai/english/citytax.html',
  nta: 'https://www.nta.go.jp/english/taxes/individual/12005.htm',
  card: 'https://www.moj.go.jp/isa/applications/faq/hennou.html',
  ssw: 'https://www.moj.go.jp/isa/applications/ssw/10_00025.html',
};

// Resident tax (municipal + prefectural) depends on the month you leave the company.
export function residentTaxNoteEn(retire) {
  const m = retire.getUTCMonth() + 1;
  if (m <= 4) return 'If you leave between January and April, the rest of the tax up to May is usually taken from your last salary.';
  if (m === 5) return 'If you leave in May, May\'s tax is usually taken from your last salary and that tax year is finished.';
  return 'If you leave between June and December, you usually pay the rest yourself with payment slips from city hall. You can also ask your company to take it all from your last salary.';
}

/**
 * @param {object} a
 * @param {string} a.retireDate 'YYYY-MM-DD' last day of employment
 * @param {'stay_job'|'stay_search'|'leave'} a.plan
 * @param {string} [a.departDate] 'YYYY-MM-DD' (plan 'leave')
 * @param {'work'|'activity'|'other'} [a.visa] work = contracting-organization notification / activity = activity-organization notification / other = neither
 * @param {number} [a.noticeDays=30]
 * @param {number} [a.paidLeft=0]
 * @param {string[]} [a.holidays]
 * @param {string} [a.today]
 */
export function buildTimelineEn(a) {
  const R = parseDate(a.retireDate);
  const today = a.today ? parseDate(a.today) : null;
  const notice = a.noticeDays ?? 30;
  const plan = a.plan || 'stay_search';
  const visa = a.visa || 'work';
  const leave = plan === 'leave';
  let D = leave && a.departDate ? parseDate(a.departDate) : null;
  if (D && D < R) D = R;
  const items = [];
  const add = (o) => items.push(o);

  const lw = lastWorkDay(R, a.paidLeft ?? 0, { holidays: a.holidays ?? [] });
  const tell = addDays(lw, -notice);
  add({ id: 'en_tell', phase: 'before', title: 'Tell your manager and hand in your resignation', due: tell, src: SRC_EN.minpo, notify: true,
    body: 'Counted back ' + notice + ' days from your last working day. Your company\'s work rules come first. A Japanese resignation letter sample is in the Documents tab.' });
  add({ id: 'en_lastday', phase: 'before', title: 'Last working day: return and collect documents', due: lw, notify: true,
    body: 'Return: health insurance card or certificate, staff ID. Ask for: withholding tax slip (gensen choshu-hyo), proof of losing health insurance (shikaku soshitsu shomeisho), your basic pension number' + (plan === 'stay_search' ? ', and the separation notice (rishoku-hyo) for unemployment benefits.' : '.') });
  add({ id: 'en_restax', phase: 'before', title: 'Check how your resident tax will be paid', due: R, src: SRC_EN.restax, notify: false, body: residentTaxNoteEn(R) });
  add({ id: 'en_retire', phase: 'day', title: 'Last day of employment', due: R, notify: false });

  if (visa === 'activity') {
    add({ id: 'en_isa', phase: 'after', title: 'Notify Immigration that you left your organization', due: addDays(R, 14), src: SRC_EN.isaAct, notify: true, free: true,
      body: 'Within 14 days (Notification of the Activity Organization), for statuses such as Instructor, Intra-company Transferee, Business Manager, Professor, Technical Intern Training. Online, by mail, or at a regional immigration office. Joining a new organization is also notified within 14 days.' });
  }
  if (visa === 'work') {
    add({ id: 'en_isa', phase: 'after', title: 'Notify Immigration that your contract ended', due: addDays(R, 14), src: SRC_EN.isa, notify: true, free: true,
      body: 'Within 14 days (Notification of the Contracting Organization). Online, by mail, or at a regional immigration office. If you start a new job, a second notification for the new contract is also due within 14 days of the new contract. Specified Skilled Worker: changing employer also needs permission to change your status of residence before you work for the new company.' });
  }

  if (plan === 'stay_job') {
    add({ id: 'en_newco', phase: 'after', title: 'Give your new employer the withholding slip and pension number', due: addDays(R, 30), notify: true,
      body: 'Your new company usually handles health insurance and pension. If there is a gap between jobs, you may need National Health Insurance and National Pension for those days (ask city hall).' });
  } else {
    // people who stay in Japan (or stay for a while before leaving)
    const stays = !leave || !D || diffDays(R, D) > 1;
    if (stays) {
      add({ id: 'en_nhi', phase: 'after', title: 'Join National Health Insurance at city hall', due: addDays(R, 14), src: SRC_EN.nhi, notify: true, free: !leave,
        body: 'Within 14 days of losing your company health insurance. The premium differs by city.' + (leave ? ' If you leave Japan soon, ask city hall what applies to the days before you leave.' : '') });
      add({ id: 'en_np', phase: 'after', title: 'Switch to National Pension at city hall', due: addDays(R, 14), src: SRC_EN.np, notify: true, free: !leave,
        body: 'Within 14 days. You can usually do it at the same counter as health insurance.' });
    }
  }

  if (plan === 'stay_search') {
    add({ id: 'en_hw', phase: 'after', title: 'Apply for unemployment benefits at Hello Work', due: addDays(R, 21), src: SRC_EN.hw, notify: true,
      body: 'Bring the separation notice (rishoku-hyo) when it arrives (often 10 days to 2 weeks). Benefits are for people who can work and are looking for a job in Japan. The Money tab has a rough estimate.' });
    if (visa !== 'other') {
      add({ id: 'en_3m', phase: 'after', title: 'Three months without working: your status may be reviewed', due: addDays(R, 90), src: SRC_EN.isaCancel, notify: true,
        body: 'Immigration can cancel a work status if you do not do the activity of that status for 3 months in a row without a valid reason. If your job search takes longer, ask Immigration about your status early and keep records of your job search.' });
    }
  }

  add({ id: 'en_gensen', phase: 'after', title: 'Receive your withholding tax slip', due: addDays(R, 30), notify: !leave });

  if (leave && D) {
    add({ id: 'en_taxadmin', phase: 'leave', title: 'Pay resident tax or appoint a tax administrator', due: addDays(D, -7), src: SRC_EN.restax, notify: true,
      body: 'Resident tax is based on where you lived on January 1. Before you leave, pay what is left or name a person in Japan as your tax administrator (nozei kanrinin) at city hall. Rules differ by city.' });
    add({ id: 'en_moveout', phase: 'leave', title: 'Moving-out notification at city hall (tenshutsu todoke)', due: addDays(D, -1), notify: true, free: true,
      body: 'Usually up to 14 days before you leave. At the same visit, ask about leaving National Health Insurance and National Pension, and about your My Number card.' });
    add({ id: 'en_depart', phase: 'leave', title: 'Departure: residence card at the airport', due: D, src: SRC_EN.card, notify: true,
      body: 'If you leave for good (without a re-entry permit), your residence card becomes invalid and is handed in at the port of departure. Before you leave, read the list of attachments on the pension refund claim form: some papers are easier to get while you still live in Japan.' });
    // preparation before leaving (no reminders, checklist only)
    add({ id: 'en_prep_bank', phase: 'leave', title: 'Bank: decide where the pension refund will be paid', due: addDays(D, -14), notify: false,
      body: 'The claim form asks for a bank account. Ask your Japanese bank what happens to your account after you leave, and check that your home bank can receive a transfer from Japan.' });
    add({ id: 'en_prep_home', phase: 'leave', title: 'Apartment, phone, electricity, gas and water', due: addDays(D, -30), notify: false,
      body: 'Give notice on your apartment as your contract says (often 1 month), and set end dates for phone and utilities.' });
    add({ id: 'en_prep_taxrep', phase: 'leave', title: 'Income tax: name a tax representative if you need a tax return after you leave', due: addDays(D, -1), src: SRC_EN.nta, notify: false,
      body: 'This is separate from the resident tax administrator at city hall. Getting back the income tax withheld from the Employees’ Pension refund is done by a tax return, which someone in Japan can file for you. Check with the tax office.' });
    add({ id: 'en_lumpsum', phase: 'leave', title: 'Claim the Lump-sum Withdrawal Payment (pension refund)', due: addDays(D, 730), src: SRC_EN.lumpsum, notify: true, free: true,
      body: 'After you move out, within 2 years of no longer having an address in Japan. For non-Japanese with 6+ months of coverage and less than 10 years in total. Up to 60 months count. Getting it cancels those pension periods, so first check whether your country has a pension agreement with Japan.' });
  }

  for (const it of items) {
    it.dueStr = fmt(it.due);
    if (today) it.left = diffDays(today, it.due);
  }
  items.sort((x, y) => x.due - y.due || 0);
  return { retire: fmt(R), lastWork: fmt(lw), depart: D ? fmt(D) : null, items };
}

export const PHASE_EN = { before: 'Before you quit', day: 'Last day', after: 'After you quit', leave: 'Leaving Japan' };
