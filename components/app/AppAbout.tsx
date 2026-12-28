"use client";

import { useLearner } from "@/components/hub/LearnerProvider";
import { ADMIN_HOME, isAdminEmail } from "@/lib/admin-email";
import { Icon, type IconName } from "./icons";

const LINKS: { href: string; icon: IconName; label: string }[] = [
  { href: "/navaras-dance-company", icon: "star", label: "Classes" },
  { href: "/navaras-weddings", icon: "star", label: "Weddings" },
  { href: "/navaras-dresses", icon: "star", label: "Dresses" },
  { href: "/contact", icon: "chat", label: "Contact us" },
  { href: "/privacy", icon: "list", label: "Privacy policy" },
  { href: "/terms", icon: "list", label: "Terms" },
];

/** Who Navaras is, and the way to everything on the website. `services` is what the website says of each, by its address. */
export default function AppAbout({ tagline, services }: { tagline: string; services: Record<string, string> }) {
  const { learner } = useLearner();
  // Google accounts are verified; the admin checks again on the server.
  const admin = isAdminEmail(learner?.email, Boolean(learner?.email));
  const links = admin ? [...LINKS, { href: ADMIN_HOME, icon: "pen" as const, label: "Admin panel" }] : LINKS;

  return (
    <div className="ap-page ap-about">
      <h1 className="ap-title">About us</h1>
      <section className="ap-about__who">
        <img src="/images/logo.png" alt="" width={72} height={72} />
        <div>
          <strong>Navaras</strong>
          {tagline && <p>{tagline}</p>}
        </div>
      </section>
      <section>
        <h2>On our website</h2>
        <div className="ap-rows ap-rows--icons">
          {links.map((x) => (
            // The website's own pages, so a plain link.
            <a key={x.href} href={x.href}>
              <Icon name={x.icon} size={23} />
              <span>
                <strong>{x.label}</strong>
                {services[x.href] && <small>{services[x.href]}</small>}
              </span>
              <Icon name="next" size={18} />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
