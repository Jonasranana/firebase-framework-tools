// Image de partage du parrainage (client/public/og/parrainage.jpg, 1200 × 630). À relancer si le texte ou la prime change.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../client/public"), b64 = (f, t) => `data:image/${t};base64,${fs.readFileSync(path.join(R, f)).toString("base64")}`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;font-family:Inter,"Helvetica Neue",Arial,sans-serif;color:#fff;background:#122f4d;position:relative}
  .ph{position:absolute;right:0;top:0;width:640px;height:630px;background:url(${b64("images/illustration/apres-pac-jardin.jpg", "jpeg")}) center/cover}
  .v{position:absolute;inset:0;background:linear-gradient(90deg,#122f4d 0 46%,rgba(18,47,77,.86) 58%,rgba(18,47,77,0) 82%)}
  .t{position:absolute;left:64px;top:56px;width:640px}img{height:58px;display:block}
  h1{margin-top:52px;font-size:82px;line-height:1.02;letter-spacing:-.045em;font-weight:800}
  p{margin-top:22px;font-size:31px;line-height:1.32;color:#d6e4f1;width:530px}
  .c{position:absolute;left:64px;bottom:54px;display:flex;align-items:center;gap:20px;padding:15px 30px 15px 26px;border-radius:26px;background:linear-gradient(135deg,#ffc23d,#ff9412);color:#122f4d;box-shadow:0 18px 44px -14px rgba(0,0,0,.55)}
  .c b{font-size:62px;letter-spacing:-.045em;line-height:1}.c span{font-size:25px;font-weight:650;line-height:1.16}</style>
  <div class="ph"></div><div style="position:absolute;left:802px;top:378px;width:64px;height:27px;border-radius:9px;backdrop-filter:blur(11px)"></div><div class="v"></div><div class="t"><img src="${b64("images/email/logo-ip5-blanc.png", "png")}"><h1>Merci pour<br>votre confiance</h1><p>Un proche aimerait une pompe à chaleur&nbsp;? Envoyez-lui votre lien.</p></div>
  <div class="c"><b>100&nbsp;€</b><span>offerts au parrain<br>si l'installation est faite</span></div>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(R, "og/parrainage.jpg"), type: "jpeg", quality: 86 });
  await b.close();
})();
