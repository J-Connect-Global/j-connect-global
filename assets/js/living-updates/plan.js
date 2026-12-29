/* J-Connect Germany. Public dates and exceptions checked 2026-12-23.
 * The selected date is local to the destination. Saving it is device-only and opt-in.
 * Renew the source review before extending the validity windows. */
(function () {
  'use strict';
  const tripStart = '2026-11-13';
  const tripEnd = '2027-01-10';
  const checked = '2026-12-23';
  const moveEnd = '2027-01-31';
  const duesseldorf = 'https://www.visitduesseldorf.de/erleben/veranstaltungen/weihnachtsmarkt-duesseldorf';
  const venues = {
    dom: ['ケルン大聖堂前', 'Cologne Cathedral', '2026-11-16', '2026-12-23', 'https://www.koelnerweihnachtsmarkt.com/de/'],
    heu: ['ホイマルクト', 'Heumarkt', '2026-11-23', tripEnd, 'https://www.heinzels-wintermaerchen.de/zeiten-anfahrt/'],
    port: ['ケルン港', 'Cologne Harbour', tripStart, '2027-01-03', 'https://hafen-weihnachtsmarkt.de/de/besuch'],
    dus: ['デュッセルドルフ中心部', 'Central Düsseldorf', '2026-11-19', '2026-12-30', duesseldorf, duesseldorf + '/faq'],
    mon: ['モンシャウ旧市街', 'Monschau Old Town', '2026-11-27', '2026-12-20', 'https://www.monschau.de/tourismus/weihnachtsmarkt/'],
    mun: ['ミュンスター市庁舎', 'Münster Town Hall', '2026-11-23', '2026-12-23', 'https://www.stadt-muenster.de/weihnachten/startseite'],
    mer: ['メローデ城', 'Merode Castle', '2026-11-25', '2026-12-22', 'https://www.weihnachtsmarkt-merode.de/de/oeffnungszeitenpreise'],
    val: ['ファルケンブルフ市営洞窟（蘭）', 'Valkenburg Gemeentegrot (NL)', tripStart, '2026-12-30', 'https://www.kerststadvalkenburg.nl/te-doen/kerstmarkt-gemeentegrot/'],
    maa: ['マーストリヒトの物販市（蘭）', 'Maastricht gift stalls (NL)', '2026-11-27', '2026-12-27', 'https://www.magischmaastrichtvrijthof.nl/veelgestelde-vragen']
  };
  const sets = { cologne: ['dom', 'heu', 'port'], family: ['dus', 'port', 'mon', 'mun', 'mer', 'val', 'maa'] };
  const offices = [
    ['ケルン', 'Cologne', 'https://www.stadt-koeln.de/service/produkt/anmeldung-ihres-wohnsitzes-1', 'https://www.stadt-koeln.de/service/betriebsferien-2026-2027'],
    ['デュッセルドルフ', 'Düsseldorf', 'https://service.duesseldorf.de/suche/-/vr-bis-detail/dienstleistung/227/show', 'https://www.duesseldorf.de/medienportal/pressedienst-einzelansicht/pld/von-weihnachten-bis-neujahr-ist-die-stadtverwaltung-eingeschraenkt-im-dienst']
  ];
  function valid(day) {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(day + 'T12:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
  }
  function weekday(day) {
    return new Date(day + 'T12:00:00Z').getUTCDay();
  }
  function hours(key, day) {
    const w = weekday(day), friSat = w === 5 || w === 6;
    switch (key) {
      case 'dom':
        return day === '2026-11-22' ? null : [w === 6 ? 10 : 11, w >= 4 ? 22 : 21];
      case 'heu':
        return ['2026-12-24','2026-12-25'].includes(day) ? null : [11, day < '2026-12-26' ? 22 : 21];
      case 'port':
        if (['2026-12-24','2026-12-25'].includes(day)) return null;
        if (day === '2026-12-31') return [11, 20];
        if (day >= '2026-12-26') return [11, 21];
        return [day === '2026-11-15' ? 13 : day === '2026-11-22' ? 18 : 11, friSat ? 22 : 21];
      case 'dus':
        if (['2026-11-22','2026-12-25'].includes(day)) return null;
        if (day === '2026-12-24') return [11, 15];
        if (day === '2026-12-26') return [14, 21];
        return [11, friSat ? 21 : 20];
      case 'mon':
        return friSat || w === 0 ? [11, w === 0 ? 20 : 21] : null;
      case 'mun':
        return [11, friSat ? 21 : 20];
      case 'mer':
        if (['2026-11-30','2026-12-01'].includes(day)) return null;
        return [w === 0 ? 12 : w === 6 ? 14 : 15, w === 0 ? 20 : friSat ? 22 : 21];
      case 'val':
        if (day === '2026-12-25') return null;
        return [w === 0 || w === 6 ? 10 : 11, ['2026-12-24','2026-12-26','2026-12-30'].includes(day) ? 18 : 19];
      case 'maa':
        if (day === '2026-11-28') return [12,22];
        if (day === '2026-12-24') return [10,18];
        if (day === '2026-12-25') return [11,18];
        return [day === '2026-12-26' ? 11 : 10, 22];
      default:
        return null;
    }
  }
  function trip(day, group = 'cologne', hour = null) {
    if (!valid(day) || day < tripStart || day > tripEnd || !Object.hasOwn(sets, group)) return [];
    if (hour !== null && (!Number.isInteger(hour) || hour < 0 || hour > 23)) return [];
    return sets[group].map(key => {
      const [, , from, until] = venues[key];
      if (day < from) return {key, status:'before', edge:from};
      if (day > until) return {key, status:'ended', edge:until};
      const range = hours(key, day);
      if (!range) return {key, status:'closed'};
      const [start, end] = range;
      const status = hour === null || (hour >= start && hour < end) ? 'match' : 'outside';
      return {key, status, start, end};
    });
  }
  function nextVisit(day, group, hour) {
    if (!valid(day) || day < tripStart || day >= tripEnd) return '';
    const candidate = new Date(day + 'T12:00:00Z');
    while (day < tripEnd) {
      candidate.setUTCDate(candidate.getUTCDate() + 1);
      day = candidate.toISOString().slice(0, 10);
      if (trip(day, group, hour).some(r => r.status === 'match')) return day;
    }
    return '';
  }
  function move(day) {
    if (!valid(day) || day < checked || day > moveEnd) return [];
    if (day >= '2026-12-24' && day <= '2027-01-03') return ['holiday', 'limited'];
    const w = weekday(day);
    if (w === 0 || w === 6) return ['weekend','weekend'];
    return [w === 1 || w === 3 ? 'walk' : 'book', 'book'];
  }

  const destinations = {'cologne-winter':'cologne', 'nrw-winter':'family', registration:'offices'};
  // Keep the actual published hours, not just a checksum. The selected day and
  // arrival hour never become part of a URL or an analytics event.
  function schedule(key,day,hour=null) {
    if (!Object.hasOwn(destinations,key) || !valid(day)) return null;
    const group=destinations[key];
    if (hour!==null && (group==='offices'||!Number.isInteger(hour)||hour<10||hour>22)) return null;
    const rows=group==='offices'
      ? move(day).map((status,i)=>({key:['koeln','dusOffice'][i],status}))
      : trip(day,group,hour);
    return rows.length ? {day,hour,rows} : null;
  }
  function reviewVisit(key,saved,en=false) {
    if (!saved || !Array.isArray(saved.rows)) return null;
    const current=schedule(key,saved.day,saved.hour);
    if (!current) return null;
    const t=(ja,eng)=>en?eng:ja;
    const clock=n=>String(n).padStart(2,'0')+':00';
    const state={
      before:t('開催前','Before opening day'), ended:t('終了','Season over'),
      closed:t('休業','Closed'), outside:t('指定時間外','Outside hours'),
      match:t('営業予定','Scheduled'), holiday:t('休業','Closed'),
      limited:t('通常業務は休止','Regular services suspended'), weekend:t('週末は要確認','Check weekend hours'),
      walk:t('通常は予約不要','Usually walk-in'), book:t('予約制','By appointment')
    };
    const describe=r=>{
      if(!r || !Object.hasOwn(state,r.status))return '';
      if(['match','outside'].includes(r.status)){
        if(!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.end>24||r.start>=r.end)return '';
        return state[r.status]+' '+clock(r.start)+'–'+clock(r.end);
      }
      return state[r.status]+(valid(r.edge)?' '+r.edge:'');
    };
    const when=current.day+(current.hour===null?'':' '+clock(current.hour));
    const notes=[],changed=[],matches=[];
    for (const row of current.rows) {
      const names=row.key==='koeln'?offices[0]:row.key==='dusOffice'?offices[1]:venues[row.key];
      const name=t(names[0],names[1]);
      const before=describe(saved.rows.find(r=>r?.key===row.key));
      const now=describe(row);
      if(before && before!==now)changed.push(name+' · '+before+' → '+now);
      if(key==='registration'||row.status==='match')matches.push(name+' · '+now);
      if(row.status==='outside'||row.status==='closed')notes.push(name+' · '+now);
    }
    if(!matches.length)matches.push(t('条件に合う会場はありません。','No markets match this visit.'));
    return {current,when,changed,matches,notes};
  }
  const css = `
.jcp{font:inherit;line-height:1.6;color:#173c42;background:#f5faf9;border:1px solid #ccdeda;border-radius:14px;padding:clamp(12px,3vw,22px);margin:18px 0;overflow-wrap:anywhere;min-width:0;color-scheme:light}
.jcp *{box-sizing:border-box}.jcp p{margin:8px 0;line-height:1.65;color:inherit}
.jcp .jcp-title{font-size:1.2rem;font-weight:750;margin:0 0 12px}.jcp .jcp-small{font-size:.84rem;color:#48616b}
.jcp .jcp-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px}
.jcp label{font-size:.88rem;font-weight:650;min-width:0;display:block}
.jcp input,.jcp select,.jcp button{font:inherit;background:white;color:#114f50;border:1px solid #96b6b5;border-radius:8px;padding:8px 10px;min-height:44px;max-width:100%;margin:0;white-space:normal}
.jcp input,.jcp select{font-size:16px;display:block;width:100%;min-width:0;margin-top:3px}
.jcp .jcp-actions{display:flex;flex-wrap:wrap;gap:7px;margin:12px 0}.jcp button{cursor:pointer;font-size:.88rem;font-weight:650}
.jcp button:hover{color:#114f50;background:#e2f2ef}.jcp :focus-visible{outline:3px solid #ac5a20;outline-offset:3px}
.jcp .jcp-summary{font-weight:bold;font-size:1rem;margin:14px 0 8px}
.jcp .jcp-list{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr))}
.jcp .jcp-card{border:1px solid #d5dfdf;border-radius:9px;padding:10px 12px;background:white;font-size:.9rem}
.jcp .jcp-card strong{display:block;color:#173c42;margin-bottom:3px;font-size:1rem}.jcp .jcp-state{color:#8a4224;font-weight:700}
.jcp .jcp-ok .jcp-state{color:#006550}.jcp .jcp-ok{border-top:3px solid #17836a}
.jcp a{display:inline-block;color:#075b68;text-decoration:underline;text-underline-offset:3px;font-size:.84rem;margin:5px 12px 0 0}
.jcp .jcp-follow{color:white;background:#096560;border-color:#096560;margin-top:7px}.jcp .jcp-follow:hover{color:white;background:#154c50}
`;
  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function link(label, href, context) {
    const a = el('a', label);
    a.href = href;
    if (context) a.setAttribute('aria-label', label + ' · ' + context);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function button(label, fn, cls) {
    const b = el('button', label, cls);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function mount(root, {en = false, mode = 'trip', onFollow, onContext, family} = {}) {
    const t = (ja, english) => en ? english : ja;
    const isMove = mode === 'move';
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Berlin' }).format(new Date());
    const clock = hour => String(hour).padStart(2, '0') + ':00';
    const wrap = el('div', undefined, 'jcp');
    wrap.lang = en ? 'en' : 'ja';
    const title = isMove ? t('住民登録の窓口を比べる','Compare registration offices') :
      t('何日に、どの会場へ？','Which markets fit your visit?');
    wrap.setAttribute('role','region');
    wrap.setAttribute('aria-label',title);
    wrap.append(el('style', css),el('p', title, 'jcp-title'));
    const fields = el('div', undefined, 'jcp-fields');
    const actions = el('div', undefined, 'jcp-actions');
    const output = el('div');
    const followKey=()=>isMove?'registration':group.value==='family'?'nrw-winter':'cologne-winter';
    let follow;
    output.setAttribute('aria-live','polite');
    output.setAttribute('aria-atomic','true');
    const day = el('input');
    day.type = 'date';
    day.value = today;
    const group = el('select'), arrival = el('select');
    function option(control, value, label) {
      const entry = el('option',label);
      entry.value = value;
      control.append(entry);
    }
    function field(label, control) {
      const box = el('label',label);
      box.append(control);
      fields.append(box);
      control.addEventListener('change', render);
    }
    field(isMove ? t('窓口に行く日','Office visit') : t('訪問日','Visit date'), day);
    if (!isMove) {
      option(group,'cologne',t('ケルン3会場','Cologne · 3 markets'));
      option(group,'family',t('NRW発・子連れ7会場','From NRW · 7 family outings'));
      group.value = (family ?? (window.location?.pathname || '').includes('nrw-christmas-market-day-trips')) ? 'family' : 'cologne';
      field(t('比較する会場','Destinations'),group);
      option(arrival,'',t('時間指定なし','Any time'));
      for (let h=10; h<=22; h++) option(arrival,String(h),clock(h));
      field(t('到着時刻','Local arrival'),arrival);
      actions.append(
        button(t('2026年12月26日に行くなら？','On 26 Dec 2026?'),()=>{day.value='2026-12-26';arrival.value='';render();}),
        button(t('20時到着なら？','Arriving at 20:00?'),()=>{arrival.value='20';render();}),
        button(t('ベビーカーで港へ？','Harbour with a stroller?'),()=>render('stroller'))
      );
    } else {
      actions.append(
        button(t('2026年12月28日は？','On 28 Dec 2026?'),()=>{day.value='2026-12-28';render();}),
        button(t('2027年1月4日（月）は予約不要？','Walk in on 4 Jan 2027?'),()=>{day.value='2027-01-04';render();}),
        button(t('賃貸契約書だけでいい？','Is a lease enough?'),()=>render('lease'))
      );
    }
    const extra=el('div');
    if(isMove){
      extra.append(el('strong',t('ベルリンとミュンヘンの住民登録','Registration in Berlin and Munich')),
        el('p',t('日別判定の対象外です。必要書類、オンライン申請の条件、窓口の予約は各市の案内で確認してください。','Outside the date comparison. Check each city’s documents, online options and appointments.')),
        link(t('ベルリン市の住民登録','Berlin registration'),'https://service.berlin.de/dienstleistung/120686/'),
        el('span',' · '),link(t('ミュンヘン市の住民登録','Munich registration'),'https://stadt.muenchen.de/service/info/burgerburo-ruppertstrasse/1063480/'),el('hr'));
      extra.append(el('strong',t('ボンへ転入する場合','Moving to Bonn')),
        el('p',t('窓口は予約制です。上の2市の日別判定には含まれません。希望日の空き状況は市のページで確認してください。','In-person registration requires an appointment. The date comparison above covers Cologne and Düsseldorf only. Check availability with Bonn.')),
        link(t('ボン市の必要書類と予約','Bonn documents and appointments'),'https://www.bonn.de/vv/produkte/Anmeldung-nach-dem-Meldegesetz'));
    }
    wrap.append(fields, actions, output, extra);
    function render(question) {
      const d = day.value, h = arrival.value ? Number(arrival.value) : null;
      const rows = isMove ? move(d) : trip(d, group.value, h);
      if(!isMove)onContext?.({day:rows.length?d:'',family:group.value==='family',stroller:question==='stroller',late:h>=18});
      if(follow){
        follow.disabled=!rows.length;
        follow.textContent=isMove?t('この日の窓口情報をMyで追う','Follow this office visit in My'):
          group.value==='family'?t('NRW発の7会場をこの日時でMyに保存','Save this visit to the 7 markets in My'):
          t('ケルン3会場をこの日時でMyに保存','Save this Cologne visit in My');
      }
      output.replaceChildren();
      const p = (text,cls) => output.append(el('p',text,cls));
      if (question === 'stroller') {
        if (rows.length && rows.find(r=>r.key==='port').status !== 'match') {
          p(t('指定した条件では港の市は営業していません。','The harbour market does not match your visit.'));
        }
        p(t('2026/27年冬のケルン港の案内では、地下駐車場からはエレベーターのある出口1.03へ。おむつ替え室はマラコフ塔のトイレにあります。','For winter 2026/27, Cologne Harbour lists a lift at exit 1.03 of the underground car park and baby changing facilities in the Malakoffturm toilets.'));
      }
      if (isMove && question === 'lease') p(t('2026年12月23日の確認では、両市とも賃貸契約書だけでは足りません。貸主等の入居証明書と身分証明書を用意し、個別の必要書類を各市で確認してください。','Checked on 23 December 2026. Neither city accepts a lease alone. Prepare your housing provider’s confirmation and ID, then check the city’s full list for your situation.'));
      if (!rows.length) {
        p(!valid(d) ? t('日付を入力してください。','Enter a valid date.') : isMove ?
          t('この日の窓口案内は未確認です。各市の最新情報をご確認ください。','Office arrangements for this date are unverified. Check the city pages.') :
          t('2026/27年冬の対象期間外です。他の年の営業日は各会場にご確認ください。','Outside the winter 2026/27 schedule. Check with each organiser for other seasons.'), 'jcp-summary');
        const sources = isMove ? offices : sets[group.value].map(key=>venues[key]);
        for (const entry of sources) output.append(link(t(entry[0],entry[1]),entry[isMove ? 2 : 4]));
        return;
      }
      const list = el('div', undefined, 'jcp-list');
      if (isMove) {
        const status = {
          holiday:t('9窓口とも休業。緊急の旅券窓口では転入届を受け付けません。','All nine centres are closed. Emergency passport desks do not handle registration.'),
          limited:t('年末年始の休業期間です。通常業務は1月4日から。予約先で確認を。','Holiday closure period. Regular service resumes on 4 January. Check the booking page.'),
          weekend:t('週末の受付は窓口ごとに要確認。','Check weekend arrangements with the office.'),
          walk:t('通常、月・水曜は予約不要。受付時間は各窓口で確認を。','Usually no appointment on Mondays and Wednesdays. Check office hours.'),
          book:t('窓口の事前予約が必要です。','Book an appointment before visiting.')
        };
        p(t('新住所を管轄する市で手続きしてください。','Register in the municipality of your new home.'),'jcp-summary');
        rows.forEach((state,i)=>{
          const [ja,english,source,notice] = offices[i];
          const card = el('div',undefined,'jcp-card' + (state === 'walk' ? ' jcp-ok':''));
          card.append(el('strong',t(ja,english)),el('div',status[state],'jcp-state'),
            link(t('窓口・書類・予約','Offices, documents & booking'),source,t(ja,english)),
            link(t('休業案内','Holiday notice'),notice,t(ja,english)));
          list.append(card);
        });
      } else {
        const matches = rows.filter(r=>r.status==='match').length;
        p(t('条件に合う会場　' + matches + '／' + rows.length, matches + ' of ' + rows.length + ' match the published schedule'), 'jcp-summary');
        if (h!==null && matches) {
          const closing=rows.filter(r=>r.status==='match').sort((a,b)=>a.end-b.end);
          const first=closing[0];
          const names=closing.filter(r=>r.end===first.end).map(r=>t(...venues[r.key])).join(en?', ':'、');
          const left=first.end-h;
          output.append(button(t('どこが最初に閉まる？','Which closes first?'),()=>{
            const answer=el('p',names+' · '+clock(first.end)+t('閉場（到着から'+left+'時間）',' closing ('+left+(left===1?' hour':' hours')+' after arrival)'));
            answer.tabIndex=-1;
            closingButton.replaceWith(answer);
            answer.focus();
          }));
          const closingButton=output.lastElementChild;
        }
        if (!matches) {
          const next = nextVisit(d,group.value,h);
          if (next) {
            output.append(button(t('次の候補日を見る　','Try the next date · ') + next,()=>{
              day.value=next;
              render();
              day.focus();
            }));
          } else if (h !== null && rows.some(r=>r.status==='outside')) {
            output.append(button(t('時間指定を外す','Show all hours'),()=>{
              arrival.value='';
              render();
              arrival.focus();
            }));
          }
        }
        const available = rows.filter(r=>r.status==='match').map(r=>r.key);
        if (group.value === 'cologne' && available.includes('heu') && available.includes('port')) {
          if (h===null || h<=18) {
            p(t('2会場を徒歩で巡るなら、旧市街のホイマルクトからライン川沿いの港へ。各会場の終了時刻を確認して出発を。','For two stops on foot, start at Heumarkt in the old town and continue to the harbour on the Rhine. Check both closing times before leaving.'));
          } else {
            p(t('夜遅くに到着するなら、移動時間を考えて1会場に絞るのがおすすめです。','For a late arrival, pick one market to leave time for the journey home.'));
          }
        }
        if (group.value==='family' && available.includes('val')) {
          p(t('雨を避けるなら、屋内のファルケンブルフ市営洞窟が候補です。チケットの空き枠は出発前に確認を。','For shelter from rain, consider Valkenburg’s Gemeentegrot. Check ticket availability before setting out.'));
        }
        const phrases = {
          before:t('開催前・初日 ','Starts '), ended:t('終了・最終日 ','Ended '), closed:t('休業日','Closed that day'),
          outside:t('指定時間外','Outside selected time'), match:t('営業予定','Scheduled')
        };
        for (const row of rows.slice().sort((a,b)=>Number(b.status==='match')-Number(a.status==='match'))) {
          const [ja,english,,,url,exception] = venues[row.key];
          const card = el('div',undefined,'jcp-card' + (row.status==='match' ? ' jcp-ok':''));
          card.append(el('strong',t(ja,english)),el('div',phrases[row.status]+(row.edge||''),'jcp-state'));
          if (row.start) card.append(el('div',clock(row.start)+'–'+clock(row.end)));
          card.append(link(t('公式案内','Official details'),url,t(ja,english)));
          if (exception) card.append(link(t('特別営業','Exceptions'),exception,t(ja,english)));
          list.append(card);
        }
      }
      output.append(list);
    }
    wrap.append(el('p',isMove ?
      t('窓口での転入届のみ。対象は2026/12/23〜2027/1/31。空き枠や臨時休業は市の案内で確認してください。','In-person residence registration only, 23 Dec 2026–31 Jan 2027. Verify slots and short-notice closures with the city.') :
      t('2026/11/13〜2027/1/10の公表日程。入場枠、臨時変更、個別催事やスケートの時間は各公式案内で確認してください。','Published dates for 13 Nov 2026–10 Jan 2027. Confirm tickets, changes, activities and skating hours separately.'),
      'jcp-small'),el('p', t('出典確認日　','Sources checked ') + checked,'jcp-small'));
    if (typeof onFollow === 'function') {
      follow=button('',()=>{
        const key=followKey();
        const visit=schedule(key,day.value,arrival.value?Number(arrival.value):null);
        if(visit)onFollow(key,visit);
      },'jcp-follow');
      wrap.append(follow,el('p',t('選んだ日時はこの端末にのみ保存します。同じテーマで保存し直すと前の日時を置き換えます。','Your visit stays on this device. Saving another date for this topic replaces the previous one.'),'jcp-small'));
    }
    render();
    root.replaceChildren(wrap);
  }
  window.JCPlan = Object.freeze({mount, trip, move, nextVisit, schedule, reviewVisit});
}());
