import { profileAge } from './profile-age.js';

export function renderProfileAges(root, now = new Date()) {
  const lang = root.documentElement.lang;
  for (const output of root.querySelectorAll('time[datetime] + [data-profile-age]')) {
    const age = profileAge(output.previousElementSibling.dateTime, lang, now);
    output.textContent = age ? (lang.startsWith('en') ? 'Age: ' : 'Edad: ') + age : '';
  }
}

if (typeof document !== 'undefined') {
  renderProfileAges(document);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') renderProfileAges(document);
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) renderProfileAges(document);
  });
}
