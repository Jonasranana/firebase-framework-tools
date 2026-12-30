// Image de partage « Pas réussi à vous joindre » (client/public/og/rappel.jpg, 1200 × 630). À relancer si le texte change.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../client/public"), b64 = (f, t) => `data:image/${t};base64,${fs.readFileSync(path.join(R, f)).toString("base64")}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;font-family:Inter,"Helvetica Neue",Arial,sans-serif;color:#fff;background:#122f4d;position:relative}
  .ph{position:absolute;right:0;top:0;width:800px;height:630px;background:url(${b64("images/email/pac-jardin.jpg", "jpeg")}) 100% 50%/auto 100%}
  .v{position:absolute;inset:0;background:linear-gradient(90deg,#122f4d 0 35%,rgba(18,47,77,.84) 46%,rgba(18,47,77,.1) 66%,rgba(18,47,77,0) 100%)}
  .t{position:absolute;left:64px;top:56px;width:680px}img{height:58px;display:block}
  h1{margin-top:50px;font-size:80px;line-height:1.02;letter-spacing:-.045em;font-weight:800}
  p{margin-top:22px;font-size:31px;line-height:1.32;color:#d6e4f1;width:470px}
  .c{position:absolute;left:64px;bottom:52px;display:flex;align-items:center;gap:20px;padding:13px 34px 13px 14px;border-radius:99px;background:#fff;color:#122f4d;box-shadow:0 18px 44px -14px rgba(0,0,0,.55)}
  .c i{display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:linear-gradient(145deg,#19a974,#0f8a5f)}
  .c b{display:block;font-size:37px;letter-spacing:-.03em;line-height:1.1}.c span{font-size:22px;font-weight:600;color:#47627d}</style>
  <div class="ph"></div><div class="v"></div><div class="t"><img src="${b64("images/email/logo-ip5-blanc.png", "png")}"><h1>Quand vous<br>rappeler&nbsp;?</h1><p>Dites-nous le jour et l'heure qui vous arrangent.</p></div>
  <div class="c"><i><svg width="38" height="38" viewBox="0 0 24 24" fill="#fff"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></i><div><span>Votre pompe à chaleur</span><b>06 95 92 04 09</b></div></div>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(R, "og/rappel.jpg"), type: "jpeg", quality: 86 });
  await b.close();
})();
