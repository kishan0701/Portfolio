const nodemailer = require('nodemailer');

const field = value => typeof value === 'string' ? value.trim() : '';

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ success: false });
    }

    const body = req.body || {};
    const name = field(body.from_name);
    const email = field(body.reply_to);
    const subject = field(body.subject);
    const message = field(body.message);
    if (!name || name.length > 100 || !message || message.length > 5000 ||
        subject.length > 160 || /[\r\n\0]/.test(name + subject) ||
        email.length > 254 || !/^[^\s@,;<>:"\\()]+@[^\s@,;<>:"\\()]+\.[^\s@,;<>:"\\()]+$/.test(email)) {
        return res.status(400).json({ success: false, emailSent: false });
    }

    const host = field(process.env.SMTP_HOST) || 'smtp.gmail.com';
    const port = Number(field(process.env.SMTP_PORT) || 587);
    const user = field(process.env.SMTP_USER);
    const pass = field(process.env.SMTP_PASS);
    const to = field(process.env.CONTACT_RECEIVER) || user;
    if (!user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
        console.error('Contact mail configuration incomplete');
        return res.status(503).json({ success: false, emailSent: false });
    }

    const mail = {
        from: { name: 'Portfolio Contact Form', address: user },
        to,
        replyTo: { name, address: email },
        subject: 'Portfolio Contact: ' + (subject || 'New inquiry from ' + name),
        text: `Name: ${name}\nEmail: ${email}\nSubject: ${subject || 'New inquiry'}\n\n${message}`
    };

    // Retry only during connection setup. A timeout after DATA can mean the mail already went out.
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const transport = nodemailer.createTransport({
                host, port, secure: port === 465, requireTLS: true,
                auth: { user, pass },
                connectionTimeout: 7000, greetingTimeout: 5000, socketTimeout: 10000
            });
            const result = await transport.sendMail(mail);
            if (!result.accepted?.length) throw new Error('No recipient accepted');
            return res.status(200).json({ success: true, emailSent: true });
        } catch (err) {
            const { code, responseCode, timeoutType } = err;
            const setupFailure = ['EDNS', 'ECONNECTION'].includes(code) ||
                ['CONNECT_TIMEOUT', 'GREETING_TIMEOUT'].includes(timeoutType);
            if (attempt === 1 && setupFailure && !responseCode) {
                console.warn('Retrying contact mail connection', { code, timeoutType });
                continue;
            }
            console.error('Contact mail failed', { code, responseCode, timeoutType, attempt });
            return res.status(502).json({ success: false, emailSent: false });
        }
    }
};
