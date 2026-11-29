import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const publicText = /\.(?:html?|md|json|xml|svg|txt|csv|tsv|js|mjs|css|webmanifest|ya?ml)$/i;
const prohibited = "駐在妻";

export async function checkEditorialLanguage(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await checkEditorialLanguage(file);
    } else if (entry.isFile() && publicText.test(entry.name)) {
      const text = await readFile(file, "utf8");
      if (text.includes(prohibited)) {
        throw new Error(`使用禁止の表現「${prohibited}」が含まれています: ${file}`);
      }
    }
  }
}
