import { PROFILE_IMAGE_URL, SKILL_GROUPS } from '../data/projects';

export function AboutSection() {
  return (
    <section
      id="about"
      className="relative border-t border-[#263126] bg-[#050706] py-24 sm:py-32 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-12 border-b border-[#263126] pb-8 section-reveal">
          <p className="font-mono-tech mb-3 text-xs uppercase tracking-[0.2em] text-[#C7FF8A]">
            About · Likhith MP
          </p>
          <h2 className="font-display text-balance text-[clamp(2rem,4.5vw,3.6rem)] font-bold uppercase leading-[0.98] tracking-[-0.025em] text-[#F2F5ED]">
            Behind the frame.
          </h2>
        </div>

        {/* 2-Column Editorial Split */}
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12 section-reveal">
          <div className="lg:col-span-5">
            <div className="relative h-full min-h-[340px] overflow-hidden rounded-lg border border-[#263126] bg-[#101811]">
              <img
                src={PROFILE_IMAGE_URL}
                alt="Portrait of Likhith MP rendered in green light particles"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center lg:absolute lg:inset-0"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#050706]/85 to-transparent"
              />
              <span className="font-mono-tech absolute bottom-4 left-5 text-xs tracking-wider text-[#F2F5ED]/90">
                Likhith MP · Bangalore / Remote Worldwide
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-8 lg:col-span-7">
            <div className="space-y-6">
              <p className="text-xl font-medium leading-snug text-[#F2F5ED] sm:text-2xl">
                I edit at the intersection of rhythm, silence, and visual restraint — turning raw
                timelines into deliberate cinematic moments.
              </p>
              <p className="max-w-2xl text-sm leading-relaxed text-[#A5B49C] sm:text-base">
                As a video editor and motion designer, I partner with filmmakers, creative agencies,
                and forward-thinking brands to shape launch films, documentaries, commercial cuts,
                and high-retention digital reels. Every transition, grade curve, and audio cue earns
                its place in the timeline.
              </p>
              <div className="border-t border-[#263126] pt-6">
                <h3 className="font-mono-tech mb-2.5 text-xs uppercase tracking-[0.18em] text-[#C7FF8A]">
                  Creative Philosophy
                </h3>
                <p className="max-w-2xl text-sm leading-relaxed text-[#F2F5ED]/85 sm:text-base">
                  Technical precision should disappear inside emotion. When pacing feels effortless,
                  color carries mood without shouting, and motion reinforces meaning rather than
                  distracting from it — the cut is finished.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Minimal animated hairline skill indicators */}
        <div className="mt-20 grid grid-cols-1 gap-x-10 gap-y-12 border-t border-[#263126] pt-14 sm:grid-cols-2 lg:grid-cols-4 section-reveal">
          {SKILL_GROUPS.map((group) => (
            <div key={group.title} className="space-y-5">
              <h3 className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#C7FF8A]">
                {group.title}
              </h3>
              <ul className="space-y-4">
                {group.items.map((item) => (
                  <li key={item.name} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm text-[#F2F5ED]">
                      <span>{item.name}</span>
                      <span className="font-mono-tech text-[11px] text-[#A5B49C]">
                        {item.level}
                      </span>
                    </div>
                    <div className="h-px w-full overflow-hidden bg-[#263126]">
                      <div
                        className="skill-bar-fill h-full bg-[#C7FF8A]"
                        style={{ width: `${item.level}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
