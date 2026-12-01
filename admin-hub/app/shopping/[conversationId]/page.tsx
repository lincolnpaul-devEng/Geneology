import { ShoppingShell } from '@/components/shopping/ShoppingShell';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Shopping Chat · FounderOS',
  description: 'Autonomous multi-site shopping conversation with live browser view.',
};

export default function ShoppingConversationPage({
  params,
}: {
  params: { conversationId: string };
}) {
  return <ShoppingShell conversationId={params.conversationId} />;
}
