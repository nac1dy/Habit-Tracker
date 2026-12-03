import type { AuthError } from '@supabase/supabase-js';
import { createSupabaseServerClient } from '@/app/backend/supabase/server';

// Auth business logic: talks to Supabase Auth and turns its errors into
// messages the UI can show directly. No React, no HTTP. The UI reaches this
// only through actions.ts.

export type AuthResult = { ok: true } | { ok: false; message: string };
export type SignUpResult =
  | { ok: true; needsEmailConfirmation: boolean }
  | { ok: false; message: string };

export const MIN_PASSWORD_LENGTH = 8;

const TOO_MANY_ATTEMPTS = 'Too many failed attempts. Please try again later.';

// Login with a limit of 5 wrong passwords per email and IP in 15 minutes.
// The counting happens in the database, see LOGIN_LIMIT.md.
export async function signIn(email: string, password: string, ip: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();

  // A blocked pair gets no further guess, not even with the right password
  const { data: blocked, error: checkError } = await supabase.rpc('is_login_blocked', {
    p_email: email,
    p_ip: ip,
  });
  // Fail closed: if the check itself breaks, nobody may guess unlimited
  if (checkError) return { ok: false, message: 'Something went wrong. Please try again.' };
  if (blocked) return { ok: false, message: TOO_MANY_ATTEMPTS };

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Only a wrong password counts; an unconfirmed email had the right one
    if (error.code === 'invalid_credentials') {
      const { error: recordError } = await supabase.rpc('record_failed_login', {
        p_email: email,
        p_ip: ip,
      });
      if (recordError) console.error('Could not record failed login:', recordError.message);
    }
    return { ok: false, message: toUserMessage(error) };
  }

  // Logged in now, so the database only lets us clear our own attempts.
  // The session cookies are already set by the server client.
  const { error: clearError } = await supabase.rpc('clear_login_attempts', { p_ip: ip });
  if (clearError) console.error('Could not clear login attempts:', clearError.message);

  return { ok: true };
}

export async function signUp(email: string, password: string): Promise<SignUpResult> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) return { ok: false, message: toUserMessage(error) };

  // "Confirm email" is on: no session until the user clicks the link in the mail
  return { ok: true, needsEmailConfirmation: !data.session };
}

export async function signOut(): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  return error ? { ok: false, message: toUserMessage(error) } : { ok: true };
}

// Maps Supabase error codes to text for the user. Login errors stay generic on
// purpose, so nobody can find out which emails have an account.
function toUserMessage(error: AuthError): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Email or password is incorrect.';
    case 'email_not_confirmed':
      return 'Please confirm your email first. Check your inbox for the link.';
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with this email already exists.';
    case 'weak_password':
      return 'This password is too weak. Please choose a stronger one.';
    case 'email_address_invalid':
      return 'Please enter a valid email address.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
