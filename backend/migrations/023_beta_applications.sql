-- Lock-only fields satisfy PostgreSQL row-lock privileges without granting
-- permission to change campaign or participant primary keys.
ALTER TABLE public.beta_campaigns ADD COLUMN lock_marker BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.beta_participants ADD COLUMN lock_marker BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.beta_campaigns
  ADD COLUMN applications_open BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN approvals_open BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN activation_open BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN invite_required BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE public.beta_applications (
  id UUID PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES public.beta_campaigns(id),
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 200),
  email TEXT NOT NULL CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
  education_level TEXT NOT NULL CHECK (education_level IN ('school','secondary','university','postgraduate','self_learner')),
  intended_use TEXT NOT NULL CHECK (length(btrim(intended_use)) BETWEEN 10 AND 2000),
  lang TEXT NOT NULL CHECK (lang IN ('ar','en')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','active')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (campaign_id, email)
);
CREATE INDEX beta_applications_review_idx ON public.beta_applications(campaign_id, status, created_at);
CREATE TABLE public.beta_invitations (
  id UUID PRIMARY KEY,
  application_id UUID NOT NULL REFERENCES public.beta_applications(id),
  token_hash TEXT NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT statement_timestamp(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (statement_timestamp() + INTERVAL '72 hours'),
  consumed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  CHECK (expires_at > issued_at)
);
CREATE UNIQUE INDEX beta_invitations_outstanding_idx ON public.beta_invitations(application_id)
  WHERE consumed_at IS NULL AND revoked_at IS NULL;
CREATE TABLE public.beta_invitation_mail (
  invitation_id UUID PRIMARY KEY REFERENCES public.beta_invitations(id),
  encrypted_token TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','uncertain','cancelled')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE public.beta_review_events (
  id UUID PRIMARY KEY,
  application_id UUID REFERENCES public.beta_applications(id),
  campaign_id UUID NOT NULL REFERENCES public.beta_campaigns(id),
  admin_id BIGINT NOT NULL REFERENCES public.app_users(id),
  action TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(reason) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.oauth_flows ADD COLUMN beta_invitation_id UUID REFERENCES public.beta_invitations(id);
ALTER TABLE public.beta_participants ADD COLUMN application_id UUID UNIQUE REFERENCES public.beta_applications(id);
ALTER TABLE public.beta_participants ADD COLUMN google_subject TEXT UNIQUE;

REVOKE ALL ON public.beta_applications, public.beta_invitations, public.beta_invitation_mail,
  public.beta_review_events FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'edufusion_backend_runtime') THEN
    REVOKE UPDATE (id) ON public.beta_campaigns, public.beta_participants FROM edufusion_backend_runtime;
    GRANT UPDATE (lock_marker) ON public.beta_campaigns, public.beta_participants TO edufusion_backend_runtime;
    GRANT INSERT ON public.beta_campaigns, public.beta_participants, public.beta_allowances TO edufusion_backend_runtime;
    GRANT UPDATE (capacity, applications_open, approvals_open, activation_open, invite_required)
      ON public.beta_campaigns TO edufusion_backend_runtime;
    GRANT SELECT, INSERT ON public.beta_applications, public.beta_invitations,
      public.beta_invitation_mail, public.beta_review_events TO edufusion_backend_runtime;
    GRANT UPDATE (status) ON public.beta_applications TO edufusion_backend_runtime;
    GRANT UPDATE (consumed_at, revoked_at) ON public.beta_invitations TO edufusion_backend_runtime;
    GRANT UPDATE (encrypted_token, status, updated_at) ON public.beta_invitation_mail TO edufusion_backend_runtime;
  END IF;
END $$;
