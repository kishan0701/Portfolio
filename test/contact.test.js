const test = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');
const handler = require('../api/contact');

const body = { from_name: 'Test', reply_to: 'visitor@example.com', message: 'Hello' };

async function submit(fields = body) {
    const res = {
        setHeader() {},
        status(code) { this.code = code; return this; },
        json(payload) { return { code: this.code, ...payload }; }
    };
    return handler({ method: 'POST', body: fields }, res);
}

test.beforeEach(() => {
    process.env.SMTP_USER = 'owner@example.com';
    process.env.SMTP_PASS = 'dummy';
    process.env.CONTACT_RECEIVER = 'receiver@example.com';
    process.env.SMTP_PORT = '587';
});

test('invalid inputs and missing credentials never start SMTP', async t => {
    const create = t.mock.method(nodemailer, 'createTransport', () => assert.fail());
    for (const invalid of [{message:' '}, {subject:'a\nb'}, {reply_to:'a@b.com,c@d.com'}, {from_name:[]}]) {
        assert.equal((await submit({...body, ...invalid})).code, 400);
    }
    delete process.env.SMTP_PASS;
    assert.equal((await submit()).code, 503);
    assert.equal(create.mock.callCount(), 0);
});

test('retries a connection timeout once and verifies acceptance', async t => {
    let calls = 0;
    t.mock.method(nodemailer, 'createTransport', () => ({
        async sendMail(mail) {
            assert.equal(mail.to, 'receiver@example.com');
            assert.equal(mail.replyTo.address, body.reply_to);
            if (++calls === 1) throw {code:'ETIMEDOUT', timeoutType:'CONNECT_TIMEOUT'};
            return {accepted: [mail.to]};
        }
    }));
    assert.equal((await submit()).emailSent, true);
    assert.equal(calls, 2);
});

test('no duplicate send on authentication failure, uncertain delivery or rejection', async t => {
    for (const error of [{code:'EAUTH',responseCode:535}, {code:'ETIMEDOUT'}, null]) {
        const sendMail = t.mock.fn(async () => {
            if (error) throw error;
            return {accepted: []};
        });
        t.mock.method(nodemailer, 'createTransport', () => ({sendMail}));
        assert.deepEqual(await submit(), {code:502, success:false, emailSent:false});
        assert.equal(sendMail.mock.callCount(), 1);
    }
});

test('accepts grouped Google app passwords and preserves spaces for other hosts', () => {
    const options = require('../lib/mail');
    const env = {SMTP_USER: 'owner@example.com', SMTP_PASS: 'abcd efgh ijkl mnop'};
    assert.equal(options(env).auth.pass, 'abcdefghijklmnop');
    assert.equal(options({...env, SMTP_HOST:'smtp.example.com'}).auth.pass, env.SMTP_PASS);
});
