const nodemailer = require('nodemailer');
const smtpOptions = require('../lib/mail');

// Check login without sending a message. Leave the site and mailto fallback
// available even if the provider is unavailable or credentials need rotation.
async function checkMail() {
    if (process.env.VERCEL_ENV !== 'production') return;
    const options = smtpOptions();
    if (!options) {
        console.warn('Contact form: check SMTP_USER, SMTP_PASS and SMTP_PORT.');
        return;
    }
    try {
        await nodemailer.createTransport(options).verify();
        console.log('Contact form: SMTP login verified.');
    } catch (error) {
        console.warn('Contact form: SMTP check failed.', error.code, error.responseCode);
        if (options.host === 'smtp.gmail.com' && error.code === 'EAUTH') {
            console.warn('Check SMTP_USER and generate a new Google App Password for SMTP_PASS.');
        }
    }
}

checkMail();
