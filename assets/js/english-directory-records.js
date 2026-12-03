// Render English fields from the same public snapshot used by the Japanese directory.
// The original record, its ID and all operational flags stay intact.
(() => {
  const categories = new Map(Object.entries({
    '🌸和食': '🌸 Japanese cuisine', '🍣寿司': '🍣 Sushi', '🍜ラーメン': '🍜 Ramen',
    '日本・アジア系食品': 'Japanese and Asian groceries', '日・中・韓': 'Japanese, Chinese and Korean',
    '食品・スーパー': 'Groceries and supermarkets', '食品': 'Groceries', 'その他アジア': 'Other Asian groceries',
    '書籍・雑貨': 'Books and general goods', '書籍': 'Books', '雑貨': 'General goods',
    '美容': 'Beauty', 'その他・未分類': 'Other', '薬局': 'Pharmacies', '服': 'Clothing'
  }));
  window.JConnectEnglishDirectoryRecord = item => {
    const record = { ...item };
    for (const key of ['category', 'category1', 'detail_category', 'category2']) {
      if (categories.has(record[key])) record[key] = categories.get(record[key]);
    }
    if (item.name_en) record.title = item.name_en;
    if (item.description_en) {
      record.short_description = item.description_en;
      if (item.description === item.short_description) record.description = item.description_en;
    }
    return record;
  };
})();
