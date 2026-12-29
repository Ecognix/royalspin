import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { ADMIN_PHONES } from '../../../../lib/auth-constants'
import { clearSessionCookie, getSession, isSameOrigin, setSessionCookie, verifyPassword } from '../../../../lib/server-auth'
import { getServiceSupabase } from '../../../../lib/server-supabase'

export const runtime = 'nodejs'

function isMissingSessionColumnError(error) {
  const msg = String(error?.message || '')
  return error?.code === '42703' || error?.code === 'PGRST204' || msg.includes('session_token')
}

export async function GET(request) {
  const role = new URL(request.url).searchParams.get('role') === 'admin' ? 'admin' : 'player'
  const session = getSession(role)
  if (!session) {
    return NextResponse.json({ valid: false, reason: 'no_session' }, { status: 401 })
  }
  try {
    const supabase = getServiceSupabase()
    const { data: user, error } = await supabase
      .from('users')
      .select('id, session_token, is_banned, is_admin')
      .eq('id', session.userId)
      .maybeSingle()
    if (error) {
      if (isMissingSessionColumnError(error)) {
        return NextResponse.json({ valid: true, legacy: true })
      }
      throw error
    }
    if (!user) {
      return NextResponse.json({ valid: false, reason: 'user_deleted' }, { status: 401 })
    }
    if (role === 'player' && user.is_banned) {
      return NextResponse.json({ valid: false, reason: 'banned' }, { status: 403 })
    }
    if (role === 'admin' && user.is_admin !== true) {
      return NextResponse.json({ valid: false, reason: 'not_admin' }, { status: 403 })
    }
    if (user.session_token && session.sessionToken && user.session_token !== session.sessionToken) {
      return NextResponse.json({ valid: false, reason: 'session_replaced' }, { status: 401 })
    }
    return NextResponse.json({ valid: true }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Session verify error:', error)
    return NextResponse.json({ valid: true, error: 'check_unavailable' })
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  }

  let input
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid sign-in request.' }, { status: 400 })
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return NextResponse.json({ error: 'Invalid sign-in request.' }, { status: 400 })
  }

  const phone = String(input.phone || '').trim()
  const password = String(input.password || '')
  const role = input.role === 'admin' ? 'admin' : 'player'
  if (!phone || !password) {
    return NextResponse.json({ error: 'Enter phone and password.' }, { status: 400 })
  }
  if (role === 'admin' && !ADMIN_PHONES.includes(phone)) {
    return NextResponse.json({ error: 'Invalid admin credentials.' }, { status: 401 })
  }

  try {
    const supabase = getServiceSupabase()
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('phone', phone)
      .maybeSingle()
    if (error) throw error
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid phone or password.' }, { status: 401 })
    }
    if (role === 'admin' && user.is_admin !== true) {
      return NextResponse.json({ error: 'Invalid admin credentials.' }, { status: 401 })
    }
    if (role === 'player' && user.is_banned) {
      return NextResponse.json({ error: 'Account suspended. Contact support.' }, { status: 403 })
    }

    // Rotate session_token on every login so any previously logged-in device/browser is kicked out
    const sessionToken = randomUUID()
    const { error: tokenErr } = await supabase
      .from('users')
      .update({ session_token: sessionToken, updated_at: new Date().toISOString() })
      .eq('id', user.id)
    if (tokenErr) {
      if (!isMissingSessionColumnError(tokenErr)) throw tokenErr
    } else {
      user.session_token = sessionToken
    }

    const response = NextResponse.json({ user }, {
      headers: { 'Cache-Control': 'private, no-store' }
    })
    setSessionCookie(response, user.id, role, user.session_token || null)
    return response
  } catch (error) {
    console.error('Sign-in session error:', error)
    const missingKey = String(error?.message || '').includes('SUPABASE_SERVICE_ROLE_KEY')
    return NextResponse.json(
      { error: missingKey ? 'The server is missing SUPABASE_SERVICE_ROLE_KEY.' : 'Sign-in service is temporarily unavailable.' },
      { status: missingKey ? 503 : 500 }
    )
  }
}

export async function DELETE(request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  }

  const role = new URL(request.url).searchParams.get('role')
  if (role !== 'admin' && role !== 'player') {
    return NextResponse.json({ error: 'Invalid session role.' }, { status: 400 })
  }

  const response = NextResponse.json({ success: true })
  clearSessionCookie(response, role)
  return response
}
