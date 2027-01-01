/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/careersData.js — 5 Core Career Definitions
 *
 * Seed data for the Career collection.
 * Required skills reference names from skillsData.js.
 * Resolved to ObjectIds during seed execution.
 */

const careersData = [
  // ── 1. Front-End Developer ─────────────────────────────────
  {
    title: 'Front-End Developer',
    slug: 'front-end-developer',
    shortDescription: 'Build intuitive, responsive, and visually stunning user interfaces for modern web applications.',
    longDescription:
      'Front-End Developers build the client-facing side of websites and web applications. They translate Figma UI designs into clean, maintainable HTML, CSS, and modern JavaScript code. They focus on responsive mobile-first layouts, cross-browser compatibility, web performance, and engaging micro-interactions to create delight for millions of active users.',
    category: 'development',
    icon: 'bi-window-fullscreen',
    color: '#22D3EE', // Cyan
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc Computer Science', 'MCA', 'Computer Engineering', 'Information Technology'],
    interestTags: ['web development', 'design', 'problem solving', 'app development'],
    requiredSkills: [
      { skillName: 'html', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'css', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'javascript', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'react', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'responsive-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'tailwind-css', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'typescript', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'bootstrap', importance: 'low', requiredProficiency: 'beginner' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'github', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 2. Full-Stack Developer ────────────────────────────────
  {
    title: 'Full-Stack Developer',
    slug: 'full-stack-developer',
    shortDescription: 'Master both client and server architectures to engineer end-to-end digital products.',
    longDescription:
      'Full-Stack Developers possess comprehensive knowledge spanning frontend interfaces, backend application servers, databases, and API integrations. They architect robust data models in MongoDB, design scalable RESTful APIs in Node.js and Express, implement secure JWT authentication, and connect everything with fluid client experiences.',
    category: 'development',
    icon: 'bi-stack',
    color: '#7C3AED', // Purple
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc Computer Science', 'MCA', 'Computer Engineering', 'Information Technology'],
    interestTags: ['web development', 'problem solving', 'app development', 'cloud computing'],
    requiredSkills: [
      { skillName: 'javascript', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'react', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'node.js', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'express.js', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'mongodb', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'rest-apis', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'typescript', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'next.js', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'docker', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'authentication', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'html', importance: 'low', requiredProficiency: 'beginner' },
      { skillName: 'css', importance: 'low', requiredProficiency: 'beginner' },
    ],
  },

  // ── 3. Data Analyst ────────────────────────────────────────
  {
    title: 'Data Analyst',
    slug: 'data-analyst',
    shortDescription: 'Transform raw data into actionable business intelligence, dashboards, and growth insights.',
    longDescription:
      'Data Analysts query and inspect organizational datasets using SQL, conduct exploratory statistical analyses, clean raw logs, and build compelling interactive dashboards in Power BI and Excel. They empower executives and product managers to make evidence-based strategic decisions by uncovering trends, customer behaviors, and anomalies.',
    category: 'data',
    icon: 'bi-bar-chart-line-fill',
    color: '#10B981', // Emerald Green
    educationPreferences: ['BCA', 'B.Tech', 'B.Sc Statistics', 'B.Sc Mathematics', 'B.Com', 'BBA', 'MCA', 'Data Science'],
    interestTags: ['data analysis', 'problem solving', 'business', 'artificial intelligence'],
    requiredSkills: [
      { skillName: 'sql', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'python', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'excel', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'statistics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'power-bi', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'data-visualization', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'data-cleaning', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'generative-ai', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'problem-solving', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 4. UI/UX Designer ──────────────────────────────────────
  {
    title: 'UI/UX Designer',
    slug: 'ui-ux-designer',
    shortDescription: 'Craft empathetic user experiences, wireframes, and polished design systems.',
    longDescription:
      'UI/UX Designers conduct user research, synthesize user journeys, and construct accessible, intuitive digital workflows. Using Figma, they produce high-fidelity component libraries, interactive prototypes, and cohesive visual designs that harmonize usability, aesthetic appeal, and business goals before engineering begins.',
    category: 'design',
    icon: 'bi-palette-fill',
    color: '#EC4899', // Pink
    educationPreferences: ['B.Des', 'BCA', 'B.Tech', 'B.Sc Visual Communication', 'B.A. Multimedia', 'Fine Arts'],
    interestTags: ['design', 'web development', 'app development', 'gaming'],
    requiredSkills: [
      { skillName: 'figma', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'wireframing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'prototyping', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'user-research', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 5. Cybersecurity Analyst ───────────────────────────────
  {
    title: 'Cybersecurity Analyst',
    slug: 'cybersecurity-analyst',
    shortDescription: 'Defend networks, systems, and enterprise applications from vulnerabilities and cyber threats.',
    longDescription:
      'Cybersecurity Analysts monitor network traffic, identify configuration flaws, perform threat modeling, and ensure software systems adhere to defensive security benchmarks such as OWASP. Operating on Linux and command-line toolsets, they investigate security alerts, configure firewalls, and fortify enterprise infrastructure against exploits.',
    category: 'security',
    icon: 'bi-shield-lock-fill',
    color: '#F59E0B', // Amber
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc Computer Science', 'B.Sc IT', 'MCA', 'Cybersecurity'],
    interestTags: ['cybersecurity', 'problem solving', 'cloud computing', 'web development'],
    requiredSkills: [
      { skillName: 'networking', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'linux', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'cybersecurity-fundamentals', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'owasp-basics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ethical-hacking', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'docker', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'aws', importance: 'low', requiredProficiency: 'beginner' },
      { skillName: 'problem-solving', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 6. AI / Machine Learning Engineer ──────────────────────
  {
    title: 'AI / Machine Learning Engineer',
    slug: 'ai-ml-engineer',
    shortDescription: 'Architect, train, and deploy neural networks, foundation models, and LLM-powered autonomous systems.',
    longDescription:
      'AI & Machine Learning Engineers design and train predictive models and multi-layer neural networks using PyTorch and TensorFlow. They build Retrieval-Augmented Generation (RAG) pipelines with LangChain, fine-tune open-source LLMs, engineer vector embeddings, and operationalize high-performance ML inference endpoints for real-world enterprise applications.',
    category: 'ai',
    icon: 'bi-cpu-fill',
    color: '#8B5CF6', // Violet
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Data Science', 'Artificial Intelligence'],
    interestTags: ['artificial intelligence', 'data analysis', 'problem solving', 'coding', 'app development'],
    requiredSkills: [
      { skillName: 'python', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'pytorch', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'tensorflow', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'scikit-learn', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'generative-ai', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'langchain', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'deep-learning', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'pandas', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'git', importance: 'low', requiredProficiency: 'beginner' },
    ],
  },

  // ── 25. Prompt Engineer ────────────────────────────────────
  {
    title: 'Prompt Engineer',
    slug: 'prompt-engineer',
    shortDescription: 'Design deterministic prompts, structured JSON contracts, evaluation harnesses, and injection-resistant LLM workflows.',
    longDescription:
      'Prompt Engineers bridge human intent and foundation model reliability. They master tokenization budgets, few-shot framing, Chain-of-Thought and ReAct reasoning, citation-enforced grounding, OWASP LLM01 injection defense, multilingual English/Hindi prompting, and automated CI evaluation harnesses to ship predictable AI features.',
    category: 'ai',
    icon: 'bi-chat-square-text-fill',
    color: '#6366F1', // Indigo
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Artificial Intelligence', 'Data Science', 'Any Graduate'],
    interestTags: ['artificial intelligence', 'writing', 'problem solving', 'product design', 'coding'],
    requiredSkills: [
      { skillName: 'prompt-engineering', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'generative-ai', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'llm-evaluation', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'structured-outputs', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ai-safety', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'python', importance: 'low', requiredProficiency: 'beginner' },
    ],
  },

  // ── 26. Generative AI Engineer ─────────────────────────────
  {
    title: 'Generative AI Engineer',
    slug: 'genai-engineer',
    shortDescription: 'Build production GenAI apps with Hybrid RAG, vector databases, LangGraph agents, QLoRA fine-tuning, and LLMOps.',
    longDescription:
      'Generative AI Engineers turn foundation models into reliable, observable software systems. They implement Transformer attention fundamentals, dense embeddings, pgvector hybrid search with cross-encoder reranking, stateful multi-step agents, QLoRA adapter fine-tuning, inference quantization, multimodal vision/voice pipelines, and red-teamed guardrails.',
    category: 'ai',
    icon: 'bi-stars',
    color: '#2563EB', // Royal Blue
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Data Science', 'Artificial Intelligence'],
    interestTags: ['artificial intelligence', 'coding', 'problem solving', 'data analysis', 'app development'],
    requiredSkills: [
      { skillName: 'generative-ai', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'python', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'rag', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'vector-databases', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ai-agents', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'fine-tuning', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'llm-ops', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'ai-safety', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 7. DevOps & Cloud Engineer ─────────────────────────────
  {
    title: 'DevOps & Cloud Engineer',
    slug: 'devops-cloud-engineer',
    shortDescription: 'Automate multi-cloud infrastructure, CI/CD pipelines, and high-availability container clusters.',
    longDescription:
      'DevOps Engineers bridge software development and cloud operations. They orchestrate resilient microservice clusters using Kubernetes and Docker, declare reproducible cloud infrastructure using Terraform on AWS, and architect automated GitHub Actions CI/CD pipelines to guarantee zero-downtime deployments at global scale.',
    category: 'cloud',
    icon: 'bi-cloud-check-fill',
    color: '#06B6D4', // Cyan
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'Information Technology', 'Computer Engineering'],
    interestTags: ['cloud computing', 'problem solving', 'cybersecurity', 'web development'],
    requiredSkills: [
      { skillName: 'aws', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'docker', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'kubernetes', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'linux', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'terraform', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ci-cd', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'networking', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'github', importance: 'low', requiredProficiency: 'beginner' },
    ],
  },

  // ── 8. Mobile App Developer ────────────────────────────────
  {
    title: 'Mobile App Developer',
    slug: 'mobile-app-developer',
    shortDescription: 'Build high-performance, fluid native and cross-platform apps for iOS and Android devices.',
    longDescription:
      'Mobile App Developers craft silky smooth, responsive mobile experiences using Flutter, Dart, and React Native. They integrate cloud authentication and real-time NoSQL storage via Firebase, connect backend RESTful APIs, manage mobile state architectures, and publish polished applications to the Google Play Store and Apple App Store.',
    category: 'mobile',
    icon: 'bi-phone-fill',
    color: '#3B82F6', // Blue
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc Computer Science', 'MCA', 'App Development'],
    interestTags: ['app development', 'web development', 'design', 'problem solving'],
    requiredSkills: [
      { skillName: 'flutter', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'dart', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'react-native', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'javascript', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'firebase', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'rest-apis', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'wireframing', importance: 'low', requiredProficiency: 'beginner' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 9. Backend Engineer ────────────────────────────────────
  {
    title: 'Backend Engineer',
    slug: 'backend-engineer',
    shortDescription: 'Design high-throughput distributed microservices, caching layers, and enterprise databases.',
    longDescription:
      'Backend Engineers architect the resilient server engines that power enterprise platforms. They write high-performance microservices in Java Spring Boot and Node.js, manage relational schemas in PostgreSQL and NoSQL in MongoDB, accelerate read-heavy queries with Redis caching, and coordinate event-driven streams using Apache Kafka.',
    category: 'development',
    icon: 'bi-server',
    color: '#6366F1', // Indigo
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Computer Engineering'],
    interestTags: ['web development', 'problem solving', 'cloud computing', 'coding'],
    requiredSkills: [
      { skillName: 'java', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'spring-boot', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'node.js', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'express.js', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'postgresql', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'mongodb', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'redis', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'rest-apis', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'kafka', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'docker', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 10. Data Scientist ─────────────────────────────────────
  {
    title: 'Data Scientist',
    slug: 'data-scientist',
    shortDescription: 'Uncover hidden patterns, build statistical models, and extract high-value insights from big data.',
    longDescription:
      'Data Scientists combine statistical rigor, mathematical algorithms, and programming to extract actionable value from massive complex datasets. They engineer exploratory pipelines in Pandas and NumPy, build predictive classification and regression models in Scikit-Learn, and construct deep neural networks for computer vision and NLP.',
    category: 'data',
    icon: 'bi-graph-up-arrow',
    color: '#10B981', // Emerald
    educationPreferences: ['B.Tech', 'B.Sc Statistics', 'B.Sc Mathematics', 'Data Science', 'MCA', 'BCA', 'Artificial Intelligence'],
    interestTags: ['data analysis', 'artificial intelligence', 'problem solving', 'business'],
    requiredSkills: [
      { skillName: 'python', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'sql', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'statistics', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'scikit-learn', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'pandas', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'data-visualization', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'data-cleaning', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'deep-learning', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'power-bi', importance: 'low', requiredProficiency: 'beginner' },
    ],
  },

  // ── 11. QA Automation Engineer ─────────────────────────────
  {
    title: 'QA Automation Engineer',
    slug: 'qa-automation-engineer',
    shortDescription: 'Guarantee rock-solid software quality through automated end-to-end testing and CI/CD validation.',
    longDescription:
      'QA Automation Engineers architect comprehensive testing frameworks that validate modern web applications across multiple viewports and browsers. They write resilient end-to-end test suites in Cypress, Playwright, and Selenium, conduct rigorous API contract testing in Postman, and integrate automated regression suites into CI/CD pipelines.',
    category: 'testing',
    icon: 'bi-check2-circle',
    color: '#14B8A6', // Teal
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc IT', 'MCA', 'Computer Science'],
    interestTags: ['problem solving', 'web development', 'app development', 'coding'],
    requiredSkills: [
      { skillName: 'cypress', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'playwright', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'selenium', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'postman', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'javascript', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'python', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'ci-cd', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 12. Game Developer ─────────────────────────────────────
  {
    title: 'Game Developer',
    slug: 'game-developer',
    shortDescription: 'Program immersive 2D/3D gameplay mechanics, physics simulations, and interactive virtual worlds.',
    longDescription:
      'Game Developers bring virtual worlds to life by engineering gameplay mechanics, particle effects, player physics, and audio engines. Using Unity (C#) and Unreal Engine 5 (C++), they build high-fidelity interactive experiences, optimize frame rate budgets, manage asset pipelines, and publish cross-platform desktop and mobile games.',
    category: 'gaming',
    icon: 'bi-controller',
    color: '#F43F5E', // Rose
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'B.Sc Gaming & Animation', 'MCA', 'Computer Science'],
    interestTags: ['gaming', 'design', 'app development', 'problem solving'],
    requiredSkills: [
      { skillName: 'unity', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'csharp', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'unreal-engine', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'cpp', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 13. Blockchain & Web3 Developer ────────────────────────
  {
    title: 'Blockchain & Web3 Developer',
    slug: 'blockchain-web3-developer',
    shortDescription: 'Build decentralized applications, trustless smart contracts, and cryptographic protocols.',
    longDescription:
      'Blockchain Developers build on the Ethereum Virtual Machine (EVM) and decentralized networks. They write secure, gas-optimized smart contracts in Solidity, connect decentralized web frontends using Web3.js and Ethers.js, implement ERC token standards, and audit smart contract security vulnerabilities to prevent financial exploits.',
    category: 'web3',
    icon: 'bi-link-45deg',
    color: '#F59E0B', // Amber
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Cybersecurity'],
    interestTags: ['web development', 'cybersecurity', 'problem solving', 'cloud computing'],
    requiredSkills: [
      { skillName: 'solidity', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'smart-contracts', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'web3js', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'javascript', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'node.js', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'cybersecurity-fundamentals', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'rest-apis', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'git', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 14. Cloud Security & DevSecOps Engineer ─────────────────
  {
    title: 'Cloud Security & DevSecOps Engineer',
    slug: 'cloud-security-engineer',
    shortDescription: 'Integrate security automation into cloud pipelines, enforce zero-trust, and harden infrastructure.',
    longDescription:
      'Cloud Security & DevSecOps Engineers bake security into every stage of the software delivery lifecycle. They enforce Zero Trust IAM policies on AWS, scan container images in Docker and Kubernetes for zero-day vulnerabilities, implement OWASP defense-in-depth, and conduct automated penetration testing inside CI/CD pipelines.',
    category: 'security',
    icon: 'bi-shield-check',
    color: '#EF4444', // Red
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'Cybersecurity', 'Information Technology'],
    interestTags: ['cybersecurity', 'cloud computing', 'problem solving', 'web development'],
    requiredSkills: [
      { skillName: 'cybersecurity-fundamentals', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'linux', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'networking', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'aws', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'docker', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'owasp-basics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ethical-hacking', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'ci-cd', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 15. Technical Product Manager ──────────────────────────
  {
    title: 'Technical Product Manager',
    slug: 'technical-product-manager',
    domain: 'engineering',
    shortDescription: 'Bridge business strategy, user experience, and technical architecture to deliver high-impact software.',
    longDescription:
      'Technical Product Managers define product strategy, craft detailed Product Requirement Documents (PRDs), and prioritize roadmaps using Agile/Scrum sprint frameworks. They translate complex user research into actionable JIRA user stories, partner with engineering leads on architectural feasibility, and analyze product KPIs to maximize user value.',
    category: 'product',
    icon: 'bi-kanban-fill',
    color: '#EAB308', // Yellow Gold
    educationPreferences: ['B.Tech', 'BCA', 'BBA', 'MBA', 'MCA', 'Product Management', 'Computer Science'],
    interestTags: ['business', 'design', 'problem solving', 'artificial intelligence'],
    requiredSkills: [
      { skillName: 'product-management', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'agile-scrum', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'user-stories', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'user-research', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'statistics', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'wireframing', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ============================================================
  // SECTION 2: 💼 BUSINESS, FINANCE & CORPORATE OPERATIONS
  // ============================================================
  {
    title: 'Financial Analyst & Modeler',
    slug: 'financial-analyst',
    domain: 'business',
    shortDescription: 'Evaluate corporate valuation, forecast three-statement models, and guide investment decisions with financial data.',
    longDescription:
      'Financial Analysts construct robust financial models, analyze balance sheets and cash flows, evaluate investment prospects with DCF methodologies, and synthesize executive reporting in Excel and Power BI.',
    category: 'finance',
    icon: 'bi-cash-coin',
    color: '#F59E0B', // Gold
    educationPreferences: ['B.Com', 'BBA', 'MBA', 'Economics', 'Finance', 'B.Sc Mathematics', 'Commerce'],
    interestTags: ['financial modeling', 'finance', 'business', 'data analysis', 'valuation', 'excel'],
    requiredSkills: [
      { skillName: 'financial-modeling', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'dcf-valuation', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'accounting', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'excel', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'power-bi', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'intermediate' },
    ],
  },
  {
    title: 'Business Operations Manager',
    slug: 'business-operations-manager',
    domain: 'business',
    shortDescription: 'Optimize cross-department workflows, manage revenue operations, and drive operational KPI growth.',
    longDescription:
      'Business Operations Managers streamline internal processes, track company-wide performance metrics, facilitate cross-functional execution between product, sales, and finance teams, and build automated reporting systems.',
    category: 'business',
    icon: 'bi-briefcase-fill',
    color: '#D97706',
    educationPreferences: ['BBA', 'MBA', 'B.Com', 'Economics', 'Management', 'B.Tech'],
    interestTags: ['operations', 'business', 'strategy', 'problem solving', 'management'],
    requiredSkills: [
      { skillName: 'business-operations', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'agile-scrum', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'excel', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'teamwork', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },
  {
    title: 'Management Consultant',
    slug: 'management-consultant',
    domain: 'business',
    shortDescription: 'Solve high-stakes strategic roadblocks, formulate market entry plans, and advise executive leadership.',
    longDescription:
      'Management Consultants deconstruct complex corporate challenges into structured hypotheses. They conduct comprehensive market research, build quantitative decision models, and formulate strategic decks to transform enterprise performance.',
    category: 'business',
    icon: 'bi-pie-chart-fill',
    color: '#B45309',
    educationPreferences: ['MBA', 'BBA', 'B.Com', 'Economics', 'B.Tech', 'Management'],
    interestTags: ['consulting', 'business strategy', 'market research', 'problem solving', 'finance'],
    requiredSkills: [
      { skillName: 'management-consulting', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'market-research', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'financial-modeling', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'excel', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ============================================================
  // SECTION 3: 📈 DIGITAL MARKETING & GROWTH
  // ============================================================
  {
    title: 'Performance Marketer & Media Buyer',
    slug: 'performance-marketer',
    domain: 'marketing',
    shortDescription: 'Scale customer acquisition through data-driven paid advertising across Meta, Google Ads, and TikTok.',
    longDescription:
      'Performance Marketers design, execute, and analyze paid media campaigns across Meta Ads Manager and Google Ads. They optimize conversion funnels, run multi-variant creative tests, and lower customer acquisition cost (CAC) while scaling return on ad spend (ROAS).',
    category: 'marketing',
    icon: 'bi-bullseye',
    color: '#10B981', // Emerald
    educationPreferences: ['BBA', 'B.Com', 'B.A. Mass Comm', 'Marketing', 'Digital Marketing'],
    interestTags: ['digital marketing', 'advertising', 'growth', 'data analysis'],
    requiredSkills: [
      { skillName: 'meta-ads', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'google-ads', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'google-analytics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'excel', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },
  {
    title: 'SEO & Organic Growth Strategist',
    slug: 'seo-growth-strategist',
    domain: 'marketing',
    shortDescription: 'Drive compounding organic search traffic through technical indexing, search intent, and content hubs.',
    longDescription:
      'SEO Strategists audit technical crawlability, design content architecture tailored to high-intent keywords, conduct competitive backlink research, and optimize search performance using Google Search Console and analytics.',
    category: 'marketing',
    icon: 'bi-search',
    color: '#059669',
    educationPreferences: ['BBA', 'B.Com', 'B.A.', 'Marketing', 'BCA', 'Information Technology'],
    interestTags: ['seo', 'digital marketing', 'content', 'growth', 'analytics', 'aeo', 'ai search', 'baidu seo'],
    requiredSkills: [
      { skillName: 'seo', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'technical-seo', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'aeo', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'baidu-seo', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'content-marketing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'google-analytics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'html', importance: 'low', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },
  {
    title: 'Social Media & Content Growth Manager',
    slug: 'social-media-growth-manager',
    domain: 'marketing',
    shortDescription: 'Build engaged brand communities and master short-form viral storytelling across social algorithms.',
    longDescription:
      'Social Media Managers develop editorial calendars, craft thumb-stopping short-form hooks, engage online communities, analyze reach and engagement analytics, and convert brand attention into loyal customer advocates.',
    category: 'marketing',
    icon: 'bi-megaphone-fill',
    color: '#047857',
    educationPreferences: ['B.A. Mass Comm', 'BBA', 'B.Com', 'Marketing', 'Media & Journalism', 'English'],
    interestTags: ['social media', 'content creation', 'viral growth', 'branding', 'storytelling'],
    requiredSkills: [
      { skillName: 'social-media-growth', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'content-marketing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'copywriting', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'advanced' },
    ],
  },

  // ============================================================
  // SECTION 4: 🎨 DESIGN & CREATIVE MEDIA
  // ============================================================
  {
    title: 'Brand & Visual Identity Designer',
    slug: 'brand-identity-designer',
    domain: 'creative',
    shortDescription: 'Design cohesive corporate identities, typography systems, vector logos, and brand guidelines.',
    longDescription:
      'Brand Designers craft visual identities that define company personalities. Using Adobe Illustrator and Figma, they create vector logo marks, color systems, typography pairings, collateral mockups, and comprehensive brand books.',
    category: 'design',
    icon: 'bi-vector-pen',
    color: '#8B5CF6', // Purple
    educationPreferences: ['B.Des', 'B.A. Fine Arts', 'Visual Communication', 'Multimedia', 'Design'],
    interestTags: ['branding', 'design', 'visual design', 'creative media', 'illustration'],
    requiredSkills: [
      { skillName: 'brand-identity', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'adobe-illustrator', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'figma', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'typography', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'high', requiredProficiency: 'advanced' },
    ],
  },
  {
    title: 'Motion Graphics & 3D Designer',
    slug: 'motion-3d-designer',
    domain: 'creative',
    shortDescription: 'Bring visual assets to life with kinetic typography, 3D modeling, and dynamic motion animations.',
    longDescription:
      'Motion & 3D Designers produce engaging visual sequences for marketing videos, product launches, and interactive digital interfaces using Adobe After Effects and Blender. They master keyframing, lighting, and spatial composition.',
    category: 'design',
    icon: 'bi-film',
    color: '#7C3AED',
    educationPreferences: ['B.Des', 'B.Sc Animation', 'Multimedia', 'Visual Arts', 'Fine Arts'],
    interestTags: ['motion graphics', '3d modeling', 'design', 'video production', 'animation'],
    requiredSkills: [
      { skillName: 'motion-graphics', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'blender', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'prototyping', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },
  {
    title: 'B2B Technical & Creative Copywriter',
    slug: 'copywriter-content-strategist',
    domain: 'creative',
    shortDescription: 'Craft persuasive, high-converting copy for landing pages, product messaging, and technical case studies.',
    longDescription:
      'Copywriters translate intricate product capabilities into clear, persuasive, customer-centric narratives. They write high-converting landing page headlines, pitch decks, case studies, and email sequences that drive engagement and revenue.',
    category: 'design',
    icon: 'bi-pen-fill',
    color: '#6D28D9',
    educationPreferences: ['B.A. English', 'B.A. Mass Comm', 'Journalism', 'BBA', 'Marketing'],
    interestTags: ['copywriting', 'storytelling', 'creative writing', 'branding', 'marketing'],
    requiredSkills: [
      { skillName: 'copywriting', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'content-marketing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'market-research', importance: 'medium', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'advanced' },
      { skillName: 'problem-solving', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 27. System Design Architect ────────────────────────────
  {
    title: 'System Design Architect',
    slug: 'system-design-architect',
    shortDescription: 'Learn system design from absolute zero to scalable distributed architectures, databases, caching, and real-world case studies.',
    longDescription:
      'Designed like an IIT first-principles engineering course for complete beginners starting with zero prior knowledge. Progresses step-by-step from how computers, DNS, and HTTP work, through capacity estimation, APIs, SQL/NoSQL indexing, load balancers, Redis caching, sharding, queues, rate limiting, and CAP theorem, culminating in production case studies (URL shortener, chat, notifications, booking/wallet ledger) and an oral viva defense.',
    category: 'development',
    icon: 'bi-diagram-3-fill',
    color: '#2563EB',
    educationPreferences: ['BCA', 'B.Tech', 'B.E.', 'B.Sc Computer Science', 'MCA', 'Computer Engineering', 'Information Technology'],
    interestTags: ['system design', 'backend', 'distributed systems', 'architecture', 'problem solving'],
    requiredSkills: [
      { skillName: 'system-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'networking', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'rest-apis', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'databases', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'caching', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'message-queues', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'observability', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 28. Video Editing & Post-Production ────────────────────
  {
    title: 'Video Editing & Post-Production',
    slug: 'video-editor',
    shortDescription: 'Master storytelling, pacing, audio mixing, color grading, and motion titles for YouTube, reels, and commercial cuts.',
    longDescription:
      'Learn end-to-end video post-production from zero knowledge across Premiere Pro and After Effects workflows—covering rough cuts, B-roll rhythm, dialogue cleanup, color scopes, kinetic captions, multi-cam sync, and client-ready delivery.',
    category: 'design',
    icon: 'bi-film',
    color: '#7C3AED',
    educationPreferences: ['B.Des', 'B.Sc Animation', 'Mass Comm', 'Multimedia', 'Any Degree'],
    interestTags: ['video editing', 'reels', 'youtube', 'post production', 'storytelling'],
    requiredSkills: [
      { skillName: 'video-editing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'motion-graphics', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 29. AI Video Generation & Production ───────────────────
  {
    title: 'AI Video Generation & Production',
    slug: 'ai-video-generator',
    shortDescription: 'Produce script-to-video explainers, consistent keyframes, AI voiceovers, and ethically disclosed brand films.',
    longDescription:
      'Build a structured AI video production pipeline from zero—storyboarding, cinematography prompting, character consistency, bilingual voiceovers, post-production color matching, synthetic media disclosure, and client delivery.',
    category: 'design',
    icon: 'bi-camera-reels-fill',
    color: '#2563EB',
    educationPreferences: ['Any Degree', 'Mass Comm', 'Multimedia', 'B.Des', 'Marketing'],
    interestTags: ['ai video', 'generative ai', 'content creation', 'storytelling'],
    requiredSkills: [
      { skillName: 'ai-video-generation', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'prompt-engineering', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'video-editing', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 30. Canva Design & Visual Content ──────────────────────
  {
    title: 'Canva Design & Visual Content',
    slug: 'canva-designer',
    shortDescription: 'Create clean social carousels, pitch decks, brand kits, infographics, and editable client templates in Canva.',
    longDescription:
      'Start from zero design knowledge and master visual hierarchy, accessible typography, brand kits, social content systems, presentation design, Bulk Create automation, and client-ready template handoffs in Canva.',
    category: 'design',
    icon: 'bi-palette-fill',
    color: '#0EA5E9',
    educationPreferences: ['Any Degree', 'BBA', 'Marketing', 'Mass Comm', 'B.Des'],
    interestTags: ['canva', 'social media design', 'presentations', 'branding'],
    requiredSkills: [
      { skillName: 'canva', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 31. Graphic Design & Creative Suite ────────────────────
  {
    title: 'Graphic Design & Creative Suite',
    slug: 'graphic-designer',
    shortDescription: 'Build print and digital design mastery across Photoshop, Illustrator, InDesign, Affinity alternatives, and AI workflows.',
    longDescription:
      'Comprehensive graphic design curriculum covering grids, typography, non-destructive Photoshop compositing, Illustrator vector craft, InDesign editorial print layouts, Affinity cross-tool fluency, and Graphic Design with AI.',
    category: 'design',
    icon: 'bi-vector-pen',
    color: '#DB2777',
    educationPreferences: ['B.Des', 'BFA', 'Visual Arts', 'Multimedia', 'Any Degree'],
    interestTags: ['graphic design', 'photoshop', 'illustrator', 'indesign', 'affinity', 'ai design'],
    requiredSkills: [
      { skillName: 'graphic-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'visual-design', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 32. UX Research & Product Discovery ────────────────────
  {
    title: 'UX Research & Product Discovery',
    slug: 'ux-researcher',
    shortDescription: 'Conduct unbiased user interviews, usability tests, surveys, and synthesis to guide high-impact product decisions.',
    longDescription:
      'Master evidence-based UX research from zero: research planning, ethical participant consent, discovery interviews, affinity mapping, journey mapping, moderated usability testing, heuristic audits, and executive readouts.',
    category: 'design',
    icon: 'bi-people-fill',
    color: '#0D9488',
    educationPreferences: ['B.Des', 'B.A. Psychology', 'HCI', 'B.Tech', 'MBA', 'Any Degree'],
    interestTags: ['ux research', 'usability testing', 'product discovery', 'design'],
    requiredSkills: [
      { skillName: 'ux-research', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'ui-ux-design', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 33. Python Programming & Automation ────────────────────
  {
    title: 'Python Programming & Automation',
    slug: 'python-developer',
    shortDescription: 'Learn Python from zero knowledge to file/CSV automation, REST APIs, SQLite, pytest, and FastAPI backends.',
    longDescription:
      'Zero-to-production Python curriculum starting from variables and loops, progressing through functions, file/CSV automation, OOP, virtual environments, APIs, SQLite, unit testing with pytest, and FastAPI mini-backends.',
    category: 'development',
    icon: 'bi-code-square',
    color: '#059669',
    educationPreferences: ['Any Degree', 'BCA', 'B.Tech', 'B.Sc', 'MCA', 'B.Com'],
    interestTags: ['python', 'automation', 'coding', 'backend', 'beginner'],
    requiredSkills: [
      { skillName: 'python', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'rest-apis', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 34. DSA & Competitive Programming ──────────────────────
  {
    title: 'DSA & Competitive Programming',
    slug: 'dsa-competitive-programming',
    shortDescription: 'Master data structures, algorithms, and competitive programming patterns across Python, Java, or C++.',
    longDescription:
      'Build rock-solid problem-solving foundations from Big-O to arrays, binary search, trees, graphs, Dijkstra, dynamic programming, and tries—preparing students for product-company interviews and timed coding contests.',
    category: 'development',
    icon: 'bi-braces',
    color: '#2563EB',
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science', 'Any Degree'],
    interestTags: ['dsa', 'competitive programming', 'algorithms', 'python', 'java', 'cpp'],
    requiredSkills: [
      { skillName: 'data-structures', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'algorithms', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'high', requiredProficiency: 'advanced' },
    ],
  },

  // ── 35. Linux & Systems Administration ─────────────────────
  {
    title: 'Linux & Systems Administration',
    slug: 'linux-sysadmin',
    shortDescription: 'Operate, automate, secure, and troubleshoot Linux servers with CLI, Bash scripting, systemd, Nginx, and firewalls.',
    longDescription:
      'Learn Linux administration from zero terminal experience—filesystem layout, permissions, SSH keys, systemd services, Bash scripting, networking diagnostics, Nginx reverse proxies, CIS hardening, Docker basics, and runbooks.',
    category: 'development',
    icon: 'bi-terminal-fill',
    color: '#334155',
    educationPreferences: ['B.Tech', 'BCA', 'B.Sc IT', 'MCA', 'Any Degree'],
    interestTags: ['linux', 'bash', 'sysadmin', 'devops', 'networking'],
    requiredSkills: [
      { skillName: 'linux', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'bash', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'networking', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 36. DBMS & SQL Engineering ─────────────────────────────
  {
    title: 'DBMS & SQL Engineering',
    slug: 'dbms-sql-engineer',
    shortDescription: 'Design normalized relational schemas, write analytical SQL, tune indexes, and master ACID transactions.',
    longDescription:
      'Complete DBMS and SQL engineering curriculum covering ER modeling, 1NF–3NF normalization, joins, CTEs, window functions, B-Tree/GIN indexing, EXPLAIN ANALYZE tuning, MVCC transactions, SQL injection defense, and partitioning.',
    category: 'data',
    icon: 'bi-database-fill',
    color: '#0D9488',
    educationPreferences: ['BCA', 'B.Tech', 'B.Sc CS', 'MCA', 'B.Com', 'Any Degree'],
    interestTags: ['dbms', 'sql', 'postgresql', 'databases', 'data engineering'],
    requiredSkills: [
      { skillName: 'sql', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'databases', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'medium', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 37. Ethical Hacking & Penetration Testing ──────────────
  {
    title: 'Ethical Hacking & Penetration Testing',
    slug: 'ethical-hacker',
    shortDescription: 'Learn authorized web and API security testing, OWASP Top 10 remediation, threat modeling, and clean reporting.',
    longDescription:
      'Strict authorized-lab-only ethical hacking curriculum teaching legal scoping, HTTP/TLS security, OWASP Top 10 vulnerabilities and fixes, IDOR/auth audits, API security, SAST/DAST triage, and redacted vulnerability reporting.',
    category: 'security',
    icon: 'bi-shield-lock-fill',
    color: '#DC2626',
    educationPreferences: ['B.Tech', 'BCA', 'MCA', 'B.Sc CS', 'Cybersecurity'],
    interestTags: ['ethical hacking', 'pentesting', 'owasp', 'cybersecurity', 'appsec'],
    requiredSkills: [
      { skillName: 'penetration-testing', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'cybersecurity', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'networking', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 38. Java & Spring Boot Engineering ─────────────────────
  {
    title: 'Java & Spring Boot Engineering',
    slug: 'java-developer',
    shortDescription: 'Build production REST APIs and backend services with core Java, OOP, Streams, JUnit 5, Spring Boot, and JPA.',
    longDescription:
      'Zero-to-production Java backend track progressing from JDK fundamentals and OOP to Collections, Streams, JUnit 5, Maven, Spring Boot REST controllers, PostgreSQL with JPA/Flyway, Spring Security JWT RBAC, caching, and Docker.',
    category: 'development',
    icon: 'bi-cup-hot-fill',
    color: '#EA580C',
    educationPreferences: ['B.Tech', 'B.E.', 'BCA', 'MCA', 'B.Sc Computer Science'],
    interestTags: ['java', 'spring boot', 'backend', 'enterprise', 'oop'],
    requiredSkills: [
      { skillName: 'java', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'rest-apis', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'sql', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 39. WordPress & CMS Web Development ────────────────────
  {
    title: 'WordPress & CMS Web Development',
    slug: 'wordpress-developer',
    shortDescription: 'Launch fast, SEO-ready, secure business websites and WooCommerce stores with WordPress block themes.',
    longDescription:
      'Practical WordPress track covering domains/hosting, Gutenberg blocks, theme.json design systems, safe plugin vetting, WooCommerce, on-page SEO, Core Web Vitals, hardening/backups, staging migrations, and client handoff.',
    category: 'development',
    icon: 'bi-globe2',
    color: '#0284C7',
    educationPreferences: ['Any Degree', 'BCA', 'BBA', 'B.Com', 'Design'],
    interestTags: ['wordpress', 'cms', 'freelancing', 'woocommerce', 'web design'],
    requiredSkills: [
      { skillName: 'wordpress', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'html', importance: 'medium', requiredProficiency: 'beginner' },
      { skillName: 'css', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 40. HR Management & Talent Operations ──────────────────
  {
    title: 'HR Management & Talent Operations',
    slug: 'hr-manager',
    shortDescription: 'Manage recruiting pipelines, onboarding, compensation, performance reviews, policies, and people analytics.',
    longDescription:
      'Complete modern HR curriculum covering job descriptions, structured scorecards, 30-60-90 onboarding, Indian policy/DPDP privacy basics, CTC breakdowns, OKRs, L&D matrices, engagement surveys, and recruiting funnel analytics.',
    category: 'business',
    icon: 'bi-person-badge-fill',
    color: '#4F46E5',
    educationPreferences: ['BBA', 'MBA HR', 'B.Com', 'B.A.', 'Any Degree'],
    interestTags: ['hr', 'recruiting', 'people operations', 'management', 'talent'],
    requiredSkills: [
      { skillName: 'human-resources', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'communication', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'problem-solving', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 41. Stock Market & Technical Analysis ──────────────────
  {
    title: 'Stock Market & Technical Analysis',
    slug: 'stock-market-analyst',
    shortDescription: 'Learn equity fundamentals, financial statements, technical chart reading, and risk management (educational only).',
    longDescription:
      'Strictly educational market-literacy track teaching stock market mechanics, income/balance/cash-flow reading, peer valuation multiples, candlestick structure, risk-reward sizing, portfolio diversification, and research memo writing.',
    category: 'business',
    icon: 'bi-graph-up-arrow',
    color: '#059669',
    educationPreferences: ['B.Com', 'BBA', 'MBA Finance', 'Economics', 'Any Degree'],
    interestTags: ['stock market', 'technical analysis', 'finance', 'investing', 'valuation'],
    requiredSkills: [
      { skillName: 'financial-modeling', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'data-analysis', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'communication', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 42. Data Engineering & Pipelines ───────────────────────
  {
    title: 'Data Engineering & Pipelines',
    slug: 'data-engineer',
    shortDescription: 'Build reliable ETL/ELT pipelines, star schemas, dbt models, Airflow DAGs, PySpark jobs, and quality checks.',
    longDescription:
      'Production data engineering track progressing from OLTP vs OLAP and Parquet storage to incremental ingestion, star-schema modeling, dbt transformations, Airflow orchestration, PySpark, Kafka streaming, PII masking, and cost tuning.',
    category: 'data',
    icon: 'bi-diagram-2-fill',
    color: '#0EA5E9',
    educationPreferences: ['B.Tech', 'BCA', 'MCA', 'B.Sc CS', 'Data Science'],
    interestTags: ['data engineering', 'etl', 'sql', 'airflow', 'dbt', 'spark'],
    requiredSkills: [
      { skillName: 'data-engineering', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'sql', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'python', importance: 'high', requiredProficiency: 'intermediate' },
    ],
  },

  // ── 43. AI Automation & Workflows (n8n) ────────────────────
  {
    title: 'AI Automation & Workflows (n8n)',
    slug: 'ai-automation-n8n',
    shortDescription: 'Design reliable no-code/low-code workflows connecting APIs, webhooks, CRMs, and LLM agents with n8n.',
    longDescription:
      'Hands-on automation track teaching n8n triggers, REST/webhook integrations, routing, LLM classification with structured JSON, RAG assistants, error-handling alerts, modular sub-workflows, token budgets, and DPDP privacy hygiene.',
    category: 'ai',
    icon: 'bi-lightning-charge-fill',
    color: '#EA580C',
    educationPreferences: ['Any Degree', 'BBA', 'BCA', 'B.Tech', 'Marketing', 'Operations'],
    interestTags: ['n8n', 'ai automation', 'no-code', 'workflows', 'ai tools'],
    requiredSkills: [
      { skillName: 'workflow-automation', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'prompt-engineering', importance: 'high', requiredProficiency: 'beginner' },
      { skillName: 'rest-apis', importance: 'medium', requiredProficiency: 'beginner' },
    ],
  },

  // ── 44. Advanced Excel, Power BI & Tableau ─────────────────
  {
    title: 'Advanced Excel, Power BI & Tableau',
    slug: 'excel-powerbi-specialist',
    shortDescription: 'Master Excel formulas, Power Query, star-schema modeling, DAX, interactive Power BI reports, and Tableau dashboards.',
    longDescription:
      'Business Intelligence track taking learners from zero to executive-ready reporting across Advanced Excel (with AI verification), PivotTables, Power Query ETL, Power BI DAX measures, Tableau LODs, performance tuning, and data storytelling.',
    category: 'data',
    icon: 'bi-bar-chart-steps',
    color: '#D97706',
    educationPreferences: ['B.Com', 'BBA', 'MBA', 'BCA', 'B.Tech', 'Any Degree'],
    interestTags: ['excel', 'power bi', 'tableau', 'business analytics', 'dashboards'],
    requiredSkills: [
      { skillName: 'power-bi', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'excel', importance: 'high', requiredProficiency: 'intermediate' },
      { skillName: 'data-analysis', importance: 'high', requiredProficiency: 'intermediate' },
    ],
  },
];

module.exports = careersData;
