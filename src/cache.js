import NodeCache from 'node-cache';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Caching system for GitHub API responses and analysis results
 */
class Cache {
  constructor() {
    // In-memory cache for API responses
    this.memoryCache = new NodeCache({
      stdTTL: parseInt(process.env.CACHE_TTL) || 3600, // 1 hour default
      checkperiod: 600, // Check for expired keys every 10 minutes
      useClones: false
    });
    
    this.cacheDir = path.join(process.cwd(), '.cache');
    this.initCacheDir();
  }

  /**
   * Initialize cache directory
   */
  async initCacheDir() {
    try {
      await fs.mkdir(this.cacheDir, { recursive: true });
    } catch (error) {
      console.warn('Failed to create cache directory:', error.message);
    }
  }

  /**
   * Generate cache key for API requests
   * @param {string} type - Cache type (repos, languages, content, etc.)
   * @param {string} identifier - Unique identifier (username, repo path, etc.)
   * @param {Object} options - Additional options to include in cache key
   * @returns {string} Cache key
   */
  generateKey(type, identifier, options = {}) {
    // For analysis results, include relevant options to ensure unique keys
    if (type === 'analysis') {
      const { limit, sort, ai } = options;
      const optionsHash = JSON.stringify({ limit, sort, ai });
      return `${type}:${identifier}:${Buffer.from(optionsHash).toString('base64').slice(0, 8)}`;
    }
    return `${type}:${identifier}`;
  }

  /**
   * Get data from memory cache
   * @param {string} key - Cache key
   * @returns {any} Cached data or null
   */
  get(key) {
    return this.memoryCache.get(key);
  }

  /**
   * Set data in memory cache
   * @param {string} key - Cache key
   * @param {any} value - Data to cache
   * @param {number} ttl - Time to live in seconds (optional)
   */
  set(key, value, ttl) {
    this.memoryCache.set(key, value, ttl);
  }

  /**
   * Check if key exists in cache
   * @param {string} key - Cache key
   * @returns {boolean} True if key exists
   */
  has(key) {
    return this.memoryCache.has(key);
  }

  /**
   * Delete key from cache
   * @param {string} key - Cache key
   */
  del(key) {
    this.memoryCache.del(key);
  }

  /**
   * Clear all cache
   */
  clear() {
    this.memoryCache.flushAll();
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getStats() {
    return this.memoryCache.getStats();
  }

  /**
   * Save analysis results to file
   * @param {string} username - GitHub username
   * @param {Object} results - Analysis results
   */
  async saveAnalysisResults(username, results) {
    const filename = `${username}_analysis_${Date.now()}.json`;
    const filepath = path.join(this.cacheDir, filename);
    
    try {
      const data = {
        username,
        timestamp: new Date().toISOString(),
        results
      };
      
      await fs.writeFile(filepath, JSON.stringify(data, null, 2));
      console.log(`Analysis results saved to: ${filepath}`);
      return filepath;
    } catch (error) {
      console.warn('Failed to save analysis results:', error.message);
      return null;
    }
  }

  /**
   * Load analysis results from file
   * @param {string} filepath - Path to results file
   * @returns {Object|null} Loaded results or null
   */
  async loadAnalysisResults(filepath) {
    try {
      const data = await fs.readFile(filepath, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      console.warn('Failed to load analysis results:', error.message);
      return null;
    }
  }

  /**
   * Get list of cached analysis files
   * @returns {Array} Array of file information
   */
  async getCachedAnalyses() {
    try {
      const files = await fs.readdir(this.cacheDir);
      const analysisFiles = files.filter(file => file.endsWith('_analysis.json'));
      
      const fileInfos = [];
      for (const file of analysisFiles) {
        const filepath = path.join(this.cacheDir, file);
        const stats = await fs.stat(filepath);
        
        // Extract username from filename
        const username = file.replace('_analysis_' + stats.mtime.getTime() + '.json', '');
        
        fileInfos.push({
          username,
          filename: file,
          filepath,
          created: stats.birthtime.toISOString(),
          modified: stats.mtime.toISOString(),
          size: stats.size
        });
      }
      
      return fileInfos.sort((a, b) => new Date(b.modified) - new Date(a.modified));
    } catch (error) {
      console.warn('Failed to list cached analyses:', error.message);
      return [];
    }
  }

  /**
   * Delete cached analysis file
   * @param {string} filepath - Path to file
   */
  async deleteCachedAnalysis(filepath) {
    try {
      await fs.unlink(filepath);
      console.log(`Deleted cached analysis: ${filepath}`);
      return true;
    } catch (error) {
      console.warn('Failed to delete cached analysis:', error.message);
      return false;
    }
  }

  /**
   * Export results to custom file path
   * @param {Object} results - Analysis results
   * @param {string} outputPath - Custom output path
   * @param {string} format - Output format (json, txt)
   */
  async exportResults(results, outputPath, format = 'json') {
    try {
      let content;
      
      if (format === 'json') {
        content = JSON.stringify(results, null, 2);
      } else if (format === 'txt') {
        content = this.formatAsText(results);
      } else {
        throw new Error(`Unsupported format: ${format}`);
      }
      
      await fs.writeFile(outputPath, content, 'utf-8');
      console.log(`Results exported to: ${outputPath}`);
      return outputPath;
    } catch (error) {
      console.warn('Failed to export results:', error.message);
      return null;
    }
  }

  /**
   * Format results as readable text
   * @param {Object} results - Analysis results
   * @returns {string} Formatted text
   */
  formatAsText(results) {
    const { summary, skills, top_skills, confidence_levels } = results;
    
    let output = `GitHub Skills Analysis Report\n`;
    output += `=============================\n\n`;
    
    if (summary) {
      output += `Professional Summary:\n`;
      output += `${summary}\n\n`;
    }
    
    if (top_skills && top_skills.length > 0) {
      output += `Top Skills:\n`;
      top_skills.slice(0, 10).forEach((skill, index) => {
        output += `${index + 1}. ${skill.skill} (${skill.percentage}% of repos, confidence: ${skill.confidence})\n`;
      });
      output += `\n`;
    }
    
    if (skills) {
      Object.entries(skills).forEach(([category, skillList]) => {
        if (skillList && skillList.length > 0) {
          output += `${category.charAt(0).toUpperCase() + category.slice(1)}:\n`;
          skillList.forEach(skill => {
            output += `  - ${skill}\n`;
          });
          output += `\n`;
        }
      });
    }
    
    if (confidence_levels) {
      output += `Confidence Levels:\n`;
      Object.entries(confidence_levels).forEach(([level, skillList]) => {
        if (skillList && skillList.length > 0) {
          output += `${level.charAt(0).toUpperCase() + level.slice(1)}: ${skillList.join(', ')}\n`;
        }
      });
    }
    
    return output;
  }

  /**
   * Clean old cache files
   * @param {number} maxAge - Maximum age in days (default: 7)
   */
  async cleanOldCache(maxAge = 7) {
    try {
      const files = await fs.readdir(this.cacheDir);
      const cutoffTime = Date.now() - (maxAge * 24 * 60 * 60 * 1000);
      let deletedCount = 0;
      
      for (const file of files) {
        const filepath = path.join(this.cacheDir, file);
        const stats = await fs.stat(filepath);
        
        if (stats.mtime.getTime() < cutoffTime) {
          await fs.unlink(filepath);
          deletedCount++;
        }
      }
      
      console.log(`Cleaned ${deletedCount} old cache files`);
      return deletedCount;
    } catch (error) {
      console.warn('Failed to clean old cache:', error.message);
      return 0;
    }
  }
}

export default Cache;
