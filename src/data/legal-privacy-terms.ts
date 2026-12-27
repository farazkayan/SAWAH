import {
  ARTWORK_RETENTION_POLICY,
  LEGAL_CONTACT,
  LEGAL_VERSIONS,
  type LegalDocumentDefinition,
} from './legal-config';

export const PRIVACY_POLICY_DOC: LegalDocumentDefinition = {
  slug: 'privacy-policy',
  path: '/privacy-policy',
  version: LEGAL_VERSIONS.privacy,
  seoTitle: 'Privacy Policy | SAWAH Dhaka',
  seoDescription:
    'How SAWAH collects, uses, protects, and deletes customer information and personal photographs uploaded for custom A4 photo frames in Dhaka, Bangladesh.',
  navLabelEn: 'Privacy Policy',
  navLabelBn: 'গোপনীয়তা নীতিমালা',
  en: {
    eyebrow: 'Legal · Customer Data & Photograph Protection',
    title: 'Privacy Policy',
    subtitle:
      'How SAWAH collects, uses, safeguards, and deletes your personal details and uploaded photographs when you browse or order handcrafted A4 picture frames in Dhaka, Bangladesh.',
    summaryPoints: [
      'You retain full ownership and copyright of every photograph you upload. SAWAH uses your photograph solely to print, mount, frame, and verify your order.',
      'Customer photographs are never used for advertising, social media, public portfolios, third-party sharing, or AI model training.',
      'Optional website analytics (Google Analytics 4) remain off unless you explicitly consent through our Cookie Preferences.',
      'Uploaded photographs are stripped of embedded EXIF location/device metadata where supported and automatically deleted on a strict schedule after fulfillment.',
    ],
    founderNote:
      'Business Registry Notice: Formal entity registration details (Trade License, DBID, and registered correspondence address in Dhaka) are maintained by the founders and will be published here once confirmed for public listing.',
    sections: [
      {
        id: 'who-we-are',
        heading: '1. Who We Are & Scope of This Policy',
        paragraphs: [
          `SAWAH (${LEGAL_CONTACT.website}) is an online custom photo-framing studio operated by its two founders in ${LEGAL_CONTACT.cityEn}. We craft minimalist A4 picture frames and print customer photographs to order.`,
          'This Privacy Policy applies to all personal information and personal photographs collected through our website, customer account portal, Custom Frame Studio, checkout process, and direct customer support channels (email and WhatsApp).',
          'We design our data-handling practices in alignment with applicable laws of Bangladesh, including the Consumers’ Right Protection Act, 2009, the Information and Communication Technology Act, 2006, and Bangladesh’s personal data protection framework (introduced under the Personal Data Protection Ordinance, 2025 and subsequent statutory provisions as commenced).',
        ],
      },
      {
        id: 'data-we-collect',
        heading: '2. Information We Collect',
        paragraphs: [
          'We collect only the information genuinely necessary to create your account, print and frame your order accurately, coordinate Cash on Delivery in Dhaka, and respond to support requests:',
        ],
        table: {
          headers: ['Category', 'Specific Information', 'Source & Purpose'],
          rows: [
            [
              'Account & Identity',
              'Full name, email address, Bangladesh mobile number, and encrypted authentication credentials (or Google account email/name if you choose Google Sign-In).',
              'Collected when you create an account or sign in. Email verification is required before order placement.',
            ],
            [
              'Order & Delivery Details',
              'Recipient name, mobile phone number, Dhaka street address, area/thana, selected frame finish/orientation, quantity, and optional delivery instructions.',
              'Collected at checkout or saved in your Account address book solely to assemble and deliver your order.',
            ],
            [
              'Personal Photographs',
              'Digital image files (JPG, PNG, WebP, HEIC/HEIF) and your chosen crop, zoom, orientation, and framing alignment settings.',
              'Uploaded voluntarily in the Custom Frame Studio solely to print, mount, and inspect your custom frame.',
            ],
            [
              'Support Inquiries',
              'Order ID, replacement claim photos, and messages you send us directly by email or WhatsApp.',
              'Provided directly by you when requesting assistance or a 3-day replacement. Note: the form on our Contact page does not send data to our servers. It opens WhatsApp or your email app with your message filled in, and nothing is sent until you press send there.',
            ],
            [
              'Technical & Optional Analytics Data',
              'Standard web request metadata (IP address, browser type, requested URL) processed by our hosting infrastructure; optional aggregated page-view metrics via Google Analytics 4 only if you opt in.',
              'Hosting logs keep the storefront secure and available. Analytics cookies remain disabled unless you grant consent.',
            ],
          ],
        },
      },
      {
        id: 'customer-photographs',
        heading: '3. Personal Photographs: Ownership, Print-Only License & Strict Protections',
        callout: {
          label: 'Zero Secondary Use Commitment',
          text: 'Your personal photographs belong strictly to you. SAWAH will never display your personal photos on Instagram, Facebook, our website, or promotional materials, will never sell or share them with third parties, and never sends customer photographs to AI services or AI training pipelines.',
        },
        paragraphs: [
          'Because personal photographs often depict family members, private moments, and personal artwork, SAWAH treats uploaded images with heightened protection:',
        ],
        bullets: [
          'Full Customer Ownership: You retain 100% copyright and ownership over every photograph you upload.',
          'Strict Print-Only License: By placing a custom frame order, you grant SAWAH a strictly limited, non-exclusive, revocable license to store, inspect for print quality, print onto glossy photo paper, mount inside your frame, and verify any replacement claim.',
          'No AI Processing or Training: SAWAH does not transmit customer photographs to artificial intelligence providers, generative models, or third-party image enhancement APIs.',
          'Metadata (EXIF) Minimization: Our Custom Frame Studio strips embedded camera and GPS location EXIF metadata in your browser prior to cloud upload for supported image formats while preserving high-resolution print quality.',
          'Private Isolated Storage: Uploaded customer photographs are stored in a private Backblaze B2 object bucket ("sawah-customer-artworks") completely isolated from our public catalog media worker. Authorized SAWAH administrators access print files only through short-lived (15-minute) cryptographically signed download links.',
          'File Validation: Uploads are restricted to image formats up to 25 MB and verified server-side for file size and binary image signatures before confirmation.',
        ],
      },
      {
        id: 'photo-retention-deletion',
        heading: '4. Photograph Retention Schedule & Early Deletion',
        paragraphs: [
          'We do not keep personal photographs indefinitely. Customer artwork follows a defined lifecycle designed to protect active orders while minimizing long-term storage:',
        ],
        bullets: [
          `Unverified or Abandoned Uploads: Images uploaded in the studio that are not verified or attached to a placed order are scheduled for automatic deletion after ${ARTWORK_RETENTION_POLICY.abandonedUploadHours} hours.`,
          `Fulfilled Order Photographs: Photographs linked to a placed order are kept securely while your order is active and for ${ARTWORK_RETENTION_POLICY.postDeliveryRetentionDays} days after delivery (or a default window of ${ARTWORK_RETENTION_POLICY.defaultOrderRetentionDays} days from upload, automatically extended if an order is still in production or transit) so we can fulfill your order and honor our 3-day replacement guarantee.`,
          'Active Order Protection: Automated cleanup never deletes a photograph linked to an unfulfilled order (Pending, Confirmed, Processing, Shipped, or Out for Delivery) or an open replacement window.',
          'Complete Erasure Including Thumbnails: Once the retention period ends, automated cleanup permanently deletes the original file from private Backblaze B2 storage and clears the preview thumbnail stored on the order item record.',
          `Early Deletion Requests: Once your order has been delivered and you no longer require replacement coverage (or if you uploaded a photo without placing an order), you may email ${LEGAL_CONTACT.email} or message us on WhatsApp with your Order ID or account email to request immediate permanent deletion of your photograph.`,
        ],
      },
      {
        id: 'how-we-use-data',
        heading: '5. How We Use Your Personal Information',
        bullets: [
          'Creating and securing your customer account, including sending verification and password-reset emails.',
          'Processing, printing, mounting, quality-checking, and fulfilling your picture frame orders.',
          'Coordinating Dhaka Cash on Delivery via telephone call or SMS.',
          'Providing order status updates inside your SAWAH Account portal and issuing printable order receipts.',
          'Handling customer support, order cancellations prior to printing, and 3-day replacement requests.',
          'Preventing abuse, validating upload integrity, and maintaining platform security.',
          'Measuring aggregated website performance via Google Analytics 4 strictly when you have granted Analytics consent.',
        ],
      },
      {
        id: 'third-party-processors',
        heading: '6. Service Providers & Data Sharing',
        paragraphs: [
          'SAWAH does not sell, rent, or trade customer data. We share information only with essential infrastructure and fulfillment partners strictly as required to operate the store:',
        ],
        table: {
          headers: ['Service / Partner', 'Role', 'Data Handled'],
          rows: [
            ['Supabase', 'Database, customer authentication, and server-side Edge Functions', 'Account profile, addresses, order details, artwork metadata, and order thumbnails'],
            ['Backblaze B2', 'Private encrypted object storage for customer print files', 'Uploaded customer photographs (private bucket only; never public)'],
            ['Cloudflare (Pages & Workers)', 'Storefront hosting, edge routing, and public catalog image CDN', 'Standard HTTP request headers and IP addresses (public catalog worker cannot access customer photos)'],
            ['Brevo (SMTP)', 'Transactional authentication email delivery', 'Customer email address for verification and password reset links'],
            ['Google OAuth (Optional)', 'Sign-in with Google', 'Only if you choose "Continue with Google"'],
            ['Google Analytics 4 (Optional)', 'Aggregated site traffic analytics', 'Only loaded if you explicitly accept Analytics cookies'],
            ['Google Fonts', 'Typography delivery (Instrument Serif & Manrope)', 'Standard browser font request metadata'],
            ['Dhaka Delivery Personnel / Courier', 'Physical frame delivery and Cash on Delivery collection', 'Recipient name, Dhaka delivery address, mobile phone number, and COD amount'],
          ],
        },
      },
      {
        id: 'retention-security',
        heading: '7. Account Records Retention & Security Measures',
        paragraphs: [
          'Order transaction records (order number, items, totals, delivery confirmation, and legal consent timestamps) are retained for reasonable business accounting, warranty verification, and statutory recordkeeping purposes under Bangladesh law, separate from personal photograph deletion.',
          'When you sign out of your SAWAH account, locally cached order receipt details stored in your browser are cleared to protect your privacy on shared devices.',
          'Our security controls include HTTPS encryption in transit, PostgreSQL Row Level Security (RLS) isolating each customer’s orders and addresses, strict server-side administrator verification, restricted Cross-Origin Resource Sharing (CORS), and short-lived presigned storage URLs. While no online system is 100% immune to risk, we continuously review and harden our safeguards.',
        ],
      },
      {
        id: 'your-rights',
        heading: '8. Your Privacy Rights & How to Exercise Them',
        paragraphs: [
          'Subject to applicable Bangladesh law and necessary identity verification, you have the right to:',
        ],
        bullets: [
          'Access: Request a copy of the personal data we hold about your account or orders.',
          'Correction: Update or correct inaccurate name, mobile number, or delivery address details directly in your Account page or by contacting us.',
          'Deletion / Erasure: Request deletion of your uploaded photographs or closure/erasure of your account data (subject to completion of active orders and legal recordkeeping duties).',
          'Withdraw Consent: Opt out of optional Analytics cookies at any time using the "Cookie Preferences" link in our website footer.',
          'Grievance & Redress: Contact us first so we can resolve any privacy concern promptly. You also retain all statutory rights to seek redress from competent authorities in Bangladesh where applicable.',
        ],
      },
      {
        id: 'children-and-updates',
        heading: '9. Children’s Privacy & Policy Updates',
        paragraphs: [
          'SAWAH’s storefront and ordering services are intended for individuals aged 18 or older (or minors acting with the supervision and consent of a parent or legal guardian). We do not knowingly collect account registration data from children without guardian involvement.',
          'We may update this Privacy Policy periodically to reflect operational improvements or legal developments in Bangladesh. Any material change will update the "Last Updated" date and version identifier at the top of this page.',
        ],
      },
      {
        id: 'privacy-contact',
        heading: '10. Privacy & Grievance Contact',
        paragraphs: [
          `For any privacy inquiry, photograph deletion request, data access/correction request, or concern, please contact SAWAH directly:`,
        ],
        bullets: [
          `Email: ${LEGAL_CONTACT.email}`,
          `Phone / WhatsApp: ${LEGAL_CONTACT.phone}`,
          `Location: ${LEGAL_CONTACT.cityEn}`,
          `Support Hours: ${LEGAL_CONTACT.supportHoursEn}`,
        ],
      },
    ],
  },
  bn: {
    eyebrow: 'আইনি তথ্য · গ্রাহক তথ্য ও ছবির সুরক্ষা',
    title: 'গোপনীয়তা নীতিমালা',
    subtitle:
      'ঢাকা, বাংলাদেশে সাওয়াহ (SAWAH)-এর ওয়েবসাইট ব্যবহার ও কাস্টম A4 ফটো ফ্রেম অর্ডার করার সময় আপনার ব্যক্তিগত তথ্য এবং আপলোড করা ছবি কীভাবে সংগ্রহ, ব্যবহার, সংরক্ষণ ও মুছে ফেলা হয়।',
    summaryPoints: [
      'আপনার আপলোড করা প্রতিটি ছবির পূর্ণ মালিকানা ও কপিরাইট আপনারই থাকে। সাওয়াহ কেবল আপনার অর্ডার প্রিন্ট, মাউন্ট, ফ্রেমিং ও রিপ্লেসমেন্ট যাচাইয়ের জন্যই ছবি ব্যবহার করে।',
      'গ্রাহকের ব্যক্তিগত ছবি কখনোই বিজ্ঞাপন, সোশ্যাল মিডিয়া, পোর্টফোলিও, তৃতীয় পক্ষের সাথে শেয়ারিং বা এআই (AI) মডেল প্রশিক্ষণের কাজে ব্যবহার করা হয় না।',
      'ঐচ্ছিক অ্যানালিটিক্স (Google Analytics 4) আপনার সুস্পষ্ট সম্মতি ছাড়া কখনোই চালু হয় না।',
      'সমর্থিত ছবি আপলোডের আগেই ব্রাউজারে EXIF লোকেশন/ডিভাইস মেটাডেটা মুছে ফেলা হয় এবং ডেলিভারির পর নির্ধারিত সময়সীমায় ছবি স্বয়ংক্রিয়ভাবে স্থায়ীভাবে ডিলিট করা হয়।',
    ],
    founderNote:
      'ব্যবসায়িক নিবন্ধন বিজ্ঞপ্তি: আনুষ্ঠানিক প্রতিষ্ঠানের নিবন্ধন তথ্য (ট্রেড লাইসেন্স, DBID এবং ঢাকায় নিবন্ধিত যোগাযোগের ঠিকানা) প্রতিষ্ঠাতাদের যাচাইকরণ সম্পন্ন হলে এখানে যুক্ত করা হবে।',
    sections: [
      {
        id: 'who-we-are',
        heading: '১. আমাদের পরিচয় ও নীতিমালার প্রযোজ্যতা',
        paragraphs: [
          `সাওয়াহ (${LEGAL_CONTACT.website}) ${LEGAL_CONTACT.cityBn}-এ দুইজন প্রতিষ্ঠাতা কর্তৃক পরিচালিত একটি অনলাইন কাস্টম ফটো-ফ্রেমিং স্টুডিও। আমরা মিনিমালিস্ট A4 পিকচার ফ্রেম তৈরি করি এবং গ্রাহকদের অর্ডার অনুযায়ী ছবি প্রিন্ট ও ফ্রেম করি।`,
          'এই গোপনীয়তা নীতিমালা আমাদের ওয়েবসাইট, গ্রাহক অ্যাকাউন্ট পোর্টাল, কাস্টম ফ্রেম স্টুডিও, চেকআউট প্রক্রিয়া এবং ইমেইল বা হোয়াটসঅ্যাপ সাপোর্ট চ্যানেলের মাধ্যমে সংগৃহীত সকল ব্যক্তিগত তথ্য ও ছবির ক্ষেত্রে প্রযোজ্য।',
          'আমরা বাংলাদেশের প্রযোজ্য আইন—যেমন ভোক্তা অধিকার সংরক্ষণ আইন, ২০০৯, তথ্য ও যোগাযোগ প্রযুক্তি আইন, ২০০৬ এবং বাংলাদেশের ব্যক্তিগত উপাত্ত সুরক্ষা কাঠামো (ব্যক্তিগত উপাত্ত সুরক্ষা অধ্যাদেশ, ২০২৫ ও তৎপরবর্তী কার্যকর বিধানসমূহ)—অনুসরণ করে আমাদের তথ্য সুরক্ষা ব্যবস্থা পরিচালনা করি।',
        ],
      },
      {
        id: 'data-we-collect',
        heading: '২. আমরা কী কী তথ্য সংগ্রহ করি',
        paragraphs: [
          'আপনার অ্যাকাউন্ট পরিচালনা, সঠিকভাবে ছবি প্রিন্ট ও ফ্রেম তৈরি, ঢাকায় ক্যাশ অন ডেলিভারি সমন্বয় এবং গ্রাহক সেবা প্রদানের জন্য কেবল প্রয়োজনীয় তথ্যই আমরা সংগ্রহ করি:',
        ],
        table: {
          headers: ['তথ্যের ধরন', 'নির্দিষ্ট তথ্যসমূহ', 'উৎস ও উদ্দেশ্য'],
          rows: [
            [
              'অ্যাকাউন্ট ও পরিচিতি',
              'পূর্ণ নাম, ইমেইল ঠিকানা, বাংলাদেশের মোবাইল নম্বর এবং এনক্রিপ্টেড লগইন তথ্য (অথবা গুগল সাইন-ইন বেছে নিলে গুগল ইমেইল/নাম)।',
              'অ্যাকাউন্ট তৈরি বা সাইন-ইনের সময় সংগৃহীত। অর্ডার করার আগে ইমেইল যাচাইকরণ বাধ্যতামূলক।',
            ],
            [
              'অর্ডার ও ডেলিভারি তথ্য',
              'প্রাপকের নাম, মোবাইল নম্বর, ঢাকার বিস্তারিত ঠিকানা, এলাকা/থানা, ফ্রেমের রং ও ওরিয়েন্টেশন, পরিমাণ এবং ঐচ্ছিক ডেলিভারি নির্দেশনা।',
              'চেকআউটে বা আপনার অ্যাকাউন্টের ঠিকানা তালিকায় সংরক্ষিত, যা কেবল অর্ডার প্রস্তুত ও ডেলিভারির কাজে ব্যবহৃত হয়।',
            ],
            [
              'ব্যক্তিগত ছবি',
              'আপলোড করা ডিজিটাল ছবি (JPG, PNG, WebP, HEIC/HEIF) এবং আপনার নির্বাচিত ক্রপ, জুম ও ফ্রেম অ্যালাইনমেন্ট।',
              'কাস্টম ফ্রেম স্টুডিওতে আপনার স্বেচ্ছায় আপলোড করা ছবি—কেবল প্রিন্ট, মাউন্টিং ও মান যাচাইয়ের জন্য।',
            ],
            [
              'সাপোর্ট যোগাযোগ',
              'অর্ডার আইডি, রিপ্লেসমেন্ট দাবির ছবি এবং ইমেইল বা হোয়াটসঅ্যাপে পাঠানো বার্তা।',
              'সাপোর্ট বা ৩ দিনের রিপ্লেসমেন্ট সেবার জন্য সরাসরি আপনার পাঠানো তথ্য। উল্লেখ্য: কন্টাক্ট পেজের ফর্মটি আমাদের সার্ভারে কোনো তথ্য পাঠায় না। এটি আপনার লেখা বার্তাসহ WhatsApp বা আপনার ইমেইল অ্যাপ খুলে দেয়, এবং সেখানে আপনি সেন্ড না করা পর্যন্ত কিছুই পাঠানো হয় না।',
            ],
            [
              'প্রযুক্তিগত ও ঐচ্ছিক অ্যানালিটিক্স তথ্য',
              'হোস্টিং সার্ভারের স্বাভাবিক HTTP মেটাডেটা (IP ঠিকানা, ব্রাউজারের ধরন); এবং কেবল আপনি সম্মতি দিলে Google Analytics 4-এর সমষ্টিগত ভিজিটর পরিসংখ্যান।',
              'ওয়েবসাইটের নিরাপত্তা ও স্থিতিশীলতার জন্য। আপনার সম্মতি ছাড়া অ্যানালিটিক্স কুকি কখনোই সক্রিয় হয় না।',
            ],
          ],
        },
      },
      {
        id: 'customer-photographs',
        heading: '৩. ব্যক্তিগত ছবির মালিকানা, প্রিন্ট-অনলি লাইসেন্স ও কঠোর সুরক্ষা',
        callout: {
          label: 'দ্বিতীয় কোনো কাজে ব্যবহার না করার অঙ্গীকার',
          text: 'আপনার ব্যক্তিগত ছবি সম্পূর্ণভাবে আপনারই। সাওয়াহ কখনোই গ্রাহকের ব্যক্তিগত ছবি ইনস্টাগ্রাম, ফেসবুক, ওয়েবসাইট বা কোনো বিজ্ঞাপনে প্রকাশ করে না, তৃতীয় পক্ষের কাছে বিক্রি বা হস্তান্তর করে না এবং কোনো এআই (AI) সেবা বা এআই প্রশিক্ষণে পাঠায় না।',
        },
        paragraphs: [
          'ব্যক্তিগত ছবিতে পরিবার, প্রিয় মুহূর্ত ও ব্যক্তিগত শিল্পকর্ম থাকে—তাই আমরা আপলোড করা প্রতিটি ছবির জন্য সর্বোচ্চ গোপনীয়তা নিশ্চিত করি:',
        ],
        bullets: [
          'সম্পূর্ণ মালিকানা আপনার: আপলোড করা প্রতিটি ছবির শতভাগ কপিরাইট ও মালিকানা গ্রাহকের কাছেই থাকে।',
          'শুধুমাত্র প্রিন্টের সীমিত অনুমতি: কাস্টম ফ্রেম অর্ডার করার মাধ্যমে আপনি সাওয়াহকে কেবল ছবিটি প্রিন্টের মান যাচাই, গ্লসি ফটো পেপারে প্রিন্ট, ফ্রেমে স্থাপন এবং প্রয়োজনে রিপ্লেসমেন্ট যাচাইয়ের সীমিত অনুমতি প্রদান করেন।',
          'এআই (AI)-এ ছবি না পাঠানো: গ্রাহকের কোনো ছবি কখনোই কোনো এআই প্রোভাইডার, জেনারেটিভ মডেল বা তৃতীয় পক্ষের এআই এপিআই-তে পাঠানো হয় না।',
          'EXIF মেটাডেটা অপসারণ: সমর্থিত ফরম্যাটের ছবি ক্লাউডে আপলোড হওয়ার আগেই আপনার ব্রাউজারে ক্যামেরা ও জিপিএস (GPS) লোকেশন মেটাডেটা মুছে ফেলা হয়, অথচ প্রিন্টের উচ্চ রেজোলিউশন অক্ষুণ্ণ থাকে।',
          'পৃথক ও গোপনীয় স্টোরেজ: গ্রাহকের ছবি Backblaze B2-এর একটি সম্পূর্ণ প্রাইভেট বাকেটে ("sawah-customer-artworks") সংরক্ষিত থাকে, যা পাবলিক ক্যাটালগ মিডিয়া থেকে সম্পূর্ণ আলাদা। কেবল অনুমোদিত অ্যাডমিন ১৫ মিনিট মেয়াদী স্বাক্ষরিত (signed) লিংকের মাধ্যমে প্রিন্টের জন্য ফাইল ডাউনলোড করতে পারেন।',
          'ফাইল যাচাইকরণ: সর্বোচ্চ ২৫ মেগাবাইট পর্যন্ত কেবল বৈধ ইমেজ ফাইল অনুমোদিত এবং সার্ভার-সাইডে ফাইল সাইজ ও বাইনারি সিগনেচার যাচাই করা হয়।',
        ],
      },
      {
        id: 'photo-retention-deletion',
        heading: '৪. ছবি সংরক্ষণের সময়সীমা ও স্বয়ংক্রিয় মুছে ফেলা',
        paragraphs: [
          'আমরা ব্যক্তিগত ছবি অনির্দিষ্টকালের জন্য সংরক্ষণ করি না। সক্রিয় অর্ডার সুরক্ষিত রেখে দীর্ঘমেয়াদী সংরক্ষণ কমাতে আমরা নির্ধারিত সময়সীমা অনুসরণ করি:',
        ],
        bullets: [
          `অসম্পূর্ণ বা পরিত্যক্ত আপলোড: অর্ডারে যুক্ত হয়নি বা যাচাই সম্পন্ন হয়নি এমন ছবি ${ARTWORK_RETENTION_POLICY.abandonedUploadHours} ঘণ্টা পর স্বয়ংক্রিয়ভাবে মুছে ফেলার জন্য নির্ধারিত হয়।`,
          `সম্পন্ন অর্ডারের ছবি: অর্ডার প্রক্রিয়াধীন থাকাকালীন এবং ডেলিভারির পর ${ARTWORK_RETENTION_POLICY.postDeliveryRetentionDays} দিন পর্যন্ত (অথবা আপলোড থেকে সাধারণত ${ARTWORK_RETENTION_POLICY.defaultOrderRetentionDays} দিন, যা সক্রিয় অর্ডারের ক্ষেত্রে স্বয়ংক্রিয়ভাবে বর্ধিত হয়) ছবি সুরক্ষিত রাখা হয়, যাতে প্রিন্টিং ও ৩ দিনের রিপ্লেসমেন্ট গ্যারান্টি নিশ্চিত করা যায়।`,
          'সক্রিয় অর্ডারের সুরক্ষা: কোনো অর্ডার Pending, Confirmed, Processing, Shipped বা Out for Delivery অবস্থায় থাকলে কিংবা ৩ দিনের রিপ্লেসমেন্ট সময়সীমার মধ্যে থাকলে স্বয়ংক্রিয় ক্লিনআপ কখনোই সেই ছবি মুছে ফেলে না।',
          'থাম্বনেইলসহ সম্পূর্ণ অপসারণ: সংরক্ষণ সময়সীমা শেষ হলে স্বয়ংক্রিয় সিস্টেম প্রাইভেট Backblaze B2 থেকে মূল ফাইলটি স্থায়ীভাবে ডিলিট করে এবং ডাটাবেসে থাকা অর্ডার প্রিভিউ থাম্বনেইলও মুছে ফেলে।',
          `সময়ের আগেই ডিলিটের অনুরোধ: ডেলিভারি সম্পন্ন হওয়ার পর রিপ্লেসমেন্টের প্রয়োজন না থাকলে (অথবা অর্ডার না করেই ছবি আপলোড করে থাকলে) ${LEGAL_CONTACT.email}-এ ইমেইল করে বা হোয়াটসঅ্যাপে অর্ডার আইডি জানিয়ে আপনার ছবি তাৎক্ষণিকভাবে মুছে ফেলার অনুরোধ করতে পারবেন।`,
        ],
      },
      {
        id: 'how-we-use-data',
        heading: '৫. আপনার ব্যক্তিগত তথ্য আমরা কীভাবে ব্যবহার করি',
        bullets: [
          'গ্রাহক অ্যাকাউন্ট তৈরি, সুরক্ষা এবং ইমেইল ভেরিফিকেশন বা পাসওয়ার্ড রিসেট লিংক পাঠানো।',
          'আপনার পিকচার ফ্রেম অর্ডার প্রিন্ট, মাউন্টিং, মান পরীক্ষা ও প্রস্তুত করা।',
          'ঢাকার ভেতরে ক্যাশ অন ডেলিভারি সমন্বয়ের জন্য ফোন কল বা এসএমএস করা।',
          'আপনার অ্যাকাউন্টে অর্ডার ট্র্যাকিং আপডেট ও প্রিন্টযোগ্য রসিদ প্রদর্শন করা।',
          'গ্রাহক সহায়তা, প্রিন্ট শুরুর আগে অর্ডার বাতিল এবং ৩ দিনের রিপ্লেসমেন্ট অনুরোধ প্রক্রিয়া করা।',
          'অপব্যবহার প্রতিরোধ, আপলোড নিরাপত্তা যাচাই ও ওয়েবসাইটের সুরক্ষা বজায় রাখা।',
          'কেবল আপনার সুস্পষ্ট সম্মতি থাকলে Google Analytics 4-এর মাধ্যমে ওয়েবসাইটের সমষ্টিগত ব্যবহার বিশ্লেষণ করা।',
        ],
      },
      {
        id: 'third-party-processors',
        heading: '৬. প্রযুক্তিগত সেবাদাতা ও তথ্য শেয়ারিং',
        paragraphs: [
          'সাওয়াহ কখনোই গ্রাহকের তথ্য বিক্রি বা ভাড়া দেয় না। কেবল স্টোর পরিচালনা ও ডেলিভারি সম্পন্ন করার জন্য প্রয়োজনীয় সেবাদাতাদের সাথে সীমিত তথ্য আদান-প্রদান করা হয়:',
        ],
        table: {
          headers: ['সেবাদাতা / অংশীদার', 'ভূমিকা', 'ব্যবহৃত তথ্য'],
          rows: [
            ['Supabase', 'ডাটাবেস, গ্রাহক অথেনটিকেশন ও সার্ভার-সাইড এজ ফাংশন', 'অ্যাকাউন্ট প্রোফাইল, ঠিকানা, অর্ডারের বিবরণ, ছবির মেটাডেটা ও থাম্বনেইল'],
            ['Backblaze B2', 'গ্রাহকের প্রিন্ট ফাইলের জন্য প্রাইভেট এনক্রিপ্টেড অবজেক্ট স্টোরেজ', 'আপলোড করা ব্যক্তিগত ছবি (শুধুমাত্র প্রাইভেট বাকেট; কখনোই পাবলিক নয়)'],
            ['Cloudflare (Pages ও Workers)', 'ওয়েবসাইট হোস্টিং, রাউটিং ও পাবলিক প্রোডাক্ট ইমেজ সিডিএন', 'স্বাভাবিক HTTP রিকোয়েস্ট হেডার ও IP ঠিকানা (পাবলিক ওয়ার্কার গ্রাহকের ছবিতে প্রবেশ করতে পারে না)'],
            ['Brevo (SMTP)', 'অ্যাকাউন্ট ভেরিফিকেশন ও পাসওয়ার্ড রিসেট ইমেইল প্রেরণ', 'গ্রাহকের ইমেইল ঠিকানা'],
            ['Google OAuth (ঐচ্ছিক)', 'গুগল অ্যাকাউন্ট দিয়ে সাইন-ইন', 'কেবল আপনি "Continue with Google" বেছে নিলে'],
            ['Google Analytics 4 (ঐচ্ছিক)', 'সমষ্টিগত ওয়েবসাইট ভিজিটর বিশ্লেষণ', 'কেবল আপনি অ্যানালিটিক্স কুকিতে সম্মতি দিলে'],
            ['Google Fonts', 'ওয়েব ফন্ট লোডিং (Instrument Serif ও Manrope)', 'স্বাভাবিক ব্রাউজার ফন্ট রিকোয়েস্ট মেটাডেটা'],
            ['ঢাকা ডেলিভারি রাইডার / কুরিয়ার', 'ফ্রেম পৌঁছে দেওয়া ও ক্যাশ অন ডেলিভারি সংগ্রহ', 'প্রাপকের নাম, ঢাকার ঠিকানা, মোবাইল নম্বর ও প্রদেয় টাকার পরিমাণ'],
          ],
        },
      },
      {
        id: 'retention-security',
        heading: '৭. অ্যাকাউন্ট রেকর্ড সংরক্ষণ ও নিরাপত্তা ব্যবস্থা',
        paragraphs: [
          'অর্ডার সংক্রান্ত লেনদেনের রেকর্ড (অর্ডার নম্বর, পণ্যের বিবরণ, মোট মূল্য, ডেলিভারি অবস্থা এবং শর্তাবলী সম্মতির সময়) হিসাবরক্ষণ, রিপ্লেসমেন্ট যাচাই এবং বাংলাদেশের আইনগত প্রয়োজনে যুক্তিসঙ্গত সময় পর্যন্ত সংরক্ষিত থাকে—যা ব্যক্তিগত ছবি মুছে ফেলার সময়সূচি থেকে সম্পূর্ণ আলাদা।',
          'আপনি অ্যাকাউন্ট থেকে সাইন আউট করলে শেয়ার করা ডিভাইসে গোপনীয়তা রক্ষার্থে ব্রাউজারে ক্যাশ থাকা অর্ডার রসিদের তথ্য মুছে ফেলা হয়।',
          'নিরাপত্তার জন্য আমরা HTTPS এনক্রিপশন, PostgreSQL Row Level Security (RLS), সার্ভার-সাইড অ্যাডমিন যাচাইকরণ, নিয়ন্ত্রিত CORS নীতি এবং স্বল্পমেয়াদী স্বাক্ষরিত ডাউনলোড লিংক ব্যবহার করি।',
        ],
      },
      {
        id: 'your-rights',
        heading: '৮. আপনার গোপনীয়তা অধিকারসমূহ',
        paragraphs: [
          'বাংলাদেশের প্রযোজ্য আইন ও প্রয়োজনীয় পরিচয় যাচাই সাপেক্ষে আপনার নিম্নলিখিত অধিকার রয়েছে:',
        ],
        bullets: [
          'তথ্য জানার অধিকার: আপনার অ্যাকাউন্ট বা অর্ডার সম্পর্কিত আমাদের কাছে সংরক্ষিত তথ্যের অনুলিপি চাওয়ার অধিকার।',
          'সংশোধনের অধিকার: আপনার অ্যাকাউন্ট পেজ থেকে অথবা আমাদের সাথে যোগাযোগ করে ভুল নাম, ফোন নম্বর বা ঠিকানা সংশোধন করা।',
          'মুছে ফেলার অধিকার: সক্রিয় অর্ডার ও আইনগত বাধ্যবাধকতা সম্পন্ন হওয়ার পর আপনার আপলোড করা ছবি বা অ্যাকাউন্ট তথ্য মুছে ফেলার অনুরোধ করা।',
          'সম্মতি প্রত্যাহারের অধিকার: ওয়েবসাইটের ফুটারে থাকা "Cookie Preferences" বাটনের মাধ্যমে যেকোনো সময় ঐচ্ছিক অ্যানালিটিক্স কুকি বন্ধ করা।',
          'অভিযোগ ও প্রতিকার: যেকোনো গোপনীয়তা সংক্রান্ত উদ্বেগের দ্রুত সমাধানে প্রথমে আমাদের সাথে যোগাযোগ করুন। পাশাপাশি প্রযোজ্য ক্ষেত্রে বাংলাদেশের উপযুক্ত কর্তৃপক্ষের কাছে প্রতিকার চাওয়ার আইনগত অধিকার আপনার অক্ষুণ্ণ থাকবে।',
        ],
      },
      {
        id: 'children-and-updates',
        heading: '৯. অপ্রাপ্তবয়স্কদের গোপনীয়তা ও নীতিমালা হালনাগাদ',
        paragraphs: [
          'সাওয়াহ-এর ওয়েবসাইট ও অর্ডার সেবা ১৮ বছর বা তদূর্ধ্ব ব্যক্তিদের (অথবা অভিভাবকের তত্ত্বাবধান ও সম্মতিতে অপ্রাপ্তবয়স্কদের) জন্য নির্ধারিত। আমরা অভিভাবকের সম্পৃক্ততা ছাড়া ইচ্ছাকৃতভাবে শিশুদের ব্যক্তিগত অ্যাকাউন্ট তথ্য সংগ্রহ করি না।',
          'কার্যক্রমের উন্নয়ন বা বাংলাদেশের আইনের পরিবর্তনের সাথে সামঞ্জস্য রাখতে এই নীতিমালা সময়ে সময়ে হালনাগাদ করা হতে পারে। যেকোনো গুরুত্বপূর্ণ পরিবর্তনের ক্ষেত্রে পেজের শুরুতে "সর্বশেষ হালনাগাদ" তারিখ ও ভার্সন নম্বর পরিবর্তন করা হবে।',
        ],
      },
      {
        id: 'privacy-contact',
        heading: '১০. গোপনীয়তা ও অভিযোগ সংক্রান্ত যোগাযোগ',
        paragraphs: [
          'ব্যক্তিগত তথ্য, ছবি মুছে ফেলার অনুরোধ বা গোপনীয়তা সংক্রান্ত যেকোনো প্রশ্নে সরাসরি সাওয়াহ-এর সাথে যোগাযোগ করুন:',
        ],
        bullets: [
          `ইমেইল: ${LEGAL_CONTACT.email}`,
          `ফোন / হোয়াটসঅ্যাপ: ${LEGAL_CONTACT.phone}`,
          `অবস্থান: ${LEGAL_CONTACT.cityBn}`,
          `সাপোর্ট সময়: ${LEGAL_CONTACT.supportHoursBn}`,
        ],
      },
    ],
  },
};

export const TERMS_CONDITIONS_DOC: LegalDocumentDefinition = {
  slug: 'terms-and-conditions',
  path: '/terms-and-conditions',
  version: LEGAL_VERSIONS.terms,
  seoTitle: 'Terms & Conditions | SAWAH Dhaka',
  seoDescription:
    'Terms and conditions governing custom A4 photo frames, curated framed prints, uploaded photograph rights, pricing, Cash on Delivery, and dispute resolution at SAWAH Dhaka.',
  navLabelEn: 'Terms & Conditions',
  navLabelBn: 'শর্তাবলী',
  en: {
    eyebrow: 'Legal · Storefront & Custom Order Agreement',
    title: 'Terms & Conditions',
    subtitle:
      'Clear terms governing your use of the SAWAH website, custom photo-frame orders, curated print editions, pricing, delivery in Dhaka, and customer rights under Bangladesh law.',
    summaryPoints: [
      'Pricing is transparent in Bangladeshi Taka (৳499 for the first A4 frame, ৳400 for each additional frame in the same order; free custom glossy photo printing included).',
      'Orders currently ship within Dhaka via Cash on Delivery (৳70 standard delivery; complimentary on orders of ৳5,000 or more).',
      'You warrant that you own or hold permission to print any photograph you upload; unlawful or infringing content may be refused.',
      'SAWAH provides a 3-day full replacement guarantee for transit damage, defects, or our printing/assembly mistakes, while preserving your statutory consumer rights in Bangladesh.',
    ],
    founderNote:
      'Business Registry Notice: Formal registered business entity details, Trade License, and DBID details will be appended upon founder confirmation.',
    sections: [
      {
        id: 'acceptance',
        heading: '1. Agreement & Electronic Contract Formation',
        paragraphs: [
          `These Terms & Conditions govern your access to ${LEGAL_CONTACT.website} and every order placed with SAWAH in ${LEGAL_CONTACT.cityEn}.`,
          'By creating a verified customer account, ticking the checkout agreement box, and submitting an order, you enter into a binding electronic sales agreement recognized under the Contract Act, 1872, the Sale of Goods Act, 1930, and the Information and Communication Technology Act, 2006 of Bangladesh.',
          'We record the version of these Terms & Conditions, the Privacy Policy version, your photo-rights confirmation (for custom orders), and the timestamp of your acceptance on your order record.',
        ],
      },
      {
        id: 'products-and-specs',
        heading: '2. Product Specifications & Craftsmanship',
        paragraphs: [
          'SAWAH offers two product types, both handcrafted and assembled to order in Dhaka:',
        ],
        bullets: [
          'Custom A4 Photo Frames: Printed from the digital photograph you upload in our Custom Frame Studio, mounted into a Matte Black or Studio White A4 frame (ISO A4: 210 × 297 mm Portrait or 297 × 210 mm Landscape) with 2mm shatterproof acrylic front protection and a ready-to-hang back hook.',
          'Curated Framed Art Editions: Ready-to-select artworks from SAWAH collections, printed and mounted in the same handcrafted A4 frame specifications.',
          'Screen-to-Print Variance: Digital screens emit backlight whereas physical glossy photo paper reflects ambient light. Minor differences in brightness, contrast, or color tone between your screen preview and the finished glossy print are a natural part of physical printing and do not constitute a manufacturing defect.',
        ],
      },
      {
        id: 'pricing-payment',
        heading: '3. Pricing, Multi-Frame Discounts & Payment',
        bullets: [
          'Currency: All prices are stated in Bangladeshi Taka (BDT / ৳).',
          'Frame Pricing: The first A4 frame in an order is ৳499. Each additional A4 frame in the same order is ৳400 (saving ৳99 per additional frame). Complimentary glossy photo printing and mounting are included with every custom frame.',
          'Delivery Fee: Standard delivery within Dhaka is ৳70. Orders with a product subtotal of ৳5,000 or more qualify for complimentary (৳0) standard Dhaka delivery.',
          'No Hidden Charges: The complete subtotal, discount, delivery charge, and grand total are displayed before you confirm your order and printed on your order receipt.',
          'Payment Method: SAWAH currently accepts Cash on Delivery (COD) in Dhaka. No online advance payment is collected through the website at this time.',
          'Price Integrity: In the rare event of a technical pricing error, we will contact you before assembly so you may confirm the corrected total or cancel free of charge.',
        ],
      },
      {
        id: 'custom-photo-rights',
        heading: '4. Customer Uploaded Photographs & Acceptable Content',
        paragraphs: [
          'When you upload a photograph to the Custom Frame Studio, you represent and warrant that:',
        ],
        bullets: [
          'Ownership or Permission: You are the copyright owner of the photograph or have obtained valid permission from the copyright holder and any identifiable individuals to print and frame it for personal or lawful use.',
          'No Unlawful Content: The uploaded image does not violate any law of Bangladesh, does not infringe third-party intellectual property or privacy rights, and does not contain obscene, sexually explicit, abusive, hateful, defamatory, or harmful material.',
          'Image Resolution & Crop Responsibility: You are responsible for reviewing your framing crop, orientation, and the on-screen print resolution guidance before adding the item to your cart. Low-resolution screenshots or heavily compressed images may appear softer when printed at full A4 size.',
          'Right to Refuse: SAWAH reserves the right to cancel a custom order and delete an uploaded file if it reasonably appears unlawful, abusive, or infringing.',
        ],
      },
      {
        id: 'orders-cancellation',
        heading: '5. Order Confirmation, Fulfillment & Cancellation',
        paragraphs: [
          'To reduce fraudulent or inaccurate orders, checkout requires a verified email address and a valid 11-digit Bangladesh mobile number.',
          'An order becomes confirmed once accepted into our production queue. We may reach out via phone or WhatsApp to verify delivery instructions or flag critically low-resolution custom photos before printing.',
          'Free Cancellation Window: You may cancel an order at no cost by contacting us before printing and frame assembly begin. Once a custom photograph has been printed and mounted, the order enters personalized fulfillment and cannot be cancelled for change of mind.',
        ],
      },
      {
        id: 'responsibility-matrix',
        heading: '6. Clear Responsibility: Replacements, Defects & Customer Errors',
        table: {
          headers: ['Situation', 'Responsibility & Remedy'],
          rows: [
            [
              'SAWAH Mistake (wrong photo printed, wrong frame finish, wrong orientation, or wrong curated edition)',
              'SAWAH bears full responsibility. We craft and deliver a free full replacement within Dhaka when reported within 3 calendar days of delivery.',
            ],
            [
              'Manufacturing Defect or Transit Damage (cracked frame, damaged acrylic, print smudge/defect on arrival)',
              'Covered by SAWAH’s 3-Day Full Replacement Guarantee at zero additional cost when reported with clear photos within 3 calendar days of delivery.',
            ],
            [
              'Delivery Failure (unreachable phone number, incorrect Dhaka address, or repeated delivery refusal)',
              'We attempt reasonable telephone coordination. Unclaimed or refused COD orders may be cancelled; repeated abusive COD refusals may restrict future COD eligibility.',
            ],
            [
              'Customer Upload Error or Change of Mind on Custom Frames (low-resolution source photo, customer-chosen crop, or post-print change of preference)',
              'Because custom frames are personalized to your exact uploaded photograph, change-of-mind returns or free reprints for customer upload/crop choices are not offered once printed, without limiting any mandatory right under Bangladesh consumer law.',
            ],
            [
              'Standard Curated Framed Editions',
              'Full free replacement if damaged, defective, or incorrect within 3 days of delivery. For other inquiries on unused curated frames, contact support within 3 days for fair review.',
            ],
          ],
        },
      },
      {
        id: 'intellectual-property',
        heading: '7. Intellectual Property',
        paragraphs: [
          'All SAWAH brand names, logos, editorial photography, curated artwork editions, copywriting, and website software are the intellectual property of SAWAH or its licensors and may not be copied or commercially redistributed without written permission.',
          'Nothing in these Terms transfers ownership of your uploaded personal photographs to SAWAH; your ownership remains fully protected as detailed in our Privacy Policy.',
        ],
      },
      {
        id: 'liability-and-consumer-rights',
        heading: '8. Statutory Consumer Rights & Limitation of Liability',
        paragraphs: [
          'Nothing in these Terms excludes, restricts, or modifies any mandatory statutory right you hold under the Consumers’ Right Protection Act, 2009 or other applicable laws of Bangladesh.',
          'To the maximum extent permitted by Bangladesh law, SAWAH is not liable for indirect or consequential losses beyond the value of the affected order, nor for delays caused by events outside reasonable control (such as severe weather, transport disruptions, or force majeure in Dhaka).',
        ],
      },
      {
        id: 'governing-law',
        heading: '9. Governing Law, Dispute Resolution & Contact',
        paragraphs: [
          'These Terms & Conditions are governed by and construed in accordance with the laws of the People’s Republic of Bangladesh. Any dispute not resolved amicably through direct customer support shall be subject to the jurisdiction of the competent courts in Dhaka, Bangladesh, without limiting a consumer’s statutory right to approach the Directorate of National Consumer Rights Protection (DNCRP).',
          `For order inquiries, cancellations, or formal notices, contact SAWAH at ${LEGAL_CONTACT.email} or ${LEGAL_CONTACT.phone} (${LEGAL_CONTACT.supportHoursEn}).`,
        ],
      },
    ],
  },
  bn: {
    eyebrow: 'আইনি তথ্য · ওয়েবসাইট ও কাস্টম অর্ডার শর্তাবলী',
    title: 'শর্তাবলী',
    subtitle:
      'সাওয়াহ (SAWAH)-এর ওয়েবসাইট ব্যবহার, কাস্টম A4 ফটো ফ্রেম ও কিউরেটেড প্রিন্ট অর্ডার, মূল্য, ঢাকায় ডেলিভারি এবং বাংলাদেশের আইন অনুযায়ী গ্রাহক অধিকার সম্পর্কিত সুস্পষ্ট শর্তাবলী।',
    summaryPoints: [
      'মূল্য সম্পূর্ণ স্বচ্ছ ও বাংলাদেশী টাকায় নির্ধারিত (প্রথম A4 ফ্রেম ৳৪৯৯, একই অর্ডারের প্রতিটি অতিরিক্ত ফ্রেম ৳৪০০; কাস্টম গ্লসি ফটো প্রিন্ট সম্পূর্ণ বিনামূল্যে)।',
      'বর্তমানে কেবল ঢাকার ভেতরে ক্যাশ অন ডেলিভারিতে পণ্য পৌঁছে দেওয়া হয় (স্ট্যান্ডার্ড ডেলিভারি চার্জ ৳৭০; ৳৫,০০০ বা তার বেশি অর্ডারে ডেলিভারি বিনামূল্যে)।',
      'আপলোড করা ছবির মালিকানা বা প্রিন্ট করার বৈধ অনুমতি আপনার রয়েছে—এটি নিশ্চিত করতে হবে; বেআইনি বা স্বত্বলঙ্ঘনকারী ছবি বাতিল করার অধিকার সাওয়াহ সংরক্ষণ করে।',
      'ডেলিভারিতে ক্ষতি, উৎপাদন ত্রুটি বা আমাদের প্রিন্টিং ভুলে ৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টি প্রযোজ্য এবং বাংলাদেশের ভোক্তা অধিকার আইন অনুযায়ী আপনার সকল আইনি অধিকার সুরক্ষিত।',
    ],
    founderNote:
      'ব্যবসায়িক নিবন্ধন বিজ্ঞপ্তি: আনুষ্ঠানিক প্রতিষ্ঠানের নাম, ট্রেড লাইসেন্স ও DBID সংক্রান্ত তথ্য প্রতিষ্ঠাতাদের চূড়ান্ত নিশ্চিতকরণের পর যুক্ত করা হবে।',
    sections: [
      {
        id: 'acceptance',
        heading: '১. সম্মতি ও ইলেকট্রনিক চুক্তি',
        paragraphs: [
          `এই শর্তাবলী ${LEGAL_CONTACT.website} ওয়েবসাইট ব্যবহার এবং ${LEGAL_CONTACT.cityBn}-এ সাওয়াহ-এ করা প্রতিটি অর্ডারের ক্ষেত্রে প্রযোজ্য।`,
          'যাচাইকৃত অ্যাকাউন্ট ব্যবহার করে চেকআউটে শর্তাবলী সম্মতির বক্সে টিক চিহ্ন দিয়ে অর্ডার জমা দেওয়ার মাধ্যমে বাংলাদেশের চুক্তি আইন, ১৮৭২, পণ্য বিক্রয় আইন, ১৯৩০ এবং তথ্য ও যোগাযোগ প্রযুক্তি আইন, ২০০৬-এর অধীনে একটি বৈধ ইলেকট্রনিক ক্রয় চুক্তি সম্পাদিত হয়।',
          'প্রতিটি অর্ডারের সাথে আপনার সম্মতির ভার্সন নম্বর, গোপনীয়তা নীতিমালার ভার্সন, ছবির অধিকার নিশ্চিতকরণ (কাস্টম অর্ডারের জন্য) এবং সম্মতির সময় রেকর্ড হিসেবে সংরক্ষণ করা হয়।',
        ],
      },
      {
        id: 'products-and-specs',
        heading: '২. পণ্যের বিবরণ ও মানদণ্ড',
        paragraphs: [
          'সাওয়াহ ঢাকায় অর্ডার অনুযায়ী দুই ধরনের A4 ফ্রেম তৈরি ও অ্যাসেম্বল করে:',
        ],
        bullets: [
          'কাস্টম A4 ফটো ফ্রেম: কাস্টম ফ্রেম স্টুডিওতে আপনার আপলোড করা ডিজিটাল ছবি প্রিন্ট করে ম্যাট ব্ল্যাক অথবা স্টুডিও হোয়াইট A4 ফ্রেমে (ISO A4: ২১০ × ২৯৭ মিমি পোর্ট্রেট বা ২৯৭ × ২১০ মিমি ল্যান্ডস্কেপ), ২ মিমি শ্যাটারপ্রুফ অ্যাক্রিলিক ও ওয়াল হুকসহ প্রস্তুত করা হয়।',
          'কিউরেটেড ফ্রেমড আর্ট এডিশন: সাওয়াহ-এর কালেকশন থেকে নির্বাচিত আর্টওয়ার্ক, একই হাতে-তৈরি A4 ফ্রেম মানদণ্ডে প্রস্তুত।',
          'স্ক্রিন ও প্রিন্ট রঙের স্বাভাবিক পার্থক্য: মোবাইল বা কম্পিউটারের স্ক্রিন ব্যাকলিট আলো ব্যবহার করে, আর গ্লসি ফটো পেপার পরিবেষ্টিত আলো প্রতিফলিত করে। তাই স্ক্রিন প্রিভিউ এবং বাস্তব প্রিন্টের উজ্জ্বলতা বা রঙের সামান্য পার্থক্য প্রিন্টিংয়ের স্বাভাবিক ধর্ম এবং এটি ত্রুটি হিসেবে গণ্য নয়।',
        ],
      },
      {
        id: 'pricing-payment',
        heading: '৩. মূল্য, একাধিক ফ্রেম ছাড় ও পেমেন্ট',
        bullets: [
          'মুদ্রা: সকল মূল্য বাংলাদেশী টাকায় (BDT / ৳) প্রদর্শিত।',
          'ফ্রেম মূল্য: একটি অর্ডারের প্রথম A4 ফ্রেম ৳৪৯৯ এবং একই অর্ডারের প্রতিটি অতিরিক্ত A4 ফ্রেম ৳৪০০ (প্রতি অতিরিক্ত ফ্রেমে ৳৯৯ সাশ্রয়)। কাস্টম ফ্রেমের সাথে গ্লসি ফটো প্রিন্ট ও মাউন্টিং সম্পূর্ণ বিনামূল্যে অন্তর্ভুক্ত।',
          'ডেলিভারি চার্জ: ঢাকার ভেতরে স্ট্যান্ডার্ড ডেলিভারি চার্জ ৳৭০। তবে পণ্যের মোট মূল্য ৳৫,০০০ বা তার বেশি হলে ঢাকায় স্ট্যান্ডার্ড ডেলিভারি সম্পূর্ণ বিনামূল্যে (৳০) প্রদান করা হয়।',
          'কোনো গোপন চার্জ নেই: অর্ডার নিশ্চিত করার আগেই সাবটোটাল, ছাড়, ডেলিভারি চার্জ ও সর্বমোট মূল্য স্পষ্টভাবে দেখানো হয় এবং রসিদে উল্লেখ থাকে।',
          'পেমেন্ট পদ্ধতি: বর্তমানে ঢাকায় শুধুমাত্র ক্যাশ অন ডেলিভারি (COD) গ্রহণ করা হয়। ওয়েবসাইটে কোনো অগ্রিম অনলাইন পেমেন্ট নেওয়া হয় না।',
          'মূল্য ত্রুটি সংশোধন: বিরল কোনো প্রযুক্তিগত কারণে মূল্যে ভুল দেখা দিলে অর্ডার তৈরির আগেই আমরা আপনার সাথে যোগাযোগ করব—আপনি চাইলে সংশোধিত মূল্যে নিশ্চিত করতে বা বিনা খরচে অর্ডার বাতিল করতে পারবেন।',
        ],
      },
      {
        id: 'custom-photo-rights',
        heading: '৪. গ্রাহকের আপলোড করা ছবির অধিকার ও গ্রহণযোগ্য কনটেন্ট',
        paragraphs: [
          'কাস্টম ফ্রেম স্টুডিওতে কোনো ছবি আপলোড করার মাধ্যমে আপনি নিশ্চিত করেন যে:',
        ],
        bullets: [
          'মালিকানা বা বৈধ অনুমতি: ছবিটির কপিরাইট আপনার অথবা স্বত্বাধিকারী ও ছবিতে দৃশ্যমান ব্যক্তিদের বৈধ অনুমতি নিয়েই আপনি এটি ব্যক্তিগত বা আইনসম্মত প্রিন্টের জন্য আপলোড করছেন।',
          'বেআইনি কনটেন্ট নিষিদ্ধ: ছবিটি বাংলাদেশের কোনো আইন লঙ্ঘন করে না, তৃতীয় পক্ষের মেধাস্বত্ব বা গোপনীয়তা ক্ষুণ্ণ করে না এবং এতে অশ্লীল, মানহানিকর, ঘৃণাত্মক বা ক্ষতিকর কোনো উপাদান নেই।',
          'রেজোলিউশন ও ক্রপের দায়িত্ব: কার্টে যুক্ত করার আগে স্টুডিওতে প্রদর্শিত ক্রপ, ওরিয়েন্টেশন ও রেজোলিউশন নির্দেশনা যাচাই করার দায়িত্ব গ্রাহকের। খুব কম রেজোলিউশনের স্ক্রিনশট বা অতিরিক্ত কমপ্রেসড ছবি A4 আকারে প্রিন্ট করলে তুলনামূলক নরম বা ঝাপসা আসতে পারে।',
          'অর্ডার প্রত্যাখ্যানের অধিকার: কোনো আপলোড করা ছবি বেআইনি, অশালীন বা স্বত্বলঙ্ঘনকারী বলে যুক্তিসঙ্গতভাবে প্রতীয়মান হলে সাওয়াহ অর্ডারটি বাতিল এবং ফাইলটি মুছে ফেলার অধিকার সংরক্ষণ করে।',
        ],
      },
      {
        id: 'orders-cancellation',
        heading: '৫. অর্ডার নিশ্চিতকরণ, প্রস্তুতি ও বাতিলকরণ',
        paragraphs: [
          'ভুয়া বা ভুল অর্ডার প্রতিরোধে চেকআউটের জন্য যাচাইকৃত ইমেইল ঠিকানা এবং বৈধ ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর প্রয়োজন।',
          'অর্ডার প্রোডাকশন তালিকায় যুক্ত হলে তা নিশ্চিত বলে গণ্য হয়। ডেলিভারি ঠিকানা যাচাই বা ছবির রেজোলিউশন অত্যন্ত কম মনে হলে প্রিন্টের আগে আমরা ফোন বা হোয়াটসঅ্যাপে যোগাযোগ করতে পারি।',
          'বিনামূল্যে বাতিলের সুযোগ: ছবি প্রিন্ট ও ফ্রেম অ্যাসেম্বলি শুরু হওয়ার আগে যোগাযোগ করে আপনি কোনো খরচ ছাড়াই অর্ডার বাতিল করতে পারবেন। কাস্টম ছবি প্রিন্ট ও মাউন্ট হয়ে গেলে কেবল মত পরিবর্তনের কারণে অর্ডার বাতিল করা সম্ভব নয়।',
        ],
      },
      {
        id: 'responsibility-matrix',
        heading: '৬. স্পষ্ট দায়বদ্ধতা: রিপ্লেসমেন্ট, ত্রুটি ও গ্রাহকের ভুল',
        table: {
          headers: ['পরিস্থিতি', 'দায়বদ্ধতা ও সমাধান'],
          rows: [
            [
              'সাওয়াহ-এর ভুল (ভুল ছবি প্রিন্ট, ভুল ফ্রেম রং, ভুল ওরিয়েন্টেশন বা ভুল কিউরেটেড আর্ট)',
              'সম্পূর্ণ দায়িত্ব সাওয়াহ-এর। ডেলিভারির ৩ ক্যালেন্ডার দিনের মধ্যে জানালে কোনো অতিরিক্ত খরচ ছাড়াই নতুন ফ্রেম তৈরি করে ঢাকায় পৌঁছে দেওয়া হবে।',
            ],
            [
              'উৎপাদন ত্রুটি বা ডেলিভারিতে ক্ষতি (ভাঙা ফ্রেম, অ্যাক্রিলিক ক্ষতিগ্রস্ত বা প্রিন্ট ত্রুটি)',
              'ডেলিভারির ৩ ক্যালেন্ডার দিনের মধ্যে স্পষ্ট ছবিসহ জানালে ৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টির আওতায় সম্পূর্ণ বিনামূল্যে বদলে দেওয়া হবে।',
            ],
            [
              'ডেলিভারি ব্যর্থতা (ফোন বন্ধ/রিসিভ না করা, ভুল ঠিকানা বা ডেলিভারি গ্রহণে অস্বীকৃতি)',
              'আমরা যুক্তিসঙ্গতভাবে ফোনে যোগাযোগের চেষ্টা করি। গ্রহণ না করা বা বাতিল হওয়া COD অর্ডার বাতিল করা হতে পারে এবং বারবার অযৌক্তিক প্রত্যাখ্যানের ক্ষেত্রে ভবিষ্যতে COD সুবিধা সীমিত হতে পারে।',
            ],
            [
              'কাস্টম ফ্রেমে গ্রাহকের ছবি/ক্রপ ভুল বা মত পরিবর্তন',
              'কাস্টম ফ্রেম সম্পূর্ণ আপনার আপলোড করা ছবি ও ক্রপ অনুযায়ী তৈরি হওয়ায় প্রিন্ট হয়ে যাওয়ার পর মত পরিবর্তন বা নিম্ন রেজোলিউশন ছবির কারণে বিনামূল্যে রিটার্ন/রিপ্রিন্ট প্রযোজ্য নয় (তবে বাংলাদেশের ভোক্তা আইনের বাধ্যতামূলক অধিকার অক্ষুণ্ণ থাকবে)।',
            ],
            [
              'স্ট্যান্ডার্ড কিউরেটেড ফ্রেমড এডিশন',
              'ডেলিভারির ৩ দিনের মধ্যে ক্ষতিগ্রস্ত, ত্রুটিপূর্ণ বা ভুল পণ্য হলে বিনামূল্যে পূর্ণ রিপ্লেসমেন্ট। অব্যবহৃত কিউরেটেড ফ্রেম সংক্রান্ত অন্য যেকোনো বিষয়ে ৩ দিনের মধ্যে সাপোর্টে যোগাযোগ করুন।',
            ],
          ],
        },
      },
      {
        id: 'intellectual-property',
        heading: '৭. মেধাস্বত্ব (Intellectual Property)',
        paragraphs: [
          'সাওয়াহ-এর ব্র্যান্ড নাম, লোগো, প্রোডাক্ট ফটোগ্রাফি, কিউরেটেড আর্ট এডিশন, লেখা ও ওয়েবসাইট সফটওয়্যার সাওয়াহ বা সংশ্লিষ্ট লাইসেন্সদাতাদের মেধাস্বত্ব। লিখিত অনুমতি ছাড়া এগুলো বাণিজ্যিকভাবে ব্যবহার বা পুনঃপ্রকাশ নিষিদ্ধ।',
          'এই শর্তাবলীর কোনো কিছুই আপনার আপলোড করা ব্যক্তিগত ছবির মালিকানা সাওয়াহ-এ হস্তান্তর করে না; আপনার মালিকানা গোপনীয়তা নীতিমালা অনুযায়ী সম্পূর্ণ সুরক্ষিত থাকে।',
        ],
      },
      {
        id: 'liability-and-consumer-rights',
        heading: '৮. ভোক্তা অধিকার ও দায়বদ্ধতার সীমা',
        paragraphs: [
          'এই শর্তাবলীর কোনো ধারা বাংলাদেশের ভোক্তা অধিকার সংরক্ষণ আইন, ২০০৯ বা অন্য কোনো প্রযোজ্য আইনের অধীনে আপনার বাধ্যতামূলক ভোক্তা অধিকার খর্ব বা সীমিত করে না।',
          'বাংলাদেশের আইনের সর্বোচ্চ সীমা অনুযায়ী, সংশ্লিষ্ট অর্ডারের মূল্যের অতিরিক্ত কোনো পরোক্ষ ক্ষতির জন্য কিংবা প্রাকৃতিক দুর্যোগ, পরিবহন ব্যাঘাত বা অনিবার্য পরিস্থিতির (force majeure) কারণে সৃষ্ট বিলম্বের জন্য সাওয়াহ দায়ী থাকবে না।',
        ],
      },
      {
        id: 'governing-law',
        heading: '৯. প্রযোজ্য আইন, বিরোধ নিষ্পত্তি ও যোগাযোগ',
        paragraphs: [
          'এই শর্তাবলী গণপ্রজাতন্ত্রী বাংলাদেশের আইন দ্বারা পরিচালিত ও ব্যাখ্যাত হবে। গ্রাহক সহায়তার মাধ্যমে সৌহার্দ্যপূর্ণ সমাধান না হলে যেকোনো বিরোধ ঢাকা, বাংলাদেশের উপযুক্ত আদালতের এখতিয়ারভুক্ত হবে এবং প্রয়োজনে জাতীয় ভোক্তা অধিকার সংরক্ষণ অধিদপ্তরে (DNCRP) অভিযোগ করার আপনার আইনগত অধিকার অক্ষুণ্ণ থাকবে।',
          `অর্ডার, বাতিলকরণ বা যেকোনো আনুষ্ঠানিক যোগাযোগের জন্য ইমেইল করুন ${LEGAL_CONTACT.email} অথবা কল/হোয়াটসঅ্যাপ করুন ${LEGAL_CONTACT.phone} (${LEGAL_CONTACT.supportHoursBn})।`,
        ],
      },
    ],
  },
};
