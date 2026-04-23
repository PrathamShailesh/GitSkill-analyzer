#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import fs from 'fs/promises';
import path from 'path';
import GitHubClient from './github-client.js';
import SkillAnalyzer from './skill-analyzer.js';
import AIIntegration from './ai-integration.js';
import Cache from './cache.js';

/**
 * Main GitSkill Analyzer Application
 */
class GitSkillAnalyzer {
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
    const spinner = ora('Initializing analysis...').start();
    
    try {
      // Check cache first
      const cacheKey = this.cache.generateKey('analysis', username);
      if (!options.skipCache) {
        const cached = this.cache.get(cacheKey);
        if (cached) {
          spinner.succeed('Loaded from cache');
          return cached;
        }
      }

      spinner.text = 'Fetching user repositories...';
      
      // Step 1: Fetch repositories
      const repositories = await this.githubClient.getUserRepositories(
        username, 
        options.limit || 20,
        options.sort || 'stars'
      );
      
      if (repositories.length === 0) {
        spinner.fail('No repositories found');
        throw new Error('No repositories found for this user');
      }
      
      spinner.text = `Analyzing ${repositories.length} repositories...`;
      
      // Step 2: Analyze each repository
      const repositoryData = [];
      
      for (const repo of repositories) {
        spinner.text = `Analyzing ${repo.name}...`;
        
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
      
      spinner.text = 'Processing skills and generating insights...';
      
      // Step 3: Analyze skills
      this.skillAnalyzer.reset();
      
      repositoryData.forEach(data => {
        this.skillAnalyzer.analyzeRepository(data.repository, data);
      });
      
      const analysisResults = this.skillAnalyzer.getAnalysisResults();
      
      // Step 4: Generate AI summary
      let aiResults;
      if (options.ai !== false) {
        spinner.text = 'Generating AI-powered summary...';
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
      
      spinner.succeed('Analysis complete!');
      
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
      spinner.fail('Analysis failed');
      throw error;
    }
  }

  /**
   * Display results in console
   * @param {Object} results - Analysis results
   * @param {Object} options - Display options
   */
  displayResults(results, options = {}) {
    console.log('\n' + chalk.bold.blue('🔍 GitHub Skills Analysis Report'));
    console.log(chalk.gray('='.repeat(50)));
    console.log(chalk.white(`User: ${results.username}`));
    console.log(chalk.white(`Repositories analyzed: ${results.repositories_analyzed}`));
    console.log(chalk.white(`Total skills found: ${results.analysis.total_skills}`));
    console.log(chalk.white(`Analysis date: ${new Date(results.timestamp).toLocaleDateString()}`));
    console.log('');

    // AI Summary
    if (results.ai_summary && results.ai_summary.summary) {
      console.log(chalk.bold.green('📝 Professional Summary'));
      console.log(chalk.gray('-'.repeat(30)));
      console.log(chalk.white(results.ai_summary.summary));
      console.log('');
    }

    // Top Skills
    if (results.analysis.top_skills && results.analysis.top_skills.length > 0) {
      console.log(chalk.bold.yellow('⭐ Top Skills'));
      console.log(chalk.gray('-'.repeat(30)));
      
      results.analysis.top_skills.slice(0, options.topSkills || 10).forEach((skill, index) => {
        const confidence = skill.confidence === 'high' ? chalk.green : 
                         skill.confidence === 'medium' ? chalk.yellow : chalk.red;
        
        console.log(`${index + 1}. ${chalk.bold(skill.skill)} - ${skill.percentage}% of repos ${confidence(`(${skill.confidence})`)}`);
      });
      console.log('');
    }

    // Categorized Skills
    if (options.verbose && results.ai_summary && results.ai_summary.skills) {
      console.log(chalk.bold.cyan('📚 Skills by Category'));
      console.log(chalk.gray('-'.repeat(30)));
      
      Object.entries(results.ai_summary.skills).forEach(([category, skills]) => {
        if (skills && skills.length > 0) {
          console.log(chalk.bold(`${category.charAt(0).toUpperCase() + category.slice(1)}:`));
          skills.forEach(skill => console.log(`  • ${skill}`));
          console.log('');
        }
      });
    }

    // AI Status
    if (options.showAiStatus) {
      console.log(chalk.bold.magenta('🤖 AI Status'));
      console.log(chalk.gray('-'.repeat(30)));
      console.log(`OpenAI: ${results.ai_status.openai ? chalk.green('Available') : chalk.red('Not configured')}`);
      console.log(`Anthropic: ${results.ai_status.anthropic ? chalk.green('Available') : chalk.red('Not configured')}`);
      console.log(`Fallback Mode: ${results.ai_status.available ? chalk.green('No') : chalk.yellow('Yes')}`);
      console.log('');
    }
  }

  /**
   * List cached analyses
   */
  async listCachedAnalyses() {
    const analyses = await this.cache.getCachedAnalyses();
    
    if (analyses.length === 0) {
      console.log(chalk.yellow('No cached analyses found.'));
      return;
    }
    
    console.log(chalk.bold.blue('📁 Cached Analyses'));
    console.log(chalk.gray('-'.repeat(50)));
    
    analyses.forEach((analysis, index) => {
      console.log(`${index + 1}. ${chalk.bold(analysis.username)} - ${new Date(analysis.modified).toLocaleDateString()}`);
      console.log(`   File: ${analysis.filename}`);
      console.log(`   Size: ${(analysis.size / 1024).toFixed(1)} KB`);
      console.log('');
    });
  }

  /**
   * Clean cache
   */
  async cleanCache(days = 7) {
    const spinner = ora('Cleaning cache...').start();
    
    try {
      const deletedCount = await this.cache.cleanOldCache(days);
      this.cache.clear(); // Also clear memory cache
      
      spinner.succeed(`Cleaned ${deletedCount} old cache files and cleared memory cache`);
    } catch (error) {
      spinner.fail('Failed to clean cache');
      throw error;
    }
  }
}

// CLI Setup
const program = new Command();
const analyzer = new GitSkillAnalyzer();

program
  .name('git-skill-analyzer')
  .description('Analyze GitHub repositories to infer technical skills and generate professional summaries')
  .version('1.0.0');

program
  .command('analyze <username>')
  .description('Analyze a GitHub user\'s skills')
  .option('-l, --limit <number>', 'Maximum number of repositories to analyze', '20')
  .option('-s, --sort <method>', 'Sort repositories by (stars, updated, created)', 'stars')
  .option('-o, --output <path>', 'Export results to file')
  .option('-f, --format <format>', 'Output format (json, txt)', 'json')
  .option('--no-ai', 'Disable AI-powered summary generation')
  .option('--no-cache', 'Skip cache and force fresh analysis')
  .option('--save', 'Save analysis results to cache')
  .option('-v, --verbose', 'Show detailed output')
  .option('--top-skills <number>', 'Number of top skills to display', '10')
  .option('--show-ai-status', 'Show AI service status')
  .action(async (username, options) => {
    try {
      const results = await analyzer.analyzeUser(username, {
        limit: parseInt(options.limit),
        sort: options.sort,
        output: options.output,
        format: options.format,
        ai: options.ai,
        skipCache: options.cache === false,
        save: options.save
      });
      
      analyzer.displayResults(results, {
        verbose: options.verbose,
        topSkills: parseInt(options.topSkills),
        showAiStatus: options.showAiStatus
      });
      
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

program
  .command('cache')
  .description('Manage cache')
  .option('--list', 'List cached analyses')
  .option('--clean [days]', 'Clean old cache files (default: 7 days)')
  .action(async (options) => {
    try {
      if (options.list) {
        await analyzer.listCachedAnalyses();
      } else if (options.clean !== undefined) {
        await analyzer.cleanCache(parseInt(options.clean) || 7);
      } else {
        console.log(chalk.yellow('Please specify --list or --clean'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Error:'), error.message);
      process.exit(1);
    }
  });

program
  .command('status')
  .description('Check system status and configuration')
  .action(async () => {
    console.log(chalk.bold.blue('🔧 System Status'));
    console.log(chalk.gray('-'.repeat(30)));
    
    // AI Status
    const aiStatus = analyzer.aiIntegration.getStatus();
    console.log(`AI Services: ${aiStatus.available ? chalk.green('Available') : chalk.red('Not Available')}`);
    console.log(`  OpenAI: ${aiStatus.openai ? chalk.green('Configured') : chalk.red('Not configured')}`);
    console.log(`  Anthropic: ${aiStatus.anthropic ? chalk.green('Configured') : chalk.red('Not configured')}`);
    
    // GitHub API Status
    try {
      const rateLimit = await analyzer.githubClient.getRateLimit();
      console.log(`GitHub API: ${chalk.green('Connected')}`);
      console.log(`  Rate Limit: ${rateLimit?.rate?.remaining || 'Unknown'}/${rateLimit?.rate?.limit || 'Unknown'} remaining`);
    } catch (error) {
      console.log(`GitHub API: ${chalk.red('Connection failed')}`);
    }
    
    // Cache Status
    const cacheStats = analyzer.cache.getStats();
    console.log(`Cache: ${chalk.green('Active')}`);
    console.log(`  Keys: ${cacheStats.keys}`);
    console.log(`  Hits: ${cacheStats.hits}`);
    console.log(`  Misses: ${cacheStats.misses}`);
  });

// Parse command line arguments
program.parse();

export default GitSkillAnalyzer;
