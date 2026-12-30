import net from "net";
import tls from "tls";
import { RowDataPacket } from "mysql2";
import { getPool } from "./db";

interface SmtpConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  fromEmail: string;
  implicitTls: boolean;
}

async function getSmtpConfig(): Promise<SmtpConfig | null> {
  const pool = getPool();
  const [rows] = await pool.query<RowDataPacket[]>(`
    SELECT \`key\`, \`value\`
    FROM oc_setting
    WHERE \`key\` IN (
      'config_mail_smtp_hostname',
      'config_mail_smtp_username',
      'config_mail_smtp_password',
      'config_mail_smtp_port',
      'config_mail_parameter',
      'config_email'
    )
  `);
  const map: Record<string, string> = {};
  for (const r of rows) map[String(r.key)] = String(r.value || "").trim();

  const rawHost = (process.env.SMTP_HOST || map.config_mail_smtp_hostname || "").trim();
  if (!rawHost) return null;

  const implicitTls = rawHost.startsWith("ssl://");
  const host = rawHost.replace(/^(tls|ssl):\/\//i, "");
  const port = Number(process.env.SMTP_PORT || map.config_mail_smtp_port || (implicitTls ? 465 : 587));
  const username = (process.env.SMTP_USER || map.config_mail_smtp_username || "").trim();
  const password = (process.env.SMTP_PASS || map.config_mail_smtp_password || "").trim();
  const fromEmail = (
    process.env.SMTP_FROM ||
    map.config_mail_parameter ||
    map.config_email ||
    "info@fashionalley.co.in"
  ).trim();

  if (!username || !password) return null;
  return { host, port, username, password, fromEmail, implicitTls };
}

class SimpleSmtpClient {
  private socket: net.Socket | tls.TLSSocket;
  private buffer = "";
  private waiter: ((line: string) => void) | null = null;

  constructor(socket: net.Socket | tls.TLSSocket) {
    this.socket = socket;
    this.attachListeners(socket);
  }

  private attachListeners(sock: net.Socket | tls.TLSSocket) {
    sock.setEncoding("utf8");
    sock.on("data", (chunk: string) => {
      this.buffer += chunk;
      this.flushLines();
    });
  }

  private flushLines() {
    while (this.waiter) {
      const idx = this.buffer.indexOf("\r\n");
      if (idx === -1) break;
      const line = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 2);
      // Multi-line SMTP response has '-' at index 3 (e.g. "250-SIZE...")
      if (line.length >= 4 && line[3] === "-") {
        continue;
      }
      const resolve = this.waiter;
      this.waiter = null;
      resolve(line);
    }
  }

  readResponse(): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiter = null;
        reject(new Error("SMTP response timeout"));
      }, 10000);
      this.waiter = (line) => {
        clearTimeout(timer);
        resolve(line);
      };
      this.flushLines();
    });
  }

  async command(cmd: string, expectedPrefix: string): Promise<string> {
    this.socket.write(`${cmd}\r\n`);
    const resp = await this.readResponse();
    if (!resp.startsWith(expectedPrefix)) {
      throw new Error(`SMTP error on command: ${resp}`);
    }
    return resp;
  }

  upgradeToTls(servername: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.removeAllListeners("data");
      const tlsSock = tls.connect(
        { socket: this.socket as net.Socket, servername },
        () => {
          this.socket = tlsSock;
          this.buffer = "";
          this.attachListeners(tlsSock);
          resolve();
        }
      );
      tlsSock.on("error", reject);
    });
  }

  close() {
    try {
      this.socket.end();
    } catch {
      // ignore
    }
  }
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<void> {
  const cfg = await getSmtpConfig();
  if (!cfg) {
    throw new Error("Email service is not configured on the server.");
  }

  const rawSocket = await new Promise<net.Socket | tls.TLSSocket>((resolve, reject) => {
    const onErr = (err: Error) => reject(err);
    if (cfg.implicitTls) {
      const s = tls.connect({ host: cfg.host, port: cfg.port, servername: cfg.host }, () => {
        s.off("error", onErr);
        resolve(s);
      });
      s.on("error", onErr);
    } else {
      const s = net.connect({ host: cfg.host, port: cfg.port }, () => {
        s.off("error", onErr);
        resolve(s);
      });
      s.on("error", onErr);
    }
  });

  const client = new SimpleSmtpClient(rawSocket);
  try {
    const greeting = await client.readResponse();
    if (!greeting.startsWith("220")) {
      throw new Error(`SMTP greeting failed: ${greeting}`);
    }

    await client.command("EHLO new.fashionalley.co.in", "250");
    if (!cfg.implicitTls) {
      await client.command("STARTTLS", "220");
      await client.upgradeToTls(cfg.host);
      await client.command("EHLO new.fashionalley.co.in", "250");
    }

    await client.command("AUTH LOGIN", "334");
    await client.command(Buffer.from(cfg.username, "utf8").toString("base64"), "334");
    await client.command(Buffer.from(cfg.password, "utf8").toString("base64"), "235");

    await client.command(`MAIL FROM:<${cfg.fromEmail}>`, "250");
    await client.command(`RCPT TO:<${params.to}>`, "250");
    await client.command("DATA", "354");

    const boundary = `fa_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const safeSubject = params.subject.replace(/[\r\n]+/g, " ");
    const message = [
      `From: Fashion Alley <${cfg.fromEmail}>`,
      `To: <${params.to}>`,
      `Subject: ${safeSubject}`,
      `MIME-Version: 1.0`,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="utf-8"`,
      ``,
      params.text,
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset="utf-8"`,
      ``,
      params.html,
      ``,
      `--${boundary}--`,
      `.`,
    ].join("\r\n");

    await client.command(message, "250");
    await client.command("QUIT", "221").catch(() => {});
  } finally {
    client.close();
  }
}
