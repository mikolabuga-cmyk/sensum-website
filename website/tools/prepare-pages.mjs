import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const out=path.resolve(root,'../_site');
fs.mkdirSync(out,{recursive:true});
// Publish only runtime files and the public library; never node_modules or tooling.
for(const name of fs.readdirSync(root)){
 if(name==='robots.txt'||name==='sitemap.xml'||/\.(css|js|html|md)$/.test(name)||['assets','vendor','design-system','storybook','work'].includes(name))fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
}
// Tag the public pages listed in the sitemap, excluding previews and Storybook.
const measurementId = 'G-M0X6QB4TV4';
const analyticsTag = `
  <script async src="https://www.googletagmanager.com/gtag/js?id=${measurementId}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${measurementId}', {
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
  </script>`;
const sitemap = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
for (const [, location] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
 const { pathname } = new URL(location);
 const pagePath = path.join(out, pathname === '/' ? 'index.html' : pathname);
 const html = fs.readFileSync(pagePath, 'utf8');
 fs.writeFileSync(pagePath, html.replace('<head>', '<head>' + analyticsTag));
}

fs.writeFileSync(path.join(out,'.nojekyll'),'');
