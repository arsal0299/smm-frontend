'use client';

// Instant WhatsApp support button — opens a direct chat with support.
export default function WhatsAppFloat({ number, offsetBottom = true }) {
  if (!number) return null;
  const clean = String(number).replace(/[^0-9]/g, '');
  return (
    <a
      href={`https://wa.me/${clean}?text=${encodeURIComponent('Assalam-o-alaikum! I need help with my order.')}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className={`focus-ring fixed z-40 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/40 bg-[#1f4a3f] text-emerald-200 shadow-lift transition-transform hover:scale-110 ${offsetBottom ? 'bottom-5 left-5' : ''}`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 2a8 8 0 11-4.1 14.9l-.5-.3-2.9.8.8-2.8-.3-.5A8 8 0 0112 4zm-3.1 4.2c-.2 0-.5 0-.7.3-.2.3-.9.9-.9 2.1s.9 2.4 1 2.6c.1.2 1.8 2.9 4.5 3.9 2.2.9 2.7.7 3.2.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.2-.2-.5-.3l-1.8-.9c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.7-.3-1.4-.6-2.2-1.3-.6-.5-1-1.2-1.2-1.4-.1-.2 0-.4.1-.5l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5L9.7 8.6c-.2-.4-.4-.4-.5-.4h-.3z" />
      </svg>
    </a>
  );
}
