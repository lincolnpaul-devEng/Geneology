export function WhatsAppFloatingButton() {
  const whatsappUrl =
    'https://wa.me/254715996213?text=Hi%20Tedora%20Team%2C%20I%20have%20questions%20regarding%20your%20services%20and%20upcoming%20intake%20slots.';

  return (
    <div
      className="fixed z-[99999] flex flex-col items-end select-none"
      style={{
        bottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
        right: 'max(16px, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Desktop/tablet tooltip — hidden on small phones so cards & pricing stay unobstructed */}
      <div
        className="hidden md:block relative mb-2.5 px-3 py-2 rounded-lg bg-[#121413] border border-white/15 shadow-[0_4px_16px_rgba(0,0,0,0.4)] max-w-[220px]"
      >
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: 'none', display: 'block' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#25D366',
                display: 'inline-block',
                flexShrink: 0,
              }}
            />
            <span
              style={{
                color: '#ffffff',
                fontFamily: '"Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
                fontWeight: 600,
                fontSize: '11px',
                letterSpacing: '-0.01em',
                lineHeight: '1.2em',
              }}
            >
              Have Questions?
            </span>
          </div>
          <p
            style={{
              color: 'rgba(255, 255, 255, 0.65)',
              fontFamily: '"Mona Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              fontWeight: 400,
              fontSize: '10.5px',
              lineHeight: '1.3em',
              margin: 0,
              padding: 0,
            }}
          >
            Chat directly with us on WhatsApp
          </p>
        </a>

        {/* Downward tooltip caret */}
        <div
          style={{
            position: 'absolute',
            bottom: '-4px',
            right: '20px',
            width: '8px',
            height: '8px',
            backgroundColor: '#121413',
            borderRight: '1px solid rgba(255, 255, 255, 0.12)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
            transform: 'rotate(45deg)',
          }}
        />
      </div>

      {/* WhatsApp Button using transparent whatsapplogo.png */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Ask questions on WhatsApp"
        className="inline-flex items-center justify-center no-underline transition-transform duration-150 hover:scale-105 active:scale-95"
      >
        <img
          src="/whatsapplogo.png"
          alt="WhatsApp"
          width={52}
          height={52}
          className="w-12 h-12 sm:w-[52px] sm:h-[52px] block object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
        />
      </a>
    </div>
  );
}
