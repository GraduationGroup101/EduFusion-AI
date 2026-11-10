# Phase 2 launch review follow-ups

This change stacks on unmerged PR 67 at 433741a. It adds no migration.

PRIVATE_BETA_ACTIVATION_LAUNCH_ENABLED defaults false. New activation checks it
before starting a transaction and again after acquiring the campaign lock.
Campaign activation_open and the application admission flag remain independent
requirements. The gate is an operational approval switch. It must stay off
until the complete Phase 3 implementation is approved and deployed.

The existing Google identity branch runs before new activation and retains
ordinary login/link behavior. Regression tests cover a closed gate, a gate
closed after OAuth starts, unchanged account/participant counts, an unconsumed
invitation and existing identity sign-in while the gate is closed.
Only synthetic tests turn this flag on.

The public Request Free Beta Access link requires global admission and at least
one accepting campaign returned by the server. With no accepting campaigns,
Admin navigation remains available to authorized Admin users for configuration.
Tests cover public hiding, public availability and Admin configuration access.

No deployed environment settings are changed by this PR. The rollout sequence
continues to hold migrations and promotion for independent approval.
