(function () {
  'use strict';

  const measurementId = 'G-KENVXXSRHL';
  let initialized = false;
  let enabled = false;
  let currentProject = '';
  let viewed = false;

  function isProduction() {
    const url = new URL(window.location.href);
    return ['elainecc.com', 'www.elainecc.com'].includes(url.hostname)
      && !/^\/admin(?:[-/.]|$)/i.test(url.pathname)
      && !url.searchParams.has('preview')
      && window.self === window.top;
  }

  function safeSlug(value) {
    return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value) ? value : '';
  }

  function projectId(project) {
    if (!project) return '';
    const slug = safeSlug(project.slug);
    if (slug) return slug;
    const page = String(project.page || '');
    const fixed = page.match(/^(work-[a-z0-9-]+)\.html$/i);
    if (fixed) return fixed[1];
    const dynamic = page.match(/^work-template\.html\?project=([a-zA-Z0-9_-]{1,100})$/);
    return dynamic ? dynamic[1] : '';
  }

  // Keep the project ID and documented campaign identifiers; discard other URL data.
  function safePageLocation() {
    const url = new URL(window.location.href);
    const project = url.searchParams.get('project');
    const query = new URLSearchParams();

    if (/\/work-template\.html$/.test(url.pathname) && /^project-\d{1,80}$/.test(project || '')) {
      query.set('project', project);
    }

    for (const name of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
      const value = url.searchParams.get(name);
      if (value && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(value)) query.set(name, value);
    }

    const search = query.toString();
    return url.origin + url.pathname + (search ? '?' + search : '');
  }

  function safeReferrer() {
    try { return document.referrer ? new URL(document.referrer).origin + '/' : ''; }
    catch { return ''; }
  }

  function send(name, parameters) {
    if (enabled && typeof window.gtag === 'function') {
      window.gtag('event', name, parameters);
    }
  }

  function locationFor(link) {
    const explicit = link.closest('[data-cta-location]')?.getAttribute('data-cta-location');
    if (explicit && /^[a-z0-9_]{1,40}$/.test(explicit)) return explicit;
    if (link.closest('footer')) return currentProject ? 'project_footer' : 'site_footer';
    if (window.location.pathname.endsWith('/about.html') && link.closest('.about-section')) return 'about_intro';
    return currentProject ? 'project_content' : 'page_content';
  }

  function decodedPath(pathname) {
    try { return decodeURIComponent(pathname); } catch { return pathname; }
  }

  function onLink(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const target = event.target;
    const link = target && (target.closest ? target : target.parentElement)?.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    let url;
    try { url = new URL(href, window.location.href); } catch { return; }
    const params = { cta_location: locationFor(link) };
    if (currentProject) params.project_slug = currentProject;
    if (url.protocol === 'mailto:') {
      send('contact_click', { ...params, contact_method: 'email' });
    } else if ((url.protocol === 'https:' || url.protocol === 'http:')
      && (url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com'))) {
      send('contact_click', { ...params, contact_method: 'linkedin' });
    } else if (link.hasAttribute('data-analytics-resume')
      || /(?:^|\/)(?:resume|résumé|cv)(?:[._ -]|$)/i.test(decodedPath(url.pathname))
      || /^(?:resume|résumé|cv)$/i.test((link.textContent || '').trim())) {
      send('resume_click', params);
    }
  }

  function init(options = {}) {
    if (initialized) return;
    initialized = true;
    enabled = isProduction();
    if (!enabled) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    const config = {
      page_title: options.page_title || document.title,
      page_location: safePageLocation(),
      page_referrer: safeReferrer()
    };
    // The existing config call owns page_view. Do not send another one.
    window.gtag('config', measurementId, config);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.appendChild(script);
    document.addEventListener('click', onLink);
    document.addEventListener('auxclick', onLink);
    window.addEventListener('pageshow', function (event) {
      if (event.persisted && currentProject) send('project_view', { project_slug: currentProject });
    });
  }

  function projectViewed(project) {
    const id = projectId(project);
    if (!id || viewed) return;
    currentProject = id;
    viewed = true;
    send('project_view', { project_slug: id });
  }

  window.PortfolioAnalytics = { init, projectViewed };
}());
