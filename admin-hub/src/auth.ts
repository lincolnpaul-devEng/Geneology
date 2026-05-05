import { supabase } from './supabaseClient';

/**
 * Exponential backoff retry strategy
 * Implements jitter to prevent thundering herd
 */
function getExponentialBackoffDelay(attemptNumber: number, baseDelayMs = 100, maxDelayMs = 5000) {
  const exponentialDelay = Math.pow(2, attemptNumber) * baseDelayMs;
  const capped = Math.min(exponentialDelay, maxDelayMs);
  const jitter = capped * 0.25 * (Math.random() * 2 - 1);
  return Math.max(100, capped + jitter);
}

/**
 * Sleep utility for delays
 */
function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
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
  email: string | undefined,
  retryCount = 0,
  options = {
    maxRetries: 3,
    timeoutMs: 12000,
    baseDelayMs: 100,
    maxDelayMs: 5000,
  }
): Promise<{ isAuthorized: boolean, status: string }> {
  if (!email) {
    return { isAuthorized: false, status: 'error' };
  }
  
  const cleanEmail = email.trim().toLowerCase();

  const timeoutPromise = new Promise<{ isAuthorized: boolean, status: string }>((_, reject) =>
    setTimeout(() => reject(new Error('TIMEOUT')), options.timeoutMs)
  );

  const checkPromise = (async () => {
    try {
      const { data, error } = await supabase
        .from('tedora_admins')
        .select('email')
        .ilike('email', cleanEmail)
        .maybeSingle();

      if (error) {
        const isLockError =
          error.message &&
          (error.message.includes('Lock broken') || 
           error.message.includes('was released because another request stole it'));

        if (isLockError && retryCount < options.maxRetries) {
          const delayMs = getExponentialBackoffDelay(retryCount, options.baseDelayMs, options.maxDelayMs);
          await sleep(delayMs);
          return isUserAdmin(email, retryCount + 1, options);
        }
        throw error;
      }
      
      const isAuthorized = !!data;
      return isAuthorized;
    } catch (err) {
      throw err;
    }
  })();

  try {
    const result = await Promise.race([checkPromise, timeoutPromise]);
    if (typeof result === 'boolean') {
        return { isAuthorized: result, status: 'success' };
    }
    return result as { isAuthorized: boolean, status: string };
  } catch (err: any) {
    if (err.message === 'TIMEOUT') {
      return { isAuthorized: false, status: 'timeout' };
    }
    return { isAuthorized: false, status: 'error' };
  }
}
