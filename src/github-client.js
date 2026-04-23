import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

/**
 * GitHub API Client with rate limiting and authentication support
 */
class GitHubClient {
  constructor(token = null) {
    this.token = token || process.env.GITHUB_TOKEN;
    this.baseURL = 'https://api.github.com';
    this.rateLimitReset = null;
    
    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Accept': 'application/vnd.github.v3+json',
        'User-Agent': 'GitSkill-Analyzer/1.0.0',
        ...(this.token && { 'Authorization': `token ${this.token}` })
      }
    });

    // Request interceptor for rate limiting
    this.client.interceptors.response.use(
      (response) => {
        // Update rate limit info from headers
        const resetTime = response.headers['x-ratelimit-reset'];
        if (resetTime) {
          this.rateLimitReset = new Date(parseInt(resetTime) * 1000);
        }
        return response;
      },
      async (error) => {
        if (error.response?.status === 403 && error.response?.headers?.['x-ratelimit-remaining'] === '0') {
          // Rate limit exceeded, wait and retry (but limit retries)
          const resetTime = error.response.headers['x-ratelimit-reset'];
          if (resetTime) {
            const waitTime = parseInt(resetTime) * 1000 - Date.now() + 1000;
            if (waitTime > 0 && waitTime < 3600000) { // Only wait if less than 1 hour
              console.log(`Rate limit exceeded. Waiting ${Math.ceil(waitTime / 1000)} seconds...`);
              await new Promise(resolve => setTimeout(resolve, waitTime));
              return this.client.request(error.config);
            } else if (waitTime >= 3600000) {
              throw new Error('GitHub API rate limit exceeded for over 1 hour. Please add a GitHub token to avoid this issue.');
            }
          }
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Check current rate limit status
   * @returns {Promise<Object>} Rate limit info
   */
  async checkRateLimit() {
    try {
      const response = await this.client.get('/rate_limit');
      const rateData = response.data.rate;
      return {
        remaining: rateData.remaining,
        limit: rateData.limit,
        reset: rateData.reset,
        resetTime: new Date(rateData.reset * 1000)
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Fetch user repositories
   * @param {string} username - GitHub username
   * @param {number} limit - Maximum number of repositories to fetch
   * @param {string} sort - Sort method (stars, updated, created)
   * @returns {Promise<Array>} Array of repositories
   */
  async getUserRepositories(username, limit = 20, sort = 'stars') {
    try {
      // Check rate limit before making request
      const rateLimit = await this.checkRateLimit();
      if (rateLimit && rateLimit.remaining < 10) {
        const waitTime = rateLimit.resetTime - Date.now();
        if (waitTime > 300000) { // More than 5 minutes
          throw new Error('GitHub API rate limit is nearly exhausted. Please add a GitHub token to continue.');
        }
      }

      // If limit is null, fetch all repositories (up to API limits)
      const perPage = limit ? Math.min(limit, 100) : 100;
      
      const response = await this.client.get(`/users/${username}/repos`, {
        params: {
          type: 'owner',
          sort: sort,
          direction: 'desc',
          per_page: perPage
        }
      });

      // Filter out forks and limit results
      const repos = response.data
        .filter(repo => !repo.fork);
      
      // Apply limit if specified, otherwise return all filtered repos
      const limitedRepos = limit ? repos.slice(0, limit) : repos;

      return limitedRepos.map(repo => ({
        id: repo.id,
        name: repo.name,
        full_name: repo.full_name,
        description: repo.description,
        html_url: repo.html_url,
        clone_url: repo.clone_url,
        stargazers_count: repo.stargazers_count,
        language: repo.language,
        topics: repo.topics || [],
        pushed_at: repo.pushed_at,
        created_at: repo.created_at,
        updated_at: repo.updated_at,
        size: repo.size,
        default_branch: repo.default_branch
      }));
    } catch (error) {
      if (error.response?.status === 404) {
        throw new Error(`User '${username}' not found or is private`);
      }
      throw new Error(`Failed to fetch repositories: ${error.message}`);
    }
  }

  /**
   * Fetch languages used in a repository
   * @param {string} owner - Repository owner
   * @param {string} repo - Repository name
   * @returns {Promise<Object>} Languages with byte counts
   */
  async getRepositoryLanguages(owner, repo) {
    try {
      const response = await this.client.get(`/repos/${owner}/${repo}/languages`);
      return response.data;
    } catch (error) {
      console.warn(`Failed to fetch languages for ${owner}/${repo}: ${error.message}`);
      return {};
    }
  }

  /**
   * Fetch repository content
   * @param {string} owner - Repository owner
   * @param {string} repo - Repository name
   * @param {string} path - File path
   * @returns {Promise<string|null>} File content or null if not found
   */
  async getRepositoryContent(owner, repo, path) {
    try {
      const response = await this.client.get(`/repos/${owner}/${repo}/contents/${path}`, {
        params: {
          ref: 'HEAD'
        }
      });

      if (response.data.type === 'file' && response.data.content) {
        return Buffer.from(response.data.content, 'base64').toString('utf-8');
      }
      return null;
    } catch (error) {
      if (error.response?.status !== 404) {
        console.warn(`Failed to fetch content ${path} from ${owner}/${repo}: ${error.message}`);
      }
      return null;
    }
  }

  /**
   * Fetch README file from repository
   * @param {string} owner - Repository owner
   * @param {string} repo - Repository name
   * @returns {Promise<string|null>} README content or null if not found
   */
  async getRepositoryReadme(owner, repo) {
    try {
      const response = await this.client.get(`/repos/${owner}/${repo}/readme`);
      if (response.data.content) {
        return Buffer.from(response.data.content, 'base64').toString('utf-8');
      }
      return null;
    } catch (error) {
      if (error.response?.status !== 404) {
        console.warn(`Failed to fetch README from ${owner}/${repo}: ${error.message}`);
      }
      return null;
    }
  }

  /**
   * Check if repository has specific dependency files
   * @param {string} owner - Repository owner
   * @param {string} repo - Repository name
   * @returns {Promise<Object>} Object with file contents
   */
  async getDependencyFiles(owner, repo) {
    const dependencyFiles = [
      'package.json',
      'package-lock.json',
      'yarn.lock',
      'requirements.txt',
      'Pipfile',
      'pyproject.toml',
      'pom.xml',
      'build.gradle',
      'Gemfile',
      'composer.json',
      'Cargo.toml',
      'go.mod',
      'Dockerfile',
      'docker-compose.yml',
      'docker-compose.yaml',
      'terraform.tf',
      'main.tf',
      'serverless.yml',
      'vercel.json',
      '.github/workflows'
    ];

    const results = {};
    
    // Check for common dependency files in parallel
    const promises = dependencyFiles.map(async (file) => {
      const content = await this.getRepositoryContent(owner, repo, file);
      if (content) {
        results[file] = content;
      }
    });

    await Promise.allSettled(promises);
    return results;
  }

  /**
   * Get rate limit information
   * @returns {Promise<Object>} Rate limit status
   */
  async getRateLimit() {
    try {
      const response = await this.client.get('/rate_limit');
      return response.data;
    } catch (error) {
      console.warn(`Failed to fetch rate limit: ${error.message}`);
      return null;
    }
  }
}

export default GitHubClient;
