import React, { useState } from 'react';

export function WhatsAppFloatingButton() {
  const [isHovered, setIsHovered] = useState(false);
  const whatsappUrl =
    'https://wa.me/254715996213?text=Hi%20Tedora%20Team%2C%20I%20have%20questions%20regarding%20your%20services%20and%20upcoming%20intake%20slots.';

  return (
    <div
      className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-[99999] flex flex-col items-end select-none"
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 99999,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Tooltip above WhatsApp button - clean, human-crafted engineering UI */}
      <div
        style={{
          position: 'relative',
          marginBottom: '10px',
          padding: '8px 12px',
          borderRadius: '8px',
          backgroundColor: '#121413',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
          maxWidth: '220px',
          pointerEvents: 'auto',
        }}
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
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          textDecoration: 'none',
          transition: 'transform 0.15s ease-out, filter 0.15s ease-out',
          transform: isHovered ? 'scale(1.06)' : 'scale(1)',
        }}
      >
        <img
          src="/whatsapplogo.png"
          alt="WhatsApp"
          width={52}
          height={52}
          style={{
            width: '52px',
            height: '52px',
            display: 'block',
            objectFit: 'contain',
            filter: isHovered
              ? 'drop-shadow(0 6px 20px rgba(37, 211, 102, 0.45))'
              : 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.5))',
          }}
        />
      </a>
    </div>
  );
}
