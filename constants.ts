import { ServiceItem, ProductItem, NavItem } from './types';

// Canonical origin for this deployment. Production is the apex domain — www
// 301s to it, so canonicals and schema must never point at www or at a UAT
// host. Override with VITE_SITE_URL per environment; trailing slash stripped
// so callers can safely concatenate a leading-slash path.
export const SITE_URL = (import.meta.env.VITE_SITE_URL ?? 'https://nixsoftech.in').replace(/\/+$/, '');

// Google Analytics 4 — the "nixsoftech.in - GA4" property, which holds the
// site's full history since Apr 2023. Loaded only on the production hosts, so
// UAT (new.nixsoftech.in) and localhost visits never reach the reports.
export const GA_MEASUREMENT_ID = 'G-MMF22YW499';
export const ANALYTICS_HOSTS = ['nixsoftech.in', 'www.nixsoftech.in'];
// Google tag container for Google Ads (added 1 Jan 2027). As published it
// holds only the Ads tag AW-18669590788 (conversions, remarketing, automatic
// events), no GA4 tag, so GA4 page views are not counted twice. If a GA4 tag
// is ever added to this container, remove the gtag.js GA4 setup in
// components/Analytics.tsx or page views will double.
export const GOOGLE_TAG_CONTAINER_ID = 'GTM-56MBXXGK';
// Google Ads conversion action "Contact": sent when the contact form is
// accepted by the server (trackLead in components/Analytics.tsx).
export const ADS_CONTACT_CONVERSION = 'AW-18669590788/So8wCPfw_tkdEISyrcZF';

// Official social profiles: footer icons and the Organization schema's sameAs.
/** JSON-LD @id of the Organization (components/Schema.tsx); page schema links to it. */
export const ORG_ID = `${SITE_URL}/#organization`;

/** 30-minute call booking (Wajid). Used by /contact and the Clients page. */
export const CALENDLY_URL = 'https://calendly.com/wajid-s-nixsoftech/30min';

export const SOCIAL_LINKS = {
  linkedin: 'https://in.linkedin.com/company/nixsoftech',
  facebook: 'https://www.facebook.com/nixsoftech',
  x: 'https://x.com/nixsoft1',
};

export const NAV_LINKS: NavItem[] = [
  { label: 'Home', path: '/' },
  { label: 'Services', path: '/services' },
  { label: 'Solutions', path: '/solutions' },
  { label: 'Products', path: '/products' },
  { label: 'Industries', path: '/industries' },
  { label: 'Clients', path: '/clients' },
  { label: 'About', path: '/about' },
  { label: 'Blog', path: '/blog' },
  { label: 'Contact', path: '/contact' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'devops',
    title: 'Enterprise DevOps',
    description: 'End-to-end CI/CD pipelines, infrastructure as code (IaC), and container orchestration with Kubernetes.',
    iconName: 'Infinity',
    category: 'DevOps',
    slug: 'devops-services'
  },
  {
    id: 'cloud',
    title: 'Cloud Transformation',
    description: 'Strategic migration, multi-cloud management, and cost optimization for AWS, Azure, and Google Cloud.',
    iconName: 'Cloud',
    category: 'Cloud',
    slug: 'cloud-management-services'
  },
  {
    id: 'security',
    title: 'Security & Compliance',
    description: 'CIS Benchmarks, VAPT, Zero Trust architecture implementation, and real-time threat monitoring.',
    iconName: 'ShieldCheck',
    category: 'Security',
    slug: 'security-testing'
  },
  {
    id: 'database',
    title: 'Database Reliability',
    description: 'High-availability architecture, tuning, and management for PostgreSQL, MongoDB, and enterprise SQL.',
    iconName: 'Database',
    category: 'Database',
    slug: 'db-management-services'
  }
];

export const PRODUCTS: ProductItem[] = [
  {
    id: 'vulnguard',
    title: 'VulnGuard™',
    tagline: 'Proactive Threat Defense',
    description: 'Automated vulnerability assessment platform specifically designed for hybrid cloud environments.',
    features: ['Continuous Scanning', 'Compliance Reporting', 'Auto-Remediation Scripts']
  },
  {
    id: 'benchmarks',
    title: 'SecureBench',
    tagline: 'Compliance on Autopilot',
    description: 'Automated implementation of CIS Level 1 & 2 benchmarks across your entire server fleet.',
    features: ['One-Click Hardening', 'Drift Detection', 'Audit Logs']
  },
  {
    id: 'ai-agents',
    title: 'NixOps AI Agents',
    tagline: 'Self-Healing Infrastructure',
    description: 'Intelligent agents that detect system anomalies and perform corrective actions without human intervention.',
    features: ['Predictive Maintenance', 'Log Analysis', 'Incident Routing']
  }
];

export const INDUSTRIES = [
  { name: 'BFSI', slug: 'bfsi', icon: 'Landmark', desc: 'Secure, compliant infrastructure for banking and fintech.' },
  { name: 'Telecom', slug: 'telecom', icon: 'RadioTower', desc: 'High-throughput, low-latency network automation.' },
  { name: 'Retail', slug: 'retail', icon: 'ShoppingBag', desc: 'Scalable platforms for high-traffic e-commerce events.' },
  { name: 'Manufacturing', slug: 'manufacturing', icon: 'Factory', desc: 'IoT integration and supply chain system reliability.' }
];

export const ROI_CONSTANTS = {
  SAVINGS_RATE: 0.40, // 40% cloud savings
  MAINTENANCE_SAVINGS_PER_SERVER: 500, // $500 per server annually
};
