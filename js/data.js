/* ছাত্র.com — নমুনা ডেটা (ডেমো)। পরে অ্যাডমিন প্যানেল/ডেটাবেজ থেকে আসবে।
   Sample data. Later this will come from the admin panel / database. */

/* The order here is the order shown everywhere (filter chips, program row, forms): the cadet college first, then by how many students ask for it. */
const PROGRAMS = [
  { id: 'cadet', code: 'CC', bn: 'ক্যাডেট কলেজ ভর্তি', en: 'Cadet Admission',
    s: { bn: 'ক্যাডেট ভর্তি', en: 'Cadet Admission' },
    d: { bn: 'ক্যাডেট কলেজে ভর্তির প্রস্তুতি: বাংলা, ইংরেজি, গণিত ও সাধারণ জ্ঞান।', en: 'Cadet college admission preparation: Bangla, English, Math and General Knowledge.' } },
  { id: 'ssc', code: 'SSC', bn: 'এসএসসি', en: 'SSC',
    s: { bn: 'এসএসসি', en: 'SSC' },
    d: { bn: 'এসএসসি পরীক্ষার প্রস্তুতি।', en: 'Secondary School Certificate preparation.' } },
  { id: 'hsc', code: 'HSC', bn: 'এইচএসসি', en: 'HSC',
    s: { bn: 'এইচএসসি', en: 'HSC' },
    d: { bn: 'এইচএসসি পরীক্ষার প্রস্তুতি।', en: 'Higher Secondary Certificate preparation.' } },
  { id: 'psc', code: 'PSC', bn: 'পিএসসি', en: 'PSC',
    s: { bn: 'পিএসসি', en: 'PSC' },
    d: { bn: 'প্রাথমিক সমাপনী পরীক্ষার প্রস্তুতি।', en: 'Primary School Certificate preparation.' } },
  { id: 'ielts', code: 'IELTS', bn: 'আইইএলটিএস', en: 'IELTS',
    s: { bn: 'আইইএলটিএস', en: 'IELTS' },
    d: { bn: 'আইইএলটিএস পরীক্ষার প্রস্তুতি।', en: 'IELTS preparation.' } },
  { id: 'jsc', code: 'JSC', bn: 'জেএসসি', en: 'JSC',
    s: { bn: 'জেএসসি', en: 'JSC' },
    d: { bn: 'জুনিয়র স্কুল সার্টিফিকেট পরীক্ষার প্রস্তুতি।', en: 'Junior School Certificate preparation.' } },
  { id: 'medical', code: 'MED', bn: 'মেডিকেল ভর্তি', en: 'Medical Admission',
    s: { bn: 'মেডিকেল ভর্তি', en: 'Medical Admission' },
    d: { bn: 'মেডিকেল ও ডেন্টাল ভর্তি পরীক্ষার প্রস্তুতি।', en: 'Medical and dental admission test preparation.' } },
  { id: 'du', code: 'DU', bn: 'ঢাকা বিশ্ববিদ্যালয় ভর্তি', en: 'DU Admission',
    s: { bn: 'ঢাবি ভর্তি', en: 'DU Admission' },
    d: { bn: 'ঢাকা বিশ্ববিদ্যালয়ের ভর্তি পরীক্ষার প্রস্তুতি।', en: 'Dhaka University admission test preparation.' } },
  { id: 'buet', code: 'BUET', bn: 'বুয়েট ভর্তি', en: 'BUET Admission',
    s: { bn: 'বুয়েট ভর্তি', en: 'BUET Admission' },
    d: { bn: 'বুয়েট ভর্তি পরীক্ষার প্রস্তুতি।', en: 'BUET admission test preparation.' } },
  { id: 'gst-uni', code: 'GST', bn: 'গুচ্ছ ভর্তি', en: 'Cluster Admission',
    s: { bn: 'গুচ্ছ ভর্তি', en: 'Cluster Admission' },
    d: { bn: 'গুচ্ছভুক্ত বিশ্ববিদ্যালয়ের সমন্বিত ভর্তি পরীক্ষার প্রস্তুতি।', en: 'Preparation for the cluster (GST) universities’ combined admission test.' } },
  { id: 'ao-level', code: 'A/O', bn: 'এ / ও লেভেল', en: 'A / O Level',
    s: { bn: 'এ/ও লেভেল', en: 'A/O Level' },
    d: { bn: 'ও লেভেল এবং এ লেভেলের প্রস্তুতি।', en: 'O Level and A Level preparation.' } },
  { id: 'secondary', code: 'SEC', bn: 'সেকেন্ডারি', en: 'Secondary',
    s: { bn: 'সেকেন্ডারি', en: 'Secondary' },
    d: { bn: 'মাধ্যমিক স্তরের পাঠ ও প্রস্তুতি।', en: 'Secondary school lessons and preparation.' } },
  { id: 'higher-secondary', code: 'HS', bn: 'হায়ার সেকেন্ডারি', en: 'Higher Secondary',
    s: { bn: 'হায়ার সেকেন্ডারি', en: 'Higher Secondary' },
    d: { bn: 'উচ্চ মাধ্যমিক স্তরের পাঠ ও প্রস্তুতি।', en: 'Higher secondary lessons and preparation.' } },
  { id: 'primary', code: 'PRI', bn: 'প্রাইমারি', en: 'Primary',
    s: { bn: 'প্রাইমারি', en: 'Primary' },
    d: { bn: 'প্রাথমিক স্তরের সব বিষয়ের পাঠ।', en: 'All subjects at primary level.' } },
  { id: 'elementary', code: 'ELM', bn: 'এলিমেন্টারি', en: 'Elementary',
    s: { bn: 'এলিমেন্টারি', en: 'Elementary' },
    d: { bn: 'একদম শুরুর ক্লাসগুলোর ভিত্তি গড়া।', en: 'Foundations for the very first school years.' } },
  { id: 'iba', code: 'IBA', bn: 'আইবিএ ভর্তি', en: 'IBA Admission',
    s: { bn: 'আইবিএ ভর্তি', en: 'IBA Admission' },
    d: { bn: 'আইবিএ ভর্তি পরীক্ষার প্রস্তুতি।', en: 'IBA admission test preparation.' } },
  { id: 'bup', code: 'BUP', bn: 'বিইউপি ভর্তি', en: 'BUP Admission',
    s: { bn: 'বিইউপি ভর্তি', en: 'BUP Admission' },
    d: { bn: 'বাংলাদেশ ইউনিভার্সিটি অফ প্রফেশনালসের ভর্তি প্রস্তুতি।', en: 'Bangladesh University of Professionals admission preparation.' } },
  { id: 'private-uni', code: 'PVT', bn: 'প্রাইভেট বিশ্ববিদ্যালয় ভর্তি', en: 'Private University Admission',
    s: { bn: 'প্রাইভেট ইউনি ভর্তি', en: 'Private Uni Admission' },
    d: { bn: 'প্রাইভেট বিশ্ববিদ্যালয়ের ভর্তি পরীক্ষার প্রস্তুতি।', en: 'Private university admission test preparation.' } },
  { id: 'toefl-pte', code: 'TOEFL', bn: 'টোফেল / পিটিই', en: 'TOEFL / PTE',
    s: { bn: 'টোফেল/পিটিই', en: 'TOEFL/PTE' },
    d: { bn: 'টোফেল ও পিটিই পরীক্ষার প্রস্তুতি।', en: 'TOEFL and PTE preparation.' } },
  { id: 'gre', code: 'GRE', bn: 'জিআরই', en: 'GRE',
    s: { bn: 'জিআরই', en: 'GRE' },
    d: { bn: 'জিআরই পরীক্ষার প্রস্তুতি।', en: 'GRE preparation.' } },
  { id: 'gmat', code: 'GMAT', bn: 'জিম্যাট', en: 'GMAT',
    s: { bn: 'জিম্যাট', en: 'GMAT' },
    d: { bn: 'জিম্যাট পরীক্ষার প্রস্তুতি।', en: 'GMAT preparation.' } },
  { id: 'oet', code: 'OET', bn: 'ওইটি', en: 'OET',
    s: { bn: 'ওইটি', en: 'OET' },
    d: { bn: 'স্বাস্থ্যপেশাজীবীদের ইংরেজি পরীক্ষা ওইটি-র প্রস্তুতি।', en: 'Preparation for OET, the English test for healthcare professionals.' } },
  { id: 'math-iq', code: 'MIQ', bn: 'গণিত, আইকিউ ও ইকিউ', en: 'Math, IQ & EQ',
    s: { bn: 'গণিত, আইকিউ ও ইকিউ', en: 'Math, IQ & EQ' },
    d: { bn: 'গণিতের দক্ষতা, বুদ্ধিমত্তা ও আবেগীয় বুদ্ধির চর্চা।', en: 'Maths skill, reasoning and emotional intelligence.' } },
  { id: 'programming', code: 'PRG', bn: 'প্রোগ্রামিং', en: 'Programming',
    s: { bn: 'প্রোগ্রামিং', en: 'Programming' },
    d: { bn: 'কোডিং ও প্রোগ্রামিং শেখা।', en: 'Learning to code.' } },
  { id: 'skill', code: 'SKL', bn: 'স্কিল ও পেশাগত কোর্স', en: 'Skill & Profession',
    s: { bn: 'স্কিল', en: 'Skill' },
    d: { bn: 'চাকরি ও পেশার জন্য ব্যবহারিক দক্ষতার কোর্স।', en: 'Practical skills for work and profession.' } },
  { id: 'other', code: 'OTH', bn: 'অন্যান্য', en: 'Other',
    s: { bn: 'অন্যান্য', en: 'Other' },
    d: { bn: 'তালিকায় নেই এমন প্রোগ্রাম।', en: 'A program that is not on the list.' } },
];

const SUBJECTS = [
  { id: 'bangla', code: 'Bn', bn: 'বাংলা', en: 'Bangla' },
  { id: 'english', code: 'En', bn: 'ইংরেজি', en: 'English' },
  { id: 'math', code: 'Mt', bn: 'গণিত', en: 'Mathematics' },
  { id: 'hmath', code: 'HM', bn: 'উচ্চতর গণিত', en: 'Higher Mathematics' },
  { id: 'gk', code: 'GK', bn: 'সাধারণ জ্ঞান', en: 'General Knowledge' },
  { id: 'physics', code: 'Ph', bn: 'পদার্থবিজ্ঞান', en: 'Physics' },
  { id: 'chemistry', code: 'Ch', bn: 'রসায়ন', en: 'Chemistry' },
  { id: 'biology', code: 'Bi', bn: 'জীববিজ্ঞান', en: 'Biology' },
  { id: 'ict', code: 'IT', bn: 'আইসিটি', en: 'ICT' },
  { id: 'english-lit', code: 'EL', bn: 'ইংরেজি সাহিত্য', en: 'English Literature' },
  { id: 'bangla-lit', code: 'BL', bn: 'বাংলা সাহিত্য', en: 'Bangla Literature' },
  { id: 'accounting', code: 'Ac', bn: 'হিসাববিজ্ঞান', en: 'Accounting' },
  { id: 'economics', code: 'Ec', bn: 'অর্থনীতি', en: 'Economics' },
  /* NCTB (class 6-12, HSC) and Cambridge/Edexcel O & A Level subjects */
  { id: 'science', code: 'Sc', bn: 'সাধারণ বিজ্ঞান', en: 'General Science' },
  { id: 'bgs', code: 'BG', bn: 'বাংলাদেশ ও বিশ্বপরিচয়', en: 'Bangladesh & Global Studies' },
  { id: 'islam', code: 'Im', bn: 'ইসলাম ও নৈতিক শিক্ষা', en: 'Islam & Moral Education' },
  { id: 'hindu', code: 'Hi', bn: 'হিন্দুধর্ম ও নৈতিক শিক্ষা', en: 'Hindu Religion & Moral Education' },
  { id: 'buddhist', code: 'Bd', bn: 'বৌদ্ধধর্ম ও নৈতিক শিক্ষা', en: 'Buddhist Religion & Moral Education' },
  { id: 'christian', code: 'Cr', bn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', en: 'Christian Religion & Moral Education' },
  { id: 'agriculture', code: 'Ag', bn: 'কৃষিশিক্ষা', en: 'Agricultural Studies' },
  { id: 'home-science', code: 'Hsc', bn: 'গার্হস্থ্য বিজ্ঞান', en: 'Home Science' },
  { id: 'pe-health', code: 'PE', bn: 'শারীরিক শিক্ষা ও স্বাস্থ্য', en: 'Physical Education & Health' },
  { id: 'arts-crafts', code: 'Ak', bn: 'চারু ও কারুকলা', en: 'Arts & Crafts' },
  { id: 'career-ed', code: 'CE', bn: 'কর্ম ও জীবনমুখী শিক্ষা', en: 'Work & Life Skills Education' },
  { id: 'digital-tech', code: 'DT', bn: 'ডিজিটাল প্রযুক্তি', en: 'Digital Technology' },
  { id: 'history', code: 'Hs', bn: 'ইতিহাস', en: 'History' },
  { id: 'geography', code: 'Ge', bn: 'ভূগোল ও পরিবেশ', en: 'Geography & Environment' },
  { id: 'civics', code: 'Cv', bn: 'পৌরনীতি ও নাগরিকতা', en: 'Civics & Citizenship' },
  { id: 'finance-banking', code: 'FB', bn: 'ফিন্যান্স ও ব্যাংকিং', en: 'Finance & Banking' },
  { id: 'business-ent', code: 'BE', bn: 'ব্যবসায় উদ্যোগ', en: 'Business Entrepreneurship' },
  { id: 'pmm', code: 'Pmm', bn: 'উৎপাদন ব্যবস্থাপনা ও বিপণন', en: 'Production Management & Marketing' },
  { id: 'statistics', code: 'St', bn: 'পরিসংখ্যান', en: 'Statistics' },
  { id: 'psychology', code: 'Ps', bn: 'মনোবিজ্ঞান', en: 'Psychology' },
  { id: 'sociology', code: 'So', bn: 'সমাজবিজ্ঞান', en: 'Sociology' },
  { id: 'social-work', code: 'SW', bn: 'সমাজকর্ম', en: 'Social Work' },
  { id: 'islamic-studies', code: 'Ist', bn: 'ইসলামিক স্টাডিজ', en: 'Islamic Studies' },
  { id: 'islamic-history', code: 'IH', bn: 'ইসলামের ইতিহাস ও সংস্কৃতি', en: 'Islamic History & Culture' },
  { id: 'logic', code: 'Lg', bn: 'যুক্তিবিদ্যা', en: 'Logic' },
  { id: 'political-science', code: 'Pol', bn: 'রাষ্ট্রবিজ্ঞান', en: 'Political Science' },
  { id: 'geology', code: 'Gl', bn: 'ভূতত্ত্ব', en: 'Geology' },
  { id: 'child-dev', code: 'CD', bn: 'শিশুবিকাশ', en: 'Child Development' },
  { id: 'arabic', code: 'Ar', bn: 'আরবি', en: 'Arabic' },
  { id: 'sanskrit-pali', code: 'SP', bn: 'সংস্কৃত ও পালি', en: 'Sanskrit & Pali' },
  { id: 'o-add-math', code: 'Adm', bn: 'অ্যাডিশনাল ম্যাথমেটিক্স (O Level)', en: 'Additional Mathematics (O Level)' },
  { id: 'o-cs', code: 'CS', bn: 'কম্পিউটার সায়েন্স (O/A Level)', en: 'Computer Science (O/A Level)' },
  { id: 'o-business', code: 'BS', bn: 'বিজনেস স্টাডিজ (O/A Level)', en: 'Business Studies (O/A Level)' },
  { id: 'o-bd-studies', code: 'Bds', bn: 'বাংলাদেশ স্টাডিজ (O Level)', en: 'Bangladesh Studies (O Level)' },
  { id: 'o-bangla2', code: 'B2', bn: 'বাংলা (সেকেন্ড ল্যাঙ্গুয়েজ, O Level)', en: 'Bangla Second Language (O Level)' },
  { id: 'o-islamiyat', code: 'Iy', bn: 'ইসলামিয়াত (O Level)', en: 'Islamiyat (O Level)' },
  { id: 'o-env', code: 'EM', bn: 'এনভায়রনমেন্টাল ম্যানেজমেন্ট (O Level)', en: 'Environmental Management (O Level)' },
  { id: 'o-law', code: 'Lw', bn: 'ল (A Level)', en: 'Law (A Level)' },
  { id: 'o-further-math', code: 'FM', bn: 'ফারদার ম্যাথমেটিক্স (A Level)', en: 'Further Mathematics (A Level)' },
  { id: 'o-art-design', code: 'AD', bn: 'আর্ট অ্যান্ড ডিজাইন (O/A Level)', en: 'Art & Design (O/A Level)' },
  { id: 'o-media', code: 'MS', bn: 'মিডিয়া স্টাডিজ (A Level)', en: 'Media Studies (A Level)' },
  { id: 'o-travel', code: 'TT', bn: 'ট্রাভেল অ্যান্ড ট্যুরিজম (O Level)', en: 'Travel & Tourism (O Level)' },
  { id: 'o-food', code: 'FN', bn: 'ফুড অ্যান্ড নিউট্রিশন (O Level)', en: 'Food & Nutrition (O Level)' },
  { id: 'o-global', code: 'GP', bn: 'গ্লোবাল পার্সপেক্টিভস (O/A Level)', en: 'Global Perspectives (O/A Level)' },
  { id: 'french', code: 'Fr', bn: 'ফরাসি ভাষা', en: 'French' },
  /* skill subjects: grouped under "Skills" in the pick lists (grp), searchable like the rest */
  { id: 'freelancing', code: 'Fl', bn: 'ফ্রিল্যান্সিং', en: 'Freelancing', grp: 'skill' },
  { id: 'video-editing', code: 'VE', bn: 'ভিডিও এডিটিং', en: 'Video Editing', grp: 'skill' },
  { id: 'digital-marketing', code: 'DM', bn: 'ডিজিটাল মার্কেটিং', en: 'Digital Marketing', grp: 'skill' },
  { id: 'social-media-marketing', code: 'SM', bn: 'সোশ্যাল মিডিয়া মার্কেটিং', en: 'Social Media Marketing', grp: 'skill' },
  { id: 'seo', code: 'SE', bn: 'এসইও', en: 'SEO', grp: 'skill' },
  { id: 'graphic-design', code: 'GD', bn: 'গ্রাফিক ডিজাইন', en: 'Graphic Design', grp: 'skill' },
  { id: 'uiux-design', code: 'UX', bn: 'ইউআই/ইউএক্স ডিজাইন', en: 'UI/UX Design', grp: 'skill' },
  { id: 'web-development', code: 'WD', bn: 'ওয়েব ডেভেলপমেন্ট', en: 'Web Development', grp: 'skill' },
  { id: 'programming', code: 'Pg', bn: 'প্রোগ্রামিং', en: 'Programming', grp: 'skill' },
  { id: 'content-writing', code: 'CW', bn: 'কনটেন্ট রাইটিং', en: 'Content Writing', grp: 'skill' },
  { id: 'office-skills', code: 'OS', bn: 'ডেটা এন্ট্রি ও অফিস স্কিল', en: 'Data Entry & Office Skills', grp: 'skill' },
  { id: 'photography', code: 'Pt', bn: 'ফটোগ্রাফি', en: 'Photography', grp: 'skill' },
  { id: 'affiliate-marketing', code: 'AM', bn: 'অ্যাফিলিয়েট মার্কেটিং', en: 'Affiliate Marketing', grp: 'skill' },
  { id: 'ecommerce', code: 'Ecm', bn: 'ই-কমার্স', en: 'E-commerce', grp: 'skill' },
  { id: 'personal-consultancy', code: 'PC', bn: 'পার্সোনাল কনসালটেন্সি', en: 'Personal Consultancy', grp: 'skill' },
  { id: 'financial-consultancy', code: 'FC', bn: 'ফাইন্যান্সিয়াল কনসালটেন্সি', en: 'Financial Consultancy', grp: 'skill' },
  { id: 'hr-od', code: 'HR', bn: 'হিউম্যান রিসোর্স ও অর্গানাইজেশনাল ডেভেলপমেন্ট', en: 'Human Resource & Organizational Development', grp: 'skill' },
  { id: 'business-management', code: 'BM', bn: 'ব্যবসা ব্যবস্থাপনা', en: 'Business Management', grp: 'skill' },
  { id: 'entrepreneurship', code: 'Ep', bn: 'উদ্যোক্তা উন্নয়ন', en: 'Entrepreneurship', grp: 'skill' },
  { id: 'leadership', code: 'LS', bn: 'নেতৃত্ব ও সফট স্কিল', en: 'Leadership & Soft Skills', grp: 'skill' },
  { id: 'public-speaking', code: 'Psk', bn: 'পাবলিক স্পিকিং', en: 'Public Speaking', grp: 'skill' },
  { id: 'career-counseling', code: 'CC', bn: 'ক্যারিয়ার কাউন্সেলিং', en: 'Career Counseling', grp: 'skill' },
  { id: 'project-management', code: 'PM', bn: 'প্রজেক্ট ম্যানেজমেন্ট', en: 'Project Management', grp: 'skill' },
  { id: 'excel-data', code: 'XD', bn: 'এক্সেল ও ডেটা অ্যানালাইসিস', en: 'Excel & Data Analysis', grp: 'skill' },
  { id: 'bookkeeping', code: 'Bk', bn: 'হিসাব ও বুককিপিং', en: 'Accounting & Bookkeeping Skills', grp: 'skill' },
  { id: 'combined', code: '∑', bn: 'কম্বাইন্ড (সব বিষয়)', en: 'Combined (all subjects)' },
  { id: 'other', code: 'Ot', bn: 'অন্যান্য', en: 'Other' },
];

const DAYS = {
  sat: { bn: 'শনি', en: 'Sat' }, sun: { bn: 'রবি', en: 'Sun' }, mon: { bn: 'সোম', en: 'Mon' },
  tue: { bn: 'মঙ্গল', en: 'Tue' }, wed: { bn: 'বুধ', en: 'Wed' }, thu: { bn: 'বৃহ', en: 'Thu' }, fri: { bn: 'শুক্র', en: 'Fri' },
};

const INSTITUTIONS = [
  { id: 'buet', bn: 'বুয়েট', en: 'BUET' },
  { id: 'du', bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'University of Dhaka' },
  { id: 'dmc', bn: 'ঢাকা মেডিকেল কলেজ', en: 'Dhaka Medical College' },
  { id: 'ju', bn: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়', en: 'Jahangirnagar University' },
  { id: 'bup', bn: 'BUP', en: 'BUP' },
];

/* বাংলাদেশের বিশ্ববিদ্যালয় (UGC তালিকা থেকে, মেন্টর আবেদনের ড্রপডাউনের জন্য) */
const UNIVERSITIES = {
 "public": [
  "University of Dhaka",
  "University of Rajshahi",
  "Bangladesh Agricultural University",
  "Bangladesh University of Engineering and Technology (BUET)",
  "University of Chittagong",
  "Jahangirnagar University",
  "Islamic University, Kushtia",
  "Khulna University",
  "Shahjalal University of Science and Technology",
  "Hajee Mohammad Danesh Science and Technology University",
  "Patuakhali Science and Technology University",
  "Sher-e-Bangla Agricultural University",
  "Chittagong University of Engineering and Technology (CUET)",
  "Rajshahi University of Engineering and Technology (RUET)",
  "Khulna University of Engineering and Technology (KUET)",
  "Dhaka University of Engineering and Technology (DUET), Gazipur",
  "Mawlana Bhashani Science and Technology University",
  "Bangladesh University of Professionals (BUP)",
  "Noakhali Science and Technology University",
  "Jagannath University",
  "Comilla University",
  "Jatiya Kabi Kazi Nazrul Islam University",
  "Chittagong Veterinary and Animal Sciences University",
  "Sylhet Agricultural University",
  "Jashore University of Science and Technology",
  "Pabna University of Science and Technology",
  "Begum Rokeya University, Rangpur",
  "Bangladesh University of Textiles",
  "Bangabandhu Sheikh Mujibur Rahman Agricultural University",
  "Bangabandhu Sheikh Mujibur Rahman Science and Technology University, Gopalganj",
  "Bangabandhu Sheikh Mujib Medical University",
  "Rangamati Science and Technology University",
  "Khulna Agricultural University",
  "Barishal University",
  "Islamic Arabic University",
  "Rajshahi Science and Technology University",
  "Bangamata Sheikh Fojilatunnesa Mujib Science and Technology University",
  "Bangabandhu Sheikh Mujibur Rahman Digital University",
  "Bangabandhu Sheikh Mujibur Rahman Maritime University",
  "Chittagong Medical University",
  "Rajshahi Medical University",
  "Khulna Medical University",
  "Sylhet Medical University",
  "Bangladesh Open University",
  "National University, Bangladesh",
  "Bangabandhu Sheikh Mujibur Rahman Aviation and Aerospace University",
  "Bangladesh Army University of Engineering and Technology",
  "Bangladesh Army University of Science and Technology",
  "Bangladesh Army International University of Science and Technology",
  "Netrokona University",
  "Kishoreganj University",
  "Sunamganj Science and Technology University",
  "Lakshmipur Science and Technology University",
  "Naogaon University",
  "Sheikh Hasina University, Netrokona"
 ],
 "private": [
  "Ahsanullah University of Science and Technology (AUST)",
  "American International University-Bangladesh (AIUB)",
  "Asian University of Bangladesh",
  "Atish Dipankar University of Science and Technology",
  "BGC Trust University Bangladesh",
  "BRAC University",
  "Bangladesh Islami University",
  "Bangladesh University",
  "Bangladesh University of Business and Technology (BUBT)",
  "Britannia University",
  "Canadian University of Bangladesh",
  "Central Women's University",
  "Chittagong Independent University",
  "City University",
  "Cox's Bazar International University",
  "Daffodil International University",
  "Dhaka International University",
  "East Delta University",
  "East West University",
  "Eastern University",
  "European University of Bangladesh",
  "Exim Bank Agricultural University Bangladesh",
  "Fareast International University",
  "Feni University",
  "First Capital University of Bangladesh",
  "Gono Bishwabidyalay",
  "Green University of Bangladesh",
  "Hamdard University Bangladesh",
  "Independent University, Bangladesh (IUB)",
  "International Islamic University Chittagong (IIUC)",
  "International University of Business Agriculture and Technology (IUBAT)",
  "Ishakha International University",
  "Khwaja Yunus Ali University",
  "Leading University, Sylhet",
  "Manarat International University",
  "Metropolitan University, Sylhet",
  "North Bengal International University",
  "North East University Bangladesh",
  "North South University",
  "North Western University, Khulna",
  "Northern University Bangladesh",
  "Northern University of Business and Technology Khulna",
  "Notre Dame University Bangladesh",
  "Port City International University",
  "Premier University, Chittagong",
  "Presidency University",
  "Prime University",
  "Primeasia University",
  "Pundra University of Science and Technology",
  "Rabindra Maitree University",
  "Ranada Prasad Shaha University",
  "Royal University of Dhaka",
  "Shanto-Mariam University of Creative Technology",
  "Sonargaon University",
  "Southeast University",
  "Southern University Bangladesh",
  "Stamford University Bangladesh",
  "State University of Bangladesh",
  "Sylhet International University",
  "Tagore University of Creative Technology",
  "United International University (UIU)",
  "University of Asia Pacific",
  "University of Development Alternative (UODA)",
  "University of Information Technology and Sciences (UITS)",
  "University of Liberal Arts Bangladesh (ULAB)",
  "University of Science and Technology Chittagong (USTC)",
  "Uttara University",
  "Varendra University",
  "Victoria University of Bangladesh",
  "World University of Bangladesh",
  "Z. H. Sikder University of Science and Technology"
 ],
 "intl": [
  "Islamic University of Technology (IUT)",
  "Asian University for Women",
  "University of South Asia"
 ]
};

const TEACHERS = [];

/* kind: regular | crash — formats: one (১-টু-১), group (১-টু-৭) */
const COURSES = [];
/* the extra sections (batches) of courses: full course records that are not listed on their own; the first section is the course itself */
const SECS = [];

const TOPICS = {
  bangla: [
    { t: { bn: 'ব্যাকরণ', en: 'Grammar' }, p: { bn: 'সন্ধি, সমাস, কারক-বিভক্তি, বাক্যশুদ্ধি', en: 'Sandhi, samas, karak-bibhokti, sentence correction' } },
    { t: { bn: 'বানান ও বাগ্ধারা', en: 'Spelling & idioms' }, p: { bn: 'প্রমিত বানান, বাগ্ধারা, প্রবাদ-প্রবচন', en: 'Standard spelling, idioms, proverbs' } },
    { t: { bn: 'সাহিত্য', en: 'Literature' }, p: { bn: 'লেখক পরিচিতি, গ্রন্থ ও রচনা', en: 'Authors, books and works' } },
    { t: { bn: 'নমুনা প্রশ্ন সমাধান', en: 'Sample question solving' }, p: { bn: 'আগের বছরের প্রশ্ন ও সময় ধরে অনুশীলন', en: 'Past questions and timed practice' } },
  ],
  english: [
    { t: { bn: 'গ্রামার', en: 'Grammar' }, p: { bn: 'Tense, voice, narration, right form of verbs', en: 'Tense, voice, narration, right form of verbs' } },
    { t: { bn: 'ভোকাবুলারি', en: 'Vocabulary' }, p: { bn: 'Synonyms, antonyms, one-word substitution', en: 'Synonyms, antonyms, one-word substitution' } },
    { t: { bn: 'কম্প্রিহেনশন', en: 'Comprehension' }, p: { bn: 'Reading passages ও প্রশ্নের উত্তর', en: 'Reading passages and answering questions' } },
    { t: { bn: 'অনুবাদ ও রচনা', en: 'Translation & composition' }, p: { bn: 'বাংলা থেকে ইংরেজি ও paragraph writing', en: 'Bangla to English and paragraph writing' } },
  ],
  gk: [
    { t: { bn: 'বাংলাদেশ', en: 'Bangladesh' }, p: { bn: 'ইতিহাস, মুক্তিযুদ্ধ, ভূগোল, সংবিধান', en: 'History, Liberation War, geography, constitution' } },
    { t: { bn: 'বিশ্ব পরিচিতি', en: 'The world' }, p: { bn: 'দেশ, রাজধানী, আন্তর্জাতিক সংস্থা', en: 'Countries, capitals, international organisations' } },
    { t: { bn: 'সাধারণ বিজ্ঞান', en: 'General science' }, p: { bn: 'দৈনন্দিন জীবনের বিজ্ঞান ও আবিষ্কার', en: 'Everyday science and inventions' } },
    { t: { bn: 'চলতি ঘটনা', en: 'Current affairs' }, p: { bn: 'সাম্প্রতিক খবর ও সাপ্তাহিক কুইজ', en: 'Recent news and weekly quizzes' } },
  ],
  math: [
    { t: { bn: 'পাটিগণিত', en: 'Arithmetic' }, p: { bn: 'অনুপাত, শতকরা, লাভ-ক্ষতি, সময় ও কাজ', en: 'Ratio, percentage, profit-loss, time and work' } },
    { t: { bn: 'বীজগণিত', en: 'Algebra' }, p: { bn: 'সূত্র, উৎপাদক, সমীকরণ', en: 'Formulas, factors, equations' } },
    { t: { bn: 'জ্যামিতি ও ত্রিকোণমিতি', en: 'Geometry & trigonometry' }, p: { bn: 'ক্ষেত্রফল, ত্রিভুজ, বৃত্ত, অনুপাত', en: 'Area, triangles, circles, ratios' } },
    { t: { bn: 'মানসাংক ও ট্রিকস', en: 'Mental maths & tricks' }, p: { bn: 'দ্রুত হিসাবের কৌশল', en: 'Techniques for fast calculation' } },
  ],
  combined: [
    { t: { bn: 'বাংলা', en: 'Bangla' }, p: { bn: 'ব্যাকরণ, বানান, সাহিত্য', en: 'Grammar, spelling, literature' } },
    { t: { bn: 'ইংরেজি', en: 'English' }, p: { bn: 'গ্রামার, ভোকাবুলারি, কম্প্রিহেনশন', en: 'Grammar, vocabulary, comprehension' } },
    { t: { bn: 'গণিত', en: 'Mathematics' }, p: { bn: 'পাটিগণিত, বীজগণিত, জ্যামিতি', en: 'Arithmetic, algebra, geometry' } },
    { t: { bn: 'সাধারণ জ্ঞান', en: 'General Knowledge' }, p: { bn: 'বাংলাদেশ, বিশ্ব ও চলতি ঘটনা', en: 'Bangladesh, the world and current affairs' } },
  ],
  crash: [
    { t: { bn: 'সপ্তাহ ১–২: রিভিশন', en: 'Weeks 1–2: Revision' }, p: { bn: 'দ্রুত রিভিশন ক্লাস ও দুর্বল টপিক চিহ্নিত করা', en: 'Fast revision classes and spotting weak topics' } },
    { t: { bn: 'সাপ্তাহিক মডেল টেস্ট', en: 'Weekly model tests' }, p: { bn: 'সপ্তাহে ১–২ দিন, পরীক্ষার মতো সময় ও নিয়মে', en: '1–2 days a week, under real exam timing and rules' } },
    { t: { bn: 'প্রশ্ন ব্যাখ্যা', en: 'Solution review' }, p: { bn: 'টেস্টের পরদিন লাইভ ব্যাখ্যা ও ভুল বিশ্লেষণ', en: 'Live solutions and mistake analysis the next day' } },
    { t: { bn: 'শেষ সপ্তাহ: বুস্ট', en: 'Final week: Boost' }, p: { bn: 'সম্ভাব্য প্রশ্ন, টাইম ম্যানেজমেন্ট ও মানসিক প্রস্তুতি', en: 'Likely questions, time management and mindset' } },
  ],
};

const REVIEWS = [];

const COUPONS = {};

const FAQS = [
  { q: { bn: '১-টু-১ আর গ্রুপ ক্লাসের পার্থক্য কী?', en: 'What is the difference between 1-to-1 and group classes?' },
    a: { bn: '১-টু-১ ক্লাসে একজন মেন্টর একজন শিক্ষার্থীকে পড়ান। খরচ বেশি, পুরো মনোযোগ পাওয়া যায়। গ্রুপ ক্লাসে একজন মেন্টর ৭ জনের একটি ব্যাচ পড়ান। খরচ কম, আর ভিন্ন স্কুলের শিক্ষার্থীদের সঙ্গে প্রতিযোগিতা ও সহযোগিতার সুযোগ থাকে।', en: 'In a 1-to-1 class one mentor teaches one student: higher cost, full attention. In a group class one mentor teaches a batch of 7: lower cost, with healthy competition and collaboration among students from different schools.' } },
  { q: { bn: 'ক্লাস কোথায় হয়?', en: 'Where do classes take place?' },
    a: { bn: 'সব ক্লাস লাইভ ও অনলাইনে হয়। শুরুতে ক্লাস Zoom-এ নেওয়া হবে। ছাত্র.com টিম ক্লাসের সময়সূচি ঠিক করে দেয় এবং ড্যাশবোর্ডে জয়েন লিংক দেখা যায়।', en: 'All classes are live and online, on Zoom at launch. The Chaatro.com team schedules each class and the join link appears on your dashboard.' } },
  { q: { bn: 'ক্লাস মিস করলে কী হবে?', en: 'What if I miss a class?' },
    a: { bn: 'প্রতিটি ক্লাসের রেকর্ডিং ক্লাসের পর ২৪ ঘণ্টা পর্যন্ত দেখা যায়।', en: 'The recording of each class is available for 24 hours after the class.' } },
  { q: { bn: 'দূরের এলাকা থেকে পড়া যাবে?', en: 'Can I study from a remote area?' },
    a: { bn: 'হ্যাঁ। জেলা, উপজেলা, থানা বা ইউনিয়ন, যেখান থেকেই হোক, ইন্টারনেট থাকলে ক্লাস করা যায়। মোবাইলেও সুন্দরভাবে চলে।', en: 'Yes. From district, upazila, thana or union, anywhere with an internet connection. It works well on a phone too.' } },
  { q: { bn: 'পেমেন্ট কীভাবে করব?', en: 'How do I pay?' },
    a: { bn: 'একবারে পুরো কোর্সের টাকা অথবা মাসিক কিস্তিতে দেওয়া যায়। বিকাশ, SSLCommerz ও ক্যাশের মতো চ্যানেল থাকবে। অ্যাডমিন চ্যানেলগুলো চালু বা বন্ধ করতে পারেন।', en: 'Pay the full course at once or in monthly instalments. Channels such as bKash, SSLCommerz and cash will be available, and admins can switch each on or off.' } },
  { q: { bn: 'আমি কীভাবে মেন্টর হতে পারি?', en: 'How can I become a mentor?' },
    a: { bn: '“বিকাম এ মেন্টর” পেজে ফর্ম পূরণ করে CV ও প্রয়োজনীয় ডকুমেন্ট আপলোড করুন। আমাদের টিম যাচাই করে অনুমোদন দিলে আপনি কোর্স চালু করতে পারবেন।', en: 'Fill in the form on the Become a Mentor page and upload your CV and documents. Once our team verifies and approves you, you can launch courses.' } },
];

/* ---------- ক্লাসের ধরন (কোর্স টাইপ): অ্যাডমিন সিট-লিমিট বদলাতে ও নতুন ধরন বানাতে পারে ---------- */
const CTYPES = [
  { id: 'one', bn: '১-টু-১', en: '1-to-1', seats: 1, on: true, base: true },
  { id: 'group', bn: 'গ্রুপ অফ ৭', en: 'Group of 7', seats: 7, on: true, base: true },
];
const ctype = id => CTYPES.find(x => x.id === id) || CTYPES[1];
const ctSeats = id => ctype(id).seats;
const progOn = id => { const p = PROGRAMS.find(x => x.id === id); return !p || !p.hidden; };
const liveCourses = () => COURSES.filter(c => !c.off && progOn(c.program));   /* off = a course kept only for a student who paid for it */

/* ---------- হিসাব / helpers ---------- */
const round50 = x => Math.round(x / 50) * 50;

/* ---------- page addresses (SEO) ----------
   A course or mentor page is /course/<name>-<id> or /mentor/<name>-<id>. The name is for people and search engines; the id is what
   the site looks up, so renaming a course never breaks a link (the old name is sent on to the new one). Same code on the server. */
const chSlug = (() => {
  const C = { 'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng', 'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n', 'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n', 'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n', 'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm', 'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh', 'স': 's', 'হ': 'h', 'ড়': 'r', 'ঢ়': 'rh', 'য়': 'y', 'ৎ': 't', 'ং': 'ng', 'ঃ': 'h', 'ঁ': '' };
  const V = { 'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri', 'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou' };
  const M = { 'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou' };
  const translit = s => {
    s = String(s || '').normalize('NFC').replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/(.)়/g, (m, a) => ({ 'ড': 'ড়', 'ঢ': 'ঢ়', 'য': 'য়' })[a] || a);
    let o = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i], n = s[i + 1];
      if (C[c] != null) { o += C[c]; if (!(n && (M[n] != null || n === '্')) && n && C[n] != null) o += 'o'; }
      else if (V[c]) o += V[c];
      else if (M[c]) o += M[c];
      else if (c === '্') { /* joins two consonants: no vowel */ }
      else o += c;
    }
    return o;
  };
  const clean = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  /* o = { en, bn }: the English words when there are any, otherwise the Bangla written in English letters */
  return o => {
    const en = clean(o && o.en);
    let w = en.length >= 3 ? en : clean(translit(o && (o.bn || o.en)));
    if (w.length > 60) { w = w.slice(0, 60); const k = w.lastIndexOf('-'); if (k > 20) w = w.slice(0, k); }
    return w.replace(/-+$/, '');
  };
})();
const chCoursePath = c => '/course/' + [chSlug(c && c.title), c.id].filter(Boolean).join('-');
const chMentorPath = t => '/mentor/' + [chSlug(t && t.n), t.id].filter(Boolean).join('-');
/* "<name>-<id>" -> the item whose id the text ends with (the longest id wins); null when none */
const chFind = (list, text) => { const s = String(text || ''); let best = null; (list || []).forEach(x => { if (x && x.id && (s === x.id || s.endsWith('-' + x.id)) && (!best || x.id.length > best.id.length)) best = x; }); return best; };

function pricingFor(c) {
  const mk = (mult, off, seats) => {
    const fullA = round50(c.base * mult), fullD = round50(c.base * mult * off);
    return { fullA, fullD, months: c.months, perA: round50(fullA * 1.1 / c.months), perD: round50(fullD * 1.1 / c.months), seats };
  };
  const r = { group: mk(1, 0.88, ctSeats('group')), one: mk(2.8, 0.9, 1) };
  CTYPES.forEach(x => { if (!r[x.id]) r[x.id] = mk(1, 0.88, x.seats); });
  if (c.plans) Object.keys(c.plans).forEach(f => { if (r[f] && c.plans[f] && c.plans[f].length) r[f] = fromPlans(c, c.plans[f], r[f].seats); });
  /* a course marked free costs nothing, whatever prices are still typed below the tick */
  if (c.free) Object.keys(r).forEach(f => { r[f] = { fullA: 0, fullD: 0, months: c.months, perA: 0, perD: 0, seats: r[f].seats }; });
  return r;
}
/* পেমেন্ট প্ল্যান: m = কত মাস পর পর (০ = একবারে), actual/disc = প্রতিবারের দাম, first = প্রথমবারের আলাদা দাম (ঐচ্ছিক) */
function planTotal(c, o) {
  if (o.m === 0) return { a: o.actual, d: o.disc };
  const cy = Math.max(1, Math.ceil(c.months / o.m));
  return { a: cy * o.actual, d: o.first != null ? o.first + (cy - 1) * o.disc : cy * o.disc };
}
function fromPlans(c, opts, seats) {
  const tot = opts.map(o => ({ o, t: planTotal(c, o) }));
  const one = tot.find(x => x.o.m === 0) || tot.slice().sort((a, b) => a.t.d - b.t.d)[0];
  const per = tot.filter(x => x.o.m > 0).sort((a, b) => a.o.m - b.o.m)[0];
  return { fullA: one.t.a, fullD: one.t.d, months: c.months, perA: per ? per.o.actual : round50(one.t.a / c.months), perD: per ? per.o.disc : round50(one.t.d / c.months), seats };
}
/* ব্লগ — এখন কোনো পোস্ট নেই; অ্যাডমিন ব্লগ থেকে যোগ হবে */
const BLOG = [];

/* প্রতিটি কোর্স একটি মাত্র ক্লাস-ধরনের: ১-টু-১ ও গ্রুপ আলাদা কোর্স */
(function () {
  const out = [], sfx = { one: [' · ১-টু-১', ' · 1-to-1'], group: [' · গ্রুপ অফ ৭', ' · Group of 7'] };
  const tag = (c, f) => { c.title = { bn: c.title.bn + sfx[f][0], en: c.title.en + sfx[f][1] }; return c; };
  COURSES.forEach(c => {
    const fs = c.formats.slice();
    fs.forEach(f => {
      const n = Object.assign({}, c, { formats: [f] });
      if (c.plans && c.plans[f]) n.plans = { [f]: c.plans[f] }; else delete n.plans;
      if (f === 'one') { n.id = c.id + '-1on1'; n.seats = 1; n.featured = false; n.enrolled = Math.max(8, Math.round(c.enrolled * 0.2)); n.reviews = Math.max(3, Math.round(c.reviews * 0.25)); n.days = c.days.slice(0, Math.max(2, c.days.length - 1)); }
      out.push(tag(n, f));
    });
  });
  COURSES.length = 0; out.forEach(c => COURSES.push(c));
})();

/* বান্ডেল কোর্স: অ্যাডমিন একাধিক কোর্স বেছে ছাড়ে একসাথে বিক্রি করে */
const BUNDLES = [];
const bundleCourses = b => b.courses.map(id => COURSES.find(c => c.id === id)).filter(Boolean);
function bundleCalc(b) {
  const cs = bundleCourses(b), total = cs.reduce((s, c) => s + pricingFor(c)[c.formats[0]].fullD, 0), price = round50(total * (100 - b.disc) / 100);
  return { cs, total, price, save: total - price };
}

/* ইউনিক আইডি: মেন্টর ৪ অঙ্ক (1001–), কোর্স ৪ অঙ্ক (3001–), স্টুডেন্ট ৫ অঙ্ক (20001–); ফোন নম্বরও সাজানো */
TEACHERS.forEach((t, i) => { t.pid = 1001 + i; t.phone = '0171100' + t.pid; });
COURSES.forEach((c, i) => { c.pid = 3001 + i; });
const nextCoursePid = () => Math.max(3000, ...COURSES.map(c => c.pid || 0)) + 1;

/* ডামি ডেটা সবসময় ইংরেজিতে: নমুনা মেন্টর, কোর্স, রিভিউ, ব্লগ ও বান্ডেলের বাংলা ভাগ ইংরেজি দিয়ে বদলানো হয়।
   (প্রোগ্রাম, বিষয় ও দিনের নামের মতো ক্যাটালগ বাংলা/ইংরেজি দুটোই থাকে।) */
(function enDummy(roots) {
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    if (typeof o.bn === 'string' && typeof o.en === 'string') o.bn = o.en;
    Object.keys(o).forEach(k => walk(o[k]));
  };
  roots.forEach(walk);
})([TEACHERS, COURSES, TOPICS, REVIEWS, BLOG, BUNDLES]);
