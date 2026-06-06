/**
 * sync2va-app/src/lib/api.js
 * ─────────────────────────────────────────────────────────────
 * All database interactions live here.
 * Every function returns { data, error } — the caller decides
 * how to handle errors (show a message, log, etc.)
 * ─────────────────────────────────────────────────────────────
 */
import { supabase } from './supabase'
import bcrypt from 'bcryptjs'

const SALT_ROUNDS = 10

// ── Helpers ───────────────────────────────────────────────────
const hashPw   = (pw)        => bcrypt.hash(pw, SALT_ROUNDS)
const checkPw  = (pw, hash)  => bcrypt.compare(pw, hash)

// ── BLOCKLIST ─────────────────────────────────────────────────
export async function isBlocked(email) {
  const { data } = await supabase
    .from('blocklist')
    .select('id')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle()
  return !!data
}

export async function getBlocklist() {
  return supabase.from('blocklist').select('*').order('blocked_at', { ascending: false })
}

export async function blockEmail(email, name = '') {
  const em = email.toLowerCase().trim()
  // Remove from students first
  await supabase.from('students').delete().eq('email', em)
  return supabase.from('blocklist').upsert({ email: em, name }, { onConflict: 'email' })
}

export async function unblockEmail(email) {
  return supabase.from('blocklist').delete().eq('email', email.toLowerCase().trim())
}

// ── ADMINS ────────────────────────────────────────────────────
export async function signInAdmin(email, password) {
  const em = email.toLowerCase().trim()
  const blocked = await isBlocked(em)
  if (blocked) return { data: null, error: 'This email has been blocked.' }

  const { data: admin, error } = await supabase
    .from('admins')
    .select('*')
    .eq('email', em)
    .maybeSingle()

  if (error || !admin) return { data: null, error: 'No admin account found with that email.' }

  const match = await checkPw(password, admin.password)
  if (!match) return { data: null, error: 'Incorrect password.' }

  return { data: admin, error: null }
}

export async function getAdmins() {
  return supabase.from('admins').select('id, email, name, super_admin, created_at').order('created_at')
}

export async function createAdmin({ email, password, name }) {
  const em = email.toLowerCase().trim()
  const { data: existing } = await supabase.from('admins').select('id').eq('email', em).maybeSingle()
  if (existing) return { data: null, error: 'An admin with this email already exists.' }
  const hash = await hashPw(password)
  return supabase.from('admins').insert({ email: em, password: hash, name, super_admin: false }).select().single()
}

export async function deleteAdmin(id) {
  return supabase.from('admins').delete().eq('id', id)
}

export async function updateAdminPassword(email, newPassword) {
  const hash = await hashPw(newPassword)
  return supabase.from('admins').update({ password: hash }).eq('email', email.toLowerCase().trim())
}

// ── STUDENTS ──────────────────────────────────────────────────
export async function signInStudent(email, password) {
  const em = email.toLowerCase().trim()
  const blocked = await isBlocked(em)
  if (blocked) return { data: null, error: 'This email has been blocked. Please contact support.' }

  const { data: student, error } = await supabase
    .from('students')
    .select('*')
    .eq('email', em)
    .maybeSingle()

  if (error || !student) return { data: null, error: 'No account found. Please create an account.' }

  const match = await checkPw(password, student.password)
  if (!match) return { data: null, error: 'Incorrect password.' }

  return { data: student, error: null }
}

export async function createStudent({ name, email, phone, course, password }) {
  const em = email.toLowerCase().trim()

  const blocked = await isBlocked(em)
  if (blocked) return { data: null, error: 'This email has been blocked.' }

  const { data: adminCheck } = await supabase.from('admins').select('id').eq('email', em).maybeSingle()
  if (adminCheck) return { data: null, error: 'This email is already registered as an admin account.' }

  const { data: existing } = await supabase.from('students').select('id').eq('email', em).maybeSingle()
  if (existing) return { data: null, error: 'An account already exists with this email. Please Sign In.' }

  const hash = await hashPw(password)
  return supabase
    .from('students')
    .insert({ name, email: em, phone, course, password: hash })
    .select()
    .single()
}

export async function getStudents() {
  return supabase.from('students').select('*').order('created_at', { ascending: false })
}

export async function updateStudentProgress(email, fields) {
  return supabase.from('students').update(fields).eq('email', email.toLowerCase().trim())
}

export async function deleteStudent(id) {
  return supabase.from('students').delete().eq('id', id)
}

export async function deleteStudents(ids) {
  return supabase.from('students').delete().in('id', ids)
}

export async function updateStudentPassword(email, newPassword) {
  const hash = await hashPw(newPassword)
  return supabase.from('students').update({ password: hash }).eq('email', email.toLowerCase().trim())
}

// ── VIDEOS ────────────────────────────────────────────────────
export async function getVideos() {
  const { data, error } = await supabase.from('videos').select('*')
  if (error) return {}
  return Object.fromEntries((data || []).map(v => [v.course, v.url]))
}

export async function saveVideo(course, url) {
  return supabase
    .from('videos')
    .update({ url, updated_at: new Date().toISOString() })
    .eq('course', course)
}

// ── RESET TOKENS ──────────────────────────────────────────────
export async function createResetToken(email, isAdmin) {
  const em = email.toLowerCase().trim()

  // Check account exists
  if (isAdmin) {
    const { data } = await supabase.from('admins').select('id').eq('email', em).maybeSingle()
    if (!data) return { token: null, error: 'No admin account found with that email.' }
  } else {
    const { data } = await supabase.from('students').select('id').eq('email', em).maybeSingle()
    if (!data) return { token: null, error: 'No account found with that email.' }
  }

  // Remove old tokens for this email
  await supabase.from('reset_tokens').delete().eq('email', em).eq('is_admin', isAdmin)

  const token = Math.random().toString(36).slice(2, 8).toUpperCase()
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()

  const { error } = await supabase
    .from('reset_tokens')
    .insert({ email: em, token, is_admin: isAdmin, expires_at: expiresAt })

  return { token, error: error ? error.message : null }
}

export async function verifyResetToken(email, token, isAdmin) {
  const { data, error } = await supabase
    .from('reset_tokens')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .eq('token', token.toUpperCase())
    .eq('is_admin', isAdmin)
    .maybeSingle()

  if (error || !data) return { valid: false, error: 'Invalid reset code.' }
  if (new Date(data.expires_at) < new Date()) return { valid: false, error: 'Reset code has expired. Please request a new one.' }
  return { valid: true, error: null }
}

export async function consumeResetToken(email, isAdmin) {
  return supabase
    .from('reset_tokens')
    .delete()
    .eq('email', email.toLowerCase().trim())
    .eq('is_admin', isAdmin)
}
