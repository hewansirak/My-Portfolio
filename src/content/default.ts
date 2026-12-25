// The text the site starts with. After the first save in the dashboard, the saved version is used instead.
import readmes from './readmes.json';
import { NO_FACTS, type Content, type Entry, type Facts, type Project } from './schema';

// what every README said when these texts were written, see "follow" in schema.ts
const seen: Record<string, Facts> = readmes;

const project = (
  id: string,
  title: string,
  about: string,
  more: Partial<Project> & { repo: string },
): Project => ({
  id,
  place: 'more',
  hidden: false,
  title,
  about,
  made: '',
  live: '',
  code: `https://github.com/${more.repo}`,
  codeLabel: '',
  figure: 'pentagram',
  picture: '',
  follow: true,
  seen: seen[more.repo.toLowerCase()] ?? NO_FACTS,
  ...more,
});

const entry = (id: string, title: string, org: string, more: Partial<Entry> = {}): Entry => ({
  id,
  hidden: false,
  title,
  org,
  about: '',
  from: '',
  to: '',
  now: false,
  url: '',
  ...more,
});

export const defaultContent: Content = {
  about: {
    name: 'Hewan Sirak',
    lastName: 'Getahun',
    nameAmharic: 'ሔዋን',
    nameChinese: '夏娃',
    bio: 'I am a Software/AI Engineer. My interests are: AI Governance, AI policy research, Responsible AI and System Design. I am also excited about Algorithmic Problems. Let’s build something meaningful!',
    bioLink: 'Let’s build something meaningful!',
    email: 'hewansg@gmail.com',
    links: [
      { id: 'github', label: 'GitHub', url: 'https://github.com/hewansirak' },
      { id: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/hewan-sirak/' },
      { id: 'leetcode', label: 'LeetCode', url: 'https://leetcode.com/u/HewanS/' },
    ],
    contactTitle: 'Say hello.',
    contactNote: 'I answer every email myself. The AI is still on probation.',
  },
  look: { front: 'gold', portrait: '' },
  projects: [
    project(
      'llm-judge',
      'LLM Judge Audit',
      'A small tool that measures how far an LLM-as-a-judge can be trusted.',
      {
        place: 'favourite',
        figure: 'scales',
        made: 'AI evaluation, TypeScript, Next.js',
        repo: 'hewansirak/LLM_Judge',
      },
    ),
    project(
      'codebase-rag',
      'Codebase RAG',
      'Paste a GitHub URL, index it, and chat with the code. Every answer cites the exact file and line range it came from.',
      {
        place: 'favourite',
        figure: 'book',
        made: 'Retrieval, Python, Streamlit',
        repo: 'hewansirak/Codebase-RAG',
      },
    ),
    project('pentagram', 'Pentagram', 'Instagram, but every picture is generated from a text prompt.', {
      place: 'favourite',
      figure: 'pentagram',
      made: 'Generative AI, TypeScript, Next.js',
      repo: 'hewansirak/Pentagram',
    }),
    project(
      'discordish',
      'Discordish',
      'A real-time Discord-style chat app: friends, direct messages, and servers with channels, roles and invite codes.',
      {
        place: 'favourite',
        figure: 'planes',
        made: 'Next.js, Convex, Clerk',
        live: 'https://discordish-clone.vercel.app',
        repo: 'hewansirak/Discordish-Clone',
      },
    ),
    project(
      'brain-tumor',
      'Brain Tumor Classification',
      'Neural networks that sort MRI scans by tumor type and highlight the areas behind each prediction.',
      {
        place: 'favourite',
        figure: 'brain',
        made: 'Python, TensorFlow, Streamlit',
        live: 'https://brain-tumor-classification-proj.streamlit.app',
        repo: 'hewansirak/Brain-Tumor-Classification',
      },
    ),
    project(
      'vision-depth',
      'Do Vision Models Use Their Depth Efficiently?',
      'An empirical study of how 12-block Vision Transformers use their depth.',
      {
        place: 'favourite',
        figure: 'depth',
        made: 'Research, Python, PyTorch',
        codeLabel: 'Read the study',
        repo: 'hewansirak/Do-Vision-Models-Use-Their-Depth-Efficiently',
      },
    ),
    project(
      'secret-santa',
      'Will your Secret Santa need a redraw?',
      'Draws names for a real group and shows the probability behind it.',
      {
        live: 'https://pai-secret-santa-9u13.vercel.app',
        picture: '/images/work/santa.webp',
        repo: 'hewansirak/PAI-Secret-Santa',
      },
    ),
    project('match-finder', 'Match Finder', 'Pairs people by their quiz answers and shared interests.', {
      live: 'https://match-finder-omega.vercel.app/',
      picture: '/images/work/match.webp',
      repo: 'hewansirak/match-finder',
    }),
    project(
      'churn',
      'Customer Churn Prediction',
      'Predicts how likely a bank customer is to leave, and explains why.',
      {
        live: 'https://customer-churn-prediction-proj.streamlit.app',
        picture: '/images/work/churn.webp',
        repo: 'hewansirak/Customer-churn-prediction',
      },
    ),
    project(
      'anomaly',
      'Financial Market Anomaly Detection',
      'A model that spots anomalies in financial market data.',
      {
        live: 'https://financial-market-anomaly-detection.streamlit.app/',
        picture: '/images/work/anomaly.webp',
        repo: 'hewansirak/Financial-market-anomaly-detection',
      },
    ),
    project('pr-reviewer', 'PR Review Agent', 'Reviews pull requests with AI.', {
      picture: '/images/work/pr.webp',
      repo: 'hewansirak/PR-Reviewer',
    }),
    project('tutormate', 'TutorMate', 'Finds, summarizes and downloads academic papers.', {
      live: 'https://tutormate-bot-proj.streamlit.app',
      picture: '/images/work/tutor.webp',
      repo: 'hewansirak/TutorMate-Bot',
    }),
    project(
      'cursor-clone',
      'AI-Powered Coding Companion',
      'An online code editor with an AI chat assistant.',
      {
        code: 'https://github.com/hewansirak/Cursor-Clone/tree/mychanges',
        picture: '/images/work/cursor.webp',
        repo: 'hewansirak/Cursor-Clone',
      },
    ),
    project(
      'dspace-aksp',
      'AKSP on DSpace 10.1',
      'A clean build of the African Union Knowledge Sharing Platform.',
      {
        repo: 'hewansirak/dspace-aksp-upgrade',
      },
    ),
  ],
  jobs: [
    entry('stanford', 'Section Leader, Probability for AI', 'Stanford University', {
      from: '2026-10',
      now: true,
      about: 'Lead a weekly live section of 20 students in several countries.',
    }),
    entry('sunflower', 'Software Engineer', 'Sunflower Care e.V.', {
      from: '2026-02',
      to: '2026-06',
      about:
        'Designed and maintained REST APIs in Ruby on Rails for WeCare, a platform serving Ukrainian refugees.',
    }),
    entry('african-union', 'Software Engineer', 'African Union Commission', {
      from: '2026-01',
      now: true,
      about:
        'Part of the Knowledge Management team, supporting the digitalization and modernization of information systems.',
    }),
    entry('amplitude', 'Full Stack Engineer, AI Agents', 'Amplitude Ventures AS', {
      from: '2025-08',
      to: '2026-03',
      about: 'Built AI agent features as a full stack engineer on a distributed team.',
    }),
    entry('icog', 'AI Engineer', 'iCog Labs', {
      from: '2025-02',
      to: '2025-08',
      about: 'Designed semantic parsing pipelines that turn biomedical literature into knowledge graphs.',
    }),
    entry('headstarter', 'Software Engineering Resident', 'Headstarter', {
      from: '2024-09',
      to: '2025-03',
      about: 'Shipped more than 14 AI and full-stack projects in six months.',
    }),
    entry('ethswitch', 'Software Engineer', 'ETHSWITCH', {
      from: '2024-08',
      to: '2025-02',
      about: 'Built ERP modules for procurement, HR and finance at a leading Ethiopian fintech.',
    }),
    entry('mentor', 'Backend Developer', 'Mentor Knowledge Solutions', {
      from: '2023-04',
      to: '2024-01',
      about: 'Built ERP back ends for an international client, improving system performance by 30%.',
    }),
    entry('bits', 'Teaching Assistant', 'BITS College', {
      from: '2023-03',
      now: true,
      about: 'Ran programming labs for classes of more than 90 students.',
    }),
  ],
  education: [
    entry('bits', 'BSc in Software Engineering', 'BITS College', { from: '2022-03', to: '2027-02' }),
  ],
  courses: [
    entry('lvmh', 'Operations and Supply Chain, Retail and Client Experience', 'LVMH', { from: '2026-12' }),
    entry('icann-diplomacy', 'Internet Diplomacy', 'ICANN', { from: '2026-08' }),
    entry('icann-intro', 'Introduction to ICANN', 'ICANN', { from: '2026-08' }),
    entry(
      'diabetes',
      'Fundamentals of Data-Driven Precision Medicine for Diabetes',
      'Stanford Deep Data Research Center',
      { from: '2026-03' },
    ),
    entry(
      'precision-medicine',
      'Fundamentals of AI/ML in Precision Medicine',
      'Stanford Deep Data Research Center',
      { from: '2025-08' },
    ),
    entry(
      'cloud-computing',
      'Data Science in Precision Medicine and Cloud Computing',
      'Stanford Deep Data Research Center',
      { from: '2025-07' },
    ),
    entry('machine-learning', 'Machine Learning Specialization', 'DeepLearning.AI', {
      from: '2025-06',
      url: 'https://www.coursera.org/account/accomplishments/specialization/IJH25LG7GMMZ',
    }),
    entry(
      'unsupervised-learning',
      'Unsupervised Learning, Recommenders, Reinforcement Learning',
      'DeepLearning.AI',
      {
        from: '2025-06',
        url: 'https://www.coursera.org/account/accomplishments/records/IZ2EUUFUYTEM',
      },
    ),
    entry('founder-academy', 'Founder Academy', 'ALX Africa', {
      from: '2024-07',
      url: 'https://savanna.alxafrica.com/certificates/6Fc3XYTMEz',
    }),
    entry('devtown', 'Backend Web Development with JavaScript, Node.js and Express', 'DevTown', {
      from: '2023-07',
    }),
  ],
  community: [
    entry('turmi', 'Turmi', 'Co-founder and lead', {
      from: '2025-10',
      now: true,
      about: 'A contract farming platform for Ethiopian farmers.',
    }),
    entry('cursor', 'Cursor', 'Ambassador', { from: '2025-07', to: '2026-08' }),
    entry('gdg', 'Google Developers Group, BITS College', 'Co-founder and co-lead', {
      from: '2024-09',
      to: '2025-09',
    }),
    entry('student-council', 'Student Council, BITS College', 'President'),
    entry('juvenile-center', 'Juvenile Rehabilitation Center, Addis Ababa', 'Volunteer teacher', {
      from: '2019-06',
      to: '2022-09',
      about: 'Taught maths and English to children.',
    }),
  ],
  skills: [
    {
      id: 'languages',
      name: 'Languages',
      items: 'Python, TypeScript, JavaScript, Ruby, Java, PHP, C++, Dart, R',
    },
    { id: 'ai', name: 'AI', items: 'PyTorch, TensorFlow, LangChain, Jupyter' },
    { id: 'web', name: 'Web', items: 'React, Next.js, Node.js, Express, Ruby on Rails, GraphQL, REST APIs' },
    { id: 'data', name: 'Data', items: 'PostgreSQL, MongoDB, Redis, RabbitMQ' },
    {
      id: 'cloud',
      name: 'Cloud and workflow',
      items: 'Docker, AWS, GCP, Terraform, Ansible, Jenkins, Git, Figma',
    },
  ],
  sources: { github: 'hewansirak', substack: 'hewansirak.substack.com, hewans.substack.com', ignored: [] },
};
