'use client';

import {
  AlertTriangle,
  Bot,
  Check,
  ChevronDown,
  ExternalLink,
  Hand,
  Loader2,
  RotateCw,
  ShoppingCart,
  Star,
  X,
} from 'lucide-react';
import type {
  ShoppingMessageWithRun,
  ShoppingProduct,
  ShoppingRunWithSteps,
} from '@/lib/shopping/types';

type RunStepUI = { label: string; status: 'done' | 'active' | 'error' };
type NoticeData = { kind: 'help' | 'error'; text: string };

export type MessageActions = {
  onTakeControl: () => void;
  onRetry: () => void;
  onCheckout: () => void;
  onAddToCart: (product: ShoppingProduct) => void;
};

function formatPrice(price: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(price);
}

function formatDuration(ms: number): string {
  const secs = Math.max(1, Math.round(ms / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return rem ? `${mins}m ${rem}s` : `${mins}m`;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function stepsOf(run: ShoppingRunWithSteps): RunStepUI[] {
  const steps: RunStepUI[] = run.steps.map((step, i) => ({
    label: step.label,
    status:
      step.kind === 'error'
        ? 'error'
        : run.status === 'running' && i === run.steps.length - 1
          ? 'active'
          : 'done',
  }));
  if (run.status === 'cancelled') steps.push({ label: 'Stopped by you', status: 'error' });
  return steps;
}

function noticeOf(run: ShoppingRunWithSteps): NoticeData | undefined {
  if (run.status === 'paused_for_user' && run.helpRequest) {
    return { kind: 'help', text: run.helpRequest };
  }
  if (run.status === 'failed') {
    const refund = run.countsTowardQuota ? '' : ' This run was not counted against your monthly quota.';
    return { kind: 'error', text: `${run.error ?? 'Something went wrong.'}${refund}` };
  }
  return undefined;
}

export function MessageItem({
  message,
  products,
  isLatest,
  actions,
}: {
  message: ShoppingMessageWithRun;
  products: Map<string, ShoppingProduct>;
  isLatest: boolean;
  actions: MessageActions;
}) {
  if (message.role === 'user') {
    return (
      <div className="ml-auto w-fit max-w-[85%] rounded-md-t rounded-br-none border border-os-border-strong bg-os-surface2 px-4 py-2.5 text-sm leading-relaxed text-os-text whitespace-pre-wrap">
        {message.text}
      </div>
    );
  }

  const { run } = message;
  const steps = run ? stepsOf(run) : [];
  const duration = run?.endedAt ? formatDuration(run.endedAt - run.startedAt) : undefined;
  const isWorking = run?.status === 'running' && !message.text;
  const notice = run ? noticeOf(run) : undefined;
  const pick = (ids?: string[] | null) =>
    (ids ?? []).flatMap((id) => {
      const p = products.get(id);
      return p ? [p] : [];
    });

  return (
    <div className="flex gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-os-border-strong bg-os-surface2 text-os-accent">
        <Bot className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3.5">
        {steps.length > 0 && <RunSteps steps={steps} duration={duration} />}
        {isWorking && <TypingDots />}
        {message.text && (
          <p className="text-sm leading-relaxed text-os-text whitespace-pre-wrap">{message.text}</p>
        )}
        {message.productIds && (
          <ProductGrid
            items={pick(message.productIds)}
            bestPickId={message.bestPickId}
            onAddToCart={actions.onAddToCart}
          />
        )}
        {message.comparisonIds && <ComparisonTable items={pick(message.comparisonIds)} />}
        {message.cart && (
          <CartSummary items={message.cart} products={products} onCheckout={actions.onCheckout} />
        )}
        {notice && <Notice notice={notice} actions={actions} showAction={isLatest} />}
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <span className="flex gap-1 py-1" aria-label="Agent is working">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-os-muted"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

function StepIcon({ status }: { status: RunStepUI['status'] }) {
  if (status === 'active') return <Loader2 className="h-3.5 w-3.5 animate-spin text-os-accent" />;
  if (status === 'error') {
    return (
      <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-os-err/20 text-os-err">
        <X className="h-2.5 w-2.5" strokeWidth={3} />
      </span>
    );
  }
  return (
    <span className="grid h-3.5 w-3.5 place-items-center rounded-full bg-os-accent/20 text-os-accent">
      <Check className="h-2.5 w-2.5" strokeWidth={3} />
    </span>
  );
}

function RunSteps({ steps, duration }: { steps: RunStepUI[]; duration?: string }) {
  const list = (
    <ul className="space-y-2 pt-2">
      {steps.map((step, i) => (
        <li key={i} className="flex items-center gap-2.5 text-xs text-os-muted">
          <StepIcon status={step.status} />
          <span
            className={
              step.status === 'active'
                ? 'text-os-text'
                : step.status === 'error'
                  ? 'text-os-err'
                  : 'text-os-muted'
            }
          >
            {step.label}
          </span>
        </li>
      ))}
    </ul>
  );

  if (!duration) {
    return (
      <div className="rounded-md-t border border-os-border bg-os-bg2 px-3.5 pt-1 pb-3">
        {list}
      </div>
    );
  }

  return (
    <details className="group rounded-md-t border border-os-border bg-os-bg2 px-3.5 py-2.5">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-os-muted transition-colors hover:text-os-text [&::-webkit-details-marker]:hidden">
        <StepIcon status={steps.some((s) => s.status === 'error') ? 'error' : 'done'} />
        Browsed for {duration} · {steps.length} steps
        <ChevronDown className="ml-auto h-3.5 w-3.5 transition-transform group-open:rotate-180" />
      </summary>
      {list}
    </details>
  );
}

function ProductImage({ product, className }: { product: ShoppingProduct; className: string }) {
  if (!product.imageUrl) {
    return (
      <div className={`${className} grid place-items-center bg-os-surface2 text-[11px] font-mono text-os-dim`}>
        {product.retailer.toUpperCase()}
      </div>
    );
  }
  return <img src={product.imageUrl} alt={product.title} className={className} />;
}

function ProductGrid({
  items,
  bestPickId,
  onAddToCart,
}: {
  items: ShoppingProduct[];
  bestPickId?: string | null;
  onAddToCart: (product: ShoppingProduct) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map((product) => {
          const isBest = product.id === bestPickId;
          return (
            <article
              key={product.id}
              className={`group relative flex flex-col rounded-md-t border p-2.5 transition-colors ${
                isBest
                  ? 'border-os-accent/55 bg-os-accent/5'
                  : 'border-os-border bg-os-surface2 hover:border-os-border-strong'
              }`}
            >
              {isBest && (
                <span className="absolute top-3.5 left-3.5 z-10 rounded-sm-t bg-os-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-os-ink">
                  Best pick
                </span>
              )}
              <span className="absolute top-3.5 right-3.5 z-10 rounded-sm-t border border-os-border bg-os-bg/90 px-1.5 py-0.5 text-[10px] font-mono uppercase text-os-muted">
                {product.retailer}
              </span>
              <ProductImage
                product={product}
                className="aspect-square w-full rounded-sm-t bg-os-surface object-contain"
              />
              <h4 className="mt-2.5 line-clamp-2 text-xs leading-snug font-medium text-os-text">
                {product.title}
              </h4>
              <div className="mt-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-os-text">{formatPrice(product.price)}</span>
                {product.rating !== null && (
                  <span className="flex items-center gap-1 text-[11px] text-os-muted">
                    <Star className="h-3 w-3 fill-current text-os-warn" />
                    {product.rating}
                    {product.reviewCount !== null && ` (${product.reviewCount.toLocaleString()})`}
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onAddToCart(product)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm-t border border-os-border-strong bg-os-surface px-2 py-1.5 text-[11.5px] font-medium text-os-text transition-colors hover:border-os-accent hover:text-os-accent"
                >
                  <ShoppingCart className="h-3 w-3" />
                  Add to cart
                </button>
                <a
                  href={product.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${product.title} on ${product.retailer}`}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-sm-t border border-os-border bg-os-surface text-os-muted transition-colors hover:border-os-border-strong hover:text-os-text"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
      <p className="text-[11px] text-os-dim">Prices as of {formatTime(items[0].createdAt)}</p>
    </div>
  );
}

function ComparisonTable({ items }: { items: ShoppingProduct[] }) {
  if (items.length === 0) return null;
  const specKeys = [...new Set(items.flatMap((p) => Object.keys(p.specs ?? {})))];
  const rows: { label: string; value: (p: ShoppingProduct) => string }[] = [
    { label: 'Store', value: (p) => p.retailer.toUpperCase() },
    { label: 'Price', value: (p) => formatPrice(p.price) },
    { label: 'Rating', value: (p) => (p.rating !== null ? `${p.rating} / 5` : '—') },
    ...specKeys.map((key) => ({ label: key, value: (p: ShoppingProduct) => p.specs?.[key] ?? '—' })),
  ];

  return (
    <div className="overflow-x-auto rounded-md-t border border-os-border bg-os-bg2">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-os-border">
            <th className="w-1/4 p-2.5 text-left font-mono text-[11px] text-os-dim">Spec</th>
            {items.map((p) => (
              <th key={p.id} className="p-2.5 text-left font-medium text-os-text">
                <div className="flex items-center gap-2">
                  <ProductImage product={p} className="h-8 w-8 shrink-0 rounded-sm-t object-contain" />
                  <span className="line-clamp-2 text-[11.5px] leading-snug">{p.title}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-os-hairline last:border-0">
              <td className="p-2.5 text-[11px] text-os-muted">{row.label}</td>
              {items.map((p) => (
                <td key={p.id} className="p-2.5 text-xs text-os-text">
                  {row.value(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CartSummary({
  items,
  products,
  onCheckout,
}: {
  items: NonNullable<ShoppingMessageWithRun['cart']>;
  products: Map<string, ShoppingProduct>;
  onCheckout: () => void;
}) {
  const lines = items.flatMap((item) => {
    const product = products.get(item.productId);
    return product ? [{ ...item, product }] : [];
  });
  const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);

  return (
    <div className="rounded-md-t border border-os-border bg-os-surface2 p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-os-text">
        <ShoppingCart className="h-4 w-4 text-os-accent" />
        Your store cart
      </div>
      <ul className="mt-3 space-y-2.5">
        {lines.map(({ productId, quantity, product: p }) => (
          <li key={productId} className="flex items-center gap-3">
            <ProductImage product={p} className="h-10 w-10 shrink-0 rounded-sm-t object-contain" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-os-text">{p.title}</p>
              <p className="text-[11px] text-os-muted">
                {p.retailer} · Qty {quantity}
              </p>
            </div>
            <span className="text-xs font-semibold text-os-text">
              {formatPrice(p.price * quantity)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-os-hairline pt-2.5 text-xs">
        <span className="text-os-muted">Subtotal</span>
        <span className="font-semibold text-os-text">{formatPrice(subtotal)}</span>
      </div>
      <button
        type="button"
        onClick={onCheckout}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-sm-t bg-os-accent px-3 py-2 text-xs font-medium text-os-ink hover:bg-os-accent2"
      >
        <Hand className="h-3.5 w-3.5" />
        Go to checkout
      </button>
      <p className="mt-2 text-center text-[11px] text-os-dim">
        You finish checkout yourself in the live browser.
      </p>
    </div>
  );
}

function Notice({
  notice,
  actions,
  showAction,
}: {
  notice: NoticeData;
  actions: MessageActions;
  showAction: boolean;
}) {
  const help = notice.kind === 'help';
  return (
    <div
      className={`rounded-md-t border p-3.5 ${
        help ? 'border-os-warn/40 bg-os-warn/10' : 'border-os-err/35 bg-os-err/10'
      }`}
    >
      <div className="flex gap-2.5">
        {help ? (
          <Hand className="mt-0.5 h-4 w-4 shrink-0 text-os-warn" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-os-err" />
        )}
        <p className="text-xs leading-relaxed text-os-text">{notice.text}</p>
      </div>
      {showAction && (
        <button
          type="button"
          onClick={help ? actions.onTakeControl : actions.onRetry}
          className="mt-2.5 ml-6 inline-flex items-center gap-1.5 rounded-sm-t border border-os-border-strong bg-os-surface px-2.5 py-1 text-[11.5px] font-medium text-os-text hover:bg-os-surface2"
        >
          {help ? <Hand className="h-3 w-3" /> : <RotateCw className="h-3 w-3" />}
          {help ? 'Take control' : 'Try again'}
        </button>
      )}
    </div>
  );
}
