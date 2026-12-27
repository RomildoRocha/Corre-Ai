-- Chaves que identificam este site para os serviços de notificação. Criadas pelo servidor no primeiro uso.
CREATE TABLE push_keys (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL
);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_profile ON push_subscriptions (profile_id);

ALTER TABLE competitions ADD COLUMN result_sent BOOLEAN NOT NULL DEFAULT FALSE;
