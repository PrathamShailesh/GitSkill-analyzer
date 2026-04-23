/**
 * Skill extraction module for parsing languages, dependencies, and README content
 */

/**
 * Language mapping for normalization
 */
const LANGUAGE_MAPPING = {
  'js': 'JavaScript',
  'jsx': 'JavaScript',
  'ts': 'TypeScript',
  'tsx': 'TypeScript',
  'py': 'Python',
  'rb': 'Ruby',
  'go': 'Go',
  'rs': 'Rust',
  'kt': 'Kotlin',
  'swift': 'Swift',
  'scala': 'Scala',
  'sh': 'Shell',
  'bash': 'Shell',
  'zsh': 'Shell',
  'fish': 'Shell'
};

/**
 * Technology normalization mapping
 */
const TECH_NORMALIZATION = {
  // JavaScript/Node.js
  'react.js': 'React',
  'reactjs': 'React',
  'react-native': 'React Native',
  'next.js': 'Next.js',
  'nextjs': 'Next.js',
  'vue.js': 'Vue.js',
  'vuejs': 'Vue.js',
  'nuxt.js': 'Nuxt.js',
  'angular.js': 'Angular',
  'angularjs': 'Angular',
  'express': 'Express.js',
  'express.js': 'Express.js',
  'koa': 'Koa.js',
  'nestjs': 'NestJS',
  'svelte': 'Svelte',
  
  // Python
  'django': 'Django',
  'flask': 'Flask',
  'fastapi': 'FastAPI',
  'pandas': 'Pandas',
  'numpy': 'NumPy',
  'tensorflow': 'TensorFlow',
  'pytorch': 'PyTorch',
  'scikit-learn': 'Scikit-learn',
  
  // Java
  'spring': 'Spring Boot',
  'spring boot': 'Spring Boot',
  'springboot': 'Spring Boot',
  'maven': 'Maven',
  'gradle': 'Gradle',
  
  // Databases
  'mongodb': 'MongoDB',
  'postgresql': 'PostgreSQL',
  'postgres': 'PostgreSQL',
  'mysql': 'MySQL',
  'redis': 'Redis',
  'sqlite': 'SQLite',
  'elasticsearch': 'Elasticsearch',
  
  // Cloud/DevOps
  'aws': 'Amazon Web Services',
  'amazon web services': 'Amazon Web Services',
  'gcp': 'Google Cloud Platform',
  'google cloud': 'Google Cloud Platform',
  'azure': 'Microsoft Azure',
  'docker': 'Docker',
  'kubernetes': 'Kubernetes',
  'k8s': 'Kubernetes',
  'terraform': 'Terraform',
  'ansible': 'Ansible',
  'jenkins': 'Jenkins',
  'github actions': 'GitHub Actions',
  'ci/cd': 'CI/CD',
  
  // Frontend
  'html': 'HTML',
  'css': 'CSS',
  'sass': 'Sass',
  'scss': 'Sass',
  'less': 'Less',
  'tailwind': 'Tailwind CSS',
  'bootstrap': 'Bootstrap',
  'bulma': 'Bulma',
  'material-ui': 'Material-UI',
  'mui': 'Material-UI',
  'ant design': 'Ant Design',
  'antd': 'Ant Design',
  
  // Testing
  'jest': 'Jest',
  'mocha': 'Mocha',
  'jasmine': 'Jasmine',
  'cypress': 'Cypress',
  'playwright': 'Playwright',
  'selenium': 'Selenium',
  'junit': 'JUnit',
  'pytest': 'PyTest',
  
  // Tools
  'git': 'Git',
  'npm': 'npm',
  'yarn': 'Yarn',
  'pnpm': 'pnpm',
  'webpack': 'Webpack',
  'vite': 'Vite',
  'babel': 'Babel',
  'eslint': 'ESLint',
  'prettier': 'Prettier'
};

/**
 * Technology inference rules
 */
const INFERENCE_RULES = {
  // Framework -> Language/Runtime
  'Express.js': ['Node.js'],
  'Next.js': ['React', 'Node.js'],
  'Nuxt.js': ['Vue.js', 'Node.js'],
  'NestJS': ['Node.js', 'TypeScript'],
  'SvelteKit': ['Svelte', 'Node.js'],
  'Django': ['Python'],
  'Flask': ['Python'],
  'FastAPI': ['Python'],
  'Spring Boot': ['Java'],
  'Ruby on Rails': ['Ruby'],
  'Laravel': ['PHP'],
  'Symfony': ['PHP'],
  
  // Database -> Category
  'MongoDB': ['NoSQL'],
  'PostgreSQL': ['SQL'],
  'MySQL': ['SQL'],
  'Redis': ['In-memory Database'],
  'Elasticsearch': ['Search Engine'],
  
  // Tool -> Technology
  'Dockerfile': ['Docker'],
  'docker-compose.yml': ['Docker Compose'],
  'docker-compose.yaml': ['Docker Compose'],
  'terraform.tf': ['Terraform'],
  'main.tf': ['Terraform'],
  '.github/workflows': ['GitHub Actions'],
  'serverless.yml': ['Serverless Framework'],
  'vercel.json': ['Vercel']
};

/**
 * Extract skills from repository languages
 * @param {Object} languages - Languages object from GitHub API
 * @returns {Array} Array of normalized language names
 */
function extractLanguages(languages) {
  if (!languages || typeof languages !== 'object') {
    return [];
  }

  return Object.keys(languages)
    .map(lang => {
      // Normalize language name
      const normalized = LANGUAGE_MAPPING[lang.toLowerCase()] || lang;
      return normalized;
    })
    .filter((lang, index, arr) => arr.indexOf(lang) === index); // Remove duplicates
}

/**
 * Extract skills from package.json content
 * @param {string} content - package.json content
 * @returns {Array} Array of extracted technologies
 */
function extractFromPackageJson(content) {
  const skills = [];
  
  try {
    const packageJson = JSON.parse(content);
    
    // Dependencies
    const deps = {
      ...packageJson.dependencies,
      ...packageJson.devDependencies,
      ...packageJson.peerDependencies
    };
    
    Object.keys(deps).forEach(dep => {
      const normalized = normalizeTechnology(dep);
      if (normalized) {
        skills.push(normalized);
      }
    });
    
    // Scripts might contain technology references
    if (packageJson.scripts) {
      Object.values(packageJson.scripts).forEach(script => {
        const scriptTechs = extractFromText(script);
        skills.push(...scriptTechs);
      });
    }
  } catch (error) {
    console.warn('Failed to parse package.json:', error.message);
  }
  
  return [...new Set(skills)]; // Remove duplicates
}

/**
 * Extract skills from requirements.txt content
 * @param {string} content - requirements.txt content
 * @returns {Array} Array of extracted technologies
 */
function extractFromRequirementsTxt(content) {
  const skills = [];
  const lines = content.split('\n');
  
  lines.forEach(line => {
    line = line.trim();
    if (line && !line.startsWith('#')) {
      // Extract package name (before version specifiers)
      const packageName = line.split(/[>=<==!]/)[0].trim();
      const normalized = normalizeTechnology(packageName);
      if (normalized) {
        skills.push(normalized);
      }
    }
  });
  
  return [...new Set(skills)];
}

/**
 * Extract skills from pom.xml content
 * @param {string} content - pom.xml content
 * @returns {Array} Array of extracted technologies
 */
function extractFromPomXml(content) {
  const skills = [];
  
  // Look for common Java dependencies in XML
  const javaPatterns = [
    /spring-boot-starter/gi,
    /spring-framework/gi,
    /junit/gi,
    /mockito/gi,
    /hibernate/gi,
    /jackson/gi,
    /lombok/gi,
    /maven/gi
  ];
  
  javaPatterns.forEach(pattern => {
    const matches = content.match(pattern);
    if (matches) {
      matches.forEach(match => {
        const normalized = normalizeTechnology(match);
        if (normalized) {
          skills.push(normalized);
        }
      });
    }
  });
  
  return [...new Set(skills)];
}

/**
 * Extract skills from Gemfile content
 * @param {string} content - Gemfile content
 * @returns {Array} Array of extracted technologies
 */
function extractFromGemfile(content) {
  const skills = [];
  const lines = content.split('\n');
  
  lines.forEach(line => {
    line = line.trim();
    if (line.startsWith('gem ')) {
      // Extract gem name
      const match = line.match(/gem\s+['"]([^'"]+)['"]/);
      if (match) {
        const gemName = match[1];
        const normalized = normalizeTechnology(gemName);
        if (normalized) {
          skills.push(normalized);
        }
      }
    }
  });
  
  return [...new Set(skills)];
}

/**
 * Extract skills from text using keyword matching
 * @param {string} text - Text to analyze
 * @returns {Array} Array of extracted technologies
 */
function extractFromText(text) {
  if (!text || typeof text !== 'string') {
    return [];
  }
  
  const skills = [];
  const lowerText = text.toLowerCase();
  
  // Check for technology keywords
  Object.keys(TECH_NORMALIZATION).forEach(tech => {
    if (lowerText.includes(tech.toLowerCase())) {
      skills.push(TECH_NORMALIZATION[tech]);
    }
  });
  
  return [...new Set(skills)];
}

/**
 * Normalize technology name
 * @param {string} tech - Technology name to normalize
 * @returns {string|null} Normalized name or null if not recognized
 */
function normalizeTechnology(tech) {
  if (!tech || typeof tech !== 'string') {
    return null;
  }
  
  const lowerTech = tech.toLowerCase();
  
  // Direct mapping
  if (TECH_NORMALIZATION[lowerTech]) {
    return TECH_NORMALIZATION[lowerTech];
  }
  
  // Partial matching
  for (const [key, value] of Object.entries(TECH_NORMALIZATION)) {
    if (lowerTech.includes(key) || key.includes(lowerTech)) {
      return value;
    }
  }
  
  // Return as-is if it's a common technology
  const commonTechs = [
    'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'Ruby',
    'PHP', 'C++', 'C#', 'Swift', 'Kotlin', 'Scala', 'HTML', 'CSS',
    'React', 'Vue.js', 'Angular', 'Svelte', 'Node.js', 'Django',
    'Flask', 'Express.js', 'MongoDB', 'PostgreSQL', 'MySQL', 'Redis',
    'Docker', 'Kubernetes', 'AWS', 'Azure', 'GCP', 'Git'
  ];
  
  if (commonTechs.includes(tech)) {
    return tech;
  }
  
  return null;
}

/**
 * Apply inference rules to add related technologies
 * @param {Array} skills - Current skills array
 * @returns {Array} Skills with inferred technologies
 */
function applyInferenceRules(skills) {
  const inferredSkills = [...skills];
  
  Object.entries(INFERENCE_RULES).forEach(([tech, inferences]) => {
    if (skills.includes(tech)) {
      inferences.forEach(inference => {
        if (!inferredSkills.includes(inference)) {
          inferredSkills.push(inference);
        }
      });
    }
  });
  
  return [...new Set(inferredSkills)];
}

/**
 * Extract skills from dependency files
 * @param {Object} dependencyFiles - Object with file contents
 * @returns {Array} Array of extracted technologies
 */
function extractFromDependencyFiles(dependencyFiles) {
  const skills = [];
  
  Object.entries(dependencyFiles).forEach(([filename, content]) => {
    let fileSkills = [];
    
    switch (filename) {
      case 'package.json':
        fileSkills = extractFromPackageJson(content);
        break;
      case 'requirements.txt':
      case 'Pipfile':
        fileSkills = extractFromRequirementsTxt(content);
        break;
      case 'pom.xml':
        fileSkills = extractFromPomXml(content);
        break;
      case 'Gemfile':
        fileSkills = extractFromGemfile(content);
        break;
      default:
        // For other files, try text extraction
        fileSkills = extractFromText(content);
    }
    
    skills.push(...fileSkills);
  });
  
  return [...new Set(skills)];
}

export {
  extractLanguages,
  extractFromDependencyFiles,
  extractFromText,
  normalizeTechnology,
  applyInferenceRules,
  TECH_NORMALIZATION,
  INFERENCE_RULES
};
