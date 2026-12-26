import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const brand = "J-Connect Germany";
const icon = "/assets/images/brand/";

export const pwaTranslations = Object.freeze({
  "J-Connectをスマホに": "Take J-Connect with you",
  "ホーム画面からすぐにドイツ生活の情報へ。": "Open J-Connect from your home screen.",
  "アプリをインストール": "Install app",
  "インストール方法": "How to install",
  "Chromeの右上の ⋮ メニューから「ホーム画面に追加」または「アプリをインストール」を選び、確定してください。": "In Chrome, open the ⋮ menu, choose Add to home screen or Install app, and confirm.",
  "Safariの共有メニューで「ホーム画面に追加」を選択します。「Webアプリとして開く」があれば有効にして「追加」を押してください。": "In Safari, open Share, choose Add to Home Screen, enable Open as Web App if offered, and tap Add.",
  "ホーム画面からJ-Connectを開けます。": "J-Connect is ready to open from your home screen.",
  "アプリのダウンロード": "Download J-Connect",
  "スマホアプリ版をダウンロード": "Download mobile app",
  "デスクトップ版をダウンロード": "Download desktop app",
  "Chromeのアドレスバーのインストールアイコン、またはメニューの「このページをアプリとしてインストール」を選びます。Edgeではアプリのメニューから、MacのSafariでは「ファイル」→「Dockに追加」から追加できます。": "In Chrome, use the install icon in the address bar or the Install page as app menu. In Edge, use the Apps menu; in Safari on Mac, choose File → Add to Dock.",
  "J-Connectのインストール": "Install J-Connect",
  "スマホ版をインストール": "Install mobile app",
  "PC版をインストール": "Install desktop app",
  "ブラウザのメニュー → アプリをインストール、またはホーム画面に追加。見つからない場合はChromeで開いてください。": "Open the browser menu → Install app or Add to Home Screen. If unavailable, open this page in Chrome.",
  "Safariで開き、共有 → ホーム画面に追加 → Webアプリとして開く（表示される場合） → 追加。": "Open this page in Safari, then Share → Add to Home Screen → Open as Web App (if shown) → Add.",
  "Chromeで開き、アドレスバーのインストールアイコン、またはメニューからアプリをインストールしてください。Edgeでもアプリのメニューから追加できます。": "Open this page in Chrome and use the install icon in the address bar or the install option in the menu. In Edge, use the Apps menu.",
  "Safariの共有メニュー（またはファイル） → Dockに追加 → 追加。見つからない場合はChromeで開いてください。": "In Safari, choose Share (or File) → Add to Dock → Add. If unavailable, open this page in Chrome.",
  "スマホ・タブレットでこのページを開き、スマホ版のインストールボタンを押してください。": "Open this page on your phone or tablet and select Install mobile app.",
  "パソコンでこのページを開き、PC版のインストールボタンを押してください。": "Open this page on your computer and select Install desktop app.",
  "インストール完了": "App installed"
});

function installPanel(locale) {
  const label = japanese => locale === "ja" ? japanese : pwaTranslations[japanese];
  const title = label("J-Connectをスマホに");
  const description = label("ホーム画面からすぐにドイツ生活の情報へ。");
  const button = label("アプリをインストール");
  const instructions = label("インストール方法");
  const android = label("Chromeの右上の ⋮ メニューから「ホーム画面に追加」または「アプリをインストール」を選び、確定してください。");
  const ios = label("Safariの共有メニューで「ホーム画面に追加」を選択します。「Webアプリとして開く」があれば有効にして「追加」を押してください。");
  const done = label("ホーム画面からJ-Connectを開けます。");
  return `<section class="jc-pwa-install" aria-label="${title}">
  <img src="${icon}pwa-icon-192.png" width="44" height="44" alt="">
  <div><strong>${title}</strong><span>${description}</span></div>
  <div class="jc-pwa-actions">
    <button type="button" data-pwa-install hidden>${button}</button>
    <details><summary>${instructions}</summary><p><strong>Android</strong> ${android}</p><p><strong>iPhone</strong> ${ios}</p></details>
  </div>
  <p data-pwa-installed role="status" hidden>${done}</p>
</section>`;
}


function homeInstallPanel(locale) {
  const label = japanese => locale === "ja" ? japanese : pwaTranslations[japanese];
  const android = label("ブラウザのメニュー → アプリをインストール、またはホーム画面に追加。見つからない場合はChromeで開いてください。");
  const ios = label("Safariで開き、共有 → ホーム画面に追加 → Webアプリとして開く（表示される場合） → 追加。");
  const desktop = label("Chromeで開き、アドレスバーのインストールアイコン、またはメニューからアプリをインストールしてください。Edgeでもアプリのメニューから追加できます。");
  const mac = label("Safariの共有メニュー（またはファイル） → Dockに追加 → 追加。見つからない場合はChromeで開いてください。");
  return `<div class="jc-pwa-home" role="region" aria-label="${label("J-Connectのインストール")}">
    <details data-pwa-device="mobile">
      <summary>${label("スマホ版をインストール")}</summary>
      <div class="jc-pwa-guide">
        <p data-guide="android mobile">${android}</p>
        <p data-guide="ios"><strong>iPhone / iPad</strong> ${ios}</p>
        <p data-guide="desktop mac" data-other>${label("スマホ・タブレットでこのページを開き、スマホ版のインストールボタンを押してください。")}</p>
      </div>
    </details>
    <details data-pwa-device="desktop">
      <summary>${label("PC版をインストール")}</summary>
      <div class="jc-pwa-guide">
        <p data-guide="desktop">${desktop}</p>
        <p data-guide="mac"><strong>Mac</strong> ${mac}</p>
        <p data-guide="android ios mobile" data-other>${label("パソコンでこのページを開き、PC版のインストールボタンを押してください。")}</p>
      </div>
    </details>
    <span data-pwa-installed role="status" hidden>${label("インストール完了")}</span>
  </div>`;
}

function compactHomeHeader(markup, locale) {
  // Retain a meaningful, accessible page heading without occupying the hero area.
  const copy = /<div class="home-intro-copy">[\s\S]*?<\/div>/;
  if (!copy.test(markup)) throw new Error("Missing home intro copy: " + locale);
  return markup.replace(copy, '<h1 class="jc-pwa-home-heading">J-Connect Germany</h1>\n    ' + homeInstallPanel(locale));
}

// Add install metadata after the bilingual editions have been rendered. This
// keeps generated article files and the translation inventories unchanged.
export async function publishPwa(siteDir) {
  for (const locale of ["ja", "en"]) {
    const base = `/germany/${locale}/`;
    const japanese = locale === "ja";
    const manifest = {
      id: "/germany/",
      name: brand,
      short_name: "J-Connect",
      lang: locale,
      description: japanese ? "ドイツの暮らし・ニュース・旅行・AIツール" : "Life in Germany, news, travel and AI tools",
      start_url: base,
      scope: "/germany/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#092c91",
      icons: [
        { src: icon + "pwa-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: icon + "favicon.png", sizes: "512x512", type: "image/png", purpose: "any" }
      ],
      shortcuts: [
        { name: japanese ? "ニュース" : "News", url: base + "news/" },
        { name: japanese ? "AIツール" : "AI tools", url: base + "tools/" },
        { name: japanese ? "観光・週末旅行" : "Travel", url: base + "living/travel/" },
        { name: "My J-Connect", url: base + "my/" }
      ]
    };
    await writeFile(path.join(siteDir, "germany", locale, "app.webmanifest"), JSON.stringify(manifest, null, 2) + "\n");
    for (const entry of ["index.html", "my/index.html"]) {
      const file = path.join(siteDir, "germany", locale, entry);
      const html = await readFile(file, "utf8");
      const metadata = [
        `<link rel="manifest" href="${base}app.webmanifest">`,
        `<link rel="apple-touch-icon" href="${icon}favicon.png">`,
        `<link rel="stylesheet" href="/assets/css/jc-pwa.css${entry === "index.html" ? "?v=20261226-device-install" : ""}">`,
        `<script src="/assets/js/${entry === "index.html" ? "jc-pwa-home.js?v=20261226-device-install" : "jc-pwa.js"}" defer></script>`
      ].join("\n  ");
      if (!html.includes("</head>")) throw new Error("Missing PWA entry point head: " + file);
      const header = /<header class="(?:home-intro|jcr-my-header)[^"]*">[\s\S]*?<\/header>/;
      if (!header.test(html)) throw new Error("Missing PWA entry point header: " + file);
      const page = html.replace("</head>", "  " + metadata + "\n</head>")
        .replace(header, markup => entry === "index.html"
          ? compactHomeHeader(markup, locale)
          : markup + "\n" + installPanel(locale));
      await writeFile(file, page);
    }
  }
}
