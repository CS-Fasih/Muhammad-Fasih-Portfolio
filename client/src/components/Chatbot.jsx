import { useState, useRef, useEffect } from 'react';
import DOMPurify from 'dompurify';
import { hasFinePointer } from '../hooks/useMotion';

function isAllowedChatLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    return (
      (url.hostname === 'github.com' && url.pathname.startsWith('/CS-Fasih/'))
      || (url.hostname === 'linkedin.com' || url.hostname === 'www.linkedin.com')
      || url.hostname === 'muhammadfasih.vercel.app'
      || (url.hostname === 'fiverr.com' && url.pathname.startsWith('/cs_fasih'))
    );
  } catch {
    return false;
  }
}

// Simple markdown-to-HTML renderer for bot responses
function renderMarkdown(text) {
  let html = text
    // Code blocks
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    // Inline code
    .replace(/`([^`]+)`/g, '<code class="chatbot-inline-code">$1</code>')
    // Bold
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    // Italic
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, href) => (
      isAllowedChatLink(href)
        ? `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`
        : label
    ))
    // Line breaks
    .replace(/\n/g, '<br />');
    
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['a', 'br', 'code', 'em', 'pre', 'strong'],
    ALLOWED_ATTR: ['class', 'href', 'rel', 'target'],
    ALLOW_DATA_ATTR: false,
  });
}

function Cross() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  );
}

const WELCOME = 'Hello. Ask me about Fasih’s projects, research, experience or availability.';
const STARTERS = ['What does he do at NED University?', 'Which Android apps has he built?', 'Is he open to freelance work?'];

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [away, setAway] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: WELCOME,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // The phone menu opens the chat too.
  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener('open-chat', open);
    return () => window.removeEventListener('open-chat', open);
  }, []);

  // On phones the button steps aside while you read on, and returns when you
  // scroll back a little.
  useEffect(() => {
    let last = window.scrollY;
    const follow = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 12) return;
      setAway(y > last && y > 200);
      last = y;
    };
    window.addEventListener('scroll', follow, { passive: true });
    return () => window.removeEventListener('scroll', follow);
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  // Focus input when chat opens and manage body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('chatbot-open');
      // On a touch screen this would push the keyboard over the answer.
      if (inputRef.current && hasFinePointer()) {
        setTimeout(() => inputRef.current?.focus(), 300);
      }
    } else {
      document.body.classList.remove('chatbot-open');
    }
    
    return () => document.body.classList.remove('chatbot-open');
  }, [isOpen]);

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userMessage = { role: 'user', text: trimmed };
    setMessages((prev) => [
      prev[0],
      ...prev.slice(1).concat(userMessage).slice(-40),
    ]);
    setInput('');
    setIsLoading(true);

    // Build history for multi-turn context (exclude welcome message)
    const history = messages
      .slice(1)
      .slice(-20)
      .map((m) => ({
        role: m.role === 'bot' ? 'model' : 'user',
        text: m.text,
      }));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history }),
      });

      const data = await res.json();

      if (data.reply) {
        setMessages((prev) => [
          prev[0],
          ...prev.slice(1).concat({ role: 'bot', text: data.reply }).slice(-40),
        ]);
      } else {
        setMessages((prev) => [
          prev[0],
          ...prev.slice(1).concat({
            role: 'bot',
            text: data.error || 'No answer came back. Please ask again.',
          }).slice(-40),
        ]);
      }
    } catch {
      setMessages((prev) => [
        prev[0],
        ...prev.slice(1).concat({
          role: 'bot',
          text: 'The server did not answer. Check your connection and ask again.',
        }).slice(-40),
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <>
      <button
        className="chatbot-bubble"
        data-away={(away && !isOpen) || undefined}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close chat' : 'Ask a question about my work'}
        aria-expanded={isOpen}
        aria-controls="chatbot-panel"
      >
        {isOpen ? <Cross /> : (
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.5 11.2c0 4.3-3.9 7.7-8.7 7.7-1.2 0-2.4-.2-3.4-.6L3.5 20l1.3-4.2A7.2 7.2 0 0 1 3 11.2c0-4.3 3.9-7.7 8.8-7.7s8.7 3.4 8.7 7.7Z" />
          </svg>
        )}
      </button>

      <section
        className={`chatbot-panel${isOpen ? ' chatbot-panel--open' : ''}`}
        id="chatbot-panel"
        aria-label="Chat about my work"
        onKeyDown={(event) => { if (event.key === 'Escape') setIsOpen(false); }}
      >
        <div className="chatbot-header">
          <div>
            <h2>Ask about my work</h2>
            <p>An AI answers from my résumé and project notes.</p>
          </div>
          <button className="chatbot-header__close" type="button" onClick={() => setIsOpen(false)} aria-label="Close chat">
            <Cross />
          </button>
        </div>

        <div className="chatbot-messages" role="log" aria-live="polite">
          {messages.map((message, index) => (
            message.role === 'bot' ? (
              <div
                key={index}
                className="chatbot-msg chatbot-msg--bot"
                dangerouslySetInnerHTML={{ __html: renderMarkdown(message.text) }}
              />
            ) : (
              <div key={index} className="chatbot-msg chatbot-msg--user">{message.text}</div>
            )
          ))}
          {messages.length === 1 && !isLoading && (
            <div className="chatbot-starters">
              {STARTERS.map((question) => (
                <button key={question} type="button" onClick={() => sendMessage(question)}>{question}</button>
              ))}
            </div>
          )}
          {isLoading && <p className="chatbot-waiting">Writing an answer</p>}
          <div ref={messagesEndRef} />
        </div>

        <div className="chatbot-input">
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a question"
            aria-label="Your question"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            maxLength={2000}
          />
          <button type="button" onClick={() => sendMessage(input)} disabled={isLoading || !input.trim()}>Send</button>
        </div>
      </section>
    </>
  );
}
