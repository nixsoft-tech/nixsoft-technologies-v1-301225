import React from 'react';
import { Linkedin, Facebook, Mail, MapPin, Phone, Landmark, RadioTower, ShoppingBag, Factory } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SOCIAL_LINKS } from '../constants';
import XLogo from './XLogo';

// Footer links get a tall tap area on phones (40px rows: py-2.5 on 20px
// text) and stay compact on desktop.
const LINK = 'inline-block py-2.5 md:py-1 hover:text-white transition-colors';
const ICON_LINK = 'inline-flex items-center py-2.5 md:py-1 hover:text-white transition-colors';

const Footer: React.FC = () => {
  return (
    <footer className="bg-nixDark text-white pt-16 pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8 border-b border-slate-800 pb-12">
          {/* Brand */}
          <div className="col-span-1 md:col-span-1">
            <div className="mb-4">
              <img src="/logo.svg?v=2" alt="Nixsoft Technologies" className="h-10 w-auto" width={153} height={40} />
              {/* Brand tagline as text: the tagline inside the logo artwork is too small to read at footer size */}
              <p className="mt-2 text-xs font-medium tracking-wide text-slate-400">availability · reliability · commitment</p>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Empowering enterprises with open-source automation, cloud scalability, and military-grade security.
            </p>
            <div className="flex space-x-1 -ml-2.5">
              <a href={SOCIAL_LINKS.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Nixsoft on LinkedIn" className="p-2.5 text-slate-400 hover:text-nixOrange transition-colors"><Linkedin size={20} aria-hidden="true" /></a>
              <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noopener noreferrer" aria-label="Nixsoft on Facebook" className="p-2.5 text-slate-400 hover:text-nixOrange transition-colors"><Facebook size={20} aria-hidden="true" /></a>
              <a href={SOCIAL_LINKS.x} target="_blank" rel="noopener noreferrer" aria-label="Nixsoft on X (Twitter)" className="p-2.5 text-slate-400 hover:text-nixOrange transition-colors">
                <XLogo size={18} />
              </a>
            </div>
          </div>

          {/* Services & Solutions */}
          <div>
            <h4 className="font-display font-semibold text-lg mb-4 text-nixGreen">Services</h4>
            <ul className="space-y-1 text-sm text-slate-400">
              <li><Link to="/services/devops-services" className={LINK}>DevOps Services</Link></li>
              <li><Link to="/services/cloud-management-services" className={LINK}>Cloud Management</Link></li>
              <li><Link to="/services/security-testing" className={LINK}>Security Testing (VAPT)</Link></li>
              <li><Link to="/services/infrastructure-monitoring" className={LINK}>Infrastructure Monitoring</Link></li>
              <li><Link to="/services/it-managed-services" className={LINK}>IT Managed Services</Link></li>
              <li><Link to="/services/ai-infrastructure-services" className={LINK}>AI Infrastructure</Link></li>
              <li><Link to="/services" className={`${LINK} font-medium text-slate-300`}>View all services →</Link></li>
            </ul>
            <h4 className="font-display font-semibold text-lg mt-6 mb-4 text-nixGreen">Solutions</h4>
            <ul className="space-y-1 text-sm text-slate-400">
              <li><Link to="/solutions/asset-management" className={LINK}>Asset Management</Link></li>
              <li><Link to="/solutions/email-collaboration" className={LINK}>Email & Collaboration</Link></li>
              <li><Link to="/solutions/ticketing-system" className={LINK}>Ticketing System</Link></li>
            </ul>
          </div>

          {/* Industries */}
          <div>
            <h4 className="font-display font-semibold text-lg mb-4 text-nixGreen">Industries</h4>
            <ul className="space-y-1 text-sm text-slate-400">
              <li><Link to="/industries/bfsi" className={ICON_LINK}><Landmark size={16} className="mr-2 text-slate-500" /> BFSI</Link></li>
              <li><Link to="/industries/telecom" className={ICON_LINK}><RadioTower size={16} className="mr-2 text-slate-500" /> Telecom</Link></li>
              <li><Link to="/industries/retail" className={ICON_LINK}><ShoppingBag size={16} className="mr-2 text-slate-500" /> Retail</Link></li>
              <li><Link to="/industries/manufacturing" className={ICON_LINK}><Factory size={16} className="mr-2 text-slate-500" /> Manufacturing</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-display font-semibold text-lg mb-4 text-nixGreen">Company</h4>
            <ul className="space-y-1 text-sm text-slate-400">
              <li><Link to="/about" className={LINK}>About Us</Link></li>
              <li><Link to="/clients" className={LINK}>Clients</Link></li>
              <li><Link to="/products" className={LINK}>Products</Link></li>
              <li><Link to="/newsletter" className={LINK}>Newsletter</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display font-semibold text-lg mb-4 text-nixGreen">Contact</h4>
            <ul className="space-y-2 md:space-y-3 text-sm text-slate-400">
              <li className="flex items-start">
                <MapPin size={18} className="mr-3 mt-1 text-nixBlue shrink-0" />
                <span>804, 8th Floor, IJMIMA Complex,<br />Mindspace, Malad West,<br />Mumbai – 400064, India</span>
              </li>
              <li className="flex items-center">
                <Mail size={18} className="mr-3 text-nixBlue shrink-0" />
                <a href="mailto:sales@nixsoftech.in" className="inline-block py-2.5 md:py-1 hover:text-white">sales@nixsoftech.in</a>
              </li>
              <li className="flex items-center">
                <Phone size={18} className="mr-3 text-nixBlue shrink-0" />
                <a href="tel:+919769888498" className="inline-block py-2.5 md:py-1 hover:text-white">+91 97698 88498</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 text-center text-slate-500 text-sm flex flex-col md:flex-row justify-between items-center">
          <p>
            &copy; {new Date().getFullYear()} Nixsoft Technologies Pvt. Ltd. All rights reserved.
            <span className="mx-2" aria-hidden="true">|</span>
            <Link to="/privacy-policy" className="py-2.5 hover:text-white">Privacy Policy</Link>
            <span className="mx-2" aria-hidden="true">|</span>
            <Link to="/terms-and-conditions" className="py-2.5 hover:text-white">Terms and Conditions</Link>
          </p>
          <p className="mt-2 md:mt-0">ISO 27001 Certified | CMMI Level 3</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;