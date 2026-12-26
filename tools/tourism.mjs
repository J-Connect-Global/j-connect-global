import {chromium} from '@playwright/test';
const browser=await chromium.launch();
const page=await browser.newPage({locale:'de-DE'});
try {
  await page.goto('https://www.visitduesseldorf.de/poi/detail/rosenmontagszug-2027-3a7552d073',{waitUntil:'domcontentloaded'});
  await page.getByText(/GPS.Download|GPX/i).first().waitFor({timeout:11000}).catch(()=>{});
  console.log('TOURISM',await page.title());
  console.log('TOUR LINKS',await page.locator('a[href]').evaluateAll(items=>items.filter(n=>/gpx|kml|gps.download/i.test(n.innerText+' '+n.href)).map(n=>n.href).slice(0,5)));
  console.log('PUBLIC ROUTE',await page.locator('body').innerText().then(t=>t.split('\n').filter(l=>/Herzogstraße|GPX|KML|GPS/i.test(l)).slice(0,6)));
}finally{await browser.close()}