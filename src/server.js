import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import GitSkillAnalyzerEngine from './analyzer.js';

// Setup ES module __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

/**
 * Web Server for GitSkill Analyzer
 */
class WebServer {
  constructor() {
    this.app = express();
    this.port = process.env.PORT || 3000;
    this.analyzer = new GitSkillAnalyzerEngine();
    
    this.setupMiddleware();
    this.setupRoutes();
  }

  setupMiddleware() {
    // Enable CORS for all routes
    this.app.use(cors());
    
    // Parse JSON bodies
    this.app.use(express.json());
    
    // Serve static files from public directory
    this.app.use(express.static(path.join(__dirname, '../public')));
    
    // Set view engine
    this.app.set('view engine', 'html');
  }

  setupRoutes() {
    // Home page - serve the main web interface
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, '../public/index.html'));
    });

    // API endpoint for analyzing GitHub users
    this.app.post('/api/analyze', async (req, res) => {
      try {
        const { username, options = {} } = req.body;
        
        if (!username) {
          return res.status(400).json({ 
            error: 'Username is required' 
          });
        }

        // Validate username format
        if (!/^[a-zA-Z0-9]([a-zA-Z0-9-]{0,38})$/.test(username)) {
          return res.status(400).json({ 
            error: 'Invalid GitHub username format' 
          });
        }

        console.log(`Starting analysis for user: ${username}`);
        
        // Convert limit to null if empty string (all repositories)
        const limit = options.limit === '' ? null : (options.limit ? parseInt(options.limit) : null);
        
        console.log(`Web server received analysis request for ${username} with options:`, {
          limit: limit,
          sort: options.sort,
          ai: options.ai !== false,
          skipCache: options.skipCache || false
        });
        
        // Perform analysis
        const results = await this.analyzer.analyzeUser(username, {
          limit: limit,
          sort: options.sort,
          ai: options.ai !== false,
          skipCache: options.skipCache === true
        });

        console.log(`Analysis completed for user: ${username}`);
        
        res.json({
          success: true,
          data: results
        });

      } catch (error) {
        console.error('Analysis error:', error.message);
        
        res.status(500).json({
          success: false,
          error: error.message || 'Analysis failed'
        });
      }
    });

    // API endpoint for system status
    this.app.get('/api/status', async (req, res) => {
      try {
        const rateLimit = await this.analyzer.githubClient.getRateLimit();
        const aiStatus = this.analyzer.aiIntegration.getStatus();
        const cacheStats = this.analyzer.cache.getStats();
        
        res.json({
          success: true,
          data: {
            github: {
              connected: !!rateLimit,
              rateLimit: rateLimit?.rate || null
            },
            ai: aiStatus,
            cache: cacheStats
          }
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // API endpoint for cache management
    this.app.get('/api/cache', async (req, res) => {
      try {
        const cachedAnalyses = await this.analyzer.cache.getCachedAnalyses();
        
        res.json({
          success: true,
          data: cachedAnalyses
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // Export endpoint
    this.app.post('/api/export', async (req, res) => {
      try {
        const { results, format = 'json' } = req.body;
        
        if (!results) {
          return res.status(400).json({ 
            error: 'Results data is required' 
          });
        }

        const filename = `analysis-${results.username}-${Date.now()}.${format}`;
        const outputPath = path.join(__dirname, '../public/exports', filename);
        
        // Ensure exports directory exists
        const fs = await import('fs/promises');
        await fs.mkdir(path.dirname(outputPath), { recursive: true });
        
        const exportedPath = await this.analyzer.cache.exportResults(
          results, 
          outputPath, 
          format
        );

        res.json({
          success: true,
          data: {
            filename,
            url: `/exports/${filename}`
          }
        });

      } catch (error) {
        res.status(500).json({
          success: false,
          error: error.message
        });
      }
    });

    // Serve exported files
    this.app.use('/exports', express.static(path.join(__dirname, '../public/exports')));

    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    // 404 handler
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Endpoint not found'
      });
    });

    // Error handler
    this.app.use((err, req, res, next) => {
      console.error('Server error:', err);
      res.status(500).json({
        error: 'Internal server error'
      });
    });
  }

  async start() {
    try {
      this.server = this.app.listen(this.port, () => {
        console.log(`🚀 GitSkill Analyzer Web Server running on http://localhost:${this.port}`);
        console.log(`📊 Open your browser and navigate to http://localhost:${this.port}`);
        console.log(`🔧 API endpoints available at http://localhost:${this.port}/api`);
      });

      // Handle graceful shutdown
      process.on('SIGTERM', () => this.shutdown());
      process.on('SIGINT', () => this.shutdown());

    } catch (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
  }

  async shutdown() {
    console.log('\n🔄 Shutting down server...');
    
    if (this.server) {
      this.server.close(() => {
        console.log('✅ Server shut down successfully');
        process.exit(0);
      });
    }
  }
}

// Start the web server
const webServer = new WebServer();
webServer.start();
