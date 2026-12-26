import {chromium} from '@playwright/test';
const browser=await chromium.launch();
const page=await browser.newPage({locale:'de-DE'});
try {
  await page.goto('https://www.visitduesseldorf.de/poi/detail/rosenmontagszug-2027-3a7552d073',{waitUntil:'domcontentloaded'});
  await page.getByText(/GPS.Download|GPX/i).first().waitFor({timeout:11000}).catch(()=>{});
  const btn=page.getByText('GPS Download',{exact:false}).first();
  if (await btn.isVisible()) {
    await btn.click({timeout:4000,force:true}).catch(()=>{});
    await page.getByText(/\(gpx\)/i).first().waitFor({timeout:5000}).catch(()=>{});
    console.log("GPS BUTTON",await btn.evaluate(el=>el.outerHTML.slice(0,400)));
  }
  console.log('TOURISM',await page.title());
  console.log('TOUR LINKS',await page.locator('a[href]').evaluateAll(items=>items.filter(n=>/gpx|kml|gps.download/i.test(n.innerText+' '+n.href)).map(n=>n.href).slice(0,5)));
  console.log('PUBLIC ROUTE',await page.locator('body').innerText().then(t=>t.split('\n').filter(l=>/Herzogstraße|GPX|KML|GPS/i.test(l)).slice(0,6)));
  const gpx=page.getByText(/\(gpx\)/i).first();
  if(await gpx.isVisible()){
    console.log("GPX",await gpx.evaluate(el=>el.outerHTML.slice(0,600)));
    const prom=page.waitForEvent('download',{timeout:8500}).catch(()=>null);
    await gpx.click({force:true,timeout:3000}).catch(()=>{});
    const file=await prom;if(file){
      console.log("GPX URL",file.url().split('?')[0].slice(0,210));
      const fs=await import("node:fs/promises");
      const d=(await fs.readFile(await file.path(),'utf8')).match(/<(?:trkpt|rtept)\s[^>]*>/g)||[];
      console.log("POINTS",d.length);
      for(let i=0;i<Math.min(d.length,3000);i+=20)console.log("GPS",JSON.stringify(d.slice(i,i+20).map(p=>[+p.match(/lat="([^"]+)/)?.[1],+p.match(/lon="([^"]+)/)?.[1]])));
    }
  }
}finally{await browser.close()}