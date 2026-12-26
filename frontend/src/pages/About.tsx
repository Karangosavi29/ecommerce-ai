import {
  BadgeCheck,
  Headphones,
  Store,
  MapPin,
  Clock,
  Navigation,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  STORE_ADDRESS,
  STORE_HOURS,
  STORE_MAPS_URL,
  buildWhatsAppUrl,
} from "@/config/contact";
import {
  ABOUT_ESTABLISHED_YEAR,
  ABOUT_STORY,
  ABOUT_STORE_PHOTO,
  ABOUT_TEAM,
} from "@/config/about";

const PROMISES = [
  {
    icon: BadgeCheck,
    title: "Genuine products",
    text: "Shop with confidence. We sell genuine products.",
  },
  {
    icon: Headphones,
    title: "Personal assistance",
    text: "Not sure what to pick? Talk to our team and get honest guidance.",
  },
  {
    icon: Store,
    title: "Local after-sales support",
    text: "We're a local store, so help is close by when you need it after you buy.",
  },
];

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export default function About() {
  const whatsappUrl = buildWhatsAppUrl("Hi! I have a question about GIRI Electronics.");
  const hasStory = ABOUT_STORY.length > 0;
  const hasPhoto = !!ABOUT_STORE_PHOTO;

  return (
    <div className="py-10 sm:py-14">
      <div className="container">
        <div className="mx-auto max-w-4xl space-y-12 sm:space-y-16">
          {/* Header */}
          <header className="text-center">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-primary">
              About us
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              More than a purchase
            </h1>
            <p className="mt-3 text-base text-muted-foreground sm:text-lg">
              Buy from people you can come back to.
            </p>
            {ABOUT_ESTABLISHED_YEAR && (
              <span className="mt-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold text-primary">
                Serving customers since {ABOUT_ESTABLISHED_YEAR}
              </span>
            )}
          </header>

          {/* Story + store photo */}
          {(hasStory || hasPhoto) && (
            <section
              className={cn("grid items-center gap-8", hasStory && hasPhoto && "md:grid-cols-2")}
            >
              {hasStory && (
                <div className="space-y-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">Our story</h2>
                  {ABOUT_STORY.map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>
              )}
              {hasPhoto && (
                <img
                  src={ABOUT_STORE_PHOTO}
                  alt="GIRI Electronics store"
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-[14px] border border-border object-cover shadow-soft"
                />
              )}
            </section>
          )}

          {/* What you can expect */}
          <section>
            <h2 className="mb-6 text-center text-2xl font-bold tracking-tight text-foreground">
              What you can expect
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {PROMISES.map(({ icon: Icon, title, text }) => (
                <div
                  key={title}
                  className="rounded-[14px] border border-border bg-card p-5 text-center shadow-soft"
                >
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Team */}
          {ABOUT_TEAM.length > 0 && (
            <section>
              <h2 className="mb-6 text-center text-2xl font-bold tracking-tight text-foreground">
                Meet the team
              </h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                {ABOUT_TEAM.map((member) => (
                  <div
                    key={member.name}
                    className="flex flex-col items-center rounded-[14px] border border-border bg-card p-5 text-center shadow-soft"
                  >
                    {member.photo ? (
                      <img
                        src={member.photo}
                        alt={member.name}
                        loading="lazy"
                        className="h-20 w-20 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-xl font-bold text-primary">
                        {initialsOf(member.name)}
                      </span>
                    )}
                    <p className="mt-3 text-sm font-semibold text-foreground">{member.name}</p>
                    <p className="text-xs text-muted-foreground">{member.role}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Visit us */}
          {STORE_ADDRESS && (
            <section className="rounded-[14px] border border-border bg-card p-6 shadow-soft sm:p-8">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Visit us in person
              </h2>
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex gap-3 text-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <p className="font-medium leading-snug">{STORE_ADDRESS}</p>
                </div>
                {STORE_HOURS && (
                  <div className="flex gap-3 text-muted-foreground">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p>{STORE_HOURS}</p>
                  </div>
                )}
              </div>
              {(STORE_MAPS_URL || whatsappUrl) && (
                <div className="mt-5 flex flex-wrap gap-3">
                  {STORE_MAPS_URL && (
                    <a href={STORE_MAPS_URL} target="_blank" rel="noopener noreferrer">
                      <Button className="gap-1.5 rounded-full">
                        <Navigation className="h-4 w-4" />
                        Get directions
                      </Button>
                    </a>
                  )}
                  {whatsappUrl && (
                    <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                      <Button variant="outline" className="gap-1.5 rounded-full">
                        <MessageCircle className="h-4 w-4" />
                        Chat on WhatsApp
                      </Button>
                    </a>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}