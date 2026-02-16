
import React from 'react';
import { ArrowLeft, Shield, FileText, HelpCircle, Mail, MessageSquare } from 'lucide-react';
import { AppMode } from '@/types';
import "@/styles/liquid-glass.css";

interface LegalPageProps {
  mode: AppMode;
  onBack: () => void;
}

export const LegalPages: React.FC<LegalPageProps> = ({ mode, onBack }) => {
  const renderContent = () => {
    switch (mode) {
      case AppMode.PRIVACY:
        return (
          <div className="space-y-6 text-slate-300 leading-relaxed">
            <div className="flex items-center gap-4 mb-8">
              <div className="p-4 bg-emerald-500/10 rounded-2xl text-emerald-500"><Shield className="w-8 h-8" /></div>
              <h1 className="text-4xl font-black text-white">Privacy Policy</h1>
            </div>
            <p className="text-sm text-slate-400">Last updated: 4 February 2026</p>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">1. Who we are (Data Controller contact)</h3>
              <p>Servo Intelligence ("Servo", "we", "us") is operated by Pauls Rubenis and Deniss Ošiņš.</p>
              <p className="text-sm">Privacy contacts: <a href="mailto:paulsrubenis@gmail.com" className="text-emerald-400 hover:text-emerald-300">paulsrubenis@gmail.com</a> • <a href="mailto:deniss.osins@gmail.com" className="text-emerald-400 hover:text-emerald-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">Address: K. Barona 30A, Riga, Latvia, LV-1011</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">2. What this policy covers</h3>
              <p>This Privacy Policy explains how we collect, use, store, and share data when you use the Servo web app and related services (the "Service"), including when you connect advertising accounts (currently Meta / Facebook & Instagram) or upload CSV files for analytics.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">3. Data we collect</h3>
              <p className="font-semibold text-white text-sm">A) Account & workspace data</p>
              <p>Name (if provided), email address, authentication identifiers, workspace/team membership and roles.</p>
              <p className="font-semibold text-white text-sm">B) Advertising data (Meta Marketing API)</p>
              <p>When you connect a Meta account, we retrieve and store: Campaign/Ad Set/Ad names and IDs, structured performance metrics (Spend, ROAS, CPC, impressions, clicks, conversions), and creative fields (thumbnail_url, title, body).</p>
              <p className="font-semibold text-white text-sm">C) CSV uploads</p>
              <p>If you upload CSV files for analytics, we process them to generate insights. We focus on performance metrics and do not intentionally extract PII for profiling.</p>
              <p className="font-semibold text-white text-sm">D) Technical & usage data</p>
              <p>Device/browser metadata, timestamps, error logs, and first-party analytics events for product reliability.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">4. How we use data</h3>
              <p>We use data to: provide the Service (dashboards, reporting, insights), maintain accounts/workspaces, secure the Service, provide customer support, and manage billing/subscriptions.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">5. Legal bases (EEA/UK)</h3>
              <p>Where GDPR applies, we rely on: contract necessity, legitimate interests (security, fraud prevention, product improvement), and legal obligation (accounting/tax requirements).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">6. AI processing (Google Gemini)</h3>
              <p>Servo uses Google Gemini API to generate analytics insights. Inputs may include performance metrics, ad copy, and ad images. We do not intend to send personal identifiers. Google may retain prompts for abuse monitoring for up to 55 days.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">7. Sharing and disclosures</h3>
              <p className="font-semibold text-white text-sm">Subprocessors:</p>
              <p>Google Cloud/Firebase (hosting, database, storage), Google Cloud Logging, Stripe (payments), Google Gemini API (AI analysis), Meta (data retrieval via APIs).</p>
              <p className="text-sm">We may disclose information if required by law or valid legal process.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">8. International transfers</h3>
              <p>Our infrastructure is on Google Cloud/Firebase (multi-region). Some vendors may process data outside Latvia/EEA. We use appropriate contractual safeguards where required.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">9. Data security</h3>
              <p>We use technical and organizational measures including: Firestore encryption at rest, encryption in transit, secure token storage, and role-based access controls.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">10. Data retention</h3>
              <p>Account data: retained until you request deletion. Advertising analytics: retained for historical reporting while your account is active. Logs: retained for a limited period for security and troubleshooting.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">11. Your rights (EEA/UK)</h3>
              <p>If GDPR applies, you may have rights to access, rectify, erase, restrict processing, object, and data portability. We respond to requests within one month.</p>
              <p className="text-sm">How to exercise rights: email <a href="mailto:paulsrubenis@gmail.com" className="text-emerald-400 hover:text-emerald-300">paulsrubenis@gmail.com</a> or <a href="mailto:deniss.osins@gmail.com" className="text-emerald-400 hover:text-emerald-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">You have the right to lodge a complaint with your supervisory authority (in Latvia: Datu valsts inspekcija).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">12. Cookies & similar technologies</h3>
              <p>We use essential/functional storage to keep you signed in and support first-party product analytics. We do not intentionally use third-party marketing cookies.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">13. Meta user data deletion</h3>
              <p>Deletion requests: email us at <a href="mailto:paulsrubenis@gmail.com" className="text-emerald-400 hover:text-emerald-300">paulsrubenis@gmail.com</a> or <a href="mailto:deniss.osins@gmail.com" className="text-emerald-400 hover:text-emerald-300">deniss.osins@gmail.com</a> with subject "Data Deletion Request".</p>
              <p className="text-sm">You can also revoke Servo's access from your Meta/Facebook settings (Apps & Websites).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">14. Changes to this policy</h3>
              <p>We may update this policy from time to time. Material changes will be posted with an updated "Last updated" date.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">15. Contact</h3>
              <p>Pauls Rubenis — <a href="mailto:paulsrubenis@gmail.com" className="text-emerald-400 hover:text-emerald-300">paulsrubenis@gmail.com</a></p>
              <p>Deniss Ošiņš — <a href="mailto:deniss.osins@gmail.com" className="text-emerald-400 hover:text-emerald-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">Address: K. Barona 30A, Riga, Latvia, LV-1011</p>
            </section>
          </div>
        );
      case AppMode.TERMS:
        return (
          <div className="space-y-6 text-slate-300 leading-relaxed">
            <div className="flex items-center gap-4 mb-8">
              <div className="p-4 bg-indigo-500/10 rounded-2xl text-indigo-500"><FileText className="w-8 h-8" /></div>
              <h1 className="text-4xl font-black text-white">Terms of Service</h1>
            </div>
            <p className="text-sm text-slate-400">Effective Date: 4 February 2026</p>
            <p>These Terms of Service ("Terms") govern your access to and use of the Servo Intelligence web application and related services (the "Service"). By accessing or using the Service, you agree to these Terms.</p>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">1) Who we are</h3>
              <p>The Service is operated by Pauls Rubenis and Deniss Ošiņš ("Servo", "we", "us").</p>
              <p className="text-sm">Contact: <a href="mailto:paulsrubenis@gmail.com" className="text-indigo-400 hover:text-indigo-300">paulsrubenis@gmail.com</a>, <a href="mailto:deniss.osins@gmail.com" className="text-indigo-400 hover:text-indigo-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">Address: K. Barona 30A, Riga, Latvia, LV-1011</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">2) Eligibility and business use</h3>
              <p>The Service is intended for business and professional use. You represent that you have the authority to accept these Terms on behalf of your organization (if applicable).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">3) Account, access, and security</h3>
              <p>You are responsible for: maintaining the confidentiality of your login credentials, all activity that occurs under your account, and ensuring workspace members use the Service in compliance with these Terms.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">4) Usage license</h3>
              <p>Servo grants you a limited, non-exclusive, non-transferable, revocable license to use the Service for your internal business analytics and advertising reporting, subject to these Terms.</p>
              <p className="text-sm">You may not: resell, sublicense, rent, or time-share the Service; reverse engineer, decompile, or attempt to extract source code (except where prohibited by law); use the Service to build a competing product or for systematic competitive analysis; circumvent rate limits, security, or access controls.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">5) Acceptable use</h3>
              <p>You agree not to use the Service to: violate any law or third-party rights; upload malware, attempt unauthorized access, or disrupt the Service; ingest or submit sensitive personal data unless strictly necessary and lawful (you remain responsible for lawful basis).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">6) Connected platforms and permissions (Meta)</h3>
              <p>Currently, the Service supports connecting Meta (Facebook/Instagram) advertising accounts. You represent that you have the rights and permissions to connect and analyze any ad accounts you link.</p>
              <p className="text-sm">Your use of Meta data via the Service must comply with applicable Meta developer/platform requirements, including data use and deletion obligations.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">7) Your data and privacy</h3>
              <p>Your use of the Service is also governed by our Privacy Policy, which explains what data we collect and how we process it. If these Terms conflict with the Privacy Policy on privacy-specific matters, the Privacy Policy controls.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">8) AI features and output disclaimer (Gemini)</h3>
              <p>The Service may provide recommendations, summaries, or insights generated with AI (including Google Gemini). AI outputs are informational and may be incomplete, incorrect, or not suitable for your specific situation.</p>
              <p className="text-sm">You are solely responsible for: reviewing outputs before making decisions; any actions you take based on analytics or AI recommendations, including ad spend changes.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">9) Subscriptions, billing, and renewals</h3>
              <p>Servo may offer Free and paid plans (e.g., Pro, Agency). If you purchase a paid plan: subscriptions auto-renew unless you cancel before the renewal date; you are responsible for all applicable taxes and fees.</p>
              <p className="font-semibold text-white text-sm">Cancellation</p>
              <p className="text-sm">You can cancel at any time, and cancellation generally takes effect at the end of your current billing period unless stated otherwise in the Service.</p>
              <p className="font-semibold text-white text-sm">Refunds</p>
              <p className="text-sm">Payments are non-refundable and we do not provide prorated refunds for partial periods, unless required by law.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">10) Service availability, beta status, and changes</h3>
              <p>The Service may be offered in beta and may change frequently. We do not guarantee uninterrupted or error-free operation. We may modify, suspend, or discontinue features at any time.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">11) Intellectual property</h3>
              <p>Servo and its licensors own all rights, title, and interest in the Service, including software, designs, and trademarks. You retain rights to your own content/data you provide.</p>
              <p className="font-semibold text-white text-sm">Feedback</p>
              <p className="text-sm">If you provide feedback or suggestions, you grant Servo a worldwide, perpetual, irrevocable license to use it without compensation.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">12) Suspension and termination</h3>
              <p>We may suspend or terminate your access if: you breach these Terms; your use creates risk or legal exposure for Servo or third parties; we are required to do so by law or platform obligations.</p>
              <p className="text-sm">You may stop using the Service at any time. Upon termination, your license ends.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">13) Disclaimers</h3>
              <p>To the maximum extent permitted by law, the Service is provided "as is" and "as available", without warranties of any kind, including fitness for a particular purpose, merchantability, and non-infringement.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">14) Limitation of liability</h3>
              <p>To the maximum extent permitted by law: Servo will not be liable for indirect, incidental, special, consequential, or punitive damages, or loss of profits/revenue, data, or goodwill.</p>
              <p className="text-sm">Servo's total liability for any claim relating to the Service will not exceed the amount you paid to Servo for the Service in the 12 months before the event giving rise to the claim (or €100 if you have not paid anything).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">15) Indemnification</h3>
              <p>You agree to indemnify and hold Servo harmless from claims, damages, and expenses (including reasonable legal fees) arising from: your use of the Service; your violation of these Terms; your violation of laws or third-party rights (including platform terms).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">16) Data deletion requests (Meta)</h3>
              <p>If you connect Meta, users must have a way to request deletion. Deletion requests can be submitted by email.</p>
              <p className="text-sm">Data deletion request email: <a href="mailto:paulsrubenis@gmail.com" className="text-indigo-400 hover:text-indigo-300">paulsrubenis@gmail.com</a> or <a href="mailto:deniss.osins@gmail.com" className="text-indigo-400 hover:text-indigo-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">Subject: "Data Deletion Request" — Include: the email used for the Servo account + relevant workspace/ad account identifiers (if available).</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">17) Governing law</h3>
              <p>These Terms are governed by the laws of Latvia. Any disputes will be resolved in the courts of Riga, Latvia, unless mandatory law provides otherwise.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">18) Changes to these Terms</h3>
              <p>We may update these Terms from time to time. If changes are material, we will post an updated version in the Service and update the Effective Date.</p>
            </section>

            <section className="space-y-3">
              <h3 className="text-lg font-bold text-white">19) Contact</h3>
              <p>Pauls Rubenis — <a href="mailto:paulsrubenis@gmail.com" className="text-indigo-400 hover:text-indigo-300">paulsrubenis@gmail.com</a></p>
              <p>Deniss Ošiņš — <a href="mailto:deniss.osins@gmail.com" className="text-indigo-400 hover:text-indigo-300">deniss.osins@gmail.com</a></p>
              <p className="text-sm">K. Barona 30A, Riga, Latvia, LV-1011</p>
            </section>
          </div>
        );
      case AppMode.SUPPORT:
        return (
          <div className="space-y-12">
            <div className="flex items-center gap-4 mb-8">
              <div className="p-4 bg-rose-500/10 rounded-2xl text-rose-500"><HelpCircle className="w-8 h-8" /></div>
              <h1 className="text-4xl font-black text-white">Support Center</h1>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white/5 border border-white/10 p-8 rounded-3xl hover:bg-white/10 transition-all">
                <Mail className="w-8 h-8 text-indigo-400 mb-6" />
                <h3 className="text-xl font-bold text-white mb-2">Email Support</h3>
                <p className="text-slate-400 mb-6">For billing, technical issues, and enterprise inquiries.</p>
                <a href="mailto:support@servo.ai" className="text-indigo-400 font-bold hover:text-white transition-colors">support@servo.ai &rarr;</a>
              </div>
              <div className="bg-white/5 border border-white/10 p-8 rounded-3xl hover:bg-white/10 transition-all">
                <MessageSquare className="w-8 h-8 text-emerald-400 mb-6" />
                <h3 className="text-xl font-bold text-white mb-2">Live Chat</h3>
                <p className="text-slate-400 mb-6">Available Mon-Fri, 9am - 5pm EET for Pro and Agency plans.</p>
                <button className="text-emerald-400 font-bold hover:text-white transition-colors">Start Chat &rarr;</button>
              </div>
            </div>

            <div className="pt-12 border-t border-white/10">
              <h3 className="text-2xl font-bold text-white mb-6">Frequently Asked Questions</h3>
              <div className="space-y-4">
                <details className="group bg-white/5 rounded-2xl border border-white/5 open:bg-white/10 transition-all">
                  <summary className="flex items-center justify-between p-6 cursor-pointer font-bold text-white list-none">
                    How do I reset my password?
                    <span className="text-indigo-400 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="px-6 pb-6 text-slate-400 leading-relaxed">
                    Click "Forgot Password" on the login screen. You will receive a reset link to your registered email address.
                  </div>
                </details>
                <details className="group bg-white/5 rounded-2xl border border-white/5 open:bg-white/10 transition-all">
                  <summary className="flex items-center justify-between p-6 cursor-pointer font-bold text-white list-none">
                    Where can I find my invoices?
                    <span className="text-indigo-400 group-open:rotate-180 transition-transform">▼</span>
                  </summary>
                  <div className="px-6 pb-6 text-slate-400 leading-relaxed">
                    Navigate to Profile &gt; Billing & Plans. You can download PDF invoices for all past transactions there.
                  </div>
                </details>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-300 font-sans selection:bg-indigo-500 selection:text-white overflow-x-hidden pt-32 pb-20">
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-600/5 rounded-full blur-[120px]" />
      </div>

      <div className="max-w-4xl mx-auto px-6 relative z-10">
        <button onClick={onBack} className="mb-12 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>

        <div className="liquid-glass-premium backdrop-blur-xl border border-white/10 rounded-[3rem] p-10 md:p-16 shadow-2xl">
          {renderContent()}
        </div>
      </div>
    </div>
  );
};
