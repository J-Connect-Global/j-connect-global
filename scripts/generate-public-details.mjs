import { renderNavigation } from './header-navigation.mjs';
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertNoPrivateFields } from "./sync-public-data.mjs";
import { assertPublicDetailUrl, publicDetailOutputPath } from "./public-detail-routes.mjs";
import { SERVICE_NAME, SITE_ORIGIN } from "./site-identity.mjs";
import publicRecordEnglish from "../content/english-ui/public-record.json" with { type: "json" };

const ORIGIN = SITE_ORIGIN;
const SITE_NAME = SERVICE_NAME;
const DEFAULT_IMAGE = `${ORIGIN}/assets/img/placeholders/jconnect-default-card-og.jpg`;
const GENERATED_MARKER = "data-generated-public-detail";
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function publicBookmark(route) {
  return `<button class="jcr-bookmark" type="button" data-jcr-bookmark="${escapeHtml(route)}" aria-pressed="false" aria-label="保存する">☆ 保存</button>`;
}

function text(value) {
  return String(value ?? "").trim();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[character]);
}

function compact(value, maximum = 155) {
  const output = String(value ?? "").replace(/\s+/g, " ").trim();
  return output.length > maximum ? `${output.slice(0, maximum - 1).trimEnd()}…` : output;
}

function validDate(value) {
  const timestamp = Date.parse(text(value));
  return Number.isFinite(timestamp) ? timestamp : null;
}

function displayDate(value) {
  const timestamp = validDate(value);
  return timestamp === null ? "" : new Date(timestamp).toISOString().slice(0, 10);
}

const berlinCalendarTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Berlin",
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

function communityPlannedDate(value) {
  const date = text(value);
  // Sheets exports date cells as UTC ISO strings for midnight in Berlin.
  // Leave dates entered as text, including explicit offsets, unchanged.
  if (!/^\d{4}-\d{2}-\d{2}T(?:22|23):00:00\.000Z$/.test(date)) return date;
  const timestamp = validDate(date);
  if (timestamp === null || new Date(timestamp).toISOString() !== date) return date;

  const { year, month, day, hour, minute, second } = Object.fromEntries(
    berlinCalendarTime.formatToParts(timestamp).map(({ type, value: part }) => [type, part])
  );
  return hour === "00" && minute === "00" && second === "00" ? `${year}-${month}-${day}` : date;
}

function isExpired(item, now) {
  if (!text(item.expires_at)) return false;
  const timestamp = validDate(item.expires_at);
  return timestamp !== null && timestamp < now.getTime();
}

function safeHttpsUrl(value) {
  const input = text(value);
  if (!input || /@/.test(input)) return "";
  try {
    const url = new URL(input, ORIGIN);
    if (url.protocol !== "https:") return "";
    if (url.username || url.password || /^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/i.test(url.hostname)) return "";
    for (const key of url.searchParams.keys()) {
      if (/(?:token|secret|password|auth|key|email|manage|credential|signature)/i.test(key)) return "";
    }
    return url.origin === ORIGIN ? `${url.pathname}${url.search}${url.hash}` : url.toString();
  } catch {
    return "";
  }
}

function safeImageUrl(value) {
  const url = safeHttpsUrl(value);
  return url || "";
}

function hasSafeApplication(job) {
  if (safeHttpsUrl(job.apply_url || job.application_url || job.apply_link)) return true;
  const method = text(job.apply_method);
  if (!method || /@|(?:javascript|mailto):|(?:token|secret|password|manage|admin|internal|credential)/i.test(method)) return false;
  const urls = [...method.matchAll(/https?:\/\/[^\s<>"']+/gi)].map((match) => match[0]);
  if (/https?:\/\//i.test(method) && (!urls.length || urls.some((url) => !safeHttpsUrl(url)))) return false;
  return true;
}

// Sample listings demonstrate the layout and must never reach search engines as job postings.
export function isSampleJob(job) {
  if (job.is_sample === true || job.sample === true) return true;
  return /サンプル|\bsample\b/i.test(`${text(job.company_name)} ${text(job.position_title)}`);
}

export function isIndexableJob(job, now = new Date()) {
  if (isSampleJob(job)) return false;
  if (text(job.status) !== "active" || isExpired(job, now)) return false;
  if (text(job.expires_at) && validDate(job.expires_at) === null) return false;
  const published = validDate(job.published_at);
  if (published === null || published > now.getTime() + 86_400_000) return false;
  return [job.id || job.job_id, job.company_name, job.position_title, job.description || job.job_details, job.location || job.city || job.region]
    .every((value) => Boolean(text(value)));
}

function employmentType(value) {
  const source = text(value);
  const normalized = source.normalize("NFKC").toLowerCase();
  const map = [
    [/正社員|full.?time/, "FULL_TIME"], [/パート|part.?time/, "PART_TIME"],
    [/契約|contract/, "CONTRACTOR"], [/派遣|temporary/, "TEMPORARY"],
    [/インターン|intern/, "INTERN"], [/ボランティア|volunteer/, "VOLUNTEER"],
    [/日雇い|per.?diem/, "PER_DIEM"], [/その他|other/, "OTHER"]
  ];
  return map.find(([pattern]) => pattern.test(normalized))?.[1] || "";
}

export function buildJobPosting(job, canonical, now = new Date()) {
  if (!isIndexableJob(job, now) || !hasSafeApplication(job)) return null;
  const location = text(job.location || job.city || job.region);
  const posting = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: text(job.position_title),
    description: text(job.description || job.job_details),
    datePosted: new Date(validDate(job.published_at)).toISOString().slice(0, 10),
    url: canonical,
    hiringOrganization: {
      "@type": "Organization",
      name: text(job.company_name)
    },
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: text(job.city || location),
        addressRegion: text(job.region),
        addressCountry: "DE"
      }
    }
  };
  const companyUrl = safeHttpsUrl(job.company_url);
  if (companyUrl) posting.hiringOrganization.sameAs = companyUrl;
  const type = employmentType(job.employment_type);
  if (type) posting.employmentType = type;
  if (text(job.expires_at) && validDate(job.expires_at) !== null) {
    posting.validThrough = new Date(validDate(job.expires_at)).toISOString();
  }
  const minimum = Number(job.salary_min_eur);
  const maximum = Number(job.salary_max_eur);
  const unit = text(job.salary_unit).toUpperCase();
  if ((Number.isFinite(minimum) && minimum > 0 || Number.isFinite(maximum) && maximum > 0)
      && ["HOUR", "DAY", "WEEK", "MONTH", "YEAR"].includes(unit)) {
    const value = {};
    if (Number.isFinite(minimum) && minimum > 0) value.minValue = minimum;
    if (Number.isFinite(maximum) && maximum > 0) value.maxValue = maximum;
    value.unitText = unit;
    posting.baseSalary = {
      "@type": "MonetaryAmount",
      currency: /^[A-Z]{3}$/.test(text(job.salary_currency).toUpperCase()) ? text(job.salary_currency).toUpperCase() : "EUR",
      value: { "@type": "QuantitativeValue", ...value }
    };
  }
  return posting;
}

function jsonForHtml(value) {
  return JSON.stringify(value).replace(/[<>&]/g, (character) => ({ "<": "\\u003c", ">": "\\u003e", "&": "\\u0026" })[character]);
}

function extractLayout(html, name) {
  const pattern = new RegExp(`<!-- LAYOUT:${name}:start -->[\\s\\S]*?<!-- LAYOUT:${name}:end -->`);
  const match = html.match(pattern);
  if (!match) throw new Error(`Unable to extract ${name} from copied Pages source.`);
  return match[0];
}

function metaHead({ title, description, canonical, robots, image, type = "article", jsonLd = null, englishTitle, englishDescription }) {
  const safeTitle = escapeHtml(title);
  const safeDescription = escapeHtml(description);
  const safeCanonical = escapeHtml(canonical);
  const original = (english) => english ? `data-jconnect-original data-english-meta="${escapeHtml(english)}"` : "data-jconnect-original";
  const titleCopy = original(englishTitle);
  const descriptionCopy = original(englishDescription);
  return `<title ${titleCopy}>${safeTitle}</title>
  <meta name="description" ${descriptionCopy} content="${safeDescription}">
  <meta name="robots" content="${escapeHtml(robots)}">
  <link rel="canonical" href="${safeCanonical}">
  <link rel="alternate" hreflang="ja" href="${safeCanonical}">
  <link rel="alternate" hreflang="x-default" href="${safeCanonical}">
  <meta property="og:title" ${titleCopy} content="${safeTitle}">
  <meta property="og:description" ${descriptionCopy} content="${safeDescription}">
  <meta property="og:url" content="${safeCanonical}">
  <meta property="og:image" content="${escapeHtml(image || DEFAULT_IMAGE)}">
  <meta property="og:type" content="${escapeHtml(type)}">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:locale" content="ja_JP">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" ${titleCopy} content="${safeTitle}">
  <meta name="twitter:description" ${descriptionCopy} content="${safeDescription}">
  <meta name="twitter:image" content="${escapeHtml(image || DEFAULT_IMAGE)}">${jsonLd ? `
  <script type="application/ld+json">${jsonForHtml(jsonLd)}</script>` : ""}`;
}

function documentShell({ head, header, footer, kind, body, route, postType }) {
  const pillar = kind === 'community' ? 'community' : 'jobs';
  const navigation = renderNavigation(route, pillar, postType);
  header = header.replace(/<div class="header-navigation">[\s\S]*?<div class="header-secondary">[\s\S]*?<\/div>/, () => navigation);
  return `<!doctype html>
<html lang="ja" ${GENERATED_MARKER}="${escapeHtml(kind)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script data-jconnect-theme-init>(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  ${head}
  <link rel="icon" href="/favicon.ico">
  <link rel="stylesheet" href="/assets/css/site.css">
  <link rel="stylesheet" href="/assets/css/ja-header-footer.css">
  <link rel="stylesheet" href="/assets/css/jconnect-ui.css">
  <link rel="stylesheet" href="/assets/css/cookie-consent.css">
  <link rel="stylesheet" href="/assets/css/public-detail-pages.css">
  ${kind === "community" ? '<link rel="stylesheet" href="/assets/css/community-messaging.css?v=20261115">' : ""}
  <script src="/assets/js/site-identity.js"></script>
</head>
<body>
${header}
${body}
${footer}
<script src="/assets/js/common.js"></script>
<script src="/assets/js/cookie-consent.js" defer></script>
<script src="/assets/js/public-detail-pages.js" defer></script>
${kind === "community" ? '<script src="/assets/js/data-sources.js"></script><script src="/assets/js/community-messaging.js" defer></script>' : ""}
<script src="/assets/js/jc-chat-widget.js?v=20261202b" defer></script>
</body>
</html>
`;
}

function facts(items) {
  const visible = items.filter(([, value]) => text(value));
  if (!visible.length) return "";
  return `<ul class="public-detail-facts">${visible.map(([label, value, qualifiers = []]) => {
    const qualifierMarkup = qualifiers.map((qualifier) => `<span>${escapeHtml(qualifier)}</span>`).join("");
    return `<li><strong>${escapeHtml(label)}:</strong> <span data-jconnect-original>${escapeHtml(value)}</span>${qualifierMarkup}</li>`;
  }).join("")}</ul>`;
}

function relatedCommunity(post, all) {
  return all.filter((candidate) => candidate.id !== post.id)
    .sort((left, right) => {
      const category = Number(text(right.category1) === text(post.category1)) - Number(text(left.category1) === text(post.category1));
      return category || (validDate(right.published_at) || 0) - (validDate(left.published_at) || 0);
    }).slice(0, 3);
}

function communityPage(post, all, layout, now) {
  const route = assertPublicDetailUrl("community", post.detail_url, post.id || post.post_id);
  const canonical = `${ORIGIN}${route}`;
  const title = `${text(post.title) || "交流・掲示板の投稿"} | ${SITE_NAME}`;
  const description = compact(post.summary || post.body || post.title) || `${SITE_NAME}の交流・掲示板の公開投稿です。`;
  const images = [...new Set([...(Array.isArray(post.image_urls) ? post.image_urls : []), post.image_url].map(safeImageUrl).filter(Boolean))];
  const category = text(post.category1) || "交流・掲示板";
  const subcategory = text(post.category2);
  const categoryLabel = subcategory && subcategory !== "その他" && subcategory !== category
    ? `${category} / ${subcategory}` : category;
  const related = relatedCommunity(post, all);
  const contactHref = `/germany/ja/community/contact/?post_id=${encodeURIComponent(post.id)}`;
  const reportHref = `/germany/ja/community/report/?post_id=${encodeURIComponent(post.id)}`;
  const canContact = text(post.status) === "active" && !isExpired(post, now);
  const replies = Array.isArray(post.public_replies) ? post.public_replies.filter(reply => reply && !reply.deleted) : [];
  const replySection = `<section class="public-detail-section cm-thread" data-community-replies="${escapeHtml(post.id)}" data-post-title="${escapeHtml(post.title)}" data-post-status="${canContact ? 'active' : 'closed'}"><h2>公開返信</h2><p>公開返信はすぐに掲載されます。メールアドレスは公開されません。</p><div data-reply-items>${replies.length ? replies.map((reply, index) => `<article class="cm-reply" id="reply-${escapeHtml(reply.id)}" data-reply-id="${escapeHtml(reply.id)}" data-reply-number="${Number(reply.number) || index + 1}" data-reply-to="${escapeHtml(reply.reply_to || '')}" data-reply-to-number="${Number(reply.reply_to_number) || 0}" data-post-author="${reply.is_post_author === true}"><h3>#${Number(reply.number) || index + 1} <span data-reply-nickname data-jconnect-original>${escapeHtml(reply.nickname)}</span></h3><p class="cm-body" data-reply-body data-jconnect-original>${escapeHtml(reply.body)}</p><time datetime="${escapeHtml(reply.published_at)}">${escapeHtml(displayDate(reply.published_at))}</time></article>`).join('') : '<p>公開返信はまだありません。</p>'}</div><noscript><p>ページ内の返信・送信にはJavaScriptを有効にしてください。</p></noscript></section>`;
  const imageAlt = text(post.image_alt) || text(post.title) || "投稿画像";
  const gallery = images.length ? `<section class="board-photos" aria-label="投稿画像"><span id="public-detail-photo-action" hidden>投稿画像を拡大</span><div class="public-detail-gallery">${images.map((image, index) => {
    const alt = `${imageAlt}${images.length > 1 ? ` ${index + 1}` : ""}`;
    const imageId = `public-detail-photo-${index}`;
    return `<button class="public-detail-gallery-item" type="button" data-lightbox-open data-lightbox-index="${index}" aria-labelledby="public-detail-photo-action ${imageId}"><img id="${imageId}" data-jconnect-original src="${escapeHtml(image)}" alt="${escapeHtml(alt)}" width="1200" height="900" loading="${index ? "lazy" : "eager"}" decoding="async">${index ? "" : '<span aria-hidden="true">投稿画像を拡大</span>'}</button>`;
  }).join("")}</div></section>
        <dialog class="public-detail-lightbox" data-public-lightbox aria-label="投稿画像の拡大表示">
          <button class="public-detail-lightbox-close" type="button" data-lightbox-close aria-label="拡大表示を閉じる">×</button>
          <button class="public-detail-lightbox-nav public-detail-lightbox-prev" type="button" data-lightbox-prev aria-label="前の画像">‹</button>
          <figure><img data-lightbox-image alt="" width="1200" height="900"><figcaption data-lightbox-caption aria-live="polite"></figcaption></figure>
          <button class="public-detail-lightbox-nav public-detail-lightbox-next" type="button" data-lightbox-next aria-label="次の画像">›</button>
        </dialog>` : "";
  const body = `<main class="public-detail-page" id="main-content">
  <div class="public-detail-shell">
    <nav class="public-detail-breadcrumbs" aria-label="パンくず"><a href="/germany/ja/">ホーム</a> / <a href="/germany/ja/community/">交流・掲示板</a> / 投稿詳細</nav>
    <article class="public-detail-card">
      <div class="public-detail-content">
        <div class="board-topline">
          <p class="public-detail-eyebrow" data-jconnect-original>${escapeHtml(categoryLabel)}</p>
          <div class="public-detail-actions">${publicBookmark(route)}</div>
        </div>
        <h1 data-jconnect-original>${escapeHtml(text(post.title) || "投稿タイトル未設定")}</h1>
        <ul class="public-detail-meta"><li>投稿日 ${escapeHtml(displayDate(post.published_at || post.created_at) || "日付未設定")}</li>${displayDate(post.updated_at) ? `<li>更新日 ${escapeHtml(displayDate(post.updated_at))}</li>` : ""}</ul>
        ${facts([["地域", [post.city, post.region].map(text).filter(Boolean).join(" / ")], ["価格・条件", post.price], ["予定日", communityPlannedDate(post.event_date || post.availability_date)]])}
        <section class="board-story">
          ${gallery}
          <h2>投稿内容</h2>
          <div class="public-detail-copy" data-jconnect-original>${escapeHtml(post.body || post.summary || "内容はありません。")}</div>
        </section>
        ${replySection}
        <div class="public-detail-section public-detail-actions"><a class="public-detail-button public-detail-button--secondary" href="${escapeHtml(reportHref)}">投稿を通報</a></div>
        <section class="public-detail-section"><h2>関連する投稿</h2><div class="public-detail-related">${related.length ? related.map((item) => `<a href="${escapeHtml(assertPublicDetailUrl("community", item.detail_url, item.id || item.post_id))}"><strong data-jconnect-original>${escapeHtml(item.title)}</strong><span data-jconnect-original>${escapeHtml([item.category1, item.city || item.region].map(text).filter(Boolean).join(" / "))}</span></a>`).join("") : "<p>関連する公開投稿はまだありません。</p>"}</div></section>
      </div>
    </article>
  </div>
</main>`;
  return documentShell({
    head: metaHead({ title, description, canonical, robots: "noindex, follow", image: images[0] || DEFAULT_IMAGE }),
    header: layout.header, footer: layout.footer, kind: "community", body, route, postType: text(post.category1)
  });
}

function salaryParts(job) {
  const unitLabels = { HOUR: "（時給）", DAY: "（日給）", WEEK: "（週給）", MONTH: "（月給）", YEAR: "（年収）" };
  const period = unitLabels[text(job.salary_unit).toUpperCase()];
  const unspecifiedPeriod = "（支給期間は各求人で確認）";
  const suppliedLabel = text(job.salary_label);
  if (suppliedLabel) {
    const hasPeriod = Boolean(period) || /(時給|日給|週給|月給|年収|hour|day|week|month|year|stunde|tag|woche|monat|jahr)/i.test(suppliedLabel);
    if (/\d/.test(suppliedLabel) && !hasPeriod && !/支給期間/.test(suppliedLabel)) {
      return [suppliedLabel, [unspecifiedPeriod]];
    }
    return [suppliedLabel];
  }
  const minimum = Number(job.salary_min_eur);
  const maximum = Number(job.salary_max_eur);
  if (!(minimum > 0) && !(maximum > 0)) return [""];
  const currency = /^[A-Z]{3}$/.test(text(job.salary_currency).toUpperCase()) ? text(job.salary_currency).toUpperCase() : "EUR";
  if (minimum > 0 && maximum > 0) {
    const amount = `${minimum.toLocaleString("en-US")}–${maximum.toLocaleString("en-US")} ${currency}`;
    return [amount, [period || unspecifiedPeriod]];
  }
  const amount = `${(minimum > 0 ? minimum : maximum).toLocaleString("en-US")} ${currency}`;
  return [amount, [minimum > 0 ? " 以上" : " 以下", period || unspecifiedPeriod]];
}

const jobDatePriority = [
  ["last_modified_at", "更新日"],
  ["updated_at", "更新日"],
  ["published_at", "掲載日"],
  ["posted_at", "掲載日"],
  ["created_at", "作成日"]
];

function preferredJobDate(job) {
  for (const [field, label] of jobDatePriority) {
    const value = displayDate(job[field]);
    if (value) return { field, label, value };
  }
  return null;
}

// Keep sitemap lastmod aligned with the date displayed on a Jobs detail page.
// The source data may use any of these fields, in this deliberately ordered priority.
export function jobSitemapLastmod(job) {
  return preferredJobDate(job)?.value || "";
}

function jobTrustNotice() {
  return `<aside class="public-detail-trust" aria-labelledby="job-safety-title">
    <h2 id="job-safety-title">応募前の安全確認</h2>
    <p>雇用主の実在性、契約形態、給与、勤務時間、ビザ支援、応募先を公式情報で確認してください。前払い手数料、送金、暗証情報、公的IDの不要な提出を求める求人には応じないでください。</p>
    <p>${SITE_NAME} は採用、雇用契約、給与、ビザ取得を保証しません。不審な求人や修正依頼は <a href="/germany/ja/contact/">お問い合わせ</a> からお知らせください。<a href="/germany/ja/terms/">利用規約</a>と<a href="/germany/ja/privacy/">プライバシー</a>も確認できます。</p>
  </aside>`;
}

function jobPage(job, layout, now) {
  const route = assertPublicDetailUrl("jobs", job.detail_url, job.id || job.job_id);
  const canonical = `${ORIGIN}${route}`;
  const indexable = isIndexableJob(job, now);
  const expired = isExpired(job, now);
  const jsonLd = buildJobPosting(job, canonical, now);
  const companyName = text(job.company_name);
  const positionTitle = text(job.position_title);
  const jobDescription = [job.description, job.job_details, job.summary].find((value) => text(value));
  const defaultPosition = "求人詳細";
  const defaultCompany = "公開求人";
  const defaultDescription = `${SITE_NAME}の公開求人情報です。`;
  const title = `${positionTitle || defaultPosition} | ${companyName || defaultCompany} | ${SITE_NAME}`;
  const description = compact(job.summary || job.description || job.job_details || job.position_title);
  const englishTitle = !positionTitle || !companyName
    ? `${positionTitle || publicRecordEnglish[defaultPosition]} | ${companyName || publicRecordEnglish[defaultCompany]} | ${SITE_NAME}`
    : undefined;
  const applicationUrl = safeHttpsUrl(job.apply_url || job.application_url || job.apply_link);
  const applicationMethod = text(job.apply_method);
  const companyUrl = safeHttpsUrl(job.company_url);
  const sourceUrl = safeHttpsUrl(job.source_url);
  const preferredDate = preferredJobDate(job);
  const image = safeImageUrl(job.company_logo_url || job.logo_url || job.image_url) || DEFAULT_IMAGE;
  const body = `<main class="public-detail-page" id="main-content">
  <div class="public-detail-shell">
    <nav class="public-detail-breadcrumbs" aria-label="パンくず"><a href="/germany/ja/">ホーム</a> / <a href="/germany/ja/jobs/">仕事・求人</a> / 求人詳細</nav>
    <article class="public-detail-card">
      <div class="public-detail-content">
        <p class="public-detail-eyebrow"${companyName ? " data-jconnect-original" : ""}>${escapeHtml(companyName || defaultCompany)}</p>
        <h1${positionTitle ? " data-jconnect-original" : ""}>${escapeHtml(positionTitle || "求人タイトル未設定")}</h1>
        <ul class="public-detail-meta"><li>${escapeHtml(preferredDate?.label || "掲載日")} ${escapeHtml(preferredDate?.value || "日付未設定")}</li></ul>
        <div class="public-detail-actions">${publicBookmark(route)}</div>
        ${text(job.summary) ? `<p class="public-detail-lead" data-jconnect-original>${escapeHtml(job.summary)}</p>` : ""}
        ${facts([["勤務地", job.location || job.city || job.region], ["雇用形態", job.employment_type], ["勤務形態", job.work_style], ["給与", ...salaryParts(job)], ["言語", job.language], ["ビザ支援", job.visa_support]])}
        <section class="public-detail-section"><h2>仕事内容</h2><div class="public-detail-copy"${jobDescription ? " data-jconnect-original" : ""}>${escapeHtml(jobDescription || "仕事内容は未掲載です。")}</div></section>
        ${text(job.requirements) ? `<section class="public-detail-section"><h2>応募条件</h2><div class="public-detail-copy" data-jconnect-original>${escapeHtml(job.requirements)}</div></section>` : ""}
        ${text(job.benefits) ? `<section class="public-detail-section"><h2>待遇・福利厚生</h2><div class="public-detail-copy" data-jconnect-original>${escapeHtml(job.benefits)}</div></section>` : ""}
        ${expired ? "" : applicationUrl ? `<section class="public-detail-section"><h2>応募方法</h2><div class="public-detail-actions"><a class="public-detail-button" href="${escapeHtml(applicationUrl)}" rel="noopener noreferrer">応募先を開く</a></div></section>` : applicationMethod && hasSafeApplication(job) ? `<section class="public-detail-section"><h2>応募方法</h2><div class="public-detail-copy" data-jconnect-original>${escapeHtml(applicationMethod)}</div></section>` : `<section class="public-detail-section"><h2>応募方法</h2><p>この求人には公開できる応募先が設定されていません。応募先を確認できるまで、履歴書や個人情報を送信しないでください。</p></section>`}
        ${(companyUrl || sourceUrl) ? `<section class="public-detail-section"><h2>会社・掲載元</h2><div class="public-detail-actions">${companyUrl ? `<a class="public-detail-button public-detail-button--secondary" href="${escapeHtml(companyUrl)}" rel="noopener noreferrer">会社公式サイト</a>` : ""}${sourceUrl && sourceUrl !== companyUrl ? `<a class="public-detail-button public-detail-button--secondary" href="${escapeHtml(sourceUrl)}" rel="noopener noreferrer">掲載元を確認</a>` : ""}</div></section>` : ""}
        ${jobTrustNotice()}
        <section class="public-detail-section"><div class="public-detail-actions"><a class="public-detail-button public-detail-button--secondary" href="/germany/ja/jobs/">求人一覧へ戻る</a><a class="public-detail-button public-detail-button--secondary" href="/germany/ja/contact/?subject=${encodeURIComponent(`求人 ${job.id} の通報`)}">求人を通報</a></div></section>
      </div>
    </article>
  </div>
</main>`;
  return {
    html: documentShell({
      head: metaHead({
        title, description: description || defaultDescription, canonical,
        robots: indexable ? "index, follow" : "noindex, follow", image, type: "website", jsonLd,
        englishTitle, englishDescription: description ? undefined : publicRecordEnglish[defaultDescription]
      }),
      header: layout.header, footer: layout.footer, kind: "jobs", body, route
    }),
    indexable,
    canonical
  };
}

async function readPayload(siteDir, relative) {
  const file = path.join(siteDir, ...relative.split("/"));
  let payload;
  try {
    payload = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    throw new Error(`${relative} is missing or invalid JSON: ${error.message}`);
  }
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.items)) throw new Error(`${relative} must contain an items array.`);
  if (!Number.isInteger(payload.count) || payload.count !== payload.items.length) throw new Error(`${relative} count does not match items.`);
  if (payload.validation && payload.validation.generated_count !== payload.count) throw new Error(`${relative} generated count does not match validation report.`);
  assertNoPrivateFields(payload, relative);
  return payload;
}

function assertActiveItems(items, label, now, { rejectExpired = false } = {}) {
  for (const [index, item] of items.entries()) {
    if (text(item.status) !== "active") throw new Error(`${label}[${index}] is not exactly status=active.`);
    if (rejectExpired && isExpired(item, now)) throw new Error(`${label}[${index}] is expired but remains in public JSON.`);
  }
}

async function clearGeneratedPages(siteDir) {
  const communityRoot = path.resolve(siteDir, "germany", "ja", "community", "posts");
  const expectedRoot = path.resolve(siteDir, "germany", "ja", "community");
  if (!communityRoot.startsWith(`${expectedRoot}${path.sep}`)) throw new Error("Community generated root escaped the Pages artifact.");
  await rm(communityRoot, { recursive: true, force: true });

  const jobsRoot = path.resolve(siteDir, "germany", "ja", "jobs");
  for (const entry of await readdir(jobsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || ["detail", "posting"].includes(entry.name)) continue;
    const indexFile = path.join(jobsRoot, entry.name, "index.html");
    try {
      const html = await readFile(indexFile, "utf8");
      if (html.includes(`${GENERATED_MARKER}="jobs"`)) await rm(path.join(jobsRoot, entry.name), { recursive: true, force: true });
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }
}

async function writeGenerated(siteDir, relative, html, outputPaths) {
  if (outputPaths.has(relative)) throw new Error(`Duplicate generated detail path: ${relative}`);
  outputPaths.add(relative);
  const file = path.resolve(siteDir, ...relative.split("/"));
  const root = path.resolve(siteDir);
  if (!file.startsWith(`${root}${path.sep}`)) throw new Error(`Generated detail path escapes _site: ${relative}`);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html, "utf8");
}

async function updateSearchIndex(siteDir, community, jobs) {
  const file = path.join(siteDir, "assets", "data", "search-index.json");
  const source = await readFile(file, "utf8");
  let entries;
  try { entries = JSON.parse(source); } catch (error) { throw new Error(`Copied search index is invalid: ${error.message}`); }
  if (!Array.isArray(entries)) throw new Error("Copied search index has an unsupported format.");
  entries = entries.filter((entry) => {
    const url = text(entry.url);
    if (url.startsWith("/germany/ja/community/posts/")) return false;
    if (/^\/germany\/ja\/jobs\/[^/]+\/$/.test(url) && !staticJobsPublicPaths.has(url)) return false;
    return true;
  });
  for (const post of community) {
    entries.push({ title: text(post.title), description: compact(post.summary || post.body, 240), url: post.detail_url, category: "交流・掲示板", tags: [post.category1, post.category2, post.city, post.region].map(text).filter(Boolean) });
  }
  for (const job of jobs) {
    entries.push({ title: text(job.position_title), description: compact(job.summary || job.description || job.job_details, 240), url: job.detail_url, category: "仕事・求人", tags: [job.company_name, job.location || job.city || job.region, job.employment_type].map(text).filter(Boolean) });
  }
  const lines = entries.map((entry) => JSON.stringify(entry).replace(/</g, "\\u003c"));
  await writeFile(file, `[\n${lines.join(",\n")}\n]\n`, "utf8");
}

function sitemapOutputPath(siteDir, url) {
  const parsed = new URL(url);
  if (parsed.origin !== ORIGIN || parsed.search || parsed.hash) throw new Error(`Unsafe sitemap URL: ${url}`);
  const relative = parsed.pathname === "/" ? "index.html" : parsed.pathname.endsWith("/") ? `${parsed.pathname.slice(1)}index.html` : parsed.pathname.slice(1);
  const segments = relative.split("/").map((segment) => decodeURIComponent(segment));
  if (segments.some((segment) => segment === ".." || /[\\/]/.test(segment))) throw new Error(`Unsafe sitemap output path: ${url}`);
  const output = path.resolve(siteDir, ...segments);
  if (!output.startsWith(`${path.resolve(siteDir)}${path.sep}`)) throw new Error(`Sitemap URL escapes _site: ${url}`);
  return output;
}

function parseSitemapEntries(xml) {
  return [...xml.matchAll(/<url>\s*([\s\S]*?)<\/url>/g)].map((match) => {
    const block = match[1];
    const loc = block.match(/<loc>([\s\S]*?)<\/loc>/)?.[1]?.trim() || "";
    if (!loc) throw new Error("Sitemap entry is missing loc.");
    return { loc, lastmod: block.match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1]?.trim() || "" };
  });
}

function renderSitemap(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((entry) => `  <url>\n    <loc>${escapeHtml(entry.loc)}</loc>${entry.lastmod ? `\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>` : ""}\n  </url>`).join("\n")}\n</urlset>\n`;
}

// The source sitemap owns static registry and article pages. This artifact-only
// pass removes mutable detail routes from a prior build, then adds the current
// indexable Jobs details. Keep a future static Jobs child route explicit here.
const staticJobsPublicPaths = new Set([
  "/germany/ja/jobs/",
  "/germany/ja/jobs/posting/",
  "/germany/ja/jobs/guide/",
  "/germany/ja/jobs/for-employers/"
]);

function isGeneratedDetailSitemapEntry(url) {
  const pathname = new URL(url).pathname;
  if (/^\/germany\/ja\/community\/posts\/[^/]+\/$/.test(pathname)) return true;
  return /^\/germany\/ja\/jobs\/[^/]+\/$/.test(pathname) && !staticJobsPublicPaths.has(pathname);
}

function mergeSitemapEntries(staticEntries, indexableJobEntries) {
  const merged = new Map();
  const add = (entry, owner) => {
    if (merged.has(entry.loc)) {
      throw new Error(`Sitemap URL is duplicated by ${owner}: ${entry.loc}`);
    }
    merged.set(entry.loc, entry);
  };
  for (const entry of staticEntries) add(entry, "the source sitemap");
  for (const entry of [...indexableJobEntries].sort((left, right) => left.loc < right.loc ? -1 : left.loc > right.loc ? 1 : 0)) {
    add(entry, "generated Jobs details");
  }
  return [...merged.values()];
}

async function updateSitemap(siteDir, indexableJobEntries) {
  const file = path.join(siteDir, "sitemap.xml");
  const source = await readFile(file, "utf8");
  const staticEntries = parseSitemapEntries(source).filter((entry) => !isGeneratedDetailSitemapEntry(entry.loc));
  const entries = mergeSitemapEntries(staticEntries, indexableJobEntries);
  for (const entry of entries) {
    const html = await readFile(sitemapOutputPath(siteDir, entry.loc), "utf8");
    if (/<meta\s+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html)
        || /<meta\s+content=["'][^"']*noindex[^"']*["'][^>]+name=["']robots["']/i.test(html)) {
      throw new Error(`Sitemap URL is noindex: ${entry.loc}`);
    }
  }
  await writeFile(file, renderSitemap(entries), "utf8");
}

export async function generatePublicDetails({ siteDir = path.join(rootDir, "_site"), now = new Date() } = {}) {
  const resolvedSite = path.resolve(siteDir);
  const communityPayload = await readPayload(resolvedSite, "assets/data/community/posts.json");
  const jobsPayload = await readPayload(resolvedSite, "assets/data/jobs/jobs.json");
  assertActiveItems(communityPayload.items, "community", now, { rejectExpired: true });
  assertActiveItems(jobsPayload.items, "jobs", now, { rejectExpired: true });
  await clearGeneratedPages(resolvedSite);

  const communitySource = await readFile(path.join(resolvedSite, "germany", "ja", "community", "index.html"), "utf8");
  const jobsSource = await readFile(path.join(resolvedSite, "germany", "ja", "jobs", "index.html"), "utf8");
  const layouts = {
    community: { header: extractLayout(communitySource, "ja-header"), footer: extractLayout(communitySource, "ja-footer") },
    jobs: { header: extractLayout(jobsSource, "ja-header"), footer: extractLayout(jobsSource, "ja-footer") }
  };
  const outputPaths = new Set();
  for (const post of communityPayload.items) {
    const relative = publicDetailOutputPath("community", post.detail_url, post.id || post.post_id);
    await writeGenerated(resolvedSite, relative, communityPage(post, communityPayload.items, layouts.community, now), outputPaths);
  }
  const indexableJobEntries = [];
  for (const job of jobsPayload.items) {
    const relative = publicDetailOutputPath("jobs", job.detail_url, job.id || job.job_id);
    const rendered = jobPage(job, layouts.jobs, now);
    await writeGenerated(resolvedSite, relative, rendered.html, outputPaths);
    if (rendered.indexable) {
      const lastmod = jobSitemapLastmod(job);
      if (!lastmod) throw new Error(`Indexable Job has no valid sitemap lastmod: ${rendered.canonical}`);
      indexableJobEntries.push({ loc: rendered.canonical, lastmod });
    }
  }
  if (outputPaths.size !== communityPayload.count + jobsPayload.count) throw new Error("Generated detail count does not match public JSON counts.");
  await updateSearchIndex(resolvedSite, communityPayload.items, jobsPayload.items);
  await updateSitemap(resolvedSite, indexableJobEntries);
  return { community: communityPayload.count, jobs: jobsPayload.count, indexableJobs: indexableJobEntries.length, outputPaths: [...outputPaths] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteArg = process.argv.indexOf("--site-dir");
  const siteDir = siteArg >= 0 && process.argv[siteArg + 1] ? path.resolve(process.argv[siteArg + 1]) : path.join(rootDir, "_site");
  generatePublicDetails({ siteDir }).then((result) => {
    console.log(`Generated ${result.community} Community and ${result.jobs} Jobs detail pages; ${result.indexableJobs} Jobs are indexable.`);
  }).catch((error) => {
    console.error(error.stack || error.message);
    process.exitCode = 1;
  });
}
