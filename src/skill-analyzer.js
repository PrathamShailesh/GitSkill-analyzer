import { extractLanguages, extractFromDependencyFiles, extractFromText, applyInferenceRules } from './skill-extractor.js';

/**
 * Skill analyzer for processing repository data and scoring skills
 */
class SkillAnalyzer {
  constructor() {
    this.skillFrequency = new Map();
    this.repositorySkills = new Map();
    this.allSkills = new Set();
  }

  /**
   * Analyze a single repository and extract skills
   * @param {Object} repository - Repository object from GitHub API
   * @param {Object} repositoryData - Additional repository data (languages, dependencies, readme)
   * @returns {Array} Array of skills found in this repository
   */
  analyzeRepository(repository, repositoryData) {
    const skills = new Set();
    
    // Extract skills from languages
    const languageSkills = extractLanguages(repositoryData.languages);
    languageSkills.forEach(skill => skills.add(skill));
    
    // Extract skills from dependency files
    const dependencySkills = extractFromDependencyFiles(repositoryData.dependencyFiles);
    dependencySkills.forEach(skill => skills.add(skill));
    
    // Extract skills from README content
    if (repositoryData.readme) {
      const readmeSkills = extractFromText(repositoryData.readme);
      readmeSkills.forEach(skill => skills.add(skill));
    }
    
    // Extract skills from repository description and topics
    if (repository.description) {
      const descSkills = extractFromText(repository.description);
      descSkills.forEach(skill => skills.add(skill));
    }
    
    if (repository.topics && repository.topics.length > 0) {
      const topicSkills = extractFromText(repository.topics.join(' '));
      topicSkills.forEach(skill => skills.add(skill));
    }
    
    // Apply inference rules
    const inferredSkills = applyInferenceRules(Array.from(skills));
    inferredSkills.forEach(skill => skills.add(skill));
    
    const skillArray = Array.from(skills);
    
    // Store repository skills for frequency counting
    this.repositorySkills.set(repository.id, skillArray);
    
    // Update frequency counts
    skillArray.forEach(skill => {
      const currentCount = this.skillFrequency.get(skill) || 0;
      this.skillFrequency.set(skill, currentCount + 1);
      this.allSkills.add(skill);
    });
    
    return skillArray;
  }

  /**
   * Get skill frequency analysis
   * @returns {Object} Skill frequency data
   */
  getSkillFrequency() {
    const frequency = {};
    
    // Convert Map to object and sort by frequency
    const sortedSkills = Array.from(this.skillFrequency.entries())
      .sort((a, b) => b[1] - a[1]);
    
    sortedSkills.forEach(([skill, count]) => {
      frequency[skill] = {
        count,
        percentage: Math.round((count / this.repositorySkills.size) * 100)
      };
    });
    
    return frequency;
  }

  /**
   * Get top skills by frequency
   * @param {number} limit - Maximum number of skills to return
   * @returns {Array} Array of top skills with metadata
   */
  getTopSkills(limit = 20) {
    const frequency = this.getSkillFrequency();
    
    return Object.entries(frequency)
      .slice(0, limit)
      .map(([skill, data]) => ({
        skill,
        frequency: data.count,
        percentage: data.percentage,
        confidence: this.calculateConfidence(data.percentage)
      }));
  }

  /**
   * Calculate confidence level based on percentage
   * @param {number} percentage - Percentage of repositories using this skill
   * @returns {string} Confidence level (high, medium, low)
   */
  calculateConfidence(percentage) {
    if (percentage >= 50) return 'high';
    if (percentage >= 25) return 'medium';
    return 'low';
  }

  /**
   * Categorize skills into logical groups
   * @returns {Object} Categorized skills
   */
  categorizeSkills() {
    const categories = {
      languages: [],
      frameworks: [],
      databases: [],
      tools: [],
      cloud: [],
      testing: [],
      frontend: [],
      backend: []
    };

    // Skill category mappings
    const categoryMappings = {
      languages: [
        'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'Ruby',
        'PHP', 'C++', 'C#', 'Swift', 'Kotlin', 'Scala', 'HTML', 'CSS',
        'Shell', 'SQL', 'NoSQL'
      ],
      frameworks: [
        'React', 'Vue.js', 'Angular', 'Svelte', 'Next.js', 'Nuxt.js',
        'Express.js', 'NestJS', 'Koa.js', 'Django', 'Flask', 'FastAPI',
        'Spring Boot', 'Ruby on Rails', 'Laravel', 'Symfony'
      ],
      databases: [
        'MongoDB', 'PostgreSQL', 'MySQL', 'Redis', 'SQLite', 'Elasticsearch',
        'In-memory Database', 'Search Engine'
      ],
      tools: [
        'Git', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Jenkins',
        'npm', 'Yarn', 'pnpm', 'Webpack', 'Vite', 'Babel', 'ESLint',
        'Prettier', 'Maven', 'Gradle'
      ],
      cloud: [
        'Amazon Web Services', 'Google Cloud Platform', 'Microsoft Azure',
        'Vercel', 'Netlify', 'Heroku', 'DigitalOcean'
      ],
      testing: [
        'Jest', 'Mocha', 'Jasmine', 'Cypress', 'Playwright', 'Selenium',
        'JUnit', 'PyTest', 'RSpec'
      ],
      frontend: [
        'HTML', 'CSS', 'Sass', 'Tailwind CSS', 'Bootstrap', 'Bulma',
        'Material-UI', 'Ant Design', 'React', 'Vue.js', 'Angular', 'Svelte'
      ],
      backend: [
        'Node.js', 'Express.js', 'NestJS', 'Django', 'Flask', 'FastAPI',
        'Spring Boot', 'Ruby on Rails', 'Laravel', 'PHP'
      ]
    };

    const frequency = this.getSkillFrequency();

    Object.entries(categoryMappings).forEach(([category, skills]) => {
      skills.forEach(skill => {
        if (frequency[skill]) {
          categories[category].push({
            skill,
            frequency: frequency[skill].count,
            percentage: frequency[skill].percentage,
            confidence: this.calculateConfidence(frequency[skill].percentage)
          });
        }
      });
      
      // Sort each category by frequency
      categories[category].sort((a, b) => b.frequency - a.frequency);
    });

    return categories;
  }

  /**
   * Get comprehensive analysis results
   * @returns {Object} Complete analysis results
   */
  getAnalysisResults() {
    return {
      total_repositories: this.repositorySkills.size,
      total_skills: this.allSkills.size,
      skill_frequency: this.getSkillFrequency(),
      top_skills: this.getTopSkills(),
      categorized_skills: this.categorizeSkills(),
      repository_count: this.repositorySkills.size,
      summary_statistics: this.getSummaryStatistics()
    };
  }

  /**
   * Reset analyzer state
   */
  reset() {
    this.skillFrequency.clear();
    this.repositorySkills.clear();
    this.allSkills.clear();
  }

  /**
   * Get skills by confidence level
   * @param {string} confidence - Confidence level (high, medium, low)
   * @returns {Array} Array of skills with specified confidence
   */
  getSkillsByConfidence(confidence) {
    const topSkills = this.getTopSkills();
    return topSkills.filter(skill => skill.confidence === confidence);
  }

  /**
   * Generate skill summary statistics
   * @returns {Object} Summary statistics
   */
  getSummaryStatistics() {
    const categorized = this.categorizeSkills();
    const topSkills = this.getTopSkills(10);
    
    return {
      most_used_skill: topSkills[0]?.skill || 'None',
      skill_diversity: this.allSkills.size,
      repository_coverage: this.repositorySkills.size,
      category_distribution: {
        languages: categorized.languages.length,
        frameworks: categorized.frameworks.length,
        databases: categorized.databases.length,
        tools: categorized.tools.length,
        cloud: categorized.cloud.length,
        testing: categorized.testing.length
      },
      confidence_distribution: {
        high: this.getSkillsByConfidence('high').length,
        medium: this.getSkillsByConfidence('medium').length,
        low: this.getSkillsByConfidence('low').length
      }
    };
  }
}

export default SkillAnalyzer;
