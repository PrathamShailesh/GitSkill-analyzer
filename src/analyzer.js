import GitHubClient from './github-client.js';
import SkillAnalyzer from './skill-analyzer.js';
import AIIntegration from './ai-integration.js';
import Cache from './cache.js';

/**
 * GitSkill Analyzer - Core analysis engine without CLI
 */
class GitSkillAnalyzerEngine {
  constructor() {
    this.githubClient = new GitHubClient();
    this.skillAnalyzer = new SkillAnalyzer();
    this.aiIntegration = new AIIntegration();
    this.cache = new Cache();
  }

  /**
   * Analyze GitHub user skills
   * @param {string} username - GitHub username
   * @param {Object} options - Analysis options
   * @returns {Promise<Object>} Analysis results
   */
  async analyzeUser(username, options = {}) {
    try {
      // Check cache first
      const cacheKey = this.cache.generateKey('analysis', username, options);
      console.log(`Cache key generated: ${cacheKey} for user ${username} with options:`, options);
      if (!options.skipCache) {
        const cached = this.cache.get(cacheKey);
        if (cached) {
          console.log(`Cache hit for key: ${cacheKey}`);
          return cached;
        } else {
          console.log(`Cache miss for key: ${cacheKey}`);
        }
      }

      // Step 1: Fetch repositories
      const repositories = await this.githubClient.getUserRepositories(
        username, 
        options.limit || null, // null means fetch all repositories
        options.sort || 'stars'
      );
      
      if (repositories.length === 0) {
        throw new Error('No repositories found for this user');
      }
      
      // Step 2: Analyze each repository
      const repositoryData = [];
      
      for (const repo of repositories) {
        const [owner, repoName] = repo.full_name.split('/');
        
        // Fetch repository data in parallel
        const [languages, dependencyFiles, readme] = await Promise.allSettled([
          this.githubClient.getRepositoryLanguages(owner, repoName),
          this.githubClient.getDependencyFiles(owner, repoName),
          this.githubClient.getRepositoryReadme(owner, repoName)
        ]);
        
        repositoryData.push({
          repository: repo,
          languages: languages.status === 'fulfilled' ? languages.value : {},
          dependencyFiles: dependencyFiles.status === 'fulfilled' ? dependencyFiles.value : {},
          readme: readme.status === 'fulfilled' ? readme.value : null
        });
      }
      
      // Step 3: Analyze skills
      this.skillAnalyzer.reset();
      
      repositoryData.forEach(data => {
        this.skillAnalyzer.analyzeRepository(data.repository, data);
      });
      
      const analysisResults = this.skillAnalyzer.getAnalysisResults();
      
      // Step 4: Generate AI summary
      let aiResults;
      if (options.ai !== false) {
        aiResults = await this.aiIntegration.generateSummary(analysisResults, username);
      } else {
        aiResults = this.aiIntegration.generateFallbackSummary(analysisResults, username);
      }
      
      // Step 5: Combine results
      const finalResults = {
        username,
        timestamp: new Date().toISOString(),
        analysis: analysisResults,
        ai_summary: aiResults,
        repositories_analyzed: repositories.length,
        ai_status: this.aiIntegration.getStatus()
      };
      
      // Cache results
      if (!options.skipCache) {
        this.cache.set(cacheKey, finalResults, 3600); // Cache for 1 hour
      }
      
      // Save to file if requested
      if (options.output) {
        await this.cache.exportResults(finalResults, options.output, options.format || 'json');
      }
      
      // Save analysis results
      if (options.save) {
        await this.cache.saveAnalysisResults(username, finalResults);
      }
      
      return finalResults;
      
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get system status
   * @returns {Promise<Object>} System status
   */
  async getStatus() {
    try {
      const rateLimit = await this.githubClient.getRateLimit();
      const aiStatus = this.aiIntegration.getStatus();
      const cacheStats = this.cache.getStats();
      
      return {
        github: {
          connected: !!rateLimit,
          rateLimit: rateLimit?.rate || null
        },
        ai: aiStatus,
        cache: cacheStats
      };
    } catch (error) {
      throw error;
    }
  }

  /**
   * Get cached analyses
   * @returns {Promise<Array>} Array of cached analyses
   */
  async getCachedAnalyses() {
    try {
      return await this.cache.getCachedAnalyses();
    } catch (error) {
      throw error;
    }
  }

  /**
   * Export results to file
   * @param {Object} results - Analysis results
   * @param {string} outputPath - Output file path
   * @param {string} format - Output format
   * @returns {Promise<string>} Exported file path
   */
  async exportResults(results, outputPath, format = 'json') {
    try {
      return await this.cache.exportResults(results, outputPath, format);
    } catch (error) {
      throw error;
    }
  }
}

export default GitSkillAnalyzerEngine;
