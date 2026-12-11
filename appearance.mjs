import { appearanceKey, choiceKey, readPreference, rememberPreference } from './privacy-storage.mjs';

const footer = document.querySelector('.rookline-footer-brand');
if (window.top === window && footer) {
  const system = matchMedia('(prefers-color-scheme: light)');
  const control = document.createElement('fieldset');
  control.className = 'rookline-theme-toggle';
  control.innerHTML = `<legend>Appearance</legend>
    <button type="button" data-appearance="light" aria-pressed="false">Light</button>
    <button type="button" data-appearance="dark" aria-pressed="false">Dark</button>`;
  const buttons = [...control.querySelectorAll('button')];
  const captures = [...document.querySelectorAll('img[data-light-src]')].map(image => {
    const dark = image.getAttribute('src');
    const link = image.closest('a[href]');
    return { image, dark, light: image.dataset.lightSrc, link: link?.getAttribute('href') === dark ? link : null };
  });
  let pageChoice;

  function render() {
    const saved = readPreference(appearanceKey);
    const theme = pageChoice ?? (saved === 'light' || saved === 'dark' ? saved : system.matches ? 'light' : 'dark');
    document.documentElement.dataset.siteTheme = theme;
    for (const { image, dark, light, link } of captures) {
      const source = theme === 'light' ? light : dark;
      if (image.getAttribute('src') !== source) {
        image.src = source;
        if (link) link.href = source;
      }
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.appearance === theme));
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      pageChoice = button.dataset.appearance;
      rememberPreference(appearanceKey, pageChoice);
      render();
    });
  }

  document.addEventListener('rookline:remember-appearance', () => {
    if (pageChoice) rememberPreference(appearanceKey, pageChoice);
  });
  document.addEventListener('rookline:privacy-change', render);
  window.addEventListener('storage', event => {
    if (event.key === appearanceKey || event.key === choiceKey || event.key === null) {
      if (event.key === appearanceKey) pageChoice = undefined;
      render();
    }
  });
  window.addEventListener('pageshow', render);
  system.addEventListener('change', render);
  render();
  footer.append(control);
}
