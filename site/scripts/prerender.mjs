/* Post-build step.
   Vite emits one dist/index.html whose <head> only describes the homepage.
   This writes a copy per route with that route's title, description, canonical
   and social tags baked in, plus a sitemap. Crawlers that do not execute JS
   (LinkedIn, Slack, X, WhatsApp) read these; the SPA still hydrates normally. */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const { site, routes, notFound, structuredData } = await import(
  new URL('../src/seo.js', import.meta.url).href
);
const { profile, projects, services, skills, education, achievements } = await import(
  new URL('../src/data.js', import.meta.url).href
);

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const template = await readFile(join(dist, 'index.html'), 'utf8');

function rewriteHead(html, meta) {
  const canonical = site.url + (meta.path === '/' ? '/' : meta.path);
  const title = esc(meta.title);
  const desc = esc(meta.description);

  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${title}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/>/,
      `<meta name="description" content="${desc}" />`,
    )
    .replace(
      /<link rel="canonical" href="[^"]*"\s*\/>/,
      `<link rel="canonical" href="${canonical}" />`,
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${title}" />`,
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${desc}" />`,
    )
    .replace(
      /<meta property="og:url" content="[^"]*"\s*\/>/,
      `<meta property="og:url" content="${canonical}" />`,
    )
    .replace(
      /<meta name="twitter:title" content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${title}" />`,
    )
    .replace(
      /<meta name="twitter:description" content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${desc}" />`,
    );

  const robots = meta.noindex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1';
  out = out.replace('</head>', `  <meta name="robots" content="${robots}" />\n  </head>`);

  // Per-route Schema.org graph replaces the homepage one from index.html.
  // `<` is escaped so a string in data.js can never close the script tag.
  const ld = JSON.stringify(structuredData(profile, meta, projects), null, 2).replace(/</g, '\\u003c');
  out = out.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    () => `<script type="application/ld+json">\n${ld}\n    </script>`,
  );

  // Answer engines and link previewers do not run the SPA, so each URL carries
  // its real text in the no-JS fallback. React replaces #root, not <noscript>.
  out = out.replace(/<noscript>[\s\S]*?<\/noscript>/, () => `<noscript>\n${fallback(meta)}\n    </noscript>`);

  return out;
}

const li = (items) => `<ul>\n${items.map((i) => `        <li>${i}</li>`).join('\n')}\n      </ul>`;
const link = (href, text) => `<a href="${esc(href)}">${esc(text)}</a>`;

function fallback(meta) {
  const nav = li(routes.map((r) => link(r.path, r.path === '/' ? 'Home' : r.heading)));
  const body = [];
  if (meta.path === '/') {
    body.push(`<p>${esc(profile.pitch)}</p>`);
    body.push('<h2>What I do</h2>', li(services.map((s) => `<strong>${esc(s.title)}.</strong> ${esc(s.body)}`)));
    body.push('<h2>Shipping now</h2>', li(projects.filter((p) => p.featured).map((p) => `${link(p.link, p.title)}: ${esc(p.short)}`)));
  } else if (meta.path === '/about') {
    body.push(`<p>${esc(meta.description)}</p>`);
    body.push('<h2>Highlights</h2>', li(achievements.map(esc)));
    body.push('<h2>Education</h2>', li(education.map((e) => `${esc(e.title)}, ${esc(e.org)} (${esc(e.period)})`)));
  } else if (meta.path === '/skills') {
    body.push('<h2>AI automation</h2>', li(skills.aiAutomation.map((s) => `<strong>${esc(s.name)}:</strong> ${esc(s.detail)}`)));
    body.push('<h2>Cybersecurity</h2>', li(skills.cybersecurity.map((s) => `<strong>${esc(s.name)}:</strong> ${esc(s.detail)}`)));
    body.push('<h2>Tools</h2>', `<p>${skills.tools.map(esc).join(', ')}</p>`);
  } else if (meta.path === '/projects') {
    body.push(li(projects.map((p) => `<strong>${p.link ? link(p.link, p.title) : esc(p.title)}</strong> (${esc(p.role)}, ${esc(p.year)}): ${esc(p.summary || p.short)}`)));
  } else if (meta.path === '/contact') {
    body.push(`<p>${esc(meta.description)}</p>`);
    body.push(li([
      `Email: ${link(`mailto:${profile.emailPrimary}`, profile.emailPrimary)}`,
      `Phone: ${link(`tel:${profile.phone.replace(/\s/g, '')}`, profile.phone)}`,
      `LinkedIn: ${link(profile.socials.linkedin, profile.socials.linkedin)}`,
      `GitHub: ${link(profile.socials.github, profile.socials.github)}`,
      `AvlokAI: ${link(profile.socials.website, profile.socials.website)}`,
    ]));
  } else {
    body.push(`<p>${esc(meta.description)}</p>`);
  }
  return `      <h1>${esc(meta.heading || meta.title)}</h1>
      <p>${esc(profile.name)}, ${esc(profile.role)}. ${esc(profile.location)}.</p>
      ${body.join('\n      ')}
      <nav>${nav}</nav>`;
}

// Flat files (about.html, not about/index.html): Cloudflare serves /about
// directly instead of 308-redirecting to /about/, so the canonical URL and the
// sitemap entry resolve with a 200.
for (const meta of routes) {
  const file = meta.path === '/' ? 'index.html' : `${meta.path.slice(1)}.html`;
  await writeFile(join(dist, file), rewriteHead(template, meta), 'utf8');
}
const pages = [...routes, notFound];

// Cloudflare Pages / Netlify serve this for unmatched paths with a real 404.
await writeFile(join(dist, '404.html'), rewriteHead(template, notFound), 'utf8');

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (r) => `  <url>
    <loc>${site.url}${r.path === '/' ? '/' : r.path}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${r.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
await writeFile(join(dist, 'sitemap.xml'), sitemap, 'utf8');

// llms.txt (llmstxt.org): a plain-markdown summary that answer engines can
// read in one request, built from the same data as the pages.
const url = (p) => site.url + (p === '/' ? '/' : p);
const group = (role) => projects.filter((p) => p.role === role && p.link);
const llms = `# ${profile.name}

> ${profile.name} is the founder of AvlokAI (${profile.socials.website}), an AI automation agency in ${profile.location} that works only with Indian CA firms, tax and GST practices, audit firms and outsourced accounting teams. He also practises cybersecurity: VAPT, SOC operations and digital forensics.

${profile.pitch}

- Role: Founder & CEO, AvlokAI
- Based: ${profile.location} (IST)
- Email: ${profile.emailPrimary}
- LinkedIn: ${profile.socials.linkedin}
- GitHub: ${profile.socials.github}
- Studying: B.Sc Cognitive Systems, Loyola Academy, Hyderabad (2025 to 2028)
- Trained: Diploma in Ethical Hacking and Digital Forensics, ISOEH Kolkata (2023 to 2025)

## Pages

${routes.map((r) => `- [${r.heading}](${url(r.path)}): ${r.description}`).join('\n')}

## What AvlokAI builds for CA firms

${services.map((s) => `- ${s.title}: ${s.body}`).join('\n')}

## Products

${[...group('Product'), ...group('Founder')].map((p) => `- [${p.title}](${p.link}): ${p.short}`).join('\n')}

## Free tools (run in the browser, files never uploaded)

${group('Tool').map((p) => `- [${p.title}](${p.link}): ${p.short}`).join('\n')}

## Optional

${group('Playground').map((p) => `- [${p.title}](${p.link}): ${p.short}`).join('\n')}
`;
await writeFile(join(dist, 'llms.txt'), llms, 'utf8');

console.log(`prerender: ${pages.length} pages + sitemap.xml (${routes.length} urls)`);
