import { useState } from 'react';
import { contactLinks } from '../data/profile';

const EMPTY = { name: '', email: '', subject: '', message: '', website: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState(null);
  const [sending, setSending] = useState(false);

  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const send = async (event) => {
    event.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.success) {
        setStatus({ ok: true, text: 'Message sent. I will reply by email.' });
        setForm(EMPTY);
      } else {
        setStatus({ ok: false, text: result.error || `The message was not sent. Please write to ${contactLinks.email} instead.` });
      }
    } catch {
      setStatus({ ok: false, text: `The server did not answer. Please write to ${contactLinks.email} instead.` });
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="contact" id="contact">
      <div className="contact__words">
        <h2>Write to me</h2>
        <p>About research, VR for engineering, an app, or something you want built.</p>
        <a className="contact__mail" href={`mailto:${contactLinks.email}`}>{contactLinks.email}</a>
        <dl>
          <div><dt>Phone</dt><dd><a href={contactLinks.phoneHref}>{contactLinks.phone}</a></dd></div>
          <div><dt>LinkedIn</dt><dd><a href={contactLinks.linkedin} target="_blank" rel="noopener noreferrer">{contactLinks.linkedinLabel}</a></dd></div>
          <div><dt>GitHub</dt><dd><a href={contactLinks.github} target="_blank" rel="noopener noreferrer">{contactLinks.githubLabel}</a></dd></div>
        </dl>
      </div>

      <form onSubmit={send}>
        <div className="trap" aria-hidden="true">
          <label htmlFor="contact-website">Leave this field empty</label>
          <input id="contact-website" type="text" name="website" value={form.website} onChange={change} tabIndex={-1} autoComplete="off" />
        </div>
        <label>Your name<input type="text" name="name" value={form.name} onChange={change} autoComplete="name" required /></label>
        <label>Your email<input type="email" name="email" value={form.email} onChange={change} autoComplete="email" required /></label>
        <label>Subject<input type="text" name="subject" value={form.subject} onChange={change} required /></label>
        <label>Message<textarea name="message" rows="5" value={form.message} onChange={change} required /></label>
        <button type="submit" disabled={sending}>{sending ? 'Sending' : 'Send message'}</button>
        <p className="contact__status" role="status" data-ok={status?.ok}>{status?.text}</p>
      </form>
    </section>
  );
}
