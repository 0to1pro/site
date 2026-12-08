CREATE TABLE sends (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  sent_by       TEXT,
  from_addr     TEXT    NOT NULL,
  to_addrs      TEXT    NOT NULL,
  cc_addrs      TEXT,
  bcc_addrs     TEXT,
  reply_to      TEXT,
  subject       TEXT    NOT NULL,
  text_body     TEXT,
  html_body     TEXT,
  status        TEXT    NOT NULL CHECK (status IN ('sent', 'failed')),
  message_id    TEXT,
  error_code    TEXT,
  error_message TEXT
);

CREATE INDEX sends_created_at ON sends (created_at DESC);
