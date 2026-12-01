import { ShoppingShell } from '@/components/shopping/ShoppingShell';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Shopping Agent · FounderOS',
  description: 'Autonomous multi-site shopping agent with live cloud browser control.',
};

export default function ShoppingPage() {
  return <ShoppingShell />;
}
