import type { Metadata } from 'next';
import AuthCallback from '@/components/login/AuthCallback';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = { title: `Signing in · ${BRAND.name}` };

/** Magic-link return trip; the exchange itself happens in the client shell. */
export default function AuthCallbackPage() {
  return <AuthCallback />;
}
