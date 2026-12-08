import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, Send, Shield } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { submitGuestContact } from '../lib/api';

interface NavProps {
  onNavigate: (path: string) => void;
}

export const PrivacyPage: React.FC<NavProps> = ({ onNavigate }) => {
  const { settings } = useStore();
  return (
    <article className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 space-y-8">
      <div className="space-y-2 border-b border-slate-800 pb-6">
        <p className="text-xs font-mono text-cyan-300">Legal Documentation</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-wide text-white uppercase">
          Privacy Policy
        </h1>
        <p className="text-xs font-mono text-slate-500">Effective Date: December 2026</p>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-slate-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">1. Information We Collect</h2>
          <p>
            {settings.siteName} is designed to minimize data collection. Visitors can browse and download verified Android APK packages without creating an account. We record anonymous aggregate download counts to rank popular titles and track build demand.
          </p>
          <p>
            When you sign in to the administration panel via Google Authentication or submit a message through our Contact page, we process your name, email address, and message content solely to authenticate your session or respond to your inquiry.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">2. Security & File Integrity</h2>
          <p>
            Every uploaded APK undergoes server-side archive validation and SHA-256 checksum generation before being placed into protected server storage. Authentication tokens remain in active session memory and are never persisted in insecure client storage.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">3. Contact & Data Requests</h2>
          <p>
            To request deletion of a submitted contact message or ask questions regarding privacy practices, contact us at{' '}
            <span className="font-mono text-cyan-300">{settings.contactEmail}</span> or use the{' '}
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="text-cyan-300 hover:underline"
            >
              Contact page
            </button>
            .
          </p>
        </section>
      </div>
    </article>
  );
};

export const TermsPage: React.FC<NavProps> = ({ onNavigate }) => {
  const { settings } = useStore();
  return (
    <article className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 space-y-8">
      <div className="space-y-2 border-b border-slate-800 pb-6">
        <p className="text-xs font-mono text-cyan-300">Legal Documentation</p>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-wide text-white uppercase">
          Terms & Conditions
        </h1>
        <p className="text-xs font-mono text-slate-500">Last Updated: December 2026</p>
      </div>

      <div className="space-y-6 text-sm sm:text-base text-slate-300 leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">1. Platform Usage</h2>
          <p>
            By accessing {settings.siteName}, you agree to use the platform solely for lawful personal downloads of Android applications and games. Automated scraping, rate-limit evasion, or redistribution of malicious binaries is strictly prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">2. Intellectual Property & DMCA</h2>
          <p>
            All trademarks, game titles, developer names, and logos remain the property of their respective owners. Publishers who wish to update a listing, verify an official APK signature, or submit a takedown request may reach us through our{' '}
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="text-cyan-300 hover:underline"
            >
              Contact & DMCA portal
            </button>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white uppercase">3. Package Installation Notice</h2>
          <p>
            Before installing any APK manually on Android, verify the published SHA-256 checksum displayed on each release detail page matches the file downloaded to your device.
          </p>
        </section>
      </div>
    </article>
  );
};

export const ContactPage: React.FC<NavProps> = () => {
  const { settings, user, submitCloudContactMessage, showToast } = useStore();
  const [senderName, setSenderName] = useState(user?.displayName || '');
  const [senderEmail, setSenderEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (senderName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(senderEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 3) {
      setError('Please enter a brief subject.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Please provide at least 10 characters in your message.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        subject: subject.trim(),
        message: message.trim(),
      };
      if (user && user.emailVerified) {
        await submitCloudContactMessage(payload);
      } else {
        await submitGuestContact(payload);
      }
      setSubmitted(true);
      setSubject('');
      setMessage('');
      showToast('success', 'Message received', 'The RSG ESPORT team will review your request.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-10 items-start">
        <div className="lg:col-span-2 space-y-5">
          <p className="text-xs font-mono text-cyan-300">Support & Publishers</p>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-wide text-white uppercase">
            Contact RSG ESPORT
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Report a broken APK link, submit an indie Android game build, or send a DMCA verification inquiry directly to our moderation desk.
          </p>
          <div className="pt-4 space-y-4 border-t border-slate-800/80 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-cyan-300 mt-1 shrink-0" />
              <div>
                <p className="text-white font-medium">Direct Email</p>
                <p className="text-slate-400 font-mono text-xs mt-0.5">{settings.contactEmail}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Shield className="w-4 h-4 text-violet-300 mt-1 shrink-0" />
              <div>
                <p className="text-white font-medium">Response Window</p>
                <p className="text-slate-400 text-xs mt-0.5">
                  Security & takedown notices are reviewed within 24 hours.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rsg-surface rounded-2xl p-6 sm:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-cyan-300 mx-auto" />
              <h2 className="text-2xl font-bold text-white uppercase">Message Delivered</h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Thank you for contacting {settings.siteName}. Administrators can view and respond to your submission in the Admin Dashboard inbox.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="px-5 py-2.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs font-semibold text-white transition-colors"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={80}
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg bg-[#070C1A] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={160}
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-lg bg-[#070C1A] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-subject" className="block text-xs font-medium text-slate-300">
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  maxLength={120}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="APK submission, update request, or DMCA inquiry"
                  className="w-full rounded-lg bg-[#070C1A] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="block text-xs font-medium text-slate-300">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Include the game name, version number, and details of your request..."
                  className="w-full rounded-lg bg-[#070C1A] border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none resize-y"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg rsg-btn-primary text-xs font-bold tracking-wider uppercase disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const NotFoundPage: React.FC<NavProps> = ({ onNavigate }) => (
  <div className="relative z-10 max-w-xl mx-auto px-4 py-28 text-center space-y-6">
    <p className="text-7xl sm:text-8xl font-display-face font-extrabold rsg-gradient-text leading-none">
      404
    </p>
    <div className="space-y-2">
      <h1 className="text-3xl sm:text-4xl font-bold text-white uppercase">Page Not Found</h1>
      <p className="text-sm text-slate-400 leading-relaxed">
        The route you entered does not exist on RSG ESPORT. Return to the homepage or search the APK catalog.
      </p>
    </div>
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        onClick={() => onNavigate('/')}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg rsg-btn-primary text-xs font-bold uppercase tracking-wider"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>
      <button
        type="button"
        onClick={() => onNavigate('/search')}
        className="px-5 py-2.5 rounded-lg border border-slate-700 hover:border-cyan-400 text-xs font-semibold text-slate-200 uppercase tracking-wider transition-colors"
      >
        Search Catalog
      </button>
    </div>
  </div>
);
