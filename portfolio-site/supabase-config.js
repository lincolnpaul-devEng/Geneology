// supabase-config.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

let _supabase = null
try {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    _supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  } else {
    console.warn('[supabase-config] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY — Supabase disabled. Contact form will still work.')
  }
} catch (err) {
  console.warn('[supabase-config] Failed to initialize Supabase client:', err.message)
}
export const supabase = _supabase

/**
 * Logger service for external monitoring
 * Sends errors to configured monitoring service (e.g., Sentry, LogRocket)
 */
const ErrorLogger = {
  init() {
    // Initialize log service here if available (e.g., Sentry)
    if (window.__LOG_SERVICE__) {
      console.debug('[Logger] Monitoring service initialized')
    }
  },

  log(level, context, message, error = null) {
    const timestamp = new Date().toISOString()
    const logEntry = {
      timestamp,
      level,
      context,
      message,
      error: error ? {
        name: error.name,
        message: error.message,
        stack: error.stack,
      } : null,
      url: typeof window !== 'undefined' ? window.location.href : 'server',
    }

    // Console logging
    const consoleMethod = level === 'error' ? 'error' : level === 'warn' ? 'warn' : 'log'
    console[consoleMethod](`[${context}] ${message}`, error || '')

    // External monitoring service
    if (window.__LOG_SERVICE__ && typeof window.__LOG_SERVICE__.captureException === 'function' && error) {
      window.__LOG_SERVICE__.captureException(error, {
        contexts: { app: { context, message } },
      })
    }

    // Could also send to custom API endpoint here
    // await fetch('/api/logs', { method: 'POST', body: JSON.stringify(logEntry) })
  },

  error(context, message, error) {
    this.log('error', context, message, error)
  },

  warn(context, message) {
    this.log('warn', context, message)
  },

  info(context, message) {
    this.log('info', context, message)
  },
}

/**
 * Exponential backoff retry strategy
 * Implements jitter to prevent thundering herd
 */
function getExponentialBackoffDelay(attemptNumber, baseDelayMs = 100, maxDelayMs = 5000) {
  // Exponential: 2^attempt * baseDelayMs
  const exponentialDelay = Math.pow(2, attemptNumber) * baseDelayMs
  const capped = Math.min(exponentialDelay, maxDelayMs)
  // Add jitter: ±25% of the delay
  const jitter = capped * 0.25 * (Math.random() * 2 - 1)
  return Math.max(100, capped + jitter)
}

/**
 * Sleep utility for delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function fetchTedoraProjects() {
  try {
    const { data, error } = await supabase
      .from('tedora_projects')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (error) {
      ErrorLogger.error('fetchTedoraProjects', 'Failed to fetch projects', error)
      return []
    }
    return data
  } catch (err) {
    ErrorLogger.error('fetchTedoraProjects', 'Unexpected error fetching projects', err)
    return []
  }
}

export async function fetchTedoraInsights() {
  try {
    const { data, error } = await supabase
      .from('tedora_insights')
      .select('*')
      .order('created_at', { ascending: false })
    
    if (error) {
      ErrorLogger.error('fetchTedoraInsights', 'Failed to fetch insights', error)
      return []
    }
    return data
  } catch (err) {
    ErrorLogger.error('fetchTedoraInsights', 'Unexpected error fetching insights', err)
    return []
  }
}

/**
 * Check if user is an admin
 * Implements exponential backoff retry strategy for transient failures
 * @param {string} email - User email to check
 * @param {number} retryCount - Current retry attempt (internal)
 * @param {object} options - Configuration options
 * @returns {Promise<{isAuthorized: boolean, status: string}>}
 */
export async function isUserAdmin(
  email,
  retryCount = 0,
  options = {
    maxRetries: 3,
    timeoutMs: 12000,
    baseDelayMs: 100,
    maxDelayMs: 5000,
  }
) {
  if (!email) {
    ErrorLogger.info('isUserAdmin', 'Rejecting admin check: empty email')
    return { isAuthorized: false, status: 'error' }
  }
  
  const cleanEmail = email.trim().toLowerCase()

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('TIMEOUT')), options.timeoutMs)
  )

  const checkPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from('tedora_admins')
        .select('email')
        .ilike('email', cleanEmail)
        .maybeSingle()

      if (error) {
        const isLockError =
          error.message &&
          (error.message.includes('Lock broken') || 
           error.message.includes('was released because another request stole it'))

        if (isLockError && retryCount < options.maxRetries) {
          ErrorLogger.warn(
            'isUserAdmin',
            `Database lock detected, retrying (attempt ${retryCount + 1}/${options.maxRetries})`
          )
          const delayMs = getExponentialBackoffDelay(retryCount, options.baseDelayMs, options.maxDelayMs)
          await sleep(delayMs)
          return isUserAdmin(email, retryCount + 1, options)
        }
        throw error
      }
      
      const isAuthorized = !!data
      ErrorLogger.info(
        'isUserAdmin',
        `Authorization check: ${isAuthorized ? 'authorized' : 'not authorized'}`
      )
      return isAuthorized
    } catch (err) {
      throw err
    }
  })()

  try {
    const result = await Promise.race([checkPromise, timeoutPromise])
    return { isAuthorized: result, status: 'success' }
  } catch (err) {
    if (err.message === 'TIMEOUT') {
      ErrorLogger.warn('isUserAdmin', `Authorization check timeout after ${options.timeoutMs}ms`)
      return { isAuthorized: false, status: 'timeout' }
    }
    ErrorLogger.error('isUserAdmin', 'Authorization check failed', err)
    return { isAuthorized: false, status: 'error' }
  }
}
