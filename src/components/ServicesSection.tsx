import { ArrowUpRight } from 'lucide-react';
import { CREATIVE_SERVICES } from '../data/projects';

export function ServicesSection() {
  const scrollToContact = () => {
    const el = document.getElementById('contact');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      id="services"
      className="relative border-t border-[#263126] bg-[#101811]/35 py-24 sm:py-32 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-12 flex flex-col gap-4 border-b border-[#263126] pb-8 md:flex-row md:items-end md:justify-between section-reveal">
          <div>
            <p className="font-mono-tech mb-3 text-xs uppercase tracking-[0.2em] text-[#C7FF8A]">
              Capabilities
            </p>
            <h2 className="font-display text-balance text-[clamp(2rem,4.5vw,3.6rem)] font-bold uppercase leading-[0.98] tracking-[-0.025em] text-[#F2F5ED]">
              Creative Services.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#A5B49C]">
            End-to-end post-production tailored for directors, independent studios, and modern
            digital brands.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[#263126] sm:grid-cols-2 lg:grid-cols-3 border border-[#263126] section-reveal">
          {CREATIVE_SERVICES.map((service) => (
            <button
              key={service.index}
              type="button"
              onClick={scrollToContact}
              className="group flex flex-col justify-between bg-[#050706] p-7 text-left transition-colors duration-300 hover:bg-[#101811] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#C7FF8A] sm:p-9"
            >
              <div>
                <div className="mb-6 flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#C7FF8A]">
                    {service.index}
                  </span>
                  <ArrowUpRight
                    size={16}
                    aria-hidden="true"
                    className="text-[#A5B49C] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#C7FF8A]"
                  />
                </div>
                <h3 className="font-display text-xl font-semibold tracking-tight text-[#F2F5ED] transition-colors group-hover:text-[#C7FF8A] sm:text-2xl">
                  {service.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#A5B49C]">
                  {service.description}
                </p>
              </div>
              <p className="font-mono-tech mt-8 border-t border-[#263126]/70 pt-4 text-[11px] tracking-wider text-[#A5B49C]">
                {service.deliverable}
              </p>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
