import {
  ARTWORK_RETENTION_POLICY,
  LEGAL_CONTACT,
  LEGAL_VERSIONS,
  type LegalDocumentDefinition,
} from './legal-config';

export const SHIPPING_RETURNS_DOC: LegalDocumentDefinition = {
  slug: 'shipping-and-returns',
  path: '/shipping-and-returns',
  version: LEGAL_VERSIONS.shipping,
  seoTitle: 'Shipping, Returns & Replacement Policy | SAWAH Dhaka',
  seoDescription:
    'Dhaka delivery rates (৳70 standard, free on orders ৳5,000+), 3–5 calendar day timeline, Cash on Delivery, and SAWAH’s 3-day full replacement guarantee.',
  navLabelEn: 'Shipping & Returns',
  navLabelBn: 'ডেলিভারি ও রিটার্ন নীতিমালা',
  en: {
    eyebrow: 'Legal · Delivery, Cash on Delivery & Replacements',
    title: 'Shipping, Returns & Replacement Policy',
    subtitle:
      'Exact delivery coverage, fees, preparation timelines, Cash on Delivery terms, and our 3-day full replacement guarantee for handcrafted A4 frames in Dhaka, Bangladesh.',
    summaryPoints: [
      'Delivery Coverage: Currently available exclusively within Dhaka, Bangladesh.',
      'Delivery Charge: Flat ৳70 standard delivery within Dhaka — and complimentary (৳0) on orders with a subtotal of ৳5,000 or more.',
      'Estimated Timeline: 3–5 calendar days (includes custom printing, mounting, quality check, and doorstep delivery).',
      '3-Day Full Replacement Guarantee: Free replacement if a frame arrives damaged, defective, or incorrectly printed/assembled when reported within 3 days of delivery.',
    ],
    sections: [
      {
        id: 'delivery-coverage-rates',
        heading: '1. Delivery Area, Charges & Timelines',
        paragraphs: [
          'Every SAWAH frame—whether a custom photo frame or a curated collection piece—is printed, mounted behind 2mm shatterproof acrylic, inspected, and packed to order in Dhaka.',
        ],
        table: {
          headers: ['Parameter', 'Current Live Storefront Policy'],
          rows: [
            ['Delivery Coverage', 'Dhaka, Bangladesh (all major residential and commercial Dhaka areas)'],
            ['Standard Delivery Fee', '৳70 flat rate within Dhaka'],
            ['Free Delivery Threshold', 'Complimentary (৳0) Dhaka standard delivery on orders with product subtotal of ৳5,000 or more'],
            ['Estimated Delivery Time', '3–5 calendar days from order confirmation (custom print & hand-assembly included)'],
            ['Payment Method', 'Cash on Delivery (COD) — pay in cash upon receiving your frame'],
          ],
        },
        callout: {
          label: 'Alignment With Bangladesh Digital Commerce Guidelines',
          text: 'Our 3–5 calendar day Dhaka delivery timeline is clearly disclosed prior to checkout and aligns with intra-city delivery expectations and customized made-to-order timelines under Bangladesh’s Digital Commerce Operation Guidelines, 2021.',
        },
      },
      {
        id: 'delivery-coordination',
        heading: '2. Dispatch & Delivery Coordination',
        bullets: [
          'Phone Confirmation: Our delivery rider or coordinator will call you on the Bangladesh mobile number provided at checkout before arriving.',
          'Protective Packaging: Frames are shipped with corner protection and bubble-wrapped outer packaging. Using 2mm shatterproof acrylic instead of fragile glass significantly lowers transit breakage risk.',
          'Order Tracking: Signed-in customers can monitor live order progress (Pending, Confirmed, Processing, Shipped, Out for Delivery, Delivered) inside the SAWAH Account portal.',
          'Missed Delivery Attempts: If you are unreachable on the first delivery attempt, we will coordinate a reasonable follow-up delivery attempt. Repeatedly unreachable or refused deliveries may result in order cancellation.',
        ],
      },
      {
        id: 'replacement-guarantee',
        heading: '3. 3-Day Full Replacement Guarantee',
        paragraphs: [
          'We stand behind every frame we craft. You are entitled to a free full replacement—with zero extra delivery charge—if you report any of the following issues within 3 calendar days of delivery:',
        ],
        bullets: [
          'Transit damage (dented or broken frame corners, cracked/scratched acrylic, or crushed packaging causing damage).',
          'Manufacturing or assembly defects (loose backing, missing wall hook, misaligned mounting, or visible print defects/smudges).',
          'SAWAH fulfillment error (wrong photograph printed, wrong curated artwork, wrong finish such as Matte Black instead of Studio White, or wrong orientation).',
        ],
      },
      {
        id: 'how-to-claim',
        heading: '4. How to Request a Replacement',
        bullets: [
          `Step 1 — Contact Us Within ${ARTWORK_RETENTION_POLICY.replacementWindowDays} Days: Message us on WhatsApp (${LEGAL_CONTACT.phone}) or email ${LEGAL_CONTACT.email} within 3 calendar days of receiving your order.`,
          'Step 2 — Share Verification Details: Include your Order ID (e.g., SWH-...) and 2–3 clear photos showing the frame issue and outer packaging.',
          'Step 3 — Fast Verification & Reprint: Our team reviews claims promptly (usually within 24 hours on working days). Once verified, we craft and deliver your replacement frame within Dhaka at no cost to you.',
          'Refund Fallback: Because orders are currently Cash on Delivery, you do not pay before delivery; if a replacement cannot be supplied after payment has been collected on delivery (or where any advance payment applies in the future), any approved refund will be returned via the original payment method or mutually agreed MFS/bank channel within 7–10 working days in accordance with Bangladesh’s Digital Commerce Operation Guidelines, 2021, without forcing store credit.',
        ],
      },
      {
        id: 'custom-vs-standard-returns',
        heading: '5. Custom Photo Frames vs. Standard Curated Editions & Cancellations',
        bullets: [
          'Free Cancellation Before Printing: Contact us immediately via WhatsApp or email if you need to cancel or change your order. If printing and frame assembly have not yet started, we will cancel it free of charge.',
          'Custom-Printed Photo Frames: Because each custom frame is printed uniquely from your uploaded photograph and chosen crop, we cannot accept change-of-mind returns or provide free reprints for customer upload mistakes (such as low-resolution screenshots or an unintended crop confirmed in the studio) once printing has started.',
          'Standard Curated Editions: Fully covered by our 3-day replacement guarantee for any damage, defect, or wrong item. If you have another concern with an unused curated frame still in original packaging, reach out within 3 days of delivery so we can review it fairly.',
          'Statutory Rights Preserved: Nothing in this policy limits your mandatory statutory rights under the Consumers’ Right Protection Act, 2009 of Bangladesh.',
        ],
      },
      {
        id: 'shipping-contact',
        heading: '6. Delivery & Replacement Support Contact',
        bullets: [
          `WhatsApp / Phone: ${LEGAL_CONTACT.phone}`,
          `Email: ${LEGAL_CONTACT.email}`,
          `Support Hours: ${LEGAL_CONTACT.supportHoursEn}`,
        ],
      },
    ],
  },
  bn: {
    eyebrow: 'আইনি তথ্য · ডেলিভারি, ক্যাশ অন ডেলিভারি ও রিপ্লেসমেন্ট',
    title: 'ডেলিভারি, রিটার্ন ও রিপ্লেসমেন্ট নীতিমালা',
    subtitle:
      'ঢাকা, বাংলাদেশে সাওয়াহ (SAWAH)-এর হাতে-তৈরি A4 ফ্রেমের ডেলিভারি এলাকা, চার্জ, সময়সীমা, ক্যাশ অন ডেলিভারি এবং ৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টির বিস্তারিত নিয়মাবলী।',
    summaryPoints: [
      'ডেলিভারি এলাকা: বর্তমানে শুধুমাত্র ঢাকা, বাংলাদেশের ভেতরে ডেলিভারি প্রদান করা হয়।',
      'ডেলিভারি চার্জ: ঢাকার ভেতরে স্ট্যান্ডার্ড ডেলিভারি চার্জ ৳৭০—এবং ৳৫,০০০ বা তার বেশি অর্ডারে ডেলিভারি সম্পূর্ণ বিনামূল্যে (৳০)।',
      'আনুমানিক সময়সীমা: ৩ থেকে ৫ ক্যালেন্ডার দিন (কাস্টম প্রিন্টিং, মাউন্টিং, মান পরীক্ষা ও হোম ডেলিভারি অন্তর্ভুক্ত)।',
      '৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টি: ডেলিভারির ৩ দিনের মধ্যে ক্ষতি, ত্রুটি বা আমাদের প্রিন্টিং/অ্যাসেম্বলি ভুল জানালে সম্পূর্ণ বিনামূল্যে নতুন ফ্রেম বদলে দেওয়া হয়।',
    ],
    sections: [
      {
        id: 'delivery-coverage-rates',
        heading: '১. ডেলিভারি এলাকা, চার্জ ও সময়সীমা',
        paragraphs: [
          'সাওয়াহ-এর প্রতিটি ফ্রেম—কাস্টম ফটো ফ্রেম হোক বা কিউরেটেড আর্ট এডিশন—অর্ডার পাওয়ার পর ঢাকায় প্রিন্ট, ২ মিমি শ্যাটারপ্রুফ অ্যাক্রিলিকে মাউন্ট, মান পরীক্ষা এবং সুরক্ষিত প্যাকেজিং করে প্রস্তুত করা হয়।',
        ],
        table: {
          headers: ['বিবরণ', 'বর্তমান কার্যকর নীতিমালা'],
          rows: [
            ['ডেলিভারি এলাকা', 'ঢাকা, বাংলাদেশ (ঢাকার প্রধান আবাসিক ও বাণিজ্যিক এলাকাসমূহ)'],
            ['স্ট্যান্ডার্ড ডেলিভারি চার্জ', 'ঢাকার ভেতরে ফ্ল্যাট ৳৭০'],
            ['বিনামূল্যে ডেলিভারি সুবিধা', 'পণ্যের মোট মূল্য ৳৫,০০০ বা তার বেশি হলে ঢাকায় স্ট্যান্ডার্ড ডেলিভারি সম্পূর্ণ বিনামূল্যে (৳০)'],
            ['আনুমানিক ডেলিভারি সময়', 'অর্ডার নিশ্চিত হওয়ার পর ৩–৫ ক্যালেন্ডার দিন (প্রিন্টিং ও হাতে-তৈরি অ্যাসেম্বলিসহ)'],
            ['পেমেন্ট পদ্ধতি', 'ক্যাশ অন ডেলিভারি (COD) — হাতে ফ্রেম বুঝে পেয়ে নগদ পরিশোধ'],
          ],
        },
        callout: {
          label: 'বাংলাদেশ ডিজিটাল কমার্স নির্দেশিকার সাথে সামঞ্জস্য',
          text: 'আমাদের ৩–৫ ক্যালেন্ডার দিনের ঢাকা ডেলিভারি সময়সীমা চেকআউটের আগেই স্পষ্টভাবে জানানো হয় এবং এটি বাংলাদেশের ডিজিটাল কমার্স পরিচালনা নির্দেশিকা, ২০২১-এর একই শহরের ডেলিভারি ও কাস্টম অর্ডার সময়সীমার সাথে সামঞ্জস্যপূর্ণ।',
        },
      },
      {
        id: 'delivery-coordination',
        heading: '২. ডেলিভারি সমন্বয় ও প্যাকেজিং',
        bullets: [
          'ফোন কল সমন্বয়: ডেলিভারি রাইডার পৌঁছানোর আগে চেকআউটে দেওয়া আপনার বাংলাদেশী মোবাইল নম্বরে কল করে যোগাযোগ করবেন।',
          'সুরক্ষিত প্যাকেজিং: কর্নার প্রোটেকশন ও বাবল-র‍্যাপসহ প্রতিটি ফ্রেম প্যাক করা হয়। সাধারণ কাচের বদলে ২ মিমি শ্যাটারপ্রুফ অ্যাক্রিলিক ব্যবহার করায় পরিবহনে ভেঙে যাওয়ার ঝুঁকি অনেক কম থাকে।',
          'অর্ডার ট্র্যাকিং: সাইন-ইন করা গ্রাহকেরা অ্যাকাউন্ট পোর্টালে অর্ডারের বর্তমান অবস্থা (Pending, Confirmed, Processing, Shipped, Out for Delivery, Delivered) দেখতে পারবেন।',
          'প্রথম চেষ্টায় ডেলিভারি না হলে: প্রথমবার যোগাযোগ করা সম্ভব না হলে আমরা যুক্তিসঙ্গতভাবে পুনরায় সমন্বয়ের চেষ্টা করব। বারবার যোগাযোগে ব্যর্থ হলে বা ডেলিভারি নিতে অস্বীকার করলে অর্ডার বাতিল হতে পারে।',
        ],
      },
      {
        id: 'replacement-guarantee',
        heading: '৩. ৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টি',
        paragraphs: [
          'আমরা আমাদের প্রতিটি ফ্রেমের মানের নিশ্চয়তা দিই। ডেলিভারি পাওয়ার ৩ ক্যালেন্ডার দিনের মধ্যে নিচের যেকোনো সমস্যা জানালে কোনো অতিরিক্ত ডেলিভারি চার্জ ছাড়াই সম্পূর্ণ বিনামূল্যে নতুন ফ্রেম বদলে দেওয়া হবে:',
        ],
        bullets: [
          'পরিবহনজনিত ক্ষতি (ফ্রেমের কোণা ভাঙা বা বেঁকে যাওয়া, অ্যাক্রিলিক ফাটা/দাগ পড়া বা প্যাকেট ক্ষতিগ্রস্ত হয়ে ফ্রেম নষ্ট হওয়া)।',
          'উৎপাদন বা অ্যাসেম্বলি ত্রুটি (ব্যাকবোর্ড ঢিলে থাকা, ওয়াল হুক না থাকা, বাঁকা মাউন্টিং বা প্রিন্টে স্পষ্ট দাগ/ত্রুটি)।',
          'সাওয়াহ-এর অর্ডার ভুল (ভুল ছবি প্রিন্ট হওয়া, ভুল কিউরেটেড আর্ট পাঠানো, ম্যাট ব্ল্যাকের বদলে স্টুডিও হোয়াইট পাঠানো বা ভুল ওরিয়েন্টেশন)।',
        ],
      },
      {
        id: 'how-to-claim',
        heading: '৪. রিপ্লেসমেন্ট দাবি করার প্রক্রিয়া',
        bullets: [
          `ধাপ ১ — ${ARTWORK_RETENTION_POLICY.replacementWindowDays} দিনের মধ্যে যোগাযোগ করুন: পণ্য হাতে পাওয়ার ৩ ক্যালেন্ডার দিনের মধ্যে হোয়াটসঅ্যাপ (${LEGAL_CONTACT.phone}) অথবা ইমেইল (${LEGAL_CONTACT.email})-এ যোগাযোগ করুন।`,
          'ধাপ ২ — প্রমাণসহ তথ্য পাঠান: আপনার অর্ডার আইডি (যেমন: SWH-...) এবং ক্ষতিগ্রস্ত অংশ ও প্যাকেজিংয়ের ২–৩টি স্পষ্ট ছবি পাঠান।',
          'ধাপ ৩ — দ্রুত যাচাই ও বিনামূল্যে রিপ্লেসমেন্ট: কর্মদিবসে সাধারণত ২৪ ঘণ্টার মধ্যে আমাদের টিম যাচাই সম্পন্ন করে এবং কোনো অতিরিক্ত খরচ ছাড়াই নতুন ফ্রেম তৈরি করে ঢাকায় পৌঁছে দেয়।',
          'রিফান্ড নীতি: বর্তমানে অর্ডার ক্যাশ অন ডেলিভারিতে হওয়ায় ডেলিভারির আগে টাকা পরিশোধ করতে হয় না। ডেলিভারির পর পরিশোধিত কোনো ত্রুটিপূর্ণ অর্ডারে রিপ্লেসমেন্ট দেওয়া সম্ভব না হলে (বা ভবিষ্যতে অগ্রিম পেমেন্ট চালু হলে) বাংলাদেশের ডিজিটাল কমার্স পরিচালনা নির্দেশিকা, ২০২১ অনুযায়ী ৭ থেকে ১০ কর্মদিবসের মধ্যে মূল পেমেন্ট মাধ্যমে বা সম্মত এমএফএস/ব্যাংক অ্যাকাউন্টে সম্পূর্ণ অর্থ ফেরত দেওয়া হবে—কোনো জোরপূর্বক স্টোর ক্রেডিট চাপিয়ে দেওয়া হবে না।',
        ],
      },
      {
        id: 'custom-vs-standard-returns',
        heading: '৫. কাস্টম ফ্রেম বনাম কিউরেটেড এডিশন ও অর্ডার বাতিল',
        bullets: [
          'প্রিন্টের আগে বিনামূল্যে বাতিল: অর্ডার বাতিল বা পরিবর্তন করতে চাইলে দ্রুত হোয়াটসঅ্যাপ বা ইমেইলে জানান। প্রিন্টিং ও অ্যাসেম্বলি শুরু না হয়ে থাকলে কোনো চার্জ ছাড়াই বাতিল করা হবে।',
          'কাস্টম ফটো ফ্রেম: যেহেতু প্রতিটি কাস্টম ফ্রেম কেবল আপনার আপলোড করা ছবি ও নির্বাচিত ক্রপ অনুযায়ী তৈরি হয়, তাই প্রিন্ট হয়ে যাওয়ার পর মত পরিবর্তন বা গ্রাহকের নির্বাচিত নিম্ন-রেজোলিউশন ছবির কারণে বিনামূল্যে রিটার্ন বা রিপ্রিন্ট গ্রহণ করা সম্ভব নয়।',
          'কিউরেটেড ফ্রেমড এডিশন: ক্ষতি, ত্রুটি বা ভুল পণ্যের ক্ষেত্রে ৩ দিনের পূর্ণ রিপ্লেসমেন্ট গ্যারান্টি প্রযোজ্য। মূল প্যাকেজিংয়ে থাকা অব্যবহৃত কিউরেটেড ফ্রেম সংক্রান্ত অন্য কোনো প্রয়োজনে ডেলিভারির ৩ দিনের মধ্যে যোগাযোগ করলে আমরা ন্যায্যভাবে পর্যালোচনা করব।',
          'আইনি অধিকার অক্ষুণ্ণ: এই নীতিমালার কোনো কিছুই বাংলাদেশের ভোক্তা অধিকার সংরক্ষণ আইন, ২০০৯-এর অধীনে আপনার বাধ্যতামূলক অধিকার খর্ব করে না।',
        ],
      },
      {
        id: 'shipping-contact',
        heading: '৬. ডেলিভারি ও রিপ্লেসমেন্ট সাপোর্ট',
        bullets: [
          `হোয়াটসঅ্যাপ / ফোন: ${LEGAL_CONTACT.phone}`,
          `ইমেইল: ${LEGAL_CONTACT.email}`,
          `সাপোর্ট সময়: ${LEGAL_CONTACT.supportHoursBn}`,
        ],
      },
    ],
  },
};

export const COOKIE_POLICY_DOC: LegalDocumentDefinition = {
  slug: 'cookie-policy',
  path: '/cookie-policy',
  version: LEGAL_VERSIONS.cookie,
  seoTitle: 'Cookie & Browser Storage Policy | SAWAH Dhaka',
  seoDescription:
    'Transparent inventory of the exact cookies and browser storage used by SAWAH, including strictly necessary site functionality and consent-gated Google Analytics 4.',
  navLabelEn: 'Cookie Policy',
  navLabelBn: 'কুকি নীতিমালা',
  en: {
    eyebrow: 'Legal · Cookies, Storage & Consent Controls',
    title: 'Cookie Policy',
    subtitle:
      'An honest, exact inventory of every cookie and browser storage mechanism SAWAH uses—and how you control optional analytics at any time.',
    summaryPoints: [
      'SAWAH does not run Meta/Facebook Pixels, advertising networks, retargeting trackers, or session-replay scripts.',
      'Strictly necessary browser storage keeps your sign-in session, shopping cart, display theme, local photo preview, and cookie choice working reliably.',
      'Optional Google Analytics 4 cookies (_ga, _ga_*) are strictly blocked by default and only load if you click "Accept All" or enable Analytics in Cookie Preferences.',
      'You can change or withdraw your consent at any time via the button below or the "Cookie Preferences" link in our website footer.',
    ],
    sections: [
      {
        id: 'what-we-use',
        heading: '1. Cookies vs. Browser Storage on SAWAH',
        paragraphs: [
          'Websites commonly use small browser mechanisms to remember items between page loads. To be fully transparent, we distinguish between actual HTTP cookies and browser storage (localStorage, sessionStorage, and IndexedDB):',
        ],
        bullets: [
          'Cookies: Small text files stored by your browser and sent with matching domain requests. On SAWAH, cookies are used only by optional Google Analytics 4—and only after you explicitly opt in.',
          'localStorage & sessionStorage: Local key-value storage inside your browser that keeps your shopping cart, theme preference, verified login session, and cookie preference working without sending tracking data to advertisers.',
          'IndexedDB: Local browser storage used by the Custom Frame Studio to keep your uploaded photograph preview fast and smooth while you crop and adjust your frame.',
        ],
      },
      {
        id: 'strictly-necessary',
        heading: '2. Strictly Necessary Storage (Always Active)',
        paragraphs: [
          'These items are essential for core storefront functionality—authentication, keeping your cart intact, uploading your custom photo safely, and remembering your privacy preferences. They cannot be turned off without breaking core site features.',
        ],
        table: {
          headers: ['Name / Key', 'Type', 'Purpose', 'Duration'],
          rows: [
            ['sb-<project>-auth-token', 'localStorage', 'Keeps your Supabase customer account signed in securely across page loads.', 'Until sign-out or session expiry'],
            ['sawah_cart_items', 'localStorage', 'Preserves the frames and custom configurations in your shopping cart.', 'Until cart is cleared'],
            ['sawah_theme_preference', 'localStorage', 'Remembers your Light or Dark display preference.', 'Persistent'],
            ['sawah_upload_session_token', 'sessionStorage', 'Short-lived authorization token for uploading a photograph in the Custom Frame Studio.', 'Cleared when tab closes (max 1 hour server validity)'],
            ['sawah_custom_studio (artworks)', 'IndexedDB', 'Stores your local photograph preview in your browser while configuring a custom frame.', 'Until cleared or removed in studio'],
            ['sawah_confirmed_orders', 'localStorage', 'Temporarily displays your recent order receipt on the confirmation page; automatically cleared on sign-out.', 'Cleared on sign-out'],
            ['sawah_cookie_consent', 'localStorage', 'Records your versioned cookie preference decision (accepted, rejected, or customized) and timestamp.', 'Persistent (re-prompted if policy version changes)'],
            ['sawah_legal_lang', 'localStorage', 'Remembers whether you prefer reading SAWAH legal pages in English or বাংলা.', 'Persistent'],
          ],
        },
      },
      {
        id: 'optional-analytics',
        heading: '3. Optional Analytics Cookies (Consent Required)',
        paragraphs: [
          'SAWAH uses Google Analytics 4 (GA4) solely when configured AND after you explicitly grant Analytics consent. If you click "Reject Optional" or leave Analytics disabled, Google Analytics scripts are never loaded and no GA4 cookies are placed.',
        ],
        table: {
          headers: ['Cookie Name', 'Provider', 'Purpose', 'Duration'],
          rows: [
            ['_ga', 'Google Analytics 4', 'Distinguishes aggregated website visits and measures page performance to help us improve the storefront.', 'Up to 2 years (only if consented)'],
            ['_ga_<CONTAINER_ID>', 'Google Analytics 4', 'Maintains session state for aggregated GA4 traffic reporting.', 'Up to 2 years (only if consented)'],
          ],
        },
        callout: {
          label: 'No Marketing or Ad Trackers',
          text: 'SAWAH does not currently load Google Tag Manager, Meta/Facebook Pixel, TikTok Pixel, Hotjar, Microsoft Clarity, or third-party advertising cookies. If we ever introduce a new optional category in the future, this policy and our consent preferences will be updated beforehand.',
        },
      },
      {
        id: 'managing-preferences',
        heading: '4. How to Change or Withdraw Consent',
        paragraphs: [
          'You remain in full control of optional analytics cookies:',
        ],
        bullets: [
          'Cookie Preferences Control: Click the "Manage Cookie Preferences" button below or use the permanent "Cookie Preferences" link in our website footer at any time.',
          'Immediate Effect on Withdrawal: Turning Analytics off immediately disables further Google Analytics tracking for your browser session, signals consent denial if gtag was previously loaded, and clears accessible first-party _ga cookies.',
          'Browser Controls: You may also delete cookies and site data at any time through your browser settings (Chrome, Safari, Firefox, or Edge). Clearing strictly necessary storage will sign you out and empty your saved cart.',
        ],
      },
      {
        id: 'cookie-contact',
        heading: '5. Questions About Cookies & Privacy',
        paragraphs: [
          `If you have any questions about our cookie or browser storage practices, email us at ${LEGAL_CONTACT.email} or message us on WhatsApp at ${LEGAL_CONTACT.phone}.`,
        ],
      },
    ],
  },
  bn: {
    eyebrow: 'আইনি তথ্য · কুকি, ব্রাউজার স্টোরেজ ও সম্মতি নিয়ন্ত্রণ',
    title: 'কুকি নীতিমালা',
    subtitle:
      'সাওয়াহ (SAWAH) ওয়েবসাইটে প্রকৃতপক্ষে ব্যবহৃত প্রতিটি কুকি ও ব্রাউজার স্টোরেজের স্বচ্ছ তালিকা—এবং আপনি যেভাবে যেকোনো সময় ঐচ্ছিক অ্যানালিটিক্স নিয়ন্ত্রণ করতে পারবেন।',
    summaryPoints: [
      'সাওয়াহ ওয়েবসাইটে কোনো মেটা/ফেসবুক পিক্সেল, বিজ্ঞাপন নেটওয়ার্ক, রিটার্গেটিং ট্র্যাকার বা সেশন-রিপ্লে স্ক্রিপ্ট নেই।',
      'অত্যাবশ্যকীয় ব্রাউজার স্টোরেজ আপনার লগইন সেশন, শপিং কার্ট, ডার্ক/লাইট থিম, লোকাল ছবির প্রিভিউ এবং কুকি পছন্দ সচল রাখে।',
      'ঐচ্ছিক Google Analytics 4 কুকি (_ga, _ga_*) ডিফল্টভাবে সম্পূর্ণ বন্ধ থাকে এবং কেবল আপনি "Accept All" ক্লিক করলে বা কুকি পছন্দে অ্যানালিটিক্স চালু করলেই লোড হয়।',
      'নিচের বাটন অথবা ওয়েবসাইটের ফুটারে থাকা "Cookie Preferences" লিংক থেকে যেকোনো সময় আপনার সম্মতি পরিবর্তন বা প্রত্যাহার করতে পারবেন।',
    ],
    sections: [
      {
        id: 'what-we-use',
        heading: '১. সাওয়াহ-এ কুকি ও ব্রাউজার স্টোরেজের পার্থক্য',
        paragraphs: [
          'পেজ লোডের মাঝে প্রয়োজনীয় তথ্য মনে রাখতে ওয়েবসাইট বিভিন্ন ব্রাউজার স্টোরেজ ব্যবহার করে। পূর্ণ স্বচ্ছতার জন্য আমরা প্রকৃত HTTP কুকি এবং অন্যান্য ব্রাউজার স্টোরেজ (localStorage, sessionStorage, IndexedDB) আলাদাভাবে উল্লেখ করছি:',
        ],
        bullets: [
          'কুকি (Cookies): ব্রাউজারে সংরক্ষিত ক্ষুদ্র টেক্সট ফাইল। সাওয়াহ-এ কুকি কেবল ঐচ্ছিক Google Analytics 4-এর জন্য ব্যবহৃত হয়—এবং তা শুধুমাত্র আপনার সুস্পষ্ট সম্মতির পর।',
          'localStorage ও sessionStorage: আপনার ব্রাউজারের অভ্যন্তরীণ স্টোরেজ, যা শপিং কার্ট, থিম পছন্দ, যাচাইকৃত লগইন সেশন ও কুকি সম্মতি সচল রাখে এবং কোনো বিজ্ঞাপনদাতার কাছে ট্র্যাকিং তথ্য পাঠায় না।',
          'IndexedDB: কাস্টম ফ্রেম স্টুডিওতে আপনার আপলোড করা ছবির প্রিভিউ ও ক্রপ দ্রুত ও মসৃণ রাখতে ব্যবহৃত লোকাল ব্রাউজার স্টোরেজ।',
        ],
      },
      {
        id: 'strictly-necessary',
        heading: '২. অত্যাবশ্যকীয় স্টোরেজ (সর্বদা সক্রিয়)',
        paragraphs: [
          'ওয়েবসাইটের মূল কার্যক্রম—যেমন অ্যাকাউন্ট লগইন, কার্ট সংরক্ষণ, নিরাপদে ছবি আপলোড এবং আপনার গোপনীয়তা পছন্দ মনে রাখা—এর জন্য এই স্টোরেজগুলো অপরিহার্য।',
        ],
        table: {
          headers: ['নাম / কী', 'ধরন', 'উদ্দেশ্য', 'স্থায়িত্ব'],
          rows: [
            ['sb-<project>-auth-token', 'localStorage', 'পেজ রিলোডের মাঝেও আপনার Supabase গ্রাহক অ্যাকাউন্ট নিরাপদে সাইন-ইন অবস্থায় রাখে।', 'সাইন আউট বা মেয়াদ শেষ না হওয়া পর্যন্ত'],
            ['sawah_cart_items', 'localStorage', 'আপনার শপিং কার্টে যুক্ত ফ্রেম ও কাস্টম সেটিংস সংরক্ষণ করে।', 'কার্ট খালি না করা পর্যন্ত'],
            ['sawah_theme_preference', 'localStorage', 'আপনার নির্বাচিত লাইট বা ডার্ক মোড মনে রাখে।', 'স্থায়ী (ব্রাউজার ডাটা মুছে না ফেলা পর্যন্ত)'],
            ['sawah_upload_session_token', 'sessionStorage', 'কাস্টম ফ্রেম স্টুডিওতে ছবি আপলোডের জন্য স্বল্পমেয়াদী (সর্বোচ্চ ১ ঘণ্টা) অনুমতি টোকেন।', 'ট্যাব বন্ধ হলেই মুছে যায়'],
            ['sawah_custom_studio (artworks)', 'IndexedDB', 'কাস্টম ফ্রেম সাজানোর সময় ব্রাউজারে আপনার ছবির প্রিভিউ সংরক্ষণ করে।', 'স্টুডিও থেকে সরানো বা ব্রাউজার ডাটা মুছা পর্যন্ত'],
            ['sawah_confirmed_orders', 'localStorage', 'অর্ডার কনফার্মেশন পেজে রসিদ দেখানোর অস্থায়ী ক্যাশ; সাইন আউট করলেই স্বয়ংক্রিয়ভাবে মুছে যায়।', 'সাইন আউট করলেই মুছে যায়'],
            ['sawah_cookie_consent', 'localStorage', 'আপনার কুকি সম্মতির সিদ্ধান্ত, ভার্সন ও সময় সংরক্ষণ করে।', 'স্থায়ী (নীতিমালা ভার্সন বদলালে পুনরায় জিজ্ঞাসা করা হয়)'],
            ['sawah_legal_lang', 'localStorage', 'আইনি পেজগুলো ইংরেজি নাকি বাংলায় পড়তে চান তা মনে রাখে।', 'স্থায়ী'],
          ],
        },
      },
      {
        id: 'optional-analytics',
        heading: '৩. ঐচ্ছিক অ্যানালিটিক্স কুকি (সম্মতি আবশ্যক)',
        paragraphs: [
          'ওয়েবসাইটে Google Analytics 4 কনফিগার করা থাকলে এবং কেবল আপনি অ্যানালিটিক্সে সুস্পষ্ট সম্মতি দিলেই এই কুকিগুলো সক্রিয় হয়। আপনি "Reject Optional" বেছে নিলে বা অ্যানালিটিক্স বন্ধ রাখলে Google Analytics স্ক্রিপ্ট কখনোই লোড হয় না এবং কোনো অ্যানালিটিক্স কুকি সেট হয় না।',
        ],
        table: {
          headers: ['কুকির নাম', 'সেবাদাতা', 'উদ্দেশ্য', 'স্থায়িত্ব'],
          rows: [
            ['_ga', 'Google Analytics 4', 'ওয়েবসাইটের মানোন্নয়নের জন্য সমষ্টিগত ভিজিট ও পেজ পারফরম্যান্স পরিমাপ করে।', 'সর্বোচ্চ ২ বছর (শুধুমাত্র সম্মতি থাকলে)'],
            ['_ga_<CONTAINER_ID>', 'Google Analytics 4', 'সমষ্টিগত GA4 ট্রাফিক রিপোর্টিংয়ের জন্য সেশন অবস্থা বজায় রাখে।', 'সর্বোচ্চ ২ বছর (শুধুমাত্র সম্মতি থাকলে)'],
          ],
        },
        callout: {
          label: 'কোনো মার্কেটিং বা বিজ্ঞাপন ট্র্যাকার নেই',
          text: 'সাওয়াহ বর্তমানে কোনো Google Tag Manager, মেটা/ফেসবুক পিক্সেল, টিকটক পিক্সেল, Hotjar, Microsoft Clarity বা বিজ্ঞাপন কুকি ব্যবহার করে না। ভবিষ্যতে কখনো নতুন কোনো ঐচ্ছিক ক্যাটাগরি যুক্ত হলে পূর্বেই এই নীতিমালা ও সম্মতি সেটিংস হালনাগাদ করা হবে।',
        },
      },
      {
        id: 'managing-preferences',
        heading: '৪. সম্মতি পরিবর্তন বা প্রত্যাহারের উপায়',
        paragraphs: [
          'ঐচ্ছিক অ্যানালিটিক্স কুকির ওপর আপনার পূর্ণ নিয়ন্ত্রণ রয়েছে:',
        ],
        bullets: [
          'কুকি পছন্দ নিয়ন্ত্রণ: নিচের "Manage Cookie Preferences" বাটনে ক্লিক করে অথবা যেকোনো পেজের ফুটারে থাকা "Cookie Preferences" লিংক থেকে যেকোনো সময় আপনার পছন্দ পরিবর্তন করতে পারবেন।',
          'সম্মতি প্রত্যাহারের তাৎক্ষণিক কার্যকারিতা: অ্যানালিটিক্স বন্ধ করলে সাথে সাথেই আপনার ব্রাউজারে পরবর্তী Google Analytics ট্র্যাকিং নিষ্ক্রিয় হয়, পূর্ব-লোডকৃত gtag-এ সম্মতি অস্বীকার সিগন্যাল পাঠানো হয় এবং অ্যাক্সেসযোগ্য _ga কুকি মুছে ফেলা হয়।',
          'ব্রাউজার সেটিংস: আপনি Chrome, Safari, Firefox বা Edge ব্রাউজার সেটিংস থেকেও যেকোনো সময় কুকি ও সাইট ডাটা মুছে ফেলতে পারেন। তবে অত্যাবশ্যকীয় স্টোরেজ মুছলে আপনি সাইন আউট হয়ে যাবেন এবং কার্ট খালি হয়ে যাবে।',
        ],
      },
      {
        id: 'cookie-contact',
        heading: '৫. কুকি ও গোপনীয়তা বিষয়ক যোগাযোগ',
        paragraphs: [
          `আমাদের কুকি বা ব্রাউজার স্টোরেজ সংক্রান্ত যেকোনো প্রশ্নে ${LEGAL_CONTACT.email}-এ ইমেইল করুন অথবা ${LEGAL_CONTACT.phone} নম্বরে হোয়াটসঅ্যাপে যোগাযোগ করুন।`,
        ],
      },
    ],
  },
};
