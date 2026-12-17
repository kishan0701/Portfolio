// Independent of the animation libraries so a blocked CDN cannot disable the form.
const contactForm = document.getElementById('contact-form');
const statusText = document.getElementById('status');
const submitButton = contactForm.querySelector('.submit-btn');
const directEmail = document.getElementById('direct-email');

contactForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const fields = Object.fromEntries(new FormData(contactForm));
    const local = ['localhost', '127.0.0.1'].includes(location.hostname);
    const endpoint = local ? 'http://localhost:5000/api/contact' : contactForm.action;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    submitButton.disabled = true;
    submitButton.textContent = 'Sending…';
    statusText.className = '';
    statusText.textContent = 'Sending your message…';
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(fields),
            signal: controller.signal
        });
        if (response.status === 400) {
            statusText.className = 'status-error';
            statusText.textContent = 'Check your name, email address and message, then try again.';
            return;
        }
        const data = await response.json();
        if (!response.ok || data.success !== true || data.emailSent === false ||
            (!local && data.emailSent !== true)) throw new Error('Delivery unconfirmed');
        statusText.className = 'status-success';
        statusText.textContent = 'Message sent. Thanks for getting in touch!';
        contactForm.reset();
    } catch {
        statusText.className = 'status-error';
        statusText.textContent = 'We couldn’t confirm delivery. Your message is still here. ';
        const link = directEmail.cloneNode(true);
        link.removeAttribute('id');
        link.href += '?subject=' + encodeURIComponent(fields.subject || 'Portfolio inquiry') +
            '&body=' + encodeURIComponent(fields.message + '\n\n' + fields.from_name + '\n' + fields.reply_to);
        link.textContent = 'Send by email instead';
        statusText.append(link);
    } finally {
        clearTimeout(timer);
        submitButton.disabled = false;
        submitButton.textContent = 'Send Message';
    }
});
