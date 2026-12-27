import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import { MagneticButton } from './MagneticButton';
import { validateContactForm, type ContactFormInput } from '../utils/portfolioLogic';

const SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://instagram.com' },
  { label: 'YouTube', href: 'https://youtube.com' },
  { label: 'LinkedIn', href: 'https://linkedin.com' },
  { label: 'WhatsApp', href: 'https://wa.me/' },
];

const PROJECT_TYPE_OPTIONS = [
  'Cinematic Edits',
  'Documentary Films',
  'Social Media Reels',
  'Commercial Videos',
  'Motion Graphics',
  'Color Grading',
];

export function ContactSection() {
  const [form, setForm] = useState<ContactFormInput>({
    name: '',
    email: '',
    projectType: 'Cinematic Edits',
    message: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ContactFormInput, string>>>({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (field: keyof ContactFormInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitted) setSubmitted(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateContactForm(form);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    try {
      const existing = JSON.parse(localStorage.getItem('frame_inquiries') || '[]');
      existing.unshift({ ...form, createdAt: new Date().toISOString() });
      localStorage.setItem('frame_inquiries', JSON.stringify(existing.slice(0, 10)));
    } catch {
      // Ignore storage quota issues
    }

    setErrors({});
    setSubmitted(true);
    setForm({
      name: '',
      email: '',
      projectType: 'Cinematic Edits',
      message: '',
    });
  };

  return (
    <section
      id="contact"
      className="relative border-t border-[#263126] bg-[#050706] py-24 sm:py-32 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
          {/* Left Dramatic Call to Action */}
          <div className="flex flex-col justify-between gap-10 lg:col-span-6 section-reveal">
            <div>
              <p className="font-mono-tech mb-4 text-xs uppercase tracking-[0.2em] text-[#C7FF8A]">
                Start a Project
              </p>
              <h2 className="font-display text-balance text-[clamp(2.4rem,5.5vw,4.6rem)] font-bold uppercase leading-[0.94] tracking-[-0.03em] text-[#F2F5ED]">
                Have a story to <span className="text-[#C7FF8A]">tell?</span>
              </h2>
              <p className="font-mono-tech mt-5 text-xs uppercase tracking-[0.16em] text-[#A5B49C] sm:text-sm">
                Let’s turn your ideas into something visual.
              </p>
              <p className="mt-6 max-w-md text-sm leading-relaxed text-[#A5B49C]">
                Available for freelance film edits, agency retainers, title sequences, and remote
                color grading sessions worldwide.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <MagneticButton
                  as="a"
                  href="mailto:mplikhith3@gmail.com"
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-sm bg-[#C7FF8A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#050706] shadow-[0_0_28px_rgba(199,255,138,0.16)] hover:bg-[#B4F58A] whitespace-nowrap shrink-0"
                >
                  <Mail size={15} aria-hidden="true" />
                  <span>mplikhith3@gmail.com</span>
                </MagneticButton>

                <a
                  href="https://wa.me/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-sm border border-[#263126] bg-[#101811] px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#F2F5ED] transition-colors hover:border-[#C7FF8A] hover:text-[#C7FF8A] whitespace-nowrap shrink-0"
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="border-t border-[#263126] pt-6">
              <p className="font-mono-tech mb-4 text-[11px] uppercase tracking-[0.18em] text-[#A5B49C]">
                Social Channels
              </p>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                {SOCIAL_LINKS.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-medium text-[#F2F5ED] transition-colors hover:text-[#C7FF8A]"
                  >
                    <span>{link.label}</span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Right Contact Form */}
          <div className="lg:col-span-6 section-reveal">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-lg border border-[#263126] bg-[#101811]/70 p-6 sm:p-8 lg:p-10 space-y-6"
            >
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="contact-name"
                    className="font-mono-tech block text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]"
                  >
                    Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="Your name"
                    className="h-11 w-full rounded-sm border border-[#263126] bg-[#050706] px-3.5 text-sm text-[#F2F5ED] placeholder-[#A5B49C]/45 transition-colors focus:border-[#C7FF8A] focus:outline-none"
                  />
                  {errors.name && (
                    <p className="text-xs text-[#C7FF8A]" role="alert">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="contact-email"
                    className="font-mono-tech block text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]"
                  >
                    Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="you@studio.com"
                    className="h-11 w-full rounded-sm border border-[#263126] bg-[#050706] px-3.5 text-sm text-[#F2F5ED] placeholder-[#A5B49C]/45 transition-colors focus:border-[#C7FF8A] focus:outline-none"
                  />
                  {errors.email && (
                    <p className="text-xs text-[#C7FF8A]" role="alert">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="contact-type"
                  className="font-mono-tech block text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]"
                >
                  Project Type
                </label>
                <select
                  id="contact-type"
                  value={form.projectType}
                  onChange={(e) => handleChange('projectType', e.target.value)}
                  className="h-11 w-full rounded-sm border border-[#263126] bg-[#050706] px-3.5 text-sm text-[#F2F5ED] transition-colors focus:border-[#C7FF8A] focus:outline-none"
                >
                  {PROJECT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt} className="bg-[#050706] text-[#F2F5ED]">
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="contact-message"
                  className="font-mono-tech block text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]"
                >
                  Project Brief
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={form.message}
                  onChange={(e) => handleChange('message', e.target.value)}
                  placeholder="Share timeline, deliverables, or reference links..."
                  className="w-full resize-none rounded-sm border border-[#263126] bg-[#050706] p-3.5 text-sm text-[#F2F5ED] placeholder-[#A5B49C]/45 transition-colors focus:border-[#C7FF8A] focus:outline-none"
                />
                {errors.message && (
                  <p className="text-xs text-[#C7FF8A]" role="alert">
                    {errors.message}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  className="inline-flex min-h-[46px] items-center justify-center rounded-sm bg-[#C7FF8A] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#050706] transition-colors hover:bg-[#B4F58A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7FF8A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101811]"
                >
                  Send Project Brief
                </button>

                {submitted && (
                  <p
                    role="status"
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#C7FF8A]"
                  >
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>Brief saved. Expect a reply soon.</span>
                  </p>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
