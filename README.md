# GitSkill Analyzer

A powerful Node.js application that analyzes GitHub repositories to infer technical skills and generate professional summaries using AI.

## Features

- 🔍 **Comprehensive Analysis**: Fetches and analyzes up to 20 public repositories per user
- 🤖 **AI-Powered Summaries**: Generates professional summaries using OpenAI or Anthropic Claude
- 📊 **Skill Categorization**: Automatically categorizes skills into languages, frameworks, databases, tools, etc.
- 🎯 **Confidence Scoring**: Rates skills by usage frequency and confidence level
- 💾 **Smart Caching**: Reduces API calls with intelligent caching system
- 📤 **Export Options**: Save results to JSON or TXT files
- 🛠️ **CLI Interface**: Easy-to-use command-line interface
- ⚡ **Rate Limit Handling**: Automatically handles GitHub API rate limits

## Installation

### Prerequisites

- Node.js 18.0.0 or higher
- npm or yarn

### Setup

1. **Clone or download the project**
2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your API keys:
   ```env
   # GitHub API Token (recommended for higher rate limits)
   GITHUB_TOKEN=your_github_token_here
   
   # AI Configuration (choose one or both)
   OPENAI_API_KEY=your_openai_api_key_here
   ANTHROPIC_API_KEY=your_anthropic_api_key_here
   ```

### Getting API Keys

- **GitHub Token**: Get from [GitHub Settings > Developer settings > Personal access tokens](https://github.com/settings/tokens)
- **OpenAI API Key**: Get from [OpenAI Platform](https://platform.openai.com/api-keys)
- **Anthropic API Key**: Get from [Anthropic Console](https://console.anthropic.com/)

## Usage

### Basic Analysis

```bash
npm start analyze <username>
```

Example:
```bash
npm start analyze octocat
```

### Advanced Options

```bash
npm start analyze <username> [options]
```

#### Options

- `-l, --limit <number>`: Maximum number of repositories to analyze (default: 20)
- `-s, --sort <method>`: Sort repositories by `stars`, `updated`, or `created` (default: stars)
- `-o, --output <path>`: Export results to file
- `-f, --format <format>`: Output format: `json` or `txt` (default: json)
- `--no-ai`: Disable AI-powered summary generation
- `--no-cache`: Skip cache and force fresh analysis
- `--save`: Save analysis results to cache
- `-v, --verbose`: Show detailed output including skill categories
- `--top-skills <number>`: Number of top skills to display (default: 10)
- `--show-ai-status`: Show AI service status

#### Examples

1. **Analyze with custom limit and export**:
   ```bash
   npm start analyze username --limit 30 --output results.json
   ```

2. **Verbose analysis with text export**:
   ```bash
   npm start analyze username --verbose --format txt --output report.txt
   ```

3. **Analysis without AI (faster)**:
   ```bash
   npm start analyze username --no-ai
   ```

4. **Force fresh analysis**:
   ```bash
   npm start analyze username --no-cache
   ```

### Cache Management

#### List cached analyses:
```bash
npm start cache --list
```

#### Clean old cache files:
```bash
npm start cache --clean 7  # Clean files older than 7 days
```

### System Status

Check system status and configuration:
```bash
npm start status
```

## Output Format

The application generates comprehensive analysis results in the following structure:

### JSON Output
```json
{
  "username": "github_username",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "analysis": {
    "total_repositories": 15,
    "total_skills": 25,
    "skill_frequency": {
      "JavaScript": {
        "count": 12,
        "percentage": 80
      }
    },
    "top_skills": [
      {
        "skill": "JavaScript",
        "frequency": 12,
        "percentage": 80,
        "confidence": "high"
      }
    ],
    "categorized_skills": {
      "languages": [...],
      "frameworks": [...],
      "databases": [...],
      "tools": [...]
    }
  },
  "ai_summary": {
    "summary": "Professional summary of the developer's skills...",
    "skills": {
      "languages": ["JavaScript", "TypeScript"],
      "frameworks": ["React", "Node.js"],
      "databases": ["MongoDB", "PostgreSQL"],
      "tools": ["Git", "Docker"]
    },
    "top_skills": [...],
    "confidence_levels": {
      "high": ["JavaScript", "React"],
      "medium": ["TypeScript", "Node.js"],
      "low": ["Python", "Docker"]
    }
  }
}
```

### Console Output

The tool provides a colorful, formatted console output with:
- Professional summary
- Top skills with confidence levels
- Skill categories (in verbose mode)
- Analysis statistics

## How It Works

### 1. Repository Analysis
- Fetches user's public repositories (excluding forks)
- Analyzes up to 20 repositories sorted by stars or recent activity
- Extracts programming languages from GitHub API

### 2. Skill Extraction
- **Languages**: From GitHub languages API
- **Dependencies**: Parses package.json, requirements.txt, pom.xml, Gemfile, etc.
- **README Analysis**: Keyword extraction from README files
- **Topics**: Analyzes repository topics and descriptions

### 3. Skill Processing
- **Normalization**: Merges duplicates (e.g., "js" → "JavaScript")
- **Inference**: Adds related skills (e.g., Express.js → Node.js)
- **Scoring**: Ranks skills by repository usage frequency
- **Confidence**: Assigns confidence levels based on usage percentage

### 4. AI Integration
- Sends structured data to AI model for professional summary
- Categorizes skills into logical groups
- Ensures no hallucination by using only provided data
- Falls back to local processing if AI is unavailable

## Supported Technologies

### Languages
JavaScript, TypeScript, Python, Java, Go, Rust, Ruby, PHP, C++, C#, Swift, Kotlin, Scala, HTML, CSS, Shell, SQL, NoSQL

### Frameworks
React, Vue.js, Angular, Svelte, Next.js, Nuxt.js, Express.js, NestJS, Django, Flask, FastAPI, Spring Boot, Ruby on Rails, Laravel, Symfony

### Databases
MongoDB, PostgreSQL, MySQL, Redis, SQLite, Elasticsearch

### Tools & Platforms
Git, Docker, Kubernetes, Terraform, AWS, Azure, GCP, Jenkins, GitHub Actions, npm, Yarn, Webpack, Vite

### Testing
Jest, Mocha, Cypress, Playwright, Selenium, JUnit, PyTest

## API Rate Limits

- **Unauthenticated**: 60 requests per hour
- **Authenticated**: 5,000 requests per hour
- The tool automatically handles rate limits and waits when necessary

## Caching

- **Memory Cache**: Stores API responses for 1 hour
- **File Cache**: Saves analysis results to `.cache/` directory
- **Automatic Cleanup**: Removes old cache files (configurable)

## Error Handling

The application includes comprehensive error handling for:
- Invalid GitHub usernames
- Private or non-existent users
- API rate limits
- Network errors
- Malformed dependency files
- AI service failures

## Development

### Project Structure
```
src/
├── index.js              # Main application and CLI
├── github-client.js      # GitHub API client
├── skill-extractor.js    # Skill extraction logic
├── skill-analyzer.js     # Skill analysis and scoring
├── ai-integration.js     # AI service integration
└── cache.js              # Caching system
```

### Running Tests
```bash
npm test
```

### Development Mode
```bash
npm run dev
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Troubleshooting

### Common Issues

1. **"User not found"**: Check username spelling and ensure account is public
2. **"Rate limit exceeded"**: Add GitHub token to `.env` file or wait for reset
3. **"AI service unavailable"**: Check API keys in `.env` file
4. **"No repositories found"**: User may have no public repositories or only forks

### Debug Mode

Run with verbose output for detailed information:
```bash
npm start analyze username --verbose --show-ai-status
```

## Examples

### Sample Output

```
🔍 GitHub Skills Analysis Report
==================================================
User: octocat
Repositories analyzed: 15
Total skills found: 23
Analysis date: 1/1/2024

📝 Professional Summary
------------------------------
Octocat is a versatile developer with expertise in JavaScript, Ruby, and Git, based on analysis of 15 public repositories. They demonstrate proficiency across 23 different technologies, with a focus on modern development practices and tools.

⭐ Top Skills
------------------------------
1. JavaScript - 87% of repos (high)
2. Ruby - 73% of repos (high)
3. Git - 67% of repos (high)
4. CSS - 60% of repos (medium)
5. HTML - 53% of repos (medium)
```

## Support

For issues, questions, or feature requests, please open an issue on the GitHub repository.

---

**Built with ❤️ using Node.js, modern web APIs, and AI**
