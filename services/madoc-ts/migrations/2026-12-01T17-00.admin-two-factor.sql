CREATE TABLE admin_two_factor_policy (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    required_since timestamptz
);

INSERT INTO admin_two_factor_policy DEFAULT VALUES;

CREATE TABLE user_two_factor (
    user_id integer PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    secret text,
    version uuid NOT NULL,
    reenrolment_required boolean NOT NULL DEFAULT false,
    last_step bigint NOT NULL,
    recovery_hashes text[] NOT NULL
);

CREATE TABLE two_factor_challenge (
    digest text PRIMARY KEY,
    user_id integer NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    site_slug text NOT NULL,
    purpose text NOT NULL CHECK (purpose IN ('login', 'setup')),
    expires_at timestamptz NOT NULL,
    secret text,
    redirect text
);

CREATE INDEX two_factor_challenge_expiry ON two_factor_challenge (expires_at);

CREATE TABLE two_factor_attempt (
    user_id integer PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
    window_start timestamptz NOT NULL,
    attempts integer NOT NULL
);

CREATE TABLE two_factor_audit (
    id bigserial PRIMARY KEY,
    actor_id integer,
    event text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
