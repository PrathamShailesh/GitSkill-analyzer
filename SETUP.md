# Quick Setup Guide

## Fixing Rate Limit Issues

You're experiencing GitHub API rate limiting because you're using the application without an authentication token. Here's how to fix it:

### Step 1: Create a GitHub Personal Access Token

1. Go to [GitHub Settings > Developer settings > Personal access tokens](https://github.com/settings/tokens)
2. Click "Generate new token" (or "Generate new token (classic)")
3. Give it a descriptive name (e.g., "GitSkill Analyzer")
4. Select the following scopes:
   - `public_repo` (Access public repositories)
   - `read:user` (Read user profile data)
5. Click "Generate token"
6. **Important**: Copy the token immediately - you won't be able to see it again!

### Step 2: Configure the Application

1. Open the `.env` file in the project root
2. Add your token:

```env
GITHUB_TOKEN=ghp_your_token_here
```

3. Save the file

### Step 3: Test the Application

```bash
npm start status
```

You should now see:
- **GitHub API**: Connected
- **Rate Limit**: 5000/5000 remaining (instead of 60/60)

### Step 4: Run Analysis

```bash
npm start analyze octocat --limit 5
```

## Rate Limit Comparison

| Authentication | Requests/Hour | Features |
|---------------|---------------|----------|
| No Token | 60 | Basic functionality |
| With Token | 5,000 | Full functionality, no waiting |

## Troubleshooting

### "Token not found" Error
- Make sure the `.env` file exists in the project root
- Check that `GITHUB_TOKEN=` is present and has no extra spaces
- Verify the token starts with `ghp_`

### "Rate limit exceeded" Message
- If you still see this with a token, the token may have expired
- Generate a new token and update the `.env` file
- Restart the application

### "User not found" Error
- Verify the GitHub username is spelled correctly
- Ensure the user has public repositories
- Check that the account isn't private

## Optional: Add AI Integration

For better summaries, add AI API keys to your `.env`:

```env
# OpenAI (recommended)
OPENAI_API_KEY=sk-your-openai-key-here

# Or Anthropic Claude
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key-here
```

## Security Notes

- Never commit your `.env` file to version control
- Keep your tokens secure and don't share them
- Tokens can be revoked at any time from GitHub settings
- Consider using environment-specific tokens for different deployments

## Ready to Go!

Once configured, you can:

1. **Analyze users**: `npm start analyze username`
2. **Export results**: `npm start analyze username --output results.json`
3. **View cache**: `npm start cache --list`
4. **Check status**: `npm start status`

The application will now work smoothly without rate limiting issues!
