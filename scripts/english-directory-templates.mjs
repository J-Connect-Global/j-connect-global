// Only static parts of directory UI templates pass through this function.
// Interpolated values, filter keys and user input are left to the original script.
const labels = new Map(Object.entries({
  '件を表示中 / 全': ' of ', ' 件 / 全 ': ' of ', ' 件を表示します。': ' listings with coordinates.',
  '地図には位置情報を確認できる ': 'Map shows ', ' 件': ' listings', '件': ' listings',
  '（': '(', '）': ')', '評価': 'Rating', '、レビュー': ', reviews:',
  'キーワード': 'Keyword', '地域': 'Area', 'カテゴリ': 'Category', '詳細カテゴリ': 'Subcategory',
  'レビュー数': 'Reviews', '価格': 'Price', '再読み込み': 'Try again', '条件をリセット': 'Reset filters',
  '探し方案内': 'Search tips', '掲載・修正を相談': 'Request a listing or correction',
  '住所の目印': 'Address', '説明': 'Description', '詳細を見る': 'View details', '公式サイト': 'Official website',
  '地図を見る': 'View map', '詳細コメント': 'Additional details', '価格帯': 'Price range',
  '検索': 'Search', '言語対応': 'Languages', '所在地': 'Address', '地図': 'Map', '公式': 'Website',
  'の公開データ': ' listings', '・': ' · '
}));
const pattern = new RegExp([...labels.keys()].sort((a, b) => b.length - a.length).join('|'), 'gu');

export function directoryTemplate(raw, parent) {
  if (raw === '件' && parent.expressions.some(node => node.type === 'CallExpression' &&
    node.callee.object?.name === 'reviewsNumber')) return ' reviews';
  return raw.replace(pattern, match => labels.get(match));
}
