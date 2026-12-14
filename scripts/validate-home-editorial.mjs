// These checks run against both the committed page and the deployed HTML.
export function homeEditorialProblems(html, label) {
  const issues = [];
  if (/class="home-credits"|CONTENT:home-credits:/.test(html)) {
    issues.push(label + ' must not contain the obsolete Home image credit list.');
  }
  const panels = [
    ['home-seasonal', 'home-banner', 1], ['home-news', 'home-news-item', 3],
    ['home-featured', 'home-card', 3], ['home-living', 'home-card', 3],
    ['home-travel', 'home-banner', 1], ['home-learn-german', 'home-card', 3]
  ];
  for (const [marker, cardClass, count] of panels) {
    const pattern = new RegExp('<!-- CONTENT:' + marker + ':start -->([\\s\\S]*?)<!-- CONTENT:' + marker + ':end -->');
    const panel = html.match(pattern)?.[1] || '';
    const cards = [...panel.matchAll(new RegExp('<a class="' + cardClass + '" href="(/germany/ja/[^"]+)"', 'g'))];
    if (cards.length !== count || new Set(cards.map(link => link[1])).size !== count) {
      issues.push(label + ' must contain ' + count + ' distinct editorial links in ' + marker);
    }
    if (!panel.includes('<img ') || /準備中|coming soon|読み込み中/i.test(panel)) {
      issues.push(label + ' ' + marker + ' must include published illustrated content.');
    }
  }
  if (!/<a class="home-primary" href="\/germany\/ja\/living\/">生活・手続きの記事一覧へ<\/a>/.test(html)) {
    issues.push(label + ' missing primary living article list action.');
  }
  return issues;
}
