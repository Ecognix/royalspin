-- Backfill outstanding deposit wagering from 1.5x to 0.5x.
-- Run once in the Supabase SQL Editor. Only deposits approved before the
-- 0.5x application rollout are included. The script aborts if a deposit was
-- already approved under the new rule, avoiding changes to its wager balance.
BEGIN;

CREATE TABLE IF NOT EXISTS public.royalspin_migrations (
  migration_key TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.royalspin_migrations
    WHERE migration_key = 'deposit_wager_multiplier_0_5_existing_balance'
  ) THEN
    IF EXISTS (
      SELECT 1
      FROM public.requests
      WHERE LOWER(type) = 'deposit'
        AND LOWER(status) = 'approved'
        AND COALESCE(updated_at, created_at) >= TIMESTAMPTZ '2026-12-31 18:03:45+05:30'
    ) THEN
      RAISE EXCEPTION 'A deposit was approved after the 0.5x rollout. Do not run this backfill until those new wager balances are handled separately.';
    END IF;

    WITH legacy_deposits AS (
      SELECT user_id, SUM(amount) AS deposit_total
      FROM public.requests
      WHERE LOWER(type) = 'deposit'
        AND LOWER(status) = 'approved'
        AND COALESCE(updated_at, created_at) < TIMESTAMPTZ '2026-12-31 18:03:45+05:30'
      GROUP BY user_id
    )
    UPDATE public.users AS account
    SET bonus_needed = GREATEST(
          0::NUMERIC,
          ROUND(COALESCE(account.bonus_needed, 0) - legacy_deposits.deposit_total, 2)
        ),
        updated_at = NOW()
    FROM legacy_deposits
    WHERE account.id = legacy_deposits.user_id;

    INSERT INTO public.royalspin_migrations (migration_key)
    VALUES ('deposit_wager_multiplier_0_5_existing_balance');
  END IF;
END
$$;

COMMIT;
