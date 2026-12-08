// 退職日から「やること」を時系列で作る。端末の中だけ。
// 期限の数え方と出典は notes/spec.md・notes/sources.md。
// 一般的な手順の案内だけで、法の助言・税の判断はしない。

const DAY = 86400000;

export function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
export function fmt(d) {
  return d.toISOString().slice(0, 10);
}
export function addDays(d, n) {
  return new Date(d.getTime() + n * DAY);
}
export function diffDays(a, b) {
  return Math.round((b.getTime() - a.getTime()) / DAY);
}

// 休み(土日・祝日)を飛ばして n 日の出勤日ぶんさかのぼる
export function isOff(d, { offDays = [0, 6], holidays = [] } = {}) {
  return offDays.includes(d.getUTCDay()) || holidays.includes(fmt(d));
}

// 有給の逆算: 退職日まで有給を使い切るとき、最終出社日はいつか
// 退職日も勤務日なら有給を当てる。休みの日は有給を使わない
export function lastWorkDay(retire, paidLeft, opts = {}) {
  let d = retire;
  let left = paidLeft;
  while (left > 0) {
    if (!isOff(d, opts)) left--;
    d = addDays(d, -1);
  }
  while (isOff(d, opts)) d = addDays(d, -1);
  return d;
}

const SRC = {
  minpo: 'https://laws.e-gov.go.jp/law/129AC0000000089',
  roki: 'https://www.check-roudou.mhlw.go.jp/study/roudousya_yukyu.html',
  kokuho: 'https://laws.e-gov.go.jp/law/333AC0000000192',
  ninkei: 'https://www.kyoukaikenpo.or.jp/faq/voluntary_continuation/002/',
  nenkin: 'https://www.nenkin.go.jp/service/kokunen/kanyu/20140710-04.html',
  hw: 'https://www.hellowork.mhlw.go.jp/insurance/insurance_procedure.html',
  juumin: 'https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/150790_06.html',
  nta: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1900.htm',
};

// 住民税の払い方(R の月で分かれる。地方税法321条の5)
export function residentTaxNote(retire) {
  const m = retire.getUTCMonth() + 1;
  if (m <= 4) return '1〜4月の退職は、5月までの残りを最後の給与などからまとめて引かれるのが一般的です。';
  if (m === 5) return '5月の退職は、最後の給与で5月分が引かれて、その年度の分は終わるのが一般的です。';
  return '6〜12月の退職は、残りを自分で納付書で払う(普通徴収)のが一般的です。会社に頼めば最後の給与からまとめて引くこともできます。';
}

/**
 * @param {object} a
 * @param {string} a.retireDate  'YYYY-MM-DD'
 * @param {'next'|'gap'|'unknown'} a.nextJob  次の会社に退職日の翌日から入る / 間があく / 分からない
 * @param {number} [a.noticeDays=30]  就業規則の「何日前までに伝える」
 * @param {number} [a.paidLeft=0]   有給の残り
 * @param {string[]} [a.holidays]   祝日 'YYYY-MM-DD'
 * @param {string} [a.today]
 */
export function buildTimeline(a) {
  const R = parseDate(a.retireDate);
  const today = a.today ? parseDate(a.today) : null;
  const notice = a.noticeDays ?? 30;
  const items = [];
  const add = (o) => items.push(o);

  // 辞める前
  const lw = lastWorkDay(R, a.paidLeft ?? 0, { holidays: a.holidays ?? [] });
  const tell = addDays(lw, -notice);
  add({ id: 'rule', phase: 'before', title: '就業規則で「何日前までに伝えるか」を確かめる', due: addDays(tell, -7), src: SRC.minpo, notify: false });
  add({ id: 'tell', phase: 'before', title: '上司に伝えて、退職届(退職願)を出す', due: tell, src: SRC.minpo, notify: true,
    body: '就業規則の日数(仮に' + notice + '日)から逆算した日です。会社の決まりを優先してください。' });
  add({ id: 'paid', phase: 'before', title: '有給の残りを確かめて、最終出社日を決める', due: tell, src: SRC.roki, notify: false,
    body: '有給 ' + (a.paidLeft ?? 0) + '日を使い切るなら、最終出社日の目安は ' + fmt(lw) + ' です。' });
  add({ id: 'lastday', phase: 'before', title: '最終出社日(返す物・受け取る物の確認)', due: lw, notify: true,
    body: '返す物: 保険証(資格確認書)・社員証など。受け取る物: 離職票が要るか・年金手帳(基礎年金番号)・源泉徴収票の送り先。' });
  add({ id: 'tax', phase: 'before', title: '住民税の払い方を確かめる', due: R, src: SRC.juumin, notify: false, body: residentTaxNote(R) });
  add({ id: 'retire', phase: 'day', title: '退職日', due: R, notify: false });

  if (a.nextJob === 'next') {
    add({ id: 'newco', phase: 'after', title: '新しい会社に源泉徴収票と基礎年金番号を出す', due: addDays(R, 30), notify: true,
      body: '健康保険・年金は新しい会社が手続きするのが一般的です。' });
  } else {
    // 健康保険: 国保 14日・任意継続 20日・家族の扶養
    add({ id: 'fuyou', phase: 'after', title: '家族の扶養に入るなら、家族の勤め先に伝える', due: addDays(R, 5), notify: false });
    add({ id: 'kokuho', phase: 'after', title: '国民健康保険に入る(市区町村)', due: addDays(R, 14), src: SRC.kokuho, notify: true, free: true,
      body: '退職日の翌日から14日以内。保険料は市区町村ごとに違います。' });
    // 協会けんぽ: 資格喪失日(退職日の翌日)から20日以内。20日目が土日・祝日なら翌営業日。郵送は届いた日で数える(FAQ 原文 12/8)
    const nk20 = addDays(R, 20);
    let nk = nk20;
    while (isOff(nk, { holidays: a.holidays ?? [] })) nk = addDays(nk, 1);
    const moved = nk.getTime() !== nk20.getTime();
    add({ id: 'ninkei', phase: 'after', title: '任意継続を申し出る(協会けんぽ・健保組合)', due: nk, src: SRC.ninkei, notify: true, free: true,
      body: '退職日の翌日から20日以内に、申出書が届いている必要があります(郵送は届いた日で数えます)。'
        + (moved ? '20日目(' + fmt(nk20) + ')が土日・祝日なので、協会けんぽの案内では翌営業日までです。' : '')
        + '健保組合の人は組合の案内を確かめてください。国保とどちらにするかは「健康保険の選び方」を見てください。' });
    add({ id: 'nenkin', phase: 'after', title: '国民年金に切り替える(市区町村)', due: addDays(R, 14), src: SRC.nenkin, notify: true, free: true,
      body: '配偶者を扶養(第3号)にしていた人は、配偶者も切り替えます。' });
    add({ id: 'rishoku', phase: 'after', title: '離職票が届いたか確かめる', due: addDays(R, 14), src: SRC.hw, notify: true,
      body: '届くまで10日〜2週間ほどが目安です。届かなければ会社に聞いてください。' });
    add({ id: 'hw', phase: 'after', title: 'ハローワークで求職の申込み(失業保険)', due: addDays(R, 21), src: SRC.hw, notify: true,
      body: '離職票が届いたら早めに。待期7日のあと、自己都合は原則1か月の給付制限があります。' });
    add({ id: 'kikan', phase: 'after', title: '失業保険を受けられる期間の終わり', due: addDays(R, 365), src: SRC.hw, notify: true,
      body: '離職日の翌日から1年が一般的です(延長の制度もあります)。' });
  }
  add({ id: 'gensen', phase: 'after', title: '源泉徴収票を受け取る', due: addDays(R, 30), notify: true });
  if (a.nextJob !== 'next') {
    const y = R.getUTCFullYear() + 1;
    add({ id: 'shinkoku', phase: 'after', title: '年内に再就職しなければ確定申告', due: parseDate(y + '-03-15'), src: SRC.nta, notify: true,
      body: '源泉徴収票を使います。年内に再就職したら新しい会社の年末調整で済むのが一般的です。' });
  }

  for (const it of items) {
    it.dueStr = fmt(it.due);
    if (today) it.left = diffDays(today, it.due);
  }
  items.sort((x, y) => x.due - y.due || 0);
  return { retire: fmt(R), lastWork: fmt(lw), items };
}
