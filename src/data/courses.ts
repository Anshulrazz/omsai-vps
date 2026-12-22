/**
 * Published course catalogue — the single source of seed data for the
 * Course collection. Durations and fees are exactly as published by the
 * institute. After seeding, all course content is editable from the admin
 * dashboard; the database is the source of truth at runtime.
 */
export type SeedCourse = {
  title: string;
  slug: string;
  code: string;
  shortDescription: string;
  description: string;
  category: string;
  learningAreas: string[];
  durationOptions: { label: string; months: number; fee: number }[];
  syllabus: { title: string; topics: string[] }[];
  learningOutcomes: string[];
  highlights: string[];
  icon: string;
  featured: boolean;
  order: number;
};

const M = {
  fundamentals: { title: "Computer Fundamentals & Internet", topics: ["Introduction to computers", "Input, output and storage devices", "Operating concepts and file management", "Internet, e-mail and online services"] },
  windows: { title: "Windows", topics: ["Desktop, taskbar and settings", "Files, folders and drives", "Control Panel and utilities", "Printing and accessories"] },
  word: { title: "Microsoft Word", topics: ["Document creation and formatting", "Tables, images and page layout", "Mail merge", "Printing and document review"] },
  excel: { title: "Microsoft Excel", topics: ["Worksheets and data entry", "Formulas and functions", "Charts and data formatting", "Sorting, filtering and printing"] },
  powerpoint: { title: "Microsoft PowerPoint", topics: ["Slide design and layouts", "Transitions and animations", "Inserting media", "Presentation delivery"] },
  dtpFundamentals: { title: "Desktop Publishing Fundamentals", topics: ["Principles of layout and typography", "Colour, print and page setup", "Working with images", "Preparing files for print"] },
  pagemaker: { title: "PageMaker", topics: ["Page setup and master pages", "Text frames and styles", "Books, booklets and brochures", "Printing publications"] },
  corel: { title: "CorelDRAW", topics: ["Drawing and shaping tools", "Logos, cards and banners", "Colour fills and effects", "Exporting artwork"] },
  photoshop: { title: "Photoshop", topics: ["Image editing basics", "Layers, masks and selections", "Photo retouching", "Exporting for print and web"] },
  progFundamentals: { title: "Programming Fundamentals", topics: ["Algorithms and flowcharts", "Problem-solving approach", "Variables, data types and operators", "Program structure"] },
  c: { title: "C Programming", topics: ["Control statements and loops", "Functions and arrays", "Pointers and strings", "Structures and file handling"] },
  cpp: { title: "C++ Programming", topics: ["Classes and objects", "Constructors and inheritance", "Polymorphism", "Object-oriented problem solving"] },
  tally: { title: "Tally", topics: ["Company creation and ledgers", "Voucher entry", "Inventory management", "Reports and statements"] },
  financialAccounting: { title: "Financial Accounting", topics: ["Accounting principles", "Journal, ledger and trial balance", "Final accounts", "Bank reconciliation"] },
  taxation: { title: "Taxation", topics: ["Basics of taxation", "GST concepts and entries", "Tax reports", "Statutory compliance overview"] },
  payroll: { title: "Payroll", topics: ["Employee masters", "Salary structure and attendance", "Payroll vouchers", "Payroll reports"] },
  costAccountancy: { title: "Cost Accountancy", topics: ["Elements of cost", "Cost centres and categories", "Cost sheets", "Cost control basics"] },
  autocad2d: { title: "AutoCAD 2D", topics: ["Interface and drawing setup", "Draw and modify commands", "Layers, dimensions and annotations", "Plotting and printing"] },
  autocad3d: { title: "AutoCAD 3D", topics: ["3D workspace and views", "Solid and surface modelling", "Editing 3D objects", "Rendering basics"] },
  drafting: { title: "Civil and Mechanical Drafting", topics: ["Building plans and elevations", "Machine part drawings", "Sectional views", "Drafting standards"] },
  assembly: { title: "Computer Assembly", topics: ["Motherboard, CPU and memory", "Power supply and storage", "Assembling a desktop PC", "BIOS setup and OS installation"] },
  maintenance: { title: "Hardware Maintenance", topics: ["Card-level troubleshooting", "Fault diagnosis", "Preventive maintenance", "Data backup and recovery basics"] },
  peripherals: { title: "Computer Peripherals", topics: ["Printers and scanners", "Monitors and displays", "Keyboards, mice and UPS", "Installing drivers"] },
  networking: { title: "Networking Fundamentals", topics: ["Network types and topologies", "Cabling and crimping", "IP addressing", "Sharing resources and basic security"] },
  teaching: { title: "Computer Teaching Skills", topics: ["Lesson planning", "Classroom demonstration", "Student assessment", "Communication for trainers"] },
  labManagement: { title: "Laboratory Management", topics: ["Lab setup and organisation", "System maintenance schedules", "Software installation", "Lab safety and records"] },
  officeManagement: { title: "Office Management", topics: ["Office procedures", "Record keeping", "Correspondence", "Administrative coordination"] },
  banking: { title: "Banking", topics: ["Banking system overview", "Types of accounts", "Banking instruments", "Digital banking"] },
  insurance: { title: "Insurance", topics: ["Principles of insurance", "Life and general insurance", "Policy documentation", "Claims overview"] },
  capitalMarkets: { title: "Capital Markets", topics: ["Primary and secondary markets", "Shares and securities", "Mutual funds basics", "Market participants"] },
  companyLaw: { title: "Company Law", topics: ["Types of companies", "Formation of a company", "Company documents", "Meetings and resolutions"] },
  communication: { title: "Communication Skills", topics: ["Verbal and written communication", "Business correspondence", "Presentation skills", "Professional etiquette"] },
};

const officeModules = [M.fundamentals, M.windows, M.word, M.excel, M.powerpoint];
const dtpModules = [M.dtpFundamentals, M.pagemaker, M.corel, M.photoshop];

export const SEED_COURSES: SeedCourse[] = [
  {
    title: "Advanced Diploma in Computer Application",
    slug: "adca",
    code: "ADCA",
    shortDescription: "A comprehensive one-year programme covering office applications, programming, desktop publishing and accounting.",
    description:
      "The Advanced Diploma in Computer Application (ADCA) is a comprehensive one-year programme for learners who want broad, practical computer skills. It brings together computer fundamentals, the Microsoft Office suite, programming in C and C++, desktop publishing tools and computerised accounting with Tally — taught through hands-on lab practice.",
    category: "Computer Applications",
    learningAreas: ["Computer Applications", "Programming", "Designing & Publishing", "Financial Accounting"],
    durationOptions: [{ label: "1 Year", months: 12, fee: 4800 }],
    syllabus: [...officeModules, M.progFundamentals, M.c, M.cpp, M.pagemaker, M.corel, M.photoshop, M.tally],
    learningOutcomes: [
      "Work confidently with Windows and Microsoft Office",
      "Write structured programs in C and object-oriented programs in C++",
      "Design print material using PageMaker, CorelDRAW and Photoshop",
      "Maintain computerised accounts using Tally",
    ],
    highlights: ["One-year comprehensive programme", "Office, programming, DTP and accounting", "Hands-on lab practice", "Affordable fee"],
    icon: "graduation",
    featured: true,
    order: 1,
  },
  {
    title: "Diploma in Computer Application",
    slug: "dca",
    code: "DCA",
    shortDescription: "A six-month diploma in computer fundamentals, office applications, internet and programming basics.",
    description:
      "The Diploma in Computer Application (DCA) builds a strong foundation in everyday computing. Learners study computer fundamentals, Windows, Microsoft Word, Excel and PowerPoint, the internet, and an introduction to programming with C — practical skills useful for office work and further study.",
    category: "Computer Applications",
    learningAreas: ["Computer Applications", "Programming"],
    durationOptions: [{ label: "6 Months", months: 6, fee: 2400 }],
    syllabus: [...officeModules, M.progFundamentals, M.c],
    learningOutcomes: [
      "Use Windows and Microsoft Office for professional tasks",
      "Create documents, spreadsheets and presentations",
      "Use the internet and e-mail effectively",
      "Understand programming logic and write basic C programs",
    ],
    highlights: ["Six-month diploma", "Office and internet skills", "Introduction to programming", "Practical lab sessions"],
    icon: "monitor",
    featured: true,
    order: 2,
  },
  {
    title: "Certificate in Computer Application",
    slug: "cca",
    code: "CCA",
    shortDescription: "A three-month certificate in computer basics, Windows and Microsoft Office essentials.",
    description:
      "The Certificate in Computer Application (CCA) is an ideal starting point for beginners. In three months, learners gain practical skills in computer fundamentals, Windows, Microsoft Word, Excel, PowerPoint and the internet.",
    category: "Computer Applications",
    learningAreas: ["Computer Applications", "Management & Office Skills"],
    durationOptions: [{ label: "3 Months", months: 3, fee: 1200 }],
    syllabus: officeModules,
    learningOutcomes: [
      "Operate a computer confidently",
      "Create and format documents in Word",
      "Prepare worksheets and charts in Excel",
      "Build presentations in PowerPoint",
    ],
    highlights: ["Beginner friendly", "Three-month certificate", "Office essentials", "Practical training"],
    icon: "laptop",
    featured: true,
    order: 3,
  },
  {
    title: "Diploma in Computer Hardware and Networking",
    slug: "dchn",
    code: "DCHN",
    shortDescription: "Card-level hardware, PC assembly, maintenance, peripherals and networking fundamentals.",
    description:
      "The Diploma in Computer Hardware and Networking (DCHN) offers practical, card-level hardware training. Learners assemble and maintain computers, troubleshoot faults, install peripherals and set up basic networks. Available as a six-month or one-year programme.",
    category: "Hardware & Networking",
    learningAreas: ["Hardware & Networking"],
    durationOptions: [
      { label: "6 Months", months: 6, fee: 2400 },
      { label: "1 Year", months: 12, fee: 4800 },
    ],
    syllabus: [M.fundamentals, M.assembly, M.maintenance, M.peripherals, M.networking],
    learningOutcomes: [
      "Assemble a desktop computer and install an operating system",
      "Diagnose and troubleshoot hardware faults at card level",
      "Install and maintain computer peripherals",
      "Set up and share resources on a basic network",
    ],
    highlights: ["Card-level hardware training", "Hands-on assembly", "Networking fundamentals", "6-month and 1-year options"],
    icon: "cpu",
    featured: true,
    order: 4,
  },
  {
    title: "Certificate in Financial Accounting",
    slug: "financial-accounting",
    code: "CFA",
    shortDescription: "Tally, financial accounting, taxation, payroll and cost accountancy in three months.",
    description:
      "The Certificate in Financial Accounting teaches computerised accounting with Tally along with core financial accounting concepts. Learners also study taxation, payroll and the basics of cost accountancy through practical exercises.",
    category: "Financial Accounting",
    learningAreas: ["Financial Accounting"],
    durationOptions: [{ label: "3 Months", months: 3, fee: 1200 }],
    syllabus: [M.financialAccounting, M.tally, M.taxation, M.payroll, M.costAccountancy],
    learningOutcomes: [
      "Understand core accounting principles",
      "Record transactions and generate reports in Tally",
      "Handle tax entries and payroll",
      "Prepare basic cost sheets",
    ],
    highlights: ["Tally & Financial Accounting", "Taxation and payroll", "Three-month certificate", "Practical exercises"],
    icon: "calculator",
    featured: true,
    order: 5,
  },
  {
    title: "Certificate in AutoCAD Civil/Mech 2D+3D",
    slug: "autocad",
    code: "AutoCAD",
    shortDescription: "2D drafting and 3D modelling in AutoCAD for civil and mechanical drawings.",
    description:
      "The Certificate in AutoCAD Civil/Mech 2D+3D trains learners to produce accurate technical drawings. The course covers AutoCAD 2D drafting, 3D modelling and practical civil and mechanical drafting work.",
    category: "Designing & Publishing",
    learningAreas: ["Designing & Publishing"],
    durationOptions: [{ label: "3 Months", months: 3, fee: 1200 }],
    syllabus: [M.autocad2d, M.autocad3d, M.drafting],
    learningOutcomes: [
      "Create precise 2D drawings with dimensions and annotations",
      "Build and edit 3D models",
      "Prepare civil plans and mechanical part drawings",
      "Plot and print drawings",
    ],
    highlights: ["2D and 3D AutoCAD", "Civil and mechanical drafting", "Three-month certificate", "Hands-on projects"],
    icon: "ruler",
    featured: true,
    order: 6,
  },
  {
    title: "Diploma in Office Automation and Publishing",
    slug: "doap",
    code: "DOAP",
    shortDescription: "Office applications combined with desktop publishing using PageMaker, CorelDRAW and Photoshop.",
    description:
      "The Diploma in Office Automation and Publishing (DOAP) combines office productivity skills with desktop publishing. Learners master Microsoft Office and then design publications, graphics and print material with PageMaker, CorelDRAW and Photoshop.",
    category: "Designing & Publishing",
    learningAreas: ["Designing & Publishing", "Computer Applications", "Management & Office Skills"],
    durationOptions: [{ label: "6 Months", months: 6, fee: 2400 }],
    syllabus: [...officeModules, ...dtpModules],
    learningOutcomes: [
      "Use Microsoft Office for office documentation",
      "Apply layout and typography principles",
      "Design brochures, cards and banners",
      "Edit images and prepare files for print",
    ],
    highlights: ["Office + publishing skills", "Six-month diploma", "Design tools training", "Portfolio-friendly practice"],
    icon: "layers",
    featured: false,
    order: 7,
  },
  {
    title: "Diploma in Computer Teacher Training",
    slug: "dctt",
    code: "DCTT",
    shortDescription: "Computer applications with teaching skills, laboratory management and office management.",
    description:
      "The Diploma in Computer Teacher Training (DCTT) is a one-year programme for learners who wish to teach computers. Along with computer applications and programming fundamentals, it covers computer teaching skills, laboratory management and office management.",
    category: "Computer Applications",
    learningAreas: ["Computer Applications", "Programming", "Management & Office Skills"],
    durationOptions: [{ label: "1 Year", months: 12, fee: 4800 }],
    syllabus: [...officeModules, M.progFundamentals, M.c, M.teaching, M.labManagement, M.officeManagement],
    learningOutcomes: [
      "Teach computer fundamentals and office applications",
      "Plan lessons and assess learners",
      "Organise and maintain a computer laboratory",
      "Handle office procedures and records",
    ],
    highlights: ["One-year diploma", "Teaching skills", "Lab management", "Office management"],
    icon: "presentation",
    featured: false,
    order: 8,
  },
  {
    title: "Diploma in Office Automation and Financial Accounting",
    slug: "doafa",
    code: "DOAFA",
    shortDescription: "Office automation and Tally with banking, insurance, capital markets, company law and communication.",
    description:
      "The Diploma in Office Automation and Financial Accounting (DOAFA) prepares learners for office and accounts work. It combines office applications and Tally-based accounting with an introduction to banking, insurance, capital markets, company law and communication skills.",
    category: "Financial Accounting",
    learningAreas: ["Financial Accounting", "Management & Office Skills", "Computer Applications"],
    durationOptions: [{ label: "6 Months", months: 6, fee: 2400 }],
    syllabus: [M.windows, M.word, M.excel, M.financialAccounting, M.tally, M.taxation, M.payroll, M.banking, M.insurance, M.capitalMarkets, M.companyLaw, M.communication],
    learningOutcomes: [
      "Handle office documentation and spreadsheets",
      "Maintain accounts, tax and payroll in Tally",
      "Understand banking, insurance and capital markets",
      "Communicate professionally in the workplace",
    ],
    highlights: ["Office + accounting", "Banking and insurance basics", "Communication skills", "Six-month diploma"],
    icon: "briefcase",
    featured: false,
    order: 9,
  },
  {
    title: "Advanced Certificate in Desktop Publishing",
    slug: "acdtp",
    code: "ACDTP",
    shortDescription: "In-depth desktop publishing with PageMaker, CorelDRAW and Photoshop.",
    description:
      "The Advanced Certificate in Desktop Publishing (ACDTP) focuses entirely on design and publishing. Learners develop practical skills in layout, typography, graphics and photo editing using PageMaker, CorelDRAW and Photoshop.",
    category: "Designing & Publishing",
    learningAreas: ["Designing & Publishing"],
    durationOptions: [{ label: "6 Months", months: 6, fee: 2400 }],
    syllabus: dtpModules,
    learningOutcomes: [
      "Design professional layouts and publications",
      "Create logos, visiting cards and banners",
      "Retouch and edit photographs",
      "Prepare print-ready artwork",
    ],
    highlights: ["Focused DTP training", "Industry design tools", "Six-month certificate", "Project-based practice"],
    icon: "palette",
    featured: false,
    order: 10,
  },
];
