/* Single source of truth for per-route metadata.
   Consumed twice: by <Seo /> at runtime for client-side navigation, and by
   scripts/prerender.mjs at build time so crawlers that do not run JS
   (LinkedIn, Slack, X, WhatsApp) still get real tags per URL. */

export const site = {
  url: 'https://sushanth.avlokai.com',
  name: 'Sushanth Kasturi',
  titleSuffix: 'Sushanth Kasturi',
  locale: 'en_US',
  ogImage: '/og-image.png',
  twitterCard: 'summary_large_image',
};

export const routes = [
  {
    path: '/',
    title: 'Sushanth Kasturi — Founder, AvlokAI | AI for CA Firms',
    description:
      'Sushanth Kasturi is the founder of AvlokAI, a Hyderabad AI automation agency for Indian CA and accounting firms: WhatsApp document collection, GSTR-2B and AIS matching, SOP assistants. Also a VAPT and forensics practitioner.',
    heading: 'Sushanth Kasturi — Founder, AvlokAI',
    priority: '1.0',
  },
  {
    path: '/about',
    title: 'About — Sushanth Kasturi',
    description:
      'Sushanth Kasturi founded AvlokAI, an AI automation agency for CA and accounting firms in India. Based in Hyderabad, trained in VAPT, SOC operations and digital forensics, studying B.Sc Cognitive Systems at Loyola Academy.',
    heading: 'Builder, founder, blue teamer',
    priority: '0.8',
  },
  {
    path: '/skills',
    title: 'Skills — AI Automation & Cybersecurity | Sushanth Kasturi',
    description:
      'AI automation with n8n, FastAPI, LangChain, RAG on PGVector, and LLM engineering on OpenAI and Anthropic APIs. Cybersecurity with VAPT, Wazuh, Suricata, ELK, and digital forensics.',
    heading: 'What I build with',
    priority: '0.8',
  },
  {
    path: '/projects',
    title: 'Projects — Selected Work | Sushanth Kasturi',
    description:
      'Projects by Sushanth Kasturi: OncoLens, Mula Map, Consensus Engine, Gatecheck, Baaki, Lekha Khata, ten free in-browser tools, security builds, and a playground of maths and graphics experiments.',
    heading: 'Selected work',
    priority: '0.9',
  },
  {
    path: '/contact',
    title: 'Contact — Sushanth Kasturi',
    description:
      'Contact Sushanth Kasturi about AI automation for a CA or accounting firm, agent and workflow builds, or security reviews. Hyderabad, India (IST). Replies within one working day.',
    heading: 'Get in touch',
    priority: '0.7',
  },
];

export const notFound = {
  path: '/404',
  title: 'Page not found — Sushanth Kasturi',
  description: 'That page does not exist. Head back to the homepage.',
  heading: 'Page not found',
  noindex: true,
};

export function metaForPath(pathname) {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return routes.find((r) => r.path === clean) || notFound;
}

/* Schema.org graph per route. Google reads it for the knowledge panel and
   sitelinks; answer engines (ChatGPT, Perplexity, Claude) read it because
   they do not run the SPA. scripts/prerender.mjs bakes it into each page. */
export function structuredData(profile, meta, projects = []) {
  const person = `${site.url}/#person`;
  const org = 'https://avlokai.com/#organization';
  const pageUrl = site.url + (meta.path === '/' ? '/' : `${meta.path}`);
  const graph = [
    {
      '@type': 'Person',
      '@id': person,
      name: profile.name,
      givenName: 'Sushanth',
      familyName: 'Kasturi',
      url: `${site.url}/`,
      image: `${site.url}${site.ogImage}`,
      jobTitle: 'Founder & CEO',
      description: profile.pitch,
      email: `mailto:${profile.emailPrimary}`,
      telephone: profile.phone,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Hyderabad',
        addressRegion: 'Telangana',
        addressCountry: 'IN',
      },
      worksFor: { '@id': org },
      alumniOf: [
        { '@type': 'CollegeOrUniversity', name: 'Loyola Academy Degree and PG College, Hyderabad' },
        { '@type': 'EducationalOrganization', name: 'Indian School of Ethical Hacking (ISOEH), Kolkata' },
      ],
      award: '2nd place, ABP Infocom Capture The Flag 2025',
      knowsAbout: [
        'AI automation for CA firms',
        'GST reconciliation automation',
        'WhatsApp Cloud API',
        'AI agents',
        'Retrieval-augmented generation',
        'n8n workflow automation',
        'LLM engineering',
        'Penetration testing (VAPT)',
        'Security operations (SOC)',
        'Digital forensics',
      ],
      sameAs: [profile.socials.github, profile.socials.linkedin],
    },
    {
      '@type': 'Organization',
      '@id': org,
      name: 'AvlokAI',
      url: profile.socials.website,
      description:
        'AI automation agency in Hyderabad that works only with Indian CA firms, tax and GST practices, audit firms and outsourced accounting teams.',
      areaServed: { '@type': 'Country', name: 'India' },
      founder: { '@id': person },
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      url: `${site.url}/`,
      name: profile.name,
      inLanguage: 'en',
      publisher: { '@id': person },
    },
    {
      '@type': meta.path === '/' || meta.path === '/about' ? 'ProfilePage' : meta.path === '/contact' ? 'ContactPage' : 'WebPage',
      '@id': `${pageUrl}#webpage`,
      url: pageUrl,
      name: meta.title,
      description: meta.description,
      isPartOf: { '@id': `${site.url}/#website` },
      inLanguage: 'en',
      ...(meta.path === '/' || meta.path === '/about' ? { mainEntity: { '@id': person } } : { about: { '@id': person } }),
      dateModified: new Date().toISOString().slice(0, 10),
    },
  ];
  if (meta.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${site.url}/` },
        { '@type': 'ListItem', position: 2, name: meta.heading, item: pageUrl },
      ],
    });
  }
  if (meta.path === '/projects') {
    const linked = projects.filter((p) => p.link && !p.link.includes('github.com/Linuxboii/') && p.title !== 'AvlokAI');
    graph.push({
      '@type': 'ItemList',
      name: 'Projects by Sushanth Kasturi',
      itemListElement: linked.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'SoftwareApplication',
          name: p.title,
          url: p.link,
          description: p.short,
          applicationCategory: p.role === 'Playground' ? 'EntertainmentApplication' : 'WebApplication',
          operatingSystem: 'Web',
          author: { '@id': person },
        },
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}
