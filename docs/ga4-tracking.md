# Portfolio GA4 tracking

The site uses the existing Google tag `G-KENVXXSRHL`. The tag configuration owns the automatic `page_view`. The code does not emit a second `page_view`.

## Events

| Event | Parameters | Meaning |
| --- | --- | --- |
| `project_view` | `project_slug` | A resolved project was rendered. Existing `slug` values are preferred. Fixed work pages use the stable filename without `.html`. |
| `contact_click` | `contact_method`, `cta_location`, optional `project_slug` | An email or LinkedIn link was activated. |
| `resume_click` | `cta_location`, optional `project_slug` | A resume link was activated. Mark future links with `data-analytics-resume` when the URL or label does not identify them. |

Current contact links are in the site footer and project footer. `cta_location` is `site_footer` or `project_footer` there. For future links, set `data-cta-location="about_intro"` (or another stable lowercase identifier) on the link or an ancestor. Other links default to `page_content` or `project_content`.

There is no public resume link or contact form in the current site. Add the real resume URL when available. A future `contact_submit` should be emitted only after the server confirms receipt.

The tag and custom events are disabled on localhost, non-production hosts, admin paths, preview URLs and embedded frames. No link URL, email address, name or form contents are passed as custom parameters. The configured page location removes arbitrary query strings and fragments, retaining the generated project ID on the shared template. Referrers are reduced to their origin. The page location retains `utm_source`, `utm_medium`, `utm_campaign` and `utm_content` when the value is a campaign identifier of up to 100 ASCII letters, digits, underscores or hyphens, beginning with a letter or digit. Use values such as `linkedin`, `social`, `portfolio` and `profile`. In a fresh session on the approved test setup, open a tagged URL, verify the sanitized `page_location` in DebugView, then check Session source / medium and Session campaign in Traffic acquisition after processing. Use Session manual ad content to distinguish `profile` from `post`.

## GA4 setup after approval

1. In Admin → Custom definitions, create event-scoped dimensions for `project_slug`, `contact_method` and `cta_location`. Use the exact parameter names.
2. Mark `contact_click` as a key event if a contact intention is a goal. Mark `resume_click` once a resume link is published. Keep `project_view` as an engagement event.
3. Check the web stream's enhanced measurement settings. Outbound links can also produce `click` and supported file links can also produce `file_download`. Count contact and resume actions using only the custom event names in reports.
4. In Explorations, filter by event name and break down by project slug, CTA location and contact method. Add Page path and screen class to see the page.
5. After an approved deployment, use Tag Assistant and DebugView with a properly configured developer-traffic filter, or a separate test property, to verify live collection. Preview and localhost intentionally do not send to the production property.

## Browser checks

Run `npm ci --ignore-scripts` then `PUPPETEER_EXECUTABLE_PATH=/path/to/chrome node tests/analytics.browser.cjs`. The browser intercepts network requests and checks the tag queue locally. It does not send test traffic to GA4. The pull request workflow runs the same desktop and mobile checks.
