// Everything about the person. Edit text here rather than inside the components.

export const hero = {
  line: 'AR/VR developer and research scholar at NED University, Karachi. I also design and build Android apps.',
};

export const contactLinks = {
  email: 'muhammadfasih146@gmail.com',
  phone: '+92 371 0236798',
  phoneHref: 'tel:+923710236798',
  linkedin: 'https://linkedin.com/in/muhammad-fasih-19f',
  linkedinLabel: 'muhammad-fasih-19f',
  github: 'https://github.com/CS-Fasih',
  githubLabel: 'CS-Fasih',
  fiverr: 'https://www.fiverr.com/cs_fasih',
  fiverrLabel: 'cs_fasih',
  resume: '/Muhammad_Fasih_Resume.pdf',
};

export const experience = [
  {
    id: 'ned',
    role: 'Research Scholar and AR/VR Developer',
    place: 'Virtual Reality Center, NED University',
    period: 'November 2026 to now',
    text: 'Research and development of virtual and augmented reality systems.',
  },
  {
    id: 'aidl',
    role: 'XR Engineer',
    place: 'Associated Instrument Distributors (AIDL), Karachi',
    period: 'August to October 2026',
    text: 'Built interactive VR and AR simulations with WorldViz Vizard and Python, and the 3D models for them in Blender. AIDL is the authorised distributor of WorldViz in Pakistan.',
  },
  {
    id: 'duet',
    role: 'BS Computer Science',
    place: 'Dawood University of Engineering and Technology',
    period: '2022 to 2026',
    text: 'Final year project: GeoExtract, a system that answers questions about satellite images. It took third place in the poster competition.',
    link: { to: '/work/geoextract', label: 'GeoExtract' },
    photo: 'geoextract-certificate',
  },
];

export const about = [
  'I am a software engineer in Karachi. At NED University’s Virtual Reality Center I research and build VR and AR systems. Outside it I design and build Android apps, and several of them share one idea: what you do on your phone should stay on your phone.',
  'Before that I worked on computer vision, Linux security tools and web applications. I still do, and I take on freelance work.',
];

export const tools = [
  ['VR and 3D', 'Unity, C#, OpenXR, WorldViz Vizard, Blender'],
  ['Android', 'Kotlin, Jetpack Compose, Java, Flutter'],
  ['AI and vision', 'Python, PyTorch, YOLO, Qwen-VL, OpenCV'],
  ['Web', 'TypeScript, React, Next.js, Node.js, PostgreSQL, MongoDB'],
  ['Systems', 'Rust, C, Linux, Docker'],
];

export const facts = [
  ['Languages', 'English and Urdu'],
  ['Chess', 'Around 2200'],
  ['ORCID', '0009-0000-5293-4890', 'https://orcid.org/0009-0000-5293-4890'],
  ['Freelance', 'cs_fasih on Fiverr', 'https://www.fiverr.com/cs_fasih'],
];
