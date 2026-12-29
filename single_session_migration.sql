-- Run once in the Supabase SQL Editor to enable single-device / single-session login.
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS session_token VARCHAR(128);
