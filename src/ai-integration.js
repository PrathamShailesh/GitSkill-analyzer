import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

/**
 * AI Integration for generating professional summaries and skill categorization
 */
class AIIntegration {
  constructor() {
    this.openaiApiKey = process.env.OPENAI_API_KEY;
    this.anthropicApiKey = process.env.ANTHROPIC_API_KEY;
    this.openaiModel = process.env.OPENAI_MODEL || 'gpt-3.5-turbo';
    this.anthropicModel = process.env.ANTHROPIC_MODEL || 'claude-3-haiku-20240307';
  }

  /**
   * Generate professional summary using AI
   * @param {Object} analysisData - Complete analysis data from skill analyzer
   * @param {string} username - GitHub username
   * @returns {Promise<Object>} AI-generated summary and categorization
   */
  async generateSummary(analysisData, username) {
    const prompt = this.buildPrompt(analysisData, username);
    
    // Try OpenAI first, then Anthropic as fallback
    if (this.openaiApiKey) {
      try {
        return await this.callOpenAI(prompt);
      } catch (error) {
        console.warn('OpenAI API failed, trying Anthropic:', error.message);
      }
    }
    
    if (this.anthropicApiKey) {
      try {
        return await this.callAnthropic(prompt);
      } catch (error) {
        console.warn('Anthropic API failed:', error.message);
      }
    }
    
    // Fallback to local processing if no AI is available
    return this.generateFallbackSummary(analysisData, username);
  }

  /**
   * Build comprehensive prompt for AI
   * @param {Object} analysisData - Analysis data
   * @param {string} username - GitHub username
   * @returns {string} Formatted prompt
   */
  buildPrompt(analysisData, username) {
    const { top_skills, categorized_skills, skill_frequency, summary_statistics } = analysisData;
    
    return `You are analyzing the GitHub profile of "${username}" to generate a professional skills summary.

**Repository Analysis Data:**
- Total repositories analyzed: ${analysisData.total_repositories}
- Total unique skills found: ${analysisData.total_skills}
- Most used skill: ${summary_statistics.most_used_skill}

**Top Skills (by frequency):**
${top_skills.slice(0, 15).map(skill => 
  `- ${skill.skill} (used in ${skill.percentage}% of repositories, confidence: ${skill.confidence})`
).join('\n')}

**Skill Categories:**
**Languages:** ${categorized_skills.languages.map(l => l.skill).join(', ') || 'None'}
**Frameworks:** ${categorized_skills.frameworks.map(f => f.skill).join(', ') || 'None'}
**Databases:** ${categorized_skills.databases.map(d => d.skill).join(', ') || 'None'}
**Tools:** ${categorized_skills.tools.map(t => t.skill).join(', ') || 'None'}
**Cloud Platforms:** ${categorized_skills.cloud.map(c => c.skill).join(', ') || 'None'}
**Testing:** ${categorized_skills.testing.map(t => t.skill).join(', ') || 'None'}

**Instructions:**
1. Generate a professional summary (2-4 sentences) describing this developer's technical profile
2. Categorize the skills into the provided categories
3. Assign confidence levels based on usage frequency
4. DO NOT hallucinate or invent skills not listed above
5. Focus on the most prominent and frequently used technologies
6. Return ONLY valid JSON in the exact format specified below

**Required JSON Format:**
{
  "summary": "Professional summary describing the developer's technical profile and expertise...",
  "skills": {
    "languages": ["skill1", "skill2", ...],
    "frameworks": ["skill1", "skill2", ...],
    "databases": ["skill1", "skill2", ...],
    "tools": ["skill1", "skill2", ...],
    "cloud": ["skill1", "skill2", ...],
    "testing": ["skill1", "skill2", ...]
  },
  "top_skills": [
    {"skill": "skill_name", "frequency": number, "percentage": number, "confidence": "high|medium|low"}
  ],
  "skill_frequency": {
    "skill_name": {"count": number, "percentage": number}
  },
  "confidence_levels": {
    "high": ["skill1", "skill2"],
    "medium": ["skill1", "skill2"],
    "low": ["skill1", "skill2"]
  }
}

Generate the response now:`;
  }

  /**
   * Call OpenAI API
   * @param {string} prompt - The prompt to send
   * @returns {Promise<Object>} Parsed AI response
   */
  async callOpenAI(prompt) {
    const response = await axios.post('https://api.openai.com/v1/chat/completions', {
      model: this.openaiModel,
      messages: [
        {
          role: 'system',
          content: 'You are a technical analyst specializing in developer skill assessment. Always respond with valid JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 1500
    }, {
      headers: {
        'Authorization': `Bearer ${this.openaiApiKey}`,
        'Content-Type': 'application/json'
      }
    });

    const content = response.data.choices[0].message.content;
    return this.parseAIResponse(content);
  }

  /**
   * Call Anthropic Claude API
   * @param {string} prompt - The prompt to send
   * @returns {Promise<Object>} Parsed AI response
   */
  async callAnthropic(prompt) {
    const response = await axios.post('https://api.anthropic.com/v1/messages', {
      model: this.anthropicModel,
      max_tokens: 1500,
      temperature: 0.3,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    }, {
      headers: {
        'x-api-key': this.anthropicApiKey,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01'
      }
    });

    const content = response.data.content[0].text;
    return this.parseAIResponse(content);
  }

  /**
   * Parse AI response and validate JSON
   * @param {string} content - Raw AI response content
   * @returns {Object} Parsed and validated response
   */
  parseAIResponse(content) {
    try {
      // Extract JSON from response (in case there's extra text)
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in AI response');
      }
      
      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate required fields
      const requiredFields = ['summary', 'skills', 'top_skills', 'skill_frequency', 'confidence_levels'];
      for (const field of requiredFields) {
        if (!parsed[field]) {
          throw new Error(`Missing required field: ${field}`);
        }
      }
      
      return parsed;
    } catch (error) {
      console.error('Failed to parse AI response:', error.message);
      throw new Error('Invalid AI response format');
    }
  }

  /**
   * Generate fallback summary when AI is not available
   * @param {Object} analysisData - Analysis data
   * @param {string} username - GitHub username
   * @returns {Object} Fallback summary
   */
  generateFallbackSummary(analysisData, username) {
    const { top_skills, categorized_skills } = analysisData;
    
    // Generate basic summary
    const primarySkills = top_skills && top_skills.length > 0 
      ? top_skills.slice(0, 3).map(s => s.skill).join(', ')
      : 'various technologies';
    const repoCount = analysisData.total_repositories || 0;
    const skillCount = analysisData.total_skills || 0;
    
    const summary = `${username} is a developer with expertise in ${primarySkills}, based on analysis of ${repoCount} public repositories. They demonstrate proficiency across ${skillCount} different technologies, with a focus on modern development practices and tools.`;
    
    // Extract top skills for each category
    const skills = {
      languages: (categorized_skills.languages || []).slice(0, 5).map(s => s.skill),
      frameworks: (categorized_skills.frameworks || []).slice(0, 5).map(s => s.skill),
      databases: (categorized_skills.databases || []).slice(0, 5).map(s => s.skill),
      tools: (categorized_skills.tools || []).slice(0, 5).map(s => s.skill),
      cloud: (categorized_skills.cloud || []).slice(0, 3).map(s => s.skill),
      testing: (categorized_skills.testing || []).slice(0, 3).map(s => s.skill)
    };
    
    // Group by confidence levels
    const confidence_levels = {
      high: (top_skills || []).filter(s => s.confidence === 'high').map(s => s.skill),
      medium: (top_skills || []).filter(s => s.confidence === 'medium').map(s => s.skill),
      low: (top_skills || []).filter(s => s.confidence === 'low').map(s => s.skill)
    };
    
    return {
      summary,
      skills,
      top_skills: (top_skills || []).slice(0, 10),
      skill_frequency: analysisData.skill_frequency,
      confidence_levels
    };
  }

  /**
   * Check if AI integration is available
   * @returns {boolean} True if at least one AI service is configured
   */
  isAvailable() {
    return !!(this.openaiApiKey || this.anthropicApiKey);
  }

  /**
   * Get AI service status
   * @returns {Object} Status of available AI services
   */
  getStatus() {
    return {
      openai: !!this.openaiApiKey,
      anthropic: !!this.anthropicApiKey,
      available: this.isAvailable()
    };
  }
}

export default AIIntegration;
