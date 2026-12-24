/* Düsseldorf council follow-ups. Historical snapshots, checked against the public
   agenda and enacted ordinances. No automatic promotion of a planned start date. */
(function (host) {
  'use strict';
  const base = 'https://www.duesseldorf.de/';
  const pdf = base + 'fileadmin/Amt13/bekanntmachungen/2026/26_12/';
  const press = base + 'medienportal/pressedienst-einzelansicht/pld/';
  const source = {
    agenda: pdf + '01_TO_RAT_17_12_2026_web_bf.pdf',
    revision: pdf + '1_Nachlieferung_RAT_17_12_2026_web_bf_1.pdf',
    record: base + 'bekanntmachungen',
    old: base + 'aktuelles/news/detailansicht/newsdetail/aenderung-von-gebuehren-ab-1-januar-2026',
    decision: press + 'aenderungen-von-gebuehren-in-2027',
    parking: press + 'neue-gebuehren-fuer-bewohnerparkausweise',
    waste: pdf + '37_Aenderungssatzung_Reinfassung_Abfallgebuehren_2027_web_bf.pdf',
    certificate: pdf + '2026-12-11_Bekanntmachung_Standesamt_web_bf.pdf'
  };
  // Monetary amounts in cents. Compare the same unit across years.
  const topics = [
    {
      label: ['ごみ収集', 'Waste collection'],
      title: ['120 Lの家庭用残余ごみ容器、年額はどう変わる？',
        'How much does a 120-litre residual waste bin cost per year?'],
      unit: ['フルサービスの容器1個あたりの年額', 'Annual fee per bin with full service'],
      amounts: [53808, 55684, 58190],
      agenda: 'TOP 10–11 · AÖE/067/2026 · AÖE/068/2026', page: 3, rule: 'waste',
      note: ['市が示した同じ容量・回収方式の例です。集合住宅で費用を分担する場合、各世帯の負担額は建物の契約や配分で変わります。',
        'The city compares the same bin size and collection service. If a building shares bins, the bill for each household depends on the arrangements there.']
    },
    {
      label: ['証明書', 'Certificates'],
      title: ['自宅保管用の証明書と、手当申請用の違いは？',
        'Which civil status certificates will still be free?'],
      unit: ['戸籍局で発行する一般の身分事項証明書の最初の1通', 'First standard civil status certificate for personal use'],
      amounts: [1500, 2000],
      agenda: 'TOP 7 · ADIG/053/2026', page: 2, rule: 'certificate',
      note: ['出生の登録と、Kindergeld・Elterngeldの申請に使う証明書は引き続き無料です。自宅保管用を同時に複数申し込む場合は、追加分の料金規定も確認してください。',
        'Birth registration and certificates for Kindergeld and Elterngeld remain free. For several personal copies ordered together, check the separate terms for additional copies.']
    },
    {
      label: ['住民用駐車許可', 'Resident parking'],
      title: ['駐車許可の年額を区域別に比べる', 'Compare annual resident permit fees by zone'],
      unit: ['1年分の基本料金。オンライン申請の割引前', 'One-year base fee before the online discount'],
      zones: [18000, 12000, 8000],
      agenda: 'TOP 31 · OVA/082/2026/2', page: 4, rule: 'parking',
      note: ['地区名だけでは区域を確定できません。申請時は通りと新料金の開始日を市に確認してください。許可証があっても駐車スペースは保証されません。',
        'A district can span more than one zone. Check your street and the start date with the city before applying. A permit does not guarantee a space.']
    }
  ];
  const css = `<style>
.jc-council{font:inherit;color:#163849;line-height:1.75;overflow-wrap:anywhere;min-width:0;background:#fff;border:1px solid #d5e0e0;border-radius:14px;padding:clamp(14px,3vw,26px);margin:16px 0}
.jc-council *{box-sizing:border-box}
.jc-council h3,.jc-council h4{font-family:inherit;font-weight:700;line-height:1.5;color:inherit;margin:0 0 8px;padding:0;border:0;background:none}
.jc-council h3{font-size:1.23rem}.jc-council h4{font-size:1.04rem}
.jc-council p{font-size:.94rem;margin:6px 0 12px}.jc-council .jc-meta{font-size:.83rem;color:#486470}
.jc-council .jc-options{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 16px}
.jc-council .jc-options button{cursor:pointer;min-height:44px;font:inherit;font-weight:600;font-size:.92rem;padding:8px 13px;border:1px solid #91abae;border-radius:9px;color:#114b51;background:#fff;white-space:normal}
.jc-council .jc-options button[aria-pressed=true]{color:white;background:#09625f;border-color:#09625f}
.jc-council :is(a,button):focus-visible{outline:3px solid #c67326;outline-offset:3px}
.jc-council a{color:#006261;text-decoration:underline;text-underline-offset:3px}
.jc-council .jc-rates{background:#eef6f4;border-radius:10px;padding:14px;margin:12px 0}
.jc-council .jc-rate{display:flex;align-items:center;gap:10px;font-size:.9rem;line-height:1.55;padding:5px 0}
.jc-council .jc-rate span{flex:0 0 5.2em}.jc-council .jc-rate b{font-variant-numeric:tabular-nums;white-space:nowrap;min-width:4.7em;text-align:end}
.jc-council progress{display:block;width:0;min-width:0;flex:1;height:10px;accent-color:#147269}
.jc-council .jc-history{padding:0 0 0 13px;margin:12px 0 15px 4px;border-left:2px solid #a7cfca}
.jc-council .jc-history>div{position:relative;font-size:.91rem;padding:0 0 12px}
.jc-council .jc-history>div:last-child{padding:0}
.jc-council .jc-history>div::before{content:"";position:absolute;left:-18px;top:.55em;width:8px;height:8px;border-radius:50%;background:#116762}
.jc-council .jc-history time{font-weight:bold;font-variant-numeric:tabular-nums;margin-right:8px}
.jc-council .jc-history a{display:inline-block;margin-left:7px;font-size:.83rem}
.jc-council .jc-status{display:inline-block;color:#794019;background:#fff1df;padding:1px 6px;border-radius:4px;font-size:.85rem}
.jc-council .jc-history .jc-rule{color:#155652;background:#e5f4ed}
</style>`;

  function mount(root, options = {}) {
    const { en, onFollow } = options;
    const t = (ja, english) => en ? english : ja;
    const money = (cents) => '€' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
    const link = (url, label) => '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    let selected = 0;
    let zone = 0;
    function buttons(name, labels, active) {
      return labels.map((label, i) => '<button type="button" data-jcn-' + name + '="' + i +
        '" aria-pressed="' + (i === active) + '">' + label + '</button>').join('');
    }
    function history(topic) {
      const parking = topic.rule === 'parking';
      const stage = (date, label, title, url, kind = '') =>
        '<div><time datetime="' + date + '">' + date + '</time><span class="' + kind + '">' + label +
        '</span><br>' + title + link(url, t('原文', 'Source')) + '</div>';
      const steps = [
        stage('2026-12-09', t('議題公表', 'On the agenda'), topic.agenda, source.agenda + '#page=' + topic.page)
      ];
      if (parking) steps.push(stage('2026-12-16', t('改訂案', 'Revised proposal'), 'TOP 31 · OVA/082/2026/3', source.revision));
      steps.push(stage('2026-12-17', t('市議会が可決', 'Council vote'),
        parking ? t('3区域ごとの料金を決定。', 'The council approved three price zones.') :
          t('市が翌日の発表で料金の変更を説明。', 'The city outlined the new fees the following day.'),
        parking ? source.parking : source.decision, 'jc-status jc-rule'));
      if (!parking) steps.push(stage('2026-12-23', t('市が公布', 'Published by the city'),
        t('改正条例に適用日を明記。', 'The ordinance sets the effective date.'), source[topic.rule], 'jc-status jc-rule'));
      steps.push(parking ?
        stage('2027-04-01', t('開始予定', 'Expected start'), t('市の発表では暫定日です。', 'The city describes this date as provisional.'), source.parking, 'jc-status') :
        stage('2027-01-01', t('条例上の施行日', 'Effective date in law'), t('改正条例の第2条を参照。', 'See Article II of the ordinance.'), source[topic.rule], 'jc-status jc-rule'));
      return steps.join('');
    }
    function render() {
      const topic = topics[selected];
      const values = topic.zones ? [3000, topic.zones[zone]] : topic.amounts;
      const delta = values.at(-1) - values.at(-2);
      const data = values.map((value, i) => {
        const year = 2028 - values.length + i;
        const label = year === 2027 && topic.zones ? t('2027 予定', '2027 plan') : String(year);
        return '<div class="jc-rate"><span>' + label + '</span><progress max="' + Math.max(...values) +
          '" value="' + value + '" aria-hidden="true"></progress><b>' + money(value) + '</b></div>';
      }).join('');
      return '<h4>' + t(...topic.title) + '</h4>' +
        (topic.zones ? '<div class="jc-options" role="group" aria-label="' + t('駐車区域', 'Parking zone') + '">' +
          buttons('zone', ['I', 'II', 'III'].map(id => t('区域 ', 'Zone ') + id), zone) + '</div>' : '') +
        '<div class="jc-rates"><div class="jc-meta">' + t(...topic.unit) + '</div>' + data +
        '<strong>' + t('2026年との差　', 'Change from 2026　') + '+' + money(delta) +
        (topic.zones ? t('（予定）', ' (planned)') : '') + '</strong></div>' +
        '<p>' + t(...topic.note) + '</p><h4>' + t('議案から適用まで', 'From proposal to start date') + '</h4>' +
        '<div class="jc-history">' + history(topic) + '</div><p class="jc-meta">' +
        t('比較資料　', 'Sources　') + (topic.rule === 'waste' ? link(source.old, '2025–26') + ' · ' : '') +
        link(topic.zones ? source.parking : source.decision, '2026–27') + ' · ' +
        link(source.record, t('市の公示一覧', 'City notices')) + '</p>';
    }
    const follow = typeof onFollow === 'function' ?
      '<div class="jc-options"><button type="button" data-jcn-follow="duesseldorf">' +
      t('デュッセルドルフの続報を追う', 'Follow Düsseldorf updates') +
      '</button><button type="button" data-jcn-follow="local-trends">' +
      t('料金の推移を追う', 'Follow local fees') + '</button></div>' : '';
    root.innerHTML = css + '<section class="jc-council" lang="' + t('ja', 'en') + '">' +
      '<h3>' + t('デュッセルドルフ市議会の決定と暮らしの費用', 'Düsseldorf council decisions and local costs') +
      '</h3><div class="jc-meta">' + t('2026年12月23日時点の市の発表に基づく記録です。', 'Official information as of 23 December 2026.') +
      '</div><div class="jc-options" role="group" aria-label="' + t('比較テーマ', 'Fee category') + '">' +
      buttons('topic', topics.map(topic => t(...topic.label)), selected) +
      '</div><div data-jcn-view aria-live="polite">' + render() + '</div>' + follow + '</section>';
    const panel = root.querySelector('.jc-council');
    const view = panel.querySelector('[data-jcn-view]');
    panel.addEventListener('click', event => {
      const btn = event.target.closest('button');
      if (!btn || !panel.contains(btn)) return;
      if (btn.dataset.jcnFollow) return onFollow?.(btn.dataset.jcnFollow);
      const isZone = btn.dataset.jcnZone !== undefined;
      if (isZone) {
        zone = Number(btn.dataset.jcnZone);
      } else if (btn.dataset.jcnTopic !== undefined) {
        selected = Number(btn.dataset.jcnTopic);
        panel.querySelectorAll('[data-jcn-topic]').forEach((el, i) => el.setAttribute('aria-pressed', String(i === selected)));
      } else return;
      view.innerHTML = render();
      if (isZone) view.querySelector('[data-jcn-zone="' + zone + '"]').focus({ preventScroll: true });
    });
  }
  host.JCNews = { mount, source, checked: '2026-12-23', topics };
})(window);
