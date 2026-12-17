// Shared by the production function and the private deployment check.
module.exports = function smtpOptions(env = process.env) {
    const host = env.SMTP_HOST?.trim().toLowerCase() || 'smtp.gmail.com';
    const port = Number(env.SMTP_PORT?.trim() || 587);
    const user = env.SMTP_USER?.trim();
    // Google displays app passwords in four groups separated by spaces.
    const pass = host === 'smtp.gmail.com' ? env.SMTP_PASS?.replace(/\s/g, '') : env.SMTP_PASS;
    if (!user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) return null;
    return {
        host, port, secure: port === 465, requireTLS: true,
        auth: { user, pass },
        connectionTimeout: 7000, greetingTimeout: 5000, socketTimeout: 10000
    };
};
