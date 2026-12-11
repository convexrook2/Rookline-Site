const help = document.querySelector('.rookline-footer nav[aria-label="Help and community"]');
const preview = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
const publicSite = location.origin === 'https://rookline.ca';
// Enable after the production Worker can deliver to the private repository.
const productionReady = false;

if (window.top === window && help && (preview || (publicSite && productionReady))) {
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('feedback.css?v=2', import.meta.url).href;
  document.head.append(stylesheet);

  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'footer-feedback';
  opener.textContent = 'Give us your feedback';
  opener.setAttribute('aria-haspopup', 'dialog');
  help.append(opener);

  const dialog = document.createElement('dialog');
  dialog.className = 'site-feedback';
  dialog.setAttribute('aria-labelledby', 'site-feedback-title');
  const stars = [1, 2, 3, 4, 5].map(value =>
    `<label><input type="radio" name="overall" value="${value}" aria-label="${value} ${value === 1 ? 'star' : 'stars'}"><span aria-hidden="true"></span></label>`
  ).join('');
  dialog.innerHTML = `
    <button class="feedback-close" type="button" aria-label="Close feedback" autofocus>×</button>
    <h2 id="site-feedback-title">Feedback</h2>
    <form>
      <fieldset>
        <legend>Overall rating</legend>
        <div class="feedback-stars">${stars}</div>
      </fieldset>
      <label for="site-feedback-comment">Comment</label>
      <textarea id="site-feedback-comment" name="comment" maxlength="4000" rows="3"></textarea>
      <div class="feedback-challenge"></div>
      <button class="feedback-send" type="submit">Send feedback</button>
      <p class="feedback-status" role="status"></p>
    </form>`;
  document.body.append(dialog);

  const form = dialog.querySelector('form');
  const send = dialog.querySelector('.feedback-send');
  const challenge = dialog.querySelector('.feedback-challenge');
  const status = dialog.querySelector('.feedback-status');

  let script;
  let widget;
  let token = '';
  let pending = false;
  let previous;

  function prepareChallenge() {
    if (widget !== undefined || script) return;
    script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.addEventListener('load', () => {
      widget = window.turnstile.render(challenge, {
        sitekey: preview ? '3x00000000000000000000FF' : '0x4AAAAAAEQbnZuEyWeAt-eR',
        action: 'rookline_feedback',
        theme: document.documentElement.dataset.siteTheme ?? 'auto',
        size: form.clientWidth < 300 ? 'compact' : 'normal',
        callback(value) { token = value; },
        'expired-callback'() { token = ''; },
        'error-callback'() { token = ''; status.textContent = 'Verification is unavailable. Please try again.'; }
      });
    });
    script.addEventListener('error', () => {
      script.remove();
      script = undefined;
      status.textContent = 'Verification is unavailable. Please try again.';
    });
    document.head.append(script);
  }

  function open() {
    if (dialog.open) return;
    dialog.showModal();
    prepareChallenge();
  }

  opener.addEventListener('click', open);
  dialog.querySelector('.feedback-close').addEventListener('click', () => dialog.close());
  function openFromLink() {
    if (location.hash === '#feedback') open();
  }
  window.addEventListener('hashchange', openFromLink);
  openFromLink();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(form);
    const overall = Number(values.get('overall'));
    const comment = String(values.get('comment') ?? '').trim();
    if (!overall && !comment) {
      status.textContent = 'Choose a star rating or leave a comment.';
      return;
    }
    if (!token) {
      status.textContent = 'Complete the verification before sending.';
      prepareChallenge();
      return;
    }
    const submissionId = previous?.overall === overall && previous.comment === comment ? previous.submissionId : crypto.randomUUID();
    previous = { overall, comment, submissionId };
    const body = {
      schemaVersion: 'rookline.feedback.v1', source: 'site', appVersion: 'site-rookline',
      submissionId, overall, ui: 0, ai: 0, trackMap: 0, performance: 0, comment,
      privacyNoticeVersion: 'rookline-feedback-private-v1', turnstileToken: token
    };
    pending = true;
    send.disabled = true;
    status.textContent = 'Sending feedback…';
    try {
      const endpoint = preview ? new URL('__feedback-test', import.meta.url)
        : 'https://rookline-feedback.flowcast-feedback-worker.workers.dev/api/v2/feedback';
      const response = await fetch(endpoint, {
        method: 'POST', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
      });
      if (preview && [404, 405].includes(response.status)) {
        status.textContent = 'This preview shows the form only. Use the feedback test link to send a message.';
        return;
      }
      if (response.status === 429) {
        status.textContent = preview
          ? 'Too many test submissions. Wait one minute, then try again.'
          : 'Feedback is busy right now. Please try again later.';
        return;
      }
      if (response.status === 403) {
        status.textContent = 'Please verify again, then send your feedback.';
        return;
      }
      if (response.status !== 202 || (await response.json()).accepted !== true) throw Error('Feedback was not accepted.');
      form.reset();
      previous = undefined;
      status.textContent = 'Thanks for your feedback.';
    } catch {
      status.textContent = 'Your feedback could not be confirmed. Please try again.';
    } finally {
      token = '';
      if (widget !== undefined) window.turnstile.reset(widget);
      send.disabled = false;
      pending = false;
    }
  });
}
