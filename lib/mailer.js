// Sends email over SMTP using nodemailer. When settings.mode === "simulate"
// (or SMTP host is unset), it does not open a real connection — it resolves as
// if sent, so the full bot flow can be demonstrated without real credentials.

const nodemailer = require("nodemailer");

let cachedTransport = null;
let cachedKey = "";

function transportKey(s) {
  return [s.smtpHost, s.smtpPort, s.smtpSecure, s.smtpUser].join("|");
}

function getTransport(settings) {
  const key = transportKey(settings);
  if (cachedTransport && cachedKey === key) return cachedTransport;
  cachedTransport = nodemailer.createTransport({
    host: settings.smtpHost,
    port: Number(settings.smtpPort) || 587,
    secure: !!settings.smtpSecure,
    auth: settings.smtpUser
      ? { user: settings.smtpUser, pass: settings.smtpPass }
      : undefined,
  });
  cachedKey = key;
  return cachedTransport;
}

// Builds the greeting by appending the recipient's name to the greeting phrase:
//   greeting="Hello", name="Smith"  ->  "Hello Smith,"
function composeMessage(greeting, body, name) {
  const g = (greeting || "").trim();
  const line = g ? `${g} ${name || ""}`.trim() + "," : "";
  return [line, "", body || ""].join("\n");
}

async function sendMail({ settings, to, toName, subject, text }) {
  const from = `${settings.fromName || "MailBot"} <${settings.fromEmail || "bot@example.com"}>`;

  const simulate =
    settings.mode !== "smtp" || !settings.smtpHost || settings.smtpHost.trim() === "";

  if (simulate) {
    // No network: pretend the send succeeded.
    return {
      simulated: true,
      messageId: `sim-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
    };
  }

  const transport = getTransport(settings);
  const info = await transport.sendMail({ from, to, subject, text });
  return { simulated: false, messageId: info.messageId };
}

module.exports = { sendMail, composeMessage };
